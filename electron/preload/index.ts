import {registerIpcRenderer} from "./mod/ipcRenderer";
import {registerTcpRenderer} from './mod/tcp'
import {registerSerialRenderer} from './mod/serial'
import {registerMqttRenderer} from './mod/mqtt'
import {registerSqliteRenderer} from './mod/sqlite'
import {registerWsRenderer} from './mod/ws'

// 注册 mod
registerIpcRenderer()
registerTcpRenderer()
registerSerialRenderer()
registerMqttRenderer()
registerSqliteRenderer()
registerWsRenderer()
