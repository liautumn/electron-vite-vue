import { contextBridge, ipcRenderer } from 'electron'

export interface NotificationShowRequest {
  title: string
  body: string
}

export const notificationApi = {
  show: (request: NotificationShowRequest): Promise<boolean> =>
    ipcRenderer.invoke('notification:show', request),
}

export function registerNotificationRenderer() {
  contextBridge.exposeInMainWorld('notification', notificationApi)
}
