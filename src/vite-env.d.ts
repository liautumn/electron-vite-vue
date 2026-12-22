/// <reference types="vite/client" />

declare module '*.vue' {
    import type { DefineComponent } from 'vue'
    const component: DefineComponent<{}, {}, any>
    export default component
}

interface Window {
    ipcRenderer: typeof import('../electron/preload/mod/ipcRenderer').ipcRendererApi
    serial: typeof import('../electron/preload/mod/serial').serialApi
    tcp: typeof import('../electron/preload/mod/tcp').tcpApi
    mqtt: typeof import('../electron/preload/mod/mqtt').mqttApi
    sqlite: typeof import('../electron/preload/mod/sqlite').sqliteApi
    ws: typeof import('../electron/preload/mod/ws').wsApi
    autoStart: typeof import('../electron/preload/mod/autostart').autoStartApi
    notification: typeof import('../electron/preload/mod/notification').notificationApi
    confirmOnExit: typeof import('../electron/preload/mod/confirmOnExit').confirmOnExitApi
}
