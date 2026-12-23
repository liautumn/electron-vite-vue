// 应用设置存储：读写 userData 下的 app-settings.json，供各功能模块保存用户设置
import {app} from 'electron'
import {existsSync, readFileSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {createLogger} from './logger'

const log = createLogger('app-settings')

const resolveSettingsFile = () => path.join(app.getPath('userData'), 'app-settings.json')

export const readAppSettings = (): Record<string, unknown> => {
  try {
    const file = resolveSettingsFile()
    if (!existsSync(file)) return {}
    const data = JSON.parse(readFileSync(file, 'utf8'))
    return data && typeof data === 'object' && !Array.isArray(data)
      ? data as Record<string, unknown>
      : {}
  } catch (error) {
    log.warn('Failed to read app settings, using defaults', error)
    return {}
  }
}

export const updateAppSettings = (patch: Record<string, unknown>) => {
  try {
    const file = resolveSettingsFile()
    const data = {...readAppSettings(), ...patch}
    writeFileSync(file, JSON.stringify(data, null, 2))
  } catch (error) {
    log.error('Failed to save app settings', error)
  }
}