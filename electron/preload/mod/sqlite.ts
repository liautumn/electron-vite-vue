// 数据库（渲染进程侧）：定义 SQL 执行的请求和结果类型，并向界面暴露执行接口
import { contextBridge, ipcRenderer } from 'electron'

export type SqliteBindValue = string | number | boolean | null | Uint8Array

export interface SqliteExecuteRequest {
  sql: string
  params?: SqliteBindValue[]
}

export type SqliteRow = Record<string, unknown>

export interface SqliteExecuteResult<T = SqliteRow> {
  rows: T[]
  changes: number
  lastInsertRowid: number | string | null
}

export const sqliteApi = {
  execute: <T = SqliteRow>(request: SqliteExecuteRequest): Promise<SqliteExecuteResult<T>> =>
    ipcRenderer.invoke('sqlite:execute', request),
}

export function registerSqliteRenderer() {
  contextBridge.exposeInMainWorld('sqlite', sqliteApi)
}