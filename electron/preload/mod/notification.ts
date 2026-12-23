// 系统通知（渲染进程侧）：向界面暴露发送桌面通知和接收通知点击的接口
import { contextBridge, ipcRenderer } from 'electron'

export interface NotificationShowRequest {
  title: string
  body: string
  /** 通知被点击时原样回传给渲染进程，用于区分是哪条通知 */
  action?: string
}

export const notificationApi = {
  show: (request: NotificationShowRequest): Promise<boolean> =>
    ipcRenderer.invoke('notification:show', request),

  onAction: (callback: (action: string) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, action: string) => callback(action)
    ipcRenderer.on('notification:action', listener)
    return () => ipcRenderer.off('notification:action', listener)
  },
}

export function registerNotificationRenderer() {
  contextBridge.exposeInMainWorld('notification', notificationApi)
}