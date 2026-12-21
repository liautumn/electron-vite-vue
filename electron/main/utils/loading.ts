import {app, BrowserWindow, ipcMain, nativeTheme, screen} from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {createLogger} from './logger'

const log = createLogger('loading')

let loading: BrowserWindow | null = null

type ThemePreference = 'light' | 'dark' | 'system'
type ResolvedTheme = 'light' | 'dark'

const themeFile = () => path.join(app.getPath('userData'), 'theme.json')

const isThemePreference = (value: unknown): value is ThemePreference =>
    value === 'light' || value === 'dark' || value === 'system'

const resolveTheme = (preference: ThemePreference): ResolvedTheme =>
    preference === 'light' || preference === 'dark'
        ? preference
        : nativeTheme.shouldUseDarkColors ? 'dark' : 'light'

// 读取应用内保存的主题偏好，未设置时按 system 处理
const readThemePreference = (): ThemePreference => {
    try {
        const stored = fs.readFileSync(themeFile(), 'utf8')
        if (isThemePreference(stored)) return stored
    } catch {
        // 首次启动或文件损坏时按 system 处理
    }
    return 'system'
}

const applyLoadingTheme = (theme: ResolvedTheme) => {
    if (!loading || loading.isDestroyed()) return
    loading.setBackgroundColor(theme === 'dark' ? '#000000' : '#ffffff')
    void loading.webContents
        .executeJavaScript(`window.setLoadingTheme?.('${theme}')`)
        .catch(error => log.warn('Failed to apply loading theme', error))
}

// 渲染进程上报主题偏好：持久化给下次启动，并实时更新当前 loading 页
ipcMain.on('app:theme', (_event, preference: unknown) => {
    if (!isThemePreference(preference)) return
    try {
        fs.writeFileSync(themeFile(), preference)
    } catch (error) {
        log.warn('Failed to save theme preference', error)
    }
    applyLoadingTheme(resolveTheme(preference))
})

// 创建全屏加载画面，主窗口就绪后由 closeLoadingWindow 关闭
export const createLoadingWindow = (publicDir: string) => {
    if (loading && !loading.isDestroyed()) return loading

    const theme = resolveTheme(readThemePreference())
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
