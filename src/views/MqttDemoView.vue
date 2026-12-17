<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue'
import type { IpcRendererEvent } from 'electron'
import type {MqttMessageEvent, MqttQoS, MqttSubscriptionGrant} from '../../electron/preload/mod/mqtt'
import {
    GlassBadge,
    GlassButton,
    GlassCard,
    GlassCheckbox,
    GlassInput,
    GlassSelect,
} from '@thegw/liquidglass-vue'
import { badgeWidth } from '../utils/badge'

defineOptions({name: 'mqtt-demo'})

type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'offline'

type ChatMessage = {
    id: number
    direction: 'send' | 'receive'
    timestamp: string
    topic: string
    payload: string
    qos: number
    retain: boolean
}

const qosOptions = [
    {label: 'QoS 0', value: '0'},
    {label: 'QoS 1', value: '1'},
    {label: 'QoS 2', value: '2'},
]

const createClientId = () => `electron_vite_vue_${Math.random().toString(16).slice(2, 10)}`

const clientId = ref(createClientId())
const brokerUrl = ref('mqtt://127.0.0.1:1883')
const username = ref('')
const password = ref('')
const cleanSession = ref(true)
const reconnectPeriod = ref('1000')

const subscribeTopic = ref('test_topic')
const subscribeQos = ref<MqttQoS>(0)
const publishTopic = ref('test_topic')
const publishQos = ref<MqttQoS>(0)
const publishPayload = ref('Hello from electron-vite-vue')
const retain = ref(false)

const connectionState = ref<ConnectionState>('disconnected')
const log = ref('')
const chatMessages = ref<ChatMessage[]>([])
const chatBox = ref<HTMLElement | null>(null)
let chatId = 0

const isConnected = computed(() => connectionState.value === 'connected')

const statusLabel = computed(() => {
    if (connectionState.value === 'connecting') return '连接中'
    if (connectionState.value === 'connected') return '已连接'
    if (connectionState.value === 'reconnecting') return '重连中'
    if (connectionState.value === 'offline') return '离线'
    return '未连接'
})

const statusColor = computed(() => {
    if (connectionState.value === 'connected') return 'success'
    if (connectionState.value === 'connecting') return 'primary'
    if (connectionState.value === 'reconnecting') return 'warning'
    if (connectionState.value === 'offline') return 'warning'
    return 'danger'
})

const appendChat = (message: Omit<ChatMessage, 'id'>) => {
    chatMessages.value.push({id: ++chatId, ...message})
    if (chatMessages.value.length > 20) chatMessages.value.splice(0, chatMessages.value.length - 20)
    void nextTick(() => {
        chatBox.value?.scrollTo({top: chatBox.value.scrollHeight})
    })
}

const formatTime = (iso: string) => {
    const date = new Date(iso)
    const pad = (value: number, length = 2) => String(value).padStart(length, '0')
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}

const appendLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString('zh-CN', {hour12: false})
    log.value += `[${timestamp}] ${message}\n`
}

const normalizeError = (error: unknown) => {
    if (error instanceof Error) return error.message
    return String(error)
}

const connect = async () => {
    const url = brokerUrl.value.trim()
    if (!url) {
        appendLog('请填写 Broker URL')
        return
    }

    const reconnect = Number(reconnectPeriod.value)
    connectionState.value = 'connecting'
    appendLog(`开始连接 Broker: ${url}`)

    try {
        await window.mqtt.connect({
            url,
            clientId: clientId.value.trim(),
            username: username.value.trim() || undefined,
            password: password.value || undefined,
            clean: cleanSession.value,
            reconnectPeriod: Number.isFinite(reconnect) ? Math.max(0, reconnect) : 0,
        })
    } catch (error) {
        connectionState.value = 'disconnected'
        appendLog(`连接请求失败: ${normalizeError(error)}`)
    }
}

const disconnect = async () => {
    try {
        await window.mqtt.disconnect()
        connectionState.value = 'disconnected'
        appendLog('已发送断开请求')
    } catch (error) {
        appendLog(`断开失败: ${normalizeError(error)}`)
    }
}

const subscribe = async () => {
    const topic = subscribeTopic.value.trim()
    if (!topic) {
        appendLog('请填写订阅 Topic')
        return
    }

    try {
        const granted = await window.mqtt.subscribe({
            topic,
            qos: subscribeQos.value,
        }) as MqttSubscriptionGrant[]
        const summary = granted.length
            ? granted.map((item) => `${item.topic} (QoS ${item.qos})`).join(', ')
            : `${topic} (QoS ${subscribeQos.value})`
        appendLog(`订阅成功: ${summary}`)
    } catch (error) {
        appendLog(`订阅失败: ${normalizeError(error)}`)
    }
}

const unsubscribe = async () => {
    const topic = subscribeTopic.value.trim()
    if (!topic) {
        appendLog('请填写取消订阅 Topic')
        return
    }

    try {
        await window.mqtt.unsubscribe(topic)
        appendLog(`取消订阅成功: ${topic}`)
    } catch (error) {
        appendLog(`取消订阅失败: ${normalizeError(error)}`)
    }
}

const publish = async () => {
    const topic = publishTopic.value.trim()
    if (!topic) {
        appendLog('请填写发布 Topic')
        return
    }

    const payload = publishPayload.value
    try {
        await window.mqtt.publish({
            topic,
            payload,
            qos: publishQos.value,
            retain: retain.value,
        })
        appendChat({
            direction: 'send',
            timestamp: new Date().toISOString(),
            topic,
            payload,
            qos: publishQos.value,
            retain: retain.value,
        })
        appendLog(`发布成功: ${topic} -> ${payload || '(empty)'}`)
    } catch (error) {
        appendLog(`发布失败: ${normalizeError(error)}`)
    }
}

const clearLog = () => {
    log.value = ''
}

const clearMessages = () => {
    chatMessages.value = []
}

const disposers: Array<() => void> = []

onMounted(() => {
    appendLog('MQTT Demo 已就绪。')

    disposers.push(
        window.mqtt.onConnect(() => {
            connectionState.value = 'connected'
            appendLog('MQTT 已连接')
        }),
        window.mqtt.onReconnect(() => {
            connectionState.value = 'reconnecting'
            appendLog('MQTT 重连中')
        }),
        window.mqtt.onOffline(() => {
            connectionState.value = 'offline'
            appendLog('MQTT 已离线')
        }),
        window.mqtt.onClose(() => {
            connectionState.value = 'disconnected'
            appendLog('MQTT 连接已关闭')
        }),
        window.mqtt.onError((_event: IpcRendererEvent, message: string) => {
            appendLog(`MQTT 错误: ${message}`)
        }),
        window.mqtt.onMessage((_event: IpcRendererEvent, message: MqttMessageEvent) => {
            appendChat({
                direction: 'receive',
                timestamp: message.timestamp,
                topic: message.topic,
                payload: message.payloadText,
                qos: message.qos,
                retain: message.retain,
            })
            appendLog(`收到消息: ${message.topic} -> ${message.payloadText || '(empty)'}`)
        })
    )
})

onUnmounted(() => {
    disposers.forEach(dispose => dispose())
    void window.mqtt.disconnect().catch(() => undefined)
})
</script>

<template>
  <div class="workspace-page">
    <div class="panel-grid">
      <GlassCard class="workspace-section">
        <div class="panel-card__header">
          <div class="panel-title">Broker 配置</div>
        </div>
        <div class="panel-divider" />
        <form class="panel-stack" @submit.prevent="connect">
          <GlassInput v-model="brokerUrl" label="Broker URL" placeholder="mqtt://127.0.0.1:1883" class="w-full" />

          <div class="field-grid field-grid--wide">
            <GlassInput v-model="clientId" label="Client ID" placeholder="客户端 ID" class="w-full" />
            <GlassInput v-model="reconnectPeriod" label="重连间隔 (ms)" placeholder="1000" class="w-full" />
          </div>

          <div class="field-grid">
            <GlassInput v-model="username" label="用户名" placeholder="可选" class="w-full" />
            <GlassInput v-model="password" type="password" label="密码" placeholder="可选" class="w-full" />
          </div>

          <div class="actions-row">
            <div class="status-row">
              <GlassCheckbox v-model="cleanSession" label="Clean Session" />
              <GlassBadge
                class="status-badge"
                :class="`status-badge--${statusColor}`"
                :text="statusLabel"
                :style="{ width: badgeWidth(statusLabel) }"
                :speed="0"
              />
            </div>
            <div class="action-buttons">
              <GlassButton type="submit" material="tinted" class="btn-primary">连接</GlassButton>
              <GlassButton material="tinted" class="btn-danger" @click="disconnect">断开</GlassButton>
            </div>
          </div>
        </form>
      </GlassCard>

      <GlassCard class="workspace-section">
        <div class="panel-card__header panel-title-row">
          <div class="panel-title">运行日志</div>
          <GlassButton size="sm" @click="clearLog">清空日志</GlassButton>
        </div>
        <div class="panel-divider" />
        <div class="panel-fill">
          <div class="output-box output-box--fill">
            <pre class="output-content">{{ log || '连接、订阅、发布、接收日志' }}</pre>
          </div>
        </div>
      </GlassCard>

      <GlassCard class="workspace-section">
        <div class="panel-card__header">
          <div class="panel-title">订阅</div>
        </div>
        <div class="panel-divider" />
        <div class="panel-stack panel-stack--fill">
          <GlassInput v-model="subscribeTopic" label="Topic" placeholder="订阅 Topic" class="w-full" />
          <div class="qos-select">
            <GlassSelect
              label="QoS"
              :options="qosOptions"
              :model-value="String(subscribeQos)"
              @update:model-value="subscribeQos = Number($event ?? 0) as MqttQoS"
            />
          </div>

          <div class="action-buttons">
            <GlassButton material="tinted" class="btn-primary" :disabled="!isConnected" @click="subscribe">订阅</GlassButton>
            <GlassButton :disabled="!isConnected" @click="unsubscribe">取消订阅</GlassButton>
          </div>

          <div class="panel-fill">
            <div class="output-header">
              <span class="output-title">消息记录</span>
              <div class="action-buttons">
                <GlassButton size="sm" @click="clearMessages">清空消息</GlassButton>
              </div>
            </div>
            <div ref="chatBox" class="output-box output-box--fill output-box--records chat-box">
              <div v-if="!chatMessages.length" class="chat-empty">暂无消息</div>
              <div
                v-for="item in chatMessages"
                :key="item.id"
                class="chat-row"
                :class="item.direction === 'send' ? 'chat-row--send' : 'chat-row--receive'"
              >
                <div class="chat-bubble">
                  <div class="chat-meta">
                    <span>{{ item.direction === 'send' ? '发送' : '接收' }}</span>
                    <span>{{ formatTime(item.timestamp) }}</span>
                  </div>
                  <div class="chat-topic">
                    {{ item.topic }} · QoS {{ item.qos }}<template v-if="item.retain"> · Retain</template>
                  </div>
                  <pre class="chat-payload">{{ item.payload || '(empty)' }}</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      <GlassCard class="workspace-section">
        <div class="panel-card__header">
          <div class="panel-title">发布</div>
        </div>
        <div class="panel-divider" />
        <div class="panel-stack panel-stack--fill">
          <GlassInput v-model="publishTopic" label="Topic" placeholder="发布 Topic" class="w-full" />
          <div class="field">
            <span class="field-label">Payload</span>
            <el-input
              v-model="publishPayload"
              type="textarea"
              :autosize="{minRows: 3, maxRows: 8}"
              class="payload-input"
              aria-label="Payload"
              placeholder="消息内容"
            />
          </div>
          <div class="qos-select">
            <GlassSelect
              label="QoS"
              :options="qosOptions"
              :model-value="String(publishQos)"
              @update:model-value="publishQos = Number($event ?? 0) as MqttQoS"
            />
          </div>

          <div class="action-buttons">
            <GlassCheckbox v-model="retain" label="Retain" />
            <GlassButton material="tinted" class="btn-primary" :disabled="!isConnected" @click="publish">发布</GlassButton>
          </div>
        </div>
      </GlassCard>
    </div>
  </div>
</template>

<style scoped>
.panel-grid {
  display: grid;
  flex: 1;
  gap: 16px;
  grid-template-columns: minmax(0, 480px) minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  min-height: 0;
}

.workspace-section {
  min-height: 0;
}

.panel-card__header {
  min-height: 32px;
}

.qos-select {
  max-width: 200px;
}

.panel-title,
.panel-title-row {
  align-items: center;
  display: flex;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  min-height: 0;
}

.panel-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
}

.field-grid {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field-grid--wide {
  grid-template-columns: minmax(0, 1fr) 144px;
}

.panel-stack--fill {
  flex: 1;
  min-height: 0;
}

.panel-fill {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.actions-row {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
}

.status-row,
.action-buttons {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.output-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.output-title {
  font-weight: 600;
}

.output-box {
  overflow: auto;
  border: 1px solid var(--app-inset-border);
  border-radius: 16px;
  background: var(--app-inset-bg);
  padding: 12px;
  min-height: 260px;
}

.output-box--fill {
  flex: 1;
}

.output-box--records {
  min-height: 220px;
}

.output-content {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  line-height: 1.5;
}

.payload-input :deep(textarea) {
  min-height: 140px;
  resize: none;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
}

.chat-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.chat-empty {
  color: var(--app-text-secondary);
  font-size: 13px;
}

.chat-row {
  display: flex;
}

.chat-row--send {
  justify-content: flex-end;
}

.chat-bubble {
  max-width: 85%;
  border: 1px solid var(--app-inset-border);
  border-radius: 8px;
  padding: 6px 10px;
  background: var(--app-inset-bg);
  font-size: 13px;
}

.chat-row--send .chat-bubble {
  border-color: #4d97ee;
  background: var(--app-bubble-send-bg);
}

.chat-meta,
.chat-topic {
  display: flex;
  gap: 8px;
  font-size: 12px;
  color: var(--app-text-secondary);
}

.chat-topic {
  margin-top: 2px;
}

.chat-payload {
  margin: 4px 0 0;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  line-height: 1.4;
}

@media (max-width: 1100px) {
  .panel-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 480px) {
  .field-grid,
  .field-grid--wide {
    grid-template-columns: 1fr;
  }
}
</style>
