import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {SerialDataBits, SerialParity, SerialStopBits} from '../../electron/preload/mod/serial'

export type SerialTcpMode = 'serial' | 'tcp'
export type SerialTcpLineEnding = 'none' | 'cr' | 'lf' | 'crlf'
export type SerialTcpDisplayFormat = 'text' | 'hex' | 'both'

// 串口/TCP 页面的连接与显示配置，仅这些字段需要跨启动记忆
export const useSerialTcpConfigStore = defineStore(
    'serial-tcp-config',
    () => {
        const mode = ref<SerialTcpMode>('serial')
        const portPath = ref('')
        const baudRate = ref(9600)
        const dataBits = ref<SerialDataBits>(8)
        const parity = ref<SerialParity>('none')
        const stopBits = ref<SerialStopBits>(1)
        const flowControl = ref<'none' | 'hardware'>('none')
        const host = ref('')
        const tcpPort = ref(8160)
        const hexSend = ref(true)
        const lineEnding = ref<SerialTcpLineEnding>('none')
        const sendInterval = ref(1000)
        const displayFormat = ref<SerialTcpDisplayFormat>('hex')
        const autoScroll = ref(true)

        return {
            mode,
            portPath,
            baudRate,
            dataBits,
            parity,
            stopBits,
            flowControl,
            host,
            tcpPort,
            hexSend,
            lineEnding,
            sendInterval,
            displayFormat,
            autoScroll
        }
    },
    {
        persist: {
            key: 'serial-tcp-config-store',
            storage: localStorage
        }
    }
)
