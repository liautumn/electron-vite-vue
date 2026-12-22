import {app, BrowserWindow, ipcMain, nativeTheme, screen} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {createLogger} from './logger'

const log = createLogger('loading')

let loading: BrowserWindow | null = null

type Theme = 'light' | 'dark'

const themeFile = () => path.join(app.getPath('userData'), 'theme.json')

// 主题偏好（light/dark/system）解析为实际深浅；未设置或 system 时跟随系统
const resolveTheme = (preference?: string): Theme =>
    preference === 'light' || preference === 'dark'
        ? preference
        : nativeTheme.shouldUseDarkColors ? 'dark' : 'light'

const readStoredTheme = (): Theme => {
    try {
        return resolveTheme(fs.readFileSync(themeFile(), 'utf8').trim())
    } catch {
        // 首次启动或文件损坏时跟随系统
        return resolveTheme()
    }
}

// 渲染进程上报主题偏好：持久化给下次启动，并实时更新当前加载页
ipcMain.on('app:theme', (_event, preference: unknown) => {
    if (preference !== 'light' && preference !== 'dark' && preference !== 'system') return
    try {
        fs.writeFileSync(themeFile(), preference)
        log.info('Theme preference saved', {preference})
    } catch (error) {
        log.warn('Failed to save theme preference', error)
    }
    if (!loading || loading.isDestroyed()) return
    void loading.webContents
        .executeJavaScript(`window.setLoadingTheme?.('${resolveTheme(preference)}')`)
        .catch(error => log.warn('Failed to apply loading theme', error))
})

// 创建全屏加载画面，主窗口就绪后由 closeLoadingWindow 关闭
export const createLoadingWindow = (publicDir: string) => {
    if (loading && !loading.isDestroyed()) return

    const theme = readStoredTheme()
    log.info('Loading window created', {theme})
    const {workArea} = screen.getPrimaryDisplay()

    const loadingWindow = new BrowserWindow({
        x: workArea.x,
        y: workArea.y,
        width: workArea.width,
        height: workArea.height,
        frame: false,
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        skipTaskbar: true,
        alwaysOnTop: true,
        backgroundColor: theme === 'dark' ? '#000000' : '#ffffff',
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
        },
    })

    // 加载失败只记日志，不阻塞主窗口启动
    loadingWindow
        .loadFile(path.join(publicDir, 'loading.html'), {query: {theme}})
        .catch(error => {
            log.warn('Failed to load loading page', error)
        })

    loading = loadingWindow
}

export const closeLoadingWindow = () => {
    if (loading && !loading.isDestroyed()) {
        loading.close()
        log.info('Loading window closed')
    }
    loading = null
}
