import { app, dialog, ipcMain } from 'electron'
import type { BrowserWindow } from 'electron'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createLogger } from '../utils/logger'
import type { ConfirmOnExitSetEnabledRequest } from '../../preload/mod/confirmOnExit'

const log = createLogger('confirm-on-exit')
let confirmOnExitRegistered = false
let confirmOnExit = true
let allowClose = false
let prompting = false

const resolveSettingsFile = () => path.join(app.getPath('userData'), 'app-settings.json')

const loadConfirmOnExit = () => {
  try {
    const file = resolveSettingsFile()
    if (!existsSync(file)) return true
    const data = JSON.parse(readFileSync(file, 'utf8')) as { confirmOnExit?: unknown }
    return data.confirmOnExit !== false
  } catch (error) {
    log.warn('Failed to read app settings, using default', error)
    return true
  }
}

const saveConfirmOnExit = () => {
  try {
    const file = resolveSettingsFile()
    let data: Record<string, unknown> = {}
    try {
      if (existsSync(file)) data = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
    } catch {
      data = {}
    }
    data.confirmOnExit = confirmOnExit
    writeFileSync(file, JSON.stringify(data, null, 2))
  } catch (error) {
    log.error('Failed to save app settings', error)
  }
}

// 窗口关闭前弹窗确认，用户确认后允许关闭
const handleWindowClose = (window: BrowserWindow, event: Electron.Event) => {
  if (allowClose || !confirmOnExit) return
  event.preventDefault()
  if (prompting) return
  prompting = true
  log.info('Prompting exit confirmation')

  dialog
    .showMessageBox(window, {
      type: 'question',
      title: '退出确认',
      message: '确定要退出应用吗？',
      buttons: ['退出', '取消'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    })
    .then(({ response }) => {
      prompting = false
      const confirmed = response === 0
      log.info('Exit confirmation result', { confirmed })
      if (confirmed && !window.isDestroyed()) {
        allowClose = true
        window.close()
      }
    })
    .catch(error => {
      prompting = false
      log.error('Exit confirmation failed', error)
    })
}

export function registerConfirmOnExit(mainWindow?: BrowserWindow) {
  if (mainWindow) {
    mainWindow.on('close', event => handleWindowClose(mainWindow, event))
  }
  if (confirmOnExitRegistered) return
  confirmOnExitRegistered = true
  confirmOnExit = loadConfirmOnExit()
  log.info('Confirm on exit IPC handlers registered', { enabled: confirmOnExit })

  ipcMain.handle('confirm-on-exit:is-enabled', () => {
    log.info('Confirm on exit state read', { enabled: confirmOnExit })
    return confirmOnExit
  })

  ipcMain.handle('confirm-on-exit:set-enabled', (_, request: ConfirmOnExitSetEnabledRequest) => {
    confirmOnExit = request?.enabled !== false
    saveConfirmOnExit()
    log.info('Confirm on exit updated', { enabled: confirmOnExit })
    return confirmOnExit
  })
}
