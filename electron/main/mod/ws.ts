// WebSocket：管理 WebSocket 连接的建立、收发与关闭，消息和连接事件推给渲染进程
import {BrowserWindow, ipcMain} from 'electron'
import {createLogger} from '../utils/logger'
import type {WsConnectOptions} from '../../preload/mod/ws'

let socket: WebSocket | null = null
let win: BrowserWindow | null = null
let wsRegistered = false
const log = createLogger('ws')

const normalizeError = (error: unknown) => (error instanceof Error ? error.message : String(error))

const sendToRenderer = (channel: string, payload?: unknown) => {
  if (!win || win.isDestroyed()) return

  if (payload === undefined) {
    win.webContents.send(channel)
    return
  }

  win.webContents.send(channel, payload)
}

const toHex = (data: ArrayBuffer) => Buffer.from(data).toString('hex').toUpperCase()

// 关闭当前连接；主动断开时手动通知渲染进程，旧连接的 close 事件会被忽略。
const closeSocket = (notifyRenderer = true) => {
  const activeSocket = socket
  socket = null
  if (!activeSocket) return false

  log.info('Closing WebSocket')
  try {
    activeSocket.close(1000, '用户主动断开')
  } catch (error) {
    log.warn('Failed to close WebSocket cleanly', {error: normalizeError(error)})
  }

  if (notifyRenderer) {
    sendToRenderer('ws:close', {code: 1000, reason: '用户主动断开', wasClean: true})
  }

  return true
}

const bindSocketEvents = (target: WebSocket, url: string) => {
  target.addEventListener('open', () => {
    if (socket !== target) {
      // 已被新连接替换的旧连接在打开后立即关闭。
      target.close()
      return
    }

    log.info('WebSocket connected', {url})
    sendToRenderer('ws:open')
  })

  target.addEventListener('message', (event: MessageEvent) => {
    if (socket !== target) return

    const payload = event.data
    if (typeof payload === 'string') {
      sendToRenderer('ws:message', {
        data: payload,
        binary: false,
        timestamp: new Date().toISOString(),
      })
      return
    }

    if (payload instanceof ArrayBuffer) {
      sendToRenderer('ws:message', {
        data: toHex(payload),
        binary: true,
        timestamp: new Date().toISOString(),
      })
      return
    }

    log.warn('Unsupported WebSocket payload type', {url, type: typeof payload})
  })

  target.addEventListener('close', (event: CloseEvent) => {
    if (socket !== target) return

    socket = null
    log.info('WebSocket closed', {url, code: event.code, reason: event.reason, wasClean: event.wasClean})
    sendToRenderer('ws:close', {
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean,
    })
  })

  target.addEventListener('error', (event: Event) => {
    if (socket !== target) return

    const errorEvent = event as ErrorEvent
    const message = errorEvent.message || errorEvent.error?.message || 'WebSocket 连接发生错误'
    log.error('WebSocket error', {url, message})
    sendToRenderer('ws:error', {message})
  })
}

export function registerWs(mainWindow: BrowserWindow) {
  win = mainWindow

  if (wsRegistered) return
  wsRegistered = true
  log.info('WebSocket IPC handlers registered')

  ipcMain.handle('ws:connect', (_, options: WsConnectOptions) => {
    const url = options?.url?.trim()
    if (!url) throw new Error('WebSocket 地址不能为空')
    if (!/^wss?:\/\//i.test(url)) throw new Error('WebSocket 地址必须以 ws:// 或 wss:// 开头')

    log.info('Connecting WebSocket', {url})
    closeSocket(false)

    let nextSocket: WebSocket
    try {
      nextSocket = new WebSocket(url)
    } catch (error) {
      log.error('Failed to create WebSocket', {url, error: normalizeError(error)})
      throw new Error(`创建 WebSocket 失败: ${normalizeError(error)}`)
    }

    nextSocket.binaryType = 'arraybuffer'
    socket = nextSocket
    bindSocketEvents(nextSocket, url)

    return true
  })

  ipcMain.handle('ws:disconnect', () => closeSocket())

  ipcMain.handle('ws:send', (_, data: string) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) throw new Error('WebSocket 未连接')

    const payload = typeof data === 'string' ? data : String(data ?? '')
    log.debug('Sending WebSocket message', {size: payload.length})
    socket.send(payload)
    return true
  })
}