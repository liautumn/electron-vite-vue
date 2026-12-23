/// <reference types="vite-plugin-electron/electron-env" />
// 自动更新：按间隔检查更新并通知、下载、展示更新日志；开启自动更新时下载完成后定时重启，否则等待手动重启（三个平台都由 electron-updater 完成）
import { app, ipcMain, net } from 'electron'
import type { BrowserWindow } from 'electron'
import electronUpdater from 'electron-updater'
import type { ProgressInfo, UpdateDownloadedEvent, UpdateInfo } from 'electron-updater'
import { createLogger } from '../utils/logger'
import { readAppSettings, updateAppSettings } from '../utils/appSettings'

import type {
  UpdateInterval,
  UpdaterRelease,
  UpdaterSettings,
  UpdaterState,
} from '../../preload/mod/updater'

const log = createLogger('updater')

// electron-updater 是 CJS 模块，autoUpdater 通过 getter 挂载，ESM 具名导入会失败
const { autoUpdater } = electronUpdater

// 更新配置来自 .env.test / .env.production（打包时内联）；未配置时沿用包内 app-update.yml 的更新源
const env = import.meta.env
const trimSlash = (value: unknown) => String(value ?? '').trim().replace(/\/+$/, '')
const UPDATE_PROVIDER = trimSlash(env.VITE_UPDATE_PROVIDER).toLowerCase()
const UPDATE_URL = trimSlash(env.VITE_UPDATE_URL)
const UPDATE_API_URL = trimSlash(env.VITE_UPDATE_API_URL)
const UPDATE_USER_AGENT = `${app.getName()}-updater`
const GITHUB_URL_MATCH = /^https?:\/\/([^/]+)\/([^/]+)\/([^/?#]+?)(?:\.git)?$/
const github = UPDATE_PROVIDER === 'github' ? UPDATE_URL.match(GITHUB_URL_MATCH) : null
const GITHUB = github && {host: github[1], owner: github[2], repo: github[3]}

// 打包配置不写死仓库地址：运行时按 env 指定更新源，切换渠道只改 .env
const configureUpdateFeed = () => {
  if (!UPDATE_PROVIDER || !UPDATE_URL) {
    log.info('Update feed not configured in env, using packaged default', { provider: UPDATE_PROVIDER || null })
    return
  }
  if (UPDATE_PROVIDER === 'generic') {
    autoUpdater.setFeedURL({ provider: 'generic', url: `${UPDATE_URL}/` })
  } else if (UPDATE_PROVIDER === 'github' && GITHUB) {
    autoUpdater.setFeedURL({
      provider: 'github',
      host: GITHUB.host === 'github.com' ? undefined : GITHUB.host,
      owner: GITHUB.owner,
      repo: GITHUB.repo,
    })
  } else {
    log.warn('Update feed ignored: unsupported VITE_UPDATE_PROVIDER or invalid VITE_UPDATE_URL', {
      provider: UPDATE_PROVIDER,
      updateUrl: UPDATE_URL,
    })
    return
  }
  log.info('Update feed configured', { provider: UPDATE_PROVIDER, url: UPDATE_URL })
}

const DEFAULT_SETTINGS: UpdaterSettings = { autoUpdate: true, updateInterval: '6h' }
const INTERVAL_MS: Record<Exclude<UpdateInterval, 'off'>, number> = {
  '30m': 30 * 60_000,
  '1h': 60 * 60_000,
  '6h': 6 * 60 * 60_000,
  '24h': 24 * 60 * 60_000,
}
const envNumber = (value: unknown, fallback: number) => {
  const parsed = Number(String(value ?? '').trim())
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}
// 单位：秒
const AUTO_CHECK_STARTUP_DELAY_MS = envNumber(env.VITE_UPDATE_STARTUP_DELAY, 10) * 1000
const RESTART_DELAY_MS = envNumber(env.VITE_UPDATE_RESTART_DELAY, 30) * 1000
const CHANGELOG_CACHE_TTL_MS = 5 * 60_000
const CHANGELOG_LIMIT = 10

let win: BrowserWindow | null = null
let updaterRegistered = false
let settings: UpdaterSettings = { ...DEFAULT_SETTINGS }
let state: UpdaterState = createInitialState()
let startupTimer: NodeJS.Timeout | null = null
let intervalTimer: NodeJS.Timeout | null = null
let restartTimer: NodeJS.Timeout | null = null
let pendingCheckResolvers: Array<(state: UpdaterState) => void> = []
let downloadedFile: string | null = null
let progressLogStep = -1
let changelogCache: { at: number; releases: UpdaterRelease[] } | null = null

function createInitialState(): UpdaterState {
  return { phase: 'idle', platform: process.platform, arch: process.arch }
}

const logContext = () => ({
  platform: process.platform,
  arch: process.arch,
  currentVersion: app.getVersion(),
})

const updateState = (patch: Partial<UpdaterState>) => {
  state = { ...state, ...patch }
  if (win && !win.isDestroyed()) win.webContents.send('updater:state', state)
  return state
}

const settleCheckWaiters = () => {
  const waiters = pendingCheckResolvers
  pendingCheckResolvers = []
  waiters.forEach(resolve => resolve(state))
}

const clearScheduleTimers = () => {
  if (startupTimer) {
    clearTimeout(startupTimer)
    startupTimer = null
  }
  if (intervalTimer) {
    clearInterval(intervalTimer)
    intervalTimer = null
  }
}

const normalizeInterval = (value: unknown): UpdateInterval =>
  value === 'off' || value === '30m' || value === '1h' || value === '6h' || value === '24h'
    ? value
    : DEFAULT_SETTINGS.updateInterval

const loadSettings = (): UpdaterSettings => {
  const stored = readAppSettings().updater
  const value = stored && typeof stored === 'object' ? stored as Record<string, unknown> : {}
  return {
    autoUpdate: value.autoUpdate !== false,
    updateInterval: normalizeInterval(value.updateInterval),
  }
}

const saveSettings = () => updateAppSettings({ updater: settings })

const clearRestartTimer = () => {
  if (restartTimer) {
    clearTimeout(restartTimer)
    restartTimer = null
  }
}

const startRestartTimer = () => {
  restartTimer = setTimeout(() => {
    restartTimer = null
    installUpdate('timer')
  }, RESTART_DELAY_MS)
}

// 开启自动更新时下载完成后定时重启；关闭时等待用户手动点击“立即重启”
const scheduleRestart = () => {
  clearRestartTimer()
  if (!settings.autoUpdate) {
    updateState({ restartAt: undefined })
    log.info('Auto restart not scheduled: auto update disabled')
    return
  }
  const restartAt = Date.now() + RESTART_DELAY_MS
  updateState({ restartAt })
  log.info('Restart scheduled after update download', {
    restartAt,
    delayMs: RESTART_DELAY_MS,
    ...logContext(),
  })
  startRestartTimer()
}

// 三个平台都交给 electron-updater 安装：静默安装，装完后重新启动应用
const installUpdate = (trigger: string) => {
  if (state.phase === 'restarting') return
  clearRestartTimer()
  clearScheduleTimers()
  log.info('Installing update', {
    trigger,
    version: state.latestVersion,
    file: downloadedFile,
    ...logContext(),
  })
  updateState({ phase: 'restarting', restartAt: undefined })
  autoUpdater.quitAndInstall(true, true)
}

const handleUpdateDownloaded = (event: UpdateDownloadedEvent) => {
  clearRestartTimer()
  // 一次状态更新里带上 restartAt，避免渲染进程先看到 downloaded 再收到 restartAt 而误判为手动模式
  const restartAt = settings.autoUpdate ? Date.now() + RESTART_DELAY_MS : undefined
  updateState({
    phase: 'downloaded',
    latestVersion: event.version,
    percent: 100,
    error: undefined,
    restartAt,
  })
  log.info('Update downloaded', {
    version: event.version,
    file: downloadedFile,
    autoUpdate: settings.autoUpdate,
    restartAt,
    ...logContext(),
  })
  // 通知文案由渲染进程按当前语言发送（见 SettingsDialog.vue）
  if (restartAt) {
    log.info('Restart scheduled after update download', {
      restartAt,
      delayMs: RESTART_DELAY_MS,
      ...logContext(),
    })
    startRestartTimer()
  } else {
    log.info('Auto restart not scheduled: auto update disabled')
  }
}

// 只有开启自动更新时才自动下载；关闭时停在 available 状态，由用户点击“下载更新”触发
const startDownload = (trigger: 'auto' | 'manual'): Promise<void> => {
  if (state.phase !== 'available') {
    log.info('Update download skipped', {trigger, phase: state.phase})
    return Promise.resolve()
  }
  log.info('Update download started', {
    trigger,
    version: state.latestVersion,
    ...logContext(),
  })
  updateState({ phase: 'downloading', percent: 0, error: undefined })
  return autoUpdater.downloadUpdate()
    .then(() => {
      log.info('Update download finished', {trigger, version: state.latestVersion})
    })
    .catch(error => {
      const message = error instanceof Error ? error.message : String(error)
      log.error('downloadUpdate rejected', {trigger, message, error})
      updateState({ phase: 'error', error: message })
    })
}

const checkForUpdates = (reason: 'manual' | 'auto'): Promise<UpdaterState> => {
  log.info('Update check requested', { reason, ...logContext() })
  if (!app.isPackaged) {
    log.warn('Update check skipped: development mode')
    return Promise.resolve(updateState({
      phase: 'error',
      error: 'Update check is only available in packaged builds',
    }))
  }
  if (state.phase === 'downloaded' || state.phase === 'restarting') {
    log.info('Update check skipped: update already downloaded', { phase: state.phase })
    return Promise.resolve(state)
  }
  if (state.phase === 'checking') {
    log.info('Update check skipped: check already in progress')
    return new Promise(resolve => pendingCheckResolvers.push(resolve))
  }
  if (state.phase === 'available' || state.phase === 'downloading') {
    log.info('Update check skipped: download in progress', { phase: state.phase })
    return Promise.resolve(state)
  }

  progressLogStep = -1
  updateState({
    phase: 'checking',
    error: undefined,
    restartAt: undefined,
    latestVersion: undefined,
    percent: undefined,
  })
  const result = new Promise<UpdaterState>(resolve => pendingCheckResolvers.push(resolve))
  autoUpdater.checkForUpdates().catch(error => {
    const message = error instanceof Error ? error.message : String(error)
    log.error('checkForUpdates rejected', { reason, message, error })
    updateState({ phase: 'error', error: message })
    settleCheckWaiters()
  })
  return result
}

const scheduleAutoCheck = () => {
  clearScheduleTimers()
  if (!app.isPackaged) {
    log.info('Update check schedule skipped in development mode')
    return
  }
  // 检查间隔与“自动更新”开关无关：关闭间隔时不做定时检查，仍可手动检查
  if (settings.updateInterval === 'off') {
    log.info('Update check interval is off, schedule cleared')
    return
  }
  startupTimer = setTimeout(() => {
    startupTimer = null
    log.info('Running startup update check')
    void checkForUpdates('auto')
  }, AUTO_CHECK_STARTUP_DELAY_MS)
  intervalTimer = setInterval(() => {
    log.info('Running periodic update check')
    void checkForUpdates('auto')
  }, INTERVAL_MS[settings.updateInterval])
  log.info('Update check schedule started', {
    startupDelayMs: AUTO_CHECK_STARTUP_DELAY_MS,
    interval: settings.updateInterval,
    intervalMs: INTERVAL_MS[settings.updateInterval],
  })
}

const parseReleaseItems = (body: unknown): string[] => {
  if (typeof body !== 'string') return []
  return body
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(line => line.replace(/^[-*]\s+/, '').trim())
    .filter(Boolean)
}

const decodeHtmlEntities = (text: string): string =>
  text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

const htmlToReleaseItems = (html: string): string[] => {
  const items = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
    .map(match => decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  if (items.length) return items
  return decodeHtmlEntities(html.replace(/<\/(?:p|div|h[1-6]|li|br)[^>]*>/gi, '\n').replace(/<[^>]+>/g, ''))
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
}

const parseAtomReleases = (xml: string): UpdaterRelease[] =>
  [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .slice(0, CHANGELOG_LIMIT)
    .map(match => {
      const entry = match[1]
      const title = /<title[^>]*>([\s\S]*?)<\/title>/.exec(entry)?.[1] ?? ''
      const updated = /<updated>([^<]+)<\/updated>/.exec(entry)?.[1] ?? ''
      const rawContent = /<content[^>]*>([\s\S]*?)<\/content>/.exec(entry)?.[1] ?? ''
      const content = decodeHtmlEntities(rawContent.replace(/^<!\[CDATA\[|\]\]>$/g, '').trim())
      return {
        version: decodeHtmlEntities(title).trim().replace(/^v/i, ''),
        date: updated.slice(0, 10),
        items: htmlToReleaseItems(content),
      }
    })
    .filter(release => release.version)

const fetchText = async (url: string, accept: string): Promise<string> => {
  const response = await net.fetch(url, { headers: { Accept: accept, 'User-Agent': UPDATE_USER_AGENT } })
  if (!response.ok) throw new Error(`GET ${url} responded with ${response.status}`)
  return response.text()
}

interface GitHubRelease {
  tag_name?: unknown
  published_at?: unknown
  body?: unknown
  draft?: unknown
}

const fetchChangelog = async (force: boolean): Promise<UpdaterRelease[]> => {
  if (!force && changelogCache && Date.now() - changelogCache.at < CHANGELOG_CACHE_TTL_MS) {
    log.debug('Using cached changelog', { count: changelogCache.releases.length })
    return changelogCache.releases
  }
  if (!GITHUB || !UPDATE_API_URL) {
    log.info('Changelog skipped: no GitHub release feed for current update config', {
      provider: UPDATE_PROVIDER || null,
    })
    return changelogCache?.releases ?? []
  }
  const apiReleasesUrl = `${UPDATE_API_URL}/repos/${GITHUB.owner}/${GITHUB.repo}/releases?per_page=${CHANGELOG_LIMIT}`
  const atomFeedUrl = `${UPDATE_URL}/releases.atom`
  // GitHub API 匿名请求有 60 次/小时限流，失败时用 Atom 源兜底
  const sources: Array<[source: string, fetch: () => Promise<UpdaterRelease[]>]> = [
    ['api', async () => {
      const releases = JSON.parse(await fetchText(apiReleasesUrl, 'application/vnd.github+json')) as GitHubRelease[]
      const isPublished = (release: GitHubRelease): release is GitHubRelease & { tag_name: string } =>
        !release.draft && typeof release.tag_name === 'string'
      return releases
        .filter(isPublished)
        .map(release => ({
          version: release.tag_name.replace(/^v/i, ''),
          date: typeof release.published_at === 'string' ? release.published_at.slice(0, 10) : '',
          items: parseReleaseItems(release.body),
        }))
    }],
    ['atom', async () => parseAtomReleases(await fetchText(atomFeedUrl, 'application/atom+xml, application/xml, text/xml, */*'))],
  ]
  for (const [source, fetch] of sources) {
    try {
      const releases = await fetch()
      changelogCache = { at: Date.now(), releases }
      log.info('Changelog fetched', { source, count: releases.length, versions: releases.map(r => r.version) })
      return releases
    } catch (error) {
      log.warn('Failed to fetch changelog', { source, error: error instanceof Error ? error.message : String(error) })
    }
  }
  return changelogCache?.releases ?? []
}

const registerAutoUpdaterEvents = () => {
  autoUpdater.logger = log
  autoUpdater.autoDownload = false
  autoUpdater.autoInstallOnAppQuit = false
  autoUpdater.allowPrerelease = false
  configureUpdateFeed()

  autoUpdater.on('checking-for-update', () => {
    log.info('Checking for update', logContext())
    updateState({
      phase: 'checking',
      error: undefined,
      latestVersion: undefined,
    })
  })

  autoUpdater.on('update-available', (info: UpdateInfo) => {
    log.info('Update available', {
      version: info.version,
      releaseDate: info.releaseDate,
      ...logContext(),
    })
    updateState({
      phase: 'available',
      latestVersion: info.version,
      percent: 0,
      error: undefined,
    })
    settleCheckWaiters()
    if (settings.autoUpdate) {
      log.info('Auto download enabled, starting download', {version: info.version})
      void startDownload('auto')
    } else {
      log.info('Auto download skipped: auto update disabled', {version: info.version})
    }
  })

  autoUpdater.on('update-not-available', (info: UpdateInfo) => {
    log.info('Update not available', {
      latestVersion: info.version,
      ...logContext(),
    })
    updateState({
      phase: 'up-to-date',
      latestVersion: info.version,
      error: undefined,
    })
    settleCheckWaiters()
  })

  autoUpdater.on('download-progress', (progress: ProgressInfo) => {
    const step = Math.floor(progress.percent / 25)
    if (step !== progressLogStep) {
      progressLogStep = step
      log.info('Update download progress', {
        percent: Math.round(progress.percent),
        transferred: progress.transferred,
        total: progress.total,
        bytesPerSecond: progress.bytesPerSecond,
      })
    }
    updateState({ phase: 'downloading', percent: progress.percent })
  })

  autoUpdater.on('update-downloaded', (event: UpdateDownloadedEvent) => {
    downloadedFile = event.downloadedFile
    log.info('Update downloaded', {
      version: event.version,
      file: downloadedFile,
      ...logContext(),
    })
    handleUpdateDownloaded(event)
  })

  autoUpdater.on('error', (error: Error) => {
    const message = error?.message || String(error)
    const wasRestarting = state.phase === 'restarting'
    log.error('Updater error event', {
      message,
      phase: state.phase,
      ...logContext(),
      error,
    })
    updateState({ phase: 'error', error: message })
    settleCheckWaiters()
    // quitAndInstall 失败不抛异常，只上报 error 事件：恢复自动检查，下次发现新版本会重新下载
    if (wasRestarting) scheduleAutoCheck()
  })
}

export function registerUpdater(mainWindow?: BrowserWindow) {
  if (mainWindow) win = mainWindow
  if (updaterRegistered) return
  updaterRegistered = true

  state = createInitialState()
  settings = loadSettings()
  log.info('Updater IPC handlers registered', {
    settings,
    provider: UPDATE_PROVIDER,
    updateUrl: UPDATE_URL,
    isPackaged: app.isPackaged,
    ...logContext(),
  })

  registerAutoUpdaterEvents()

  ipcMain.handle('updater:get-state', () => {
    log.debug('Updater state read', { phase: state.phase })
    return state
  })

  ipcMain.handle('updater:check', () => checkForUpdates('manual'))

  ipcMain.handle('updater:download', () => {
    log.info('Update download requested from renderer', {phase: state.phase})
    if (state.phase === 'available') void startDownload('manual')
    return state.phase
  })

  ipcMain.handle('updater:install', () => {
    log.info('Update install requested from renderer', { phase: state.phase })
    if (state.phase === 'downloaded') installUpdate('manual')
    return state.phase
  })

  ipcMain.handle('updater:get-settings', () => {
    log.info('Updater settings read', settings)
    return settings
  })

  ipcMain.handle('updater:set-settings', (_, request: Partial<UpdaterSettings>) => {
    const next: UpdaterSettings = {
      autoUpdate: typeof request?.autoUpdate === 'boolean' ? request.autoUpdate : settings.autoUpdate,
      updateInterval: request?.updateInterval === undefined
        ? settings.updateInterval
        : normalizeInterval(request.updateInterval),
    }
    const autoUpdateChanged = next.autoUpdate !== settings.autoUpdate
    const intervalChanged = next.updateInterval !== settings.updateInterval
    settings = next
    if (autoUpdateChanged || intervalChanged) {
      saveSettings()
      log.info('Updater settings updated', { settings })
      // 已下载完成时，切换自动更新立即生效：开启则开始倒计时，关闭则改为等待手动重启
      if (state.phase === 'downloaded' && autoUpdateChanged) {
        log.info('Auto update toggled while update downloaded', { autoUpdate: settings.autoUpdate })
        scheduleRestart()
      }
      // 已发现新版本但尚未下载时，开启自动更新会立即开始下载
      if (state.phase === 'available' && autoUpdateChanged && settings.autoUpdate) {
        log.info('Auto update enabled while update available, starting download')
        void startDownload('auto')
      }
      if (intervalChanged) scheduleAutoCheck()
    } else {
      log.info('Updater settings unchanged', { settings })
    }
    return settings
  })

  ipcMain.handle('updater:get-changelog', (_, force?: boolean) => fetchChangelog(force === true))

  scheduleAutoCheck()
}