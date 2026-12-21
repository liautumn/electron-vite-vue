import {defineStore} from 'pinia'
import {ref} from 'vue'
import type {MqttQoS} from '../../electron/preload/mod/mqtt'

const createClientId = () => `electron_vite_vue_${Math.random().toString(16).slice(2, 10)}`

// MQTT 页面的连接、订阅与发布配置，仅这些字段需要跨启动记忆
export const useMqttConfigStore = defineStore(
    'mqtt-config',
    () => {
        const brokerUrl = ref('mqtt://127.0.0.1:1883')
        const clientId = ref(createClientId())
        const username = ref('')
        const password = ref('')
        const cleanSession = ref(true)
        const reconnectPeriod = ref(1000)
        const subscribeTopic = ref('test_topic')
        const subscribeQos = ref<MqttQoS>(0)
        const publishTopic = ref('test_topic')
        const publishQos = ref<MqttQoS>(0)
        const retain = ref(false)

        return {
            brokerUrl,
            clientId,
            username,
            password,
            cleanSession,
            reconnectPeriod,
            subscribeTopic,
            subscribeQos,
            publishTopic,
            publishQos,
            retain
        }
    },
    {
        persist: {
            key: 'mqtt-config-store',
            storage: localStorage
        }
    }
)
