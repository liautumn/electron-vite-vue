import {registerIpcRenderer} from "./mod/ipcRenderer";
import {registerTcpRenderer} from './mod/tcp'
import {registerSerialRenderer} from './mod/serial'
import {registerMqttRenderer} from './mod/mqtt'
import {registerSqliteRenderer} from './mod/sqlite'
import {registerWsRenderer} from './mod/ws'
import {registerAutoStartRenderer} from './mod/autostart'
import {registerNotificationRenderer} from './mod/notification'
import {registerConfirmOnExitRenderer} from './mod/confirmOnExit'

// 注册 mod
registerIpcRenderer()
registerTcpRenderer()
registerSerialRenderer()
registerMqttRenderer()
registerSqliteRenderer()
registerWsRenderer()
registerAutoStartRenderer()
registerNotificationRenderer()
registerConfirmOnExitRenderer()
