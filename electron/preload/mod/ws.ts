// WebSocket（渲染进程侧）：定义连接参数和事件类型，并向界面暴露 WebSocket 接口和事件订阅
import { contextBridge, ipcRenderer } from 'electron'

export interface WsConnectOptions {
  url: string
}

export interface WsMessageEvent {
  data: string
  binary: boolean
  timestamp: string
}

export interface WsCloseEvent {
  code: number
  reason: string
  wasClean: boolean
}

export interface WsErrorEvent {
  message: string
}

export const wsApi = {
  connect: (options: WsConnectOptions): Promise<boolean> => ipcRenderer.invoke('ws:connect', options),

  disconnect: (): Promise<boolean> => ipcRenderer.invoke('ws:disconnect'),

  send: (data: string): Promise<boolean> => ipcRenderer.invoke('ws:send', data),

  onOpen: (cb: () => void): (() => void) => {
    const handler = () => cb()
    ipcRenderer.on('ws:open', handler)
    return () => ipcRenderer.off('ws:open', handler)
  },

  onMessage: (cb: (payload: WsMessageEvent) => void): (() => void) => {
    const handler = (_event: unknown, payload: WsMessageEvent) => cb(payload)
    ipcRenderer.on('ws:message', handler)
    return () => ipcRenderer.off('ws:message', handler)
  },

  onClose: (cb: (payload: WsCloseEvent) => void): (() => void) => {
    const handler = (_event: unknown, payload: WsCloseEvent) => cb(payload)
    ipcRenderer.on('ws:close', handler)
    return () => ipcRenderer.off('ws:close', handler)
  },

  onError: (cb: (payload: WsErrorEvent) => void): (() => void) => {
    const handler = (_event: unknown, payload: WsErrorEvent) => cb(payload)
    ipcRenderer.on('ws:error', handler)
    return () => ipcRenderer.off('ws:error', handler)
  },
}

export function registerWsRenderer() {
  contextBridge.exposeInMainWorld('ws', wsApi)
}