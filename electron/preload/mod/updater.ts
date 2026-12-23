// 自动更新（渲染进程侧）：定义更新状态和设置的类型，并向界面暴露更新接口和状态订阅
import { contextBridge, ipcRenderer } from 'electron'

export type UpdateInterval = '30m' | '1h' | '6h' | '24h'

export type UpdaterPhase =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error'
  | 'restarting'

export interface UpdaterSettings {
  autoUpdate: boolean
  updateInterval: UpdateInterval
}

export interface UpdaterState {
  phase: UpdaterPhase
  platform: string
  arch: string
  latestVersion?: string
  percent?: number
  error?: string
  /** 自动重启的时间戳；点击通知可立即重启 */
  restartAt?: number
}

export interface UpdaterRelease {
  version: string
  date: string
  items: string[]
}

export const updaterApi = {
  getState: (): Promise<UpdaterState> => ipcRenderer.invoke('updater:get-state'),

  check: (): Promise<UpdaterState> => ipcRenderer.invoke('updater:check'),

  // 仅在更新已下载完成时生效（点击更新通知立即重启）
  install: (): Promise<void> => ipcRenderer.invoke('updater:install'),

  getSettings: (): Promise<UpdaterSettings> => ipcRenderer.invoke('updater:get-settings'),

  setSettings: (settings: UpdaterSettings): Promise<UpdaterSettings> =>
    ipcRenderer.invoke('updater:set-settings', settings),

  getChangelog: (force = false): Promise<UpdaterRelease[]> =>
    ipcRenderer.invoke('updater:get-changelog', force),

  onState: (callback: (state: UpdaterState) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdaterState) => callback(state)
    ipcRenderer.on('updater:state', listener)
    return () => ipcRenderer.off('updater:state', listener)
  },
}

export function registerUpdaterRenderer() {
  contextBridge.exposeInMainWorld('updater', updaterApi)
}