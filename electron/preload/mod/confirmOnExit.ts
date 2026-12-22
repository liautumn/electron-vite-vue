import { contextBridge, ipcRenderer } from 'electron'

export interface ConfirmOnExitSetEnabledRequest {
  enabled: boolean
}

export const confirmOnExitApi = {
  isEnabled: (): Promise<boolean> => ipcRenderer.invoke('confirm-on-exit:is-enabled'),

  setEnabled: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke('confirm-on-exit:set-enabled', {enabled} satisfies ConfirmOnExitSetEnabledRequest),
}

export function registerConfirmOnExitRenderer() {
  contextBridge.exposeInMainWorld('confirmOnExit', confirmOnExitApi)
}
