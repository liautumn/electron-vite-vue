import { app, ipcMain } from 'electron'
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createLogger } from '../utils/logger'
import type { AutoStartSetEnabledRequest } from '../../preload/mod/autostart'

const log = createLogger('autostart')
let autostartRegistered = false

const LINUX_AUTOSTART_FILENAME = 'autumn-electron.desktop'

const resolveLinuxAutostartPath = () => {
  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config')
  return path.join(configHome, 'autostart', LINUX_AUTOSTART_FILENAME)
}

// 开发模式下 execPath 是 Electron 可执行文件，需要附带应用目录作为启动参数
const getLaunchArgs = () => (app.isPackaged ? [] : [app.getAppPath()])

// Desktop Entry 规范：Exec 中的参数用双引号包裹，并转义保留字符
const quoteDesktopExecArg = (arg: string) =>
  `"${arg.replace(/%/g, '%%').replace(/(["`$\\])/g, '\\$1')}"`

const isAutoStartEnabled = () => {
  if (process.platform === 'linux') {
    return existsSync(resolveLinuxAutostartPath())
  }

  const settings = app.getLoginItemSettings(
    process.platform === 'win32'
      ? { path: process.execPath, args: getLaunchArgs() }
      : undefined
  )
  return settings.openAtLogin
}

const setAutoStart = (enabled: boolean) => {
  try {
    if (process.platform === 'linux') {
      const desktopPath = resolveLinuxAutostartPath()
      if (enabled) {
        mkdirSync(path.dirname(desktopPath), { recursive: true })
        const exec = [process.execPath, ...getLaunchArgs()].map(quoteDesktopExecArg).join(' ')
        writeFileSync(
          desktopPath,
          [
            '[Desktop Entry]',
            'Type=Application',
            `Name=${app.getName()}`,
            `Exec=${exec}`,
            'Terminal=false',
            'X-GNOME-Autostart-enabled=true',
            '',
          ].join('\n')
        )
      } else {
        rmSync(desktopPath, { force: true })
      }
    } else {
      app.setLoginItemSettings(
        process.platform === 'win32'
          ? { openAtLogin: enabled, path: process.execPath, args: getLaunchArgs() }
          : { openAtLogin: enabled }
      )
    }
    log.info('Auto start updated', { enabled, platform: process.platform })
  } catch (error) {
    log.error('Failed to update auto start', { enabled, platform: process.platform, error })
  }
  return isAutoStartEnabled()
}

export function registerAutoStart() {
  if (autostartRegistered) return
  autostartRegistered = true
  log.info('Auto start IPC handlers registered')

  ipcMain.handle('autostart:is-enabled', () => {
    const enabled = isAutoStartEnabled()
    log.info('Auto start state read', {enabled})
    return enabled
  })

  ipcMain.handle('autostart:set-enabled', (_, request: AutoStartSetEnabledRequest) => {
    const enabled = request?.enabled === true
    return setAutoStart(enabled)
  })
}
