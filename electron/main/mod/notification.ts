// 系统通知：创建桌面通知；携带 action 的通知被点击时把 action 回传给渲染进程
import { app, ipcMain, Notification } from 'electron'
import type { BrowserWindow } from 'electron'
import { createLogger } from '../utils/logger'
import type { NotificationShowRequest } from '../../preload/mod/notification'

const log = createLogger('notification')
const activeNotifications = new Set<Notification>()
let win: BrowserWindow | null = null
let notificationRegistered = false

function showSystemNotification(title: string, body: string, action?: string): boolean {
  if (!Notification.isSupported()) {
    log.warn('System notification is not supported', { title })
    return false
  }

  try {
    const notification = new Notification({ title, body })
    const release = () => activeNotifications.delete(notification)
    activeNotifications.add(notification)
    notification.on('show', () => log.info('System notification shown', { title }))
    notification.on('failed', (_event, error) => {
      release()
      // macOS 13+ 使用 UNNotification，未签名应用会触发 failed 且不显示通知
      log.warn('System notification failed', { title, error })
    })
    notification.on('close', release)
    notification.on('click', () => {
      release()
      log.info('System notification clicked', { title, action: action ?? null })
      // 携带 action 的通知只把点击回传给渲染进程，由渲染进程决定后续动作
      if (action && win && !win.isDestroyed()) {
        win.webContents.send('notification:action', action)
        return
      }
      if (!win || win.isDestroyed()) return
      if (process.platform === 'darwin') app.focus({ steal: true })
      if (win.isMinimized()) win.restore()
      win.show()
      win.focus()
    })
    notification.show()
    return true
  } catch (error) {
    log.error('Failed to show system notification', { title, error })
    return false
  }
}

export function registerNotification(mainWindow?: BrowserWindow) {
  if (mainWindow) win = mainWindow
  if (notificationRegistered) return
  notificationRegistered = true
  log.info('Notification IPC handlers registered')

  ipcMain.handle('notification:show', (_, request: NotificationShowRequest) => {
    const title = typeof request?.title === 'string' ? request.title : ''
    const body = typeof request?.body === 'string' ? request.body : ''
    log.info('Show system notification requested', { title, action: request?.action ?? null })
    return showSystemNotification(title, body, typeof request?.action === 'string' ? request.action : undefined)
  })
}