import { contextBridge, ipcRenderer } from 'electron'

export type AutoStartSetEnabledRequest = {
  enabled: boolean
}

export const autoStartApi = {
  isEnabled: (): Promise<boolean> => ipcRenderer.invoke('autostart:is-enabled'),

  setEnabled: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke('autostart:set-enabled', {enabled} satisfies AutoStartSetEnabledRequest),
}

export function registerAutoStartRenderer() {
  contextBridge.exposeInMainWorld('autoStart', autoStartApi)
}
