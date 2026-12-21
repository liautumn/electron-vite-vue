import {app, BrowserWindow, ipcMain, nativeTheme, screen} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {createLogger} from './logger'

const log = createLogger('loading')

let loading: BrowserWindow | null = null

type ThemePreference = 'light' | 'dark' | 'system'

const themeFile = () => path.join(app.getPath('userData'), 'theme.json')

const isThemePreference = (value: unknown): value is ThemePreference =>
    value === 'light' || value === 'dark' || value === 'system'

// 启动时读取应用内主题偏好并应用到 nativeTheme，loading 页的 prefers-color-scheme 随之生效
const loadTheme = () => {
    let preference: ThemePreference = 'system'
    try {
        const stored = fs.readFileSync(themeFile(), 'utf8')
        if (isThemePreference(stored)) preference = stored
    } catch {
        // 首次启动或文件损坏时按 system 处理
    }
    nativeTheme.themeSource = preference
}

// 渲染进程上报主题偏好：同步 nativeTheme 并持久化给下次启动
ipcMain.on('app:theme', (_event, preference: unknown) => {
    if (!isThemePreference(preference)) return
    nativeTheme.themeSource = preference
    try {
        fs.writeFileSync(themeFile(), preference)
    } catch (error) {
        log.warn('Failed to save theme preference', error)
    }
})

// 创建全屏加载画面，主窗口就绪后由 closeLoadingWindow 关闭
export const createLoadingWindow = (publicDir: string) => {
    if (loading && !loading.isDestroyed()) return loading

    loadTheme()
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
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#000000' : '#ffffff',
        webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
        },
    })

    // 加载失败只记日志，不阻塞主窗口启动
    loadingWindow.loadFile(path.join(publicDir, 'loading.html')).catch(error => {
        log.warn('Failed to load loading page', error)
    })

    loadingWindow.once('closed', () => {
        if (loading === loadingWindow) loading = null
    })

    loading = loadingWindow
    return loadingWindow
}

export const closeLoadingWindow = () => {
    if (loading && !loading.isDestroyed()) loading.close()
    loading = null
}
