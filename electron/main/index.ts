/// <reference types="vite-plugin-electron/electron-env" />

// 从 electron 中导入核心模块
import {app, BrowserWindow, shell} from 'electron'

// 把 import.meta.url 转成文件路径
import {fileURLToPath} from 'node:url'

// Node.js 路径工具
import path from 'node:path'

// Node.js 操作系统信息
import os from 'node:os'

// 主进程调试（Node.js inspector）
import inspector from 'node:inspector'

// 注册 mod
import {registerSerial} from './mod/serial'
import {registerTcp} from './mod/tcp'
import {registerMqtt} from './mod/mqtt'
import {registerSqlite} from './mod/sqlite'
import {registerWs} from './mod/ws'
import {registerAutoStart} from './mod/autostart'
import {registerNotification} from './mod/notification'
import {registerConfirmOnExit} from './mod/confirmOnExit'
import log, {getLogDirectory, getLogFilePath} from './utils/logger'
import {closeLoadingWindow, createLoadingWindow} from './utils/loading'

// 调试端口可用环境变量覆盖
const REMOTE_DEBUGGING_PORT = process.env.REMOTE_DEBUGGING_PORT ?? '9229'
const MAIN_INSPECT_PORT = Number(process.env.MAIN_INSPECT_PORT ?? 9230)

// build:test（--mode test）构建可调试版本；开发环境和测试构建可调试，正式包不可调试
const DEBUG_BUILD = import.meta.env.MODE === 'test'
const DEBUG_ENABLED = import.meta.env.DEV || DEBUG_BUILD

// 在 ESM 中模拟 __dirname
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// =======================
// 打包后的目录结构说明
// =======================
//
// ├─┬ dist-electron
// │ ├─┬ main
// │ │ └── index.js    > Electron 主进程入口
// │ └─┬ preload
// │   └── index.mjs   > Preload 脚本
// ├─┬ dist
// │ └── index.html    > 前端渲染页面
//

// 设置整个应用的根目录（回到项目根）
process.env.APP_ROOT = path.join(__dirname, '../..')

// 主进程产物目录
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')

// 前端页面目录
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

// Vite 开发服务器地址（dev 模式才有）
export const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL

// VITE_PUBLIC：
// 开发模式 -> public 目录
// 生产模式 -> dist 目录
export const VITE_PUBLIC = VITE_DEV_SERVER_URL
    ? path.join(process.env.APP_ROOT, 'public')
    : RENDERER_DIST

process.env.VITE_PUBLIC = VITE_PUBLIC

// 仅开发环境和测试构建开启渲染进程远程调试，正式包不开放
if (DEBUG_ENABLED) {
    app.commandLine.appendSwitch('remote-debugging-port', REMOTE_DEBUGGING_PORT)
}

log.info('Main process bootstrapped', {
    isPackaged: app.isPackaged,
    logDirectory: getLogDirectory(),
    logFile: getLogFilePath(),
})

// =======================
// Windows 7 特殊处理
// =======================

// Windows 7 的版本号是 6.1，关闭 GPU 加速防止崩溃
if (os.release().startsWith('6.1')) app.disableHardwareAcceleration()

// Windows 10+ 设置 AppUserModelId，保证通知和任务栏正常
if (process.platform === 'win32') app.setAppUserModelId(app.getName())

// =======================
// 单实例应用（防止多开）
// =======================

// 如果没有获取到单实例锁，说明已经有一个实例在运行
if (!app.requestSingleInstanceLock()) {
    app.quit()
    process.exit(0)
}

// 开发环境和测试构建自动开启主进程 inspector；默认 9229 已被渲染进程 remote-debugging-port 占用
if (DEBUG_ENABLED && !inspector.url()) {
    try {
        inspector.open(MAIN_INSPECT_PORT, '0.0.0.0', false)
    } catch (error) {
        log.warn('Failed to open main process inspector', error)
    }
}

// 主窗口引用（防止被 GC 回收）
let win: BrowserWindow | null = null

// preload 脚本路径
const preload = path.join(__dirname, '../preload/index.mjs')

// 生产环境加载的 HTML
const indexHtml = path.join(RENDERER_DIST, 'index.html')

// =======================
// 创建主窗口
// =======================
async function createWindow() {
    log.info('Creating main window')

    createLoadingWindow(VITE_PUBLIC)

    const windowIcon =
        process.platform === 'win32'
            ? 'icons/win/icon.ico'
            : 'icons/png/512x512.png'

    const window = new BrowserWindow({
        // 窗口标题
        title: 'Main window',
        // 默认窗口尺寸
        width: 1344,
        height: 756,
        // 创建时不立即显示
        show: false,
        // 默认全屏
        fullscreen: false,
        // 应用图标
        icon: path.join(VITE_PUBLIC, windowIcon),
        // Web 相关配置
        webPreferences: {
            // 预加载脚本（安全桥）
            preload,
            nodeIntegration: false,    // 不允许 Renderer 直接用 Node
            contextIsolation: true,    // 开启上下文隔离（推荐）
        },
    })

    // 移除菜单栏，避免按 Alt 键重新显示（Windows / Linux）
    window.removeMenu()

    // 打包后的应用禁止 Ctrl+R / Cmd+R 刷新（调试构建除外）
    if (app.isPackaged && !DEBUG_ENABLED) {
        window.webContents.on('before-input-event', (event, input) => {
            if (
                input.type === 'keyDown' &&
                input.key.toLowerCase() === 'r' &&
                (input.control || input.meta)
            ) {
                event.preventDefault()
            }
        })
    }

    // 隐藏状态下先最大化，页面首帧准备完成后再显示
    window.maximize()
    window.once('ready-to-show', () => {
        if (!window.isDestroyed()) window.show()
        closeLoadingWindow()
    })

    window.webContents.on(
        'did-fail-load',
        (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
            if (!isMainFrame || errorCode === -3) return
            log.error('Main window failed to load', {
                errorCode,
                errorDescription,
                validatedURL,
            })
            if (!window.isDestroyed()) window.destroy()
            closeLoadingWindow()
        }
    )

    // 渲染进程崩溃时销毁主窗口并关闭 loading，避免 loading 残留置顶
    window.webContents.on('render-process-gone', (_event, details) => {
        log.error('Renderer process gone', details)
        if (!window.isDestroyed()) window.destroy()
        closeLoadingWindow()
    })

    win = window

    // 注册 mod
    registerSerial(window)
    registerTcp(window)
    registerMqtt(window)
    registerSqlite()
    registerWs(window)
    registerAutoStart()
    registerNotification(window)
    registerConfirmOnExit(window)

    // =======================
    // 加载页面（开发 / 生产）
    // =======================

    if (VITE_DEV_SERVER_URL) {
        // 开发模式：加载 Vite dev server
        await window.loadURL(VITE_DEV_SERVER_URL)
        // 自动打开开发者工具
        window.webContents.openDevTools()
    } else {
        // 生产模式：加载本地 HTML
        await window.loadFile(indexHtml)
        if (DEBUG_BUILD) window.webContents.openDevTools()
    }

    // =======================
    // 外部链接用系统浏览器打开
    // =======================

    window.webContents.setWindowOpenHandler(({url}) => {
        // https 链接用默认浏览器打开
        if (url.startsWith('https:')) shell.openExternal(url)
        // 阻止 Electron 内部新开窗口
        return {action: 'deny'}
    })

    // 页面跳转拦截（未使用）
    // win.webContents.on('will-navigate', (event, url) => { })
}

// =======================
// Electron 生命周期
// =======================

// Electron 准备完成后创建窗口
app.whenReady()
    .then(async () => {
        log.info('Electron app is ready')
        await createWindow()
    })
    .catch(error => {
        log.error('Failed to create the main window', error)
        closeLoadingWindow()
    })

// 所有窗口关闭时触发
app.on('window-all-closed', () => {
    log.info('All windows closed')
    win = null
    // macOS：关闭窗口不退出应用
    // if (process.platform !== 'darwin') app.quit()
    app.quit()
})

// =======================
// 第二实例处理（配合单实例）
// =======================

app.on('second-instance', () => {
    log.warn('A second instance was blocked')
    if (win) {
        // 如果窗口最小化，先恢复
        if (win.isMinimized()) win.restore()
        // 聚焦窗口
        win.focus()
    }
})

// macOS：点击 Dock 图标重新激活
app.on('activate', () => {
    log.info('App activated')
    const allWindows = BrowserWindow.getAllWindows()
    if (allWindows.length) {
        allWindows[0].focus()
    } else {
        createWindow()
    }
})

// =======================
// IPC：Renderer 请求打开新窗口
// =======================

// Renderer 调用 ipcRenderer.invoke('open-win', arg)
// ipcMain.handle('open-win', (_, arg) => {
//     log.info('Opening child window', {hash: arg})
//
//     const childWindow = new BrowserWindow({
//         autoHideMenuBar: true,
//         webPreferences: {
//             // 预加载脚本（安全桥）
//             preload,
//             nodeIntegration: false,    // 允许 Renderer 直接用 Node
//             contextIsolation: true,    // 开启上下文隔离（推荐）
//         },
//     })
//     childWindow.removeMenu()
//
//     // 开发模式
//     if (VITE_DEV_SERVER_URL) {
//         childWindow.loadURL(`${VITE_DEV_SERVER_URL}#${arg}`)
//     } else {
//         // 生产模式，通过 hash 区分路由
//         childWindow.loadFile(indexHtml, {hash: arg})
//     }
// })
