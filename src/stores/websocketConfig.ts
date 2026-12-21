import {defineStore} from 'pinia'
import {ref} from 'vue'

// WebSocket 页面的连接配置，仅这些字段需要跨启动记忆
export const useWebsocketConfigStore = defineStore(
    'websocket-config',
    () => {
        const protocol = ref('ws')
        const host = ref('127.0.0.1')
        const port = ref(9501)
        const path = ref('/')
        const heartbeatSeconds = ref(1)
        const jsonDecode = ref(true)

        return {
            protocol,
            host,
            port,
            path,
            heartbeatSeconds,
            jsonDecode
        }
    },
    {
        persist: {
            key: 'websocket-config-store',
            storage: localStorage
        }
    }
)
