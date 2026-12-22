import {defineStore} from 'pinia'
import {ref, watch} from 'vue'
import {createLogger} from '../utils/logger'

export interface AppNotification {
    id: number
    title: string
    content: string
    timestamp: number
}

const log = createLogger('notification')
let nextId = 1

export const useNotificationStore = defineStore(
    'notification',
    () => {
        // 桌面通知开关（持久化）
        const enabled = ref(true)
        // 消息列表仅当前会话保留，不持久化
        const messages = ref<AppNotification[]>([])

        const push = (title: string, content: string) => {
            const message: AppNotification = {id: nextId++, title, content, timestamp: Date.now()}
            messages.value.unshift(message)
            // 应用在后台（窗口失焦或隐藏）且开启桌面通知时，发送系统通知
            const useSystemNotification =
                enabled.value && typeof document !== 'undefined' && (document.hidden || !document.hasFocus())
            log.info('Message pushed', {title, useSystemNotification})
            if (useSystemNotification) {
                window.notification.show({title, body: content}).catch(error => {
                    log.error('Failed to show system notification', error)
                })
            }
            return message
        }

        const clear = () => {
            log.info('Messages cleared', {count: messages.value.length})
            messages.value = []
        }

        watch(enabled, value => {
            log.info('Desktop notification setting changed', {enabled: value})
        })

        return {
            enabled,
            messages,
            push,
            clear
        }
    },
    {
        persist: {
            key: 'notification-store',
            storage: localStorage,
            pick: ['enabled']
        }
    }
)
