<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue'
import {Connection, Delete, Position} from '@element-plus/icons-vue'
import type { IpcRendererEvent } from 'electron'
import type {MqttMessageEvent, MqttQoS, MqttSubscriptionGrant} from '../../electron/preload/mod/mqtt'

type SelectOption<T = string | number | boolean> = {
    label: string
    value: T
    disabled?: boolean
}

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

const qosOptions: SelectOption<MqttQoS>[] = [
    {label: 'QoS 0', value: 0},
    {label: 'QoS 1', value: 1},
    {label: 'QoS 2', value: 2},
]

const createClientId = () => `electron_vite_vue_${Math.random().toString(16).slice(2, 10)}`

const clientId = ref(createClientId())
const brokerUrl = ref('mqtt://127.0.0.1:1883')
const username = ref('')
const password = ref('')
const cleanSession = ref(true)
const reconnectPeriod = ref(1000)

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

    connectionState.value = 'connecting'
    appendLog(`开始连接 Broker: ${url}`)

    try {
        await window.mqtt.connect({
            url,
            clientId: clientId.value.trim(),
            username: username.value.trim() || undefined,
            password: password.value || undefined,
            clean: cleanSession.value,
            reconnectPeriod: reconnectPeriod.value,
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
    <div class="mqtt-layout">
      <div class="mqtt-side">
        <section class="workspace-section">
          <div class="panel-title-row">
            <div class="panel-title">Broker 配置</div>
            <el-tag :type="statusColor" effect="plain">{{ statusLabel }}</el-tag>
          </div>
          <el-divider />
          <el-form label-position="top" class="panel-stack">
            <el-form-item label="Broker URL">
              <el-input v-model="brokerUrl" placeholder="mqtt://127.0.0.1:1883" />
            </el-form-item>
            <div class="field-grid">
              <el-form-item label="Client ID"><el-input v-model="clientId" placeholder="客户端 ID" /></el-form-item>
              <el-form-item label="重连间隔 (ms)"><el-input-number v-model="reconnectPeriod" :min="0" :step="500" controls-position="right" /></el-form-item>
            </div>
            <div class="field-grid">
              <el-form-item label="用户名"><el-input v-model="username" placeholder="可选" /></el-form-item>
              <el-form-item label="密码"><el-input v-model="password" type="password" show-password placeholder="可选" /></el-form-item>
            </div>
            <div class="actions-row">
              <el-checkbox v-model="cleanSession">Clean Session</el-checkbox>
              <div class="action-buttons">
                <el-button type="primary" :icon="Connection" :disabled="isConnected" @click="connect">连接</el-button>
                <el-button :disabled="!isConnected" @click="disconnect">断开</el-button>
              </div>
            </div>
          </el-form>
        </section>

        <section class="workspace-section send-section">
          <div class="panel-title-row">
            <div class="panel-title">发布</div>
          </div>
          <el-divider />
          <el-form label-position="top" class="send-panel">
            <el-form-item label="Topic"><el-input v-model="publishTopic" placeholder="发布 Topic" /></el-form-item>
            <el-form-item label="Payload" class="payload-field">
              <el-input
                v-model="publishPayload"
                type="textarea"
                class="payload-input"
                placeholder="消息内容"
              />
            </el-form-item>
            <div class="send-row send-row--split">
              <div class="send-options">
                <el-select v-model="publishQos" class="qos-select">
                  <el-option v-for="option in qosOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
                <el-checkbox v-model="retain">Retain</el-checkbox>
              </div>
              <el-button type="primary" :icon="Position" :disabled="!isConnected" @click="publish">发布</el-button>
            </div>
          </el-form>
        </section>
      </div>

      <div class="mqtt-main">
        <section class="workspace-section chat-section">
          <div class="panel-title-row">
            <div class="panel-title">消息记录</div>
            <div class="chat-toolbar">
              <el-button text :icon="Delete" @click="clearMessages">清空消息</el-button>
            </div>
          </div>
          <el-divider />
          <div ref="chatBox" class="chat-box" aria-label="消息记录">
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
        </section>

        <div class="bottom-row">
          <section class="workspace-section subscribe-section">
            <div class="panel-title-row">
              <div class="panel-title">订阅</div>
            </div>
            <el-divider />
            <el-form label-position="top" class="subscribe-form">
              <div class="subscribe-fields">
                <el-form-item label="Topic" class="subscribe-topic"><el-input v-model="subscribeTopic" placeholder="订阅 Topic" /></el-form-item>
                <el-form-item label="QoS" class="subscribe-qos">
                  <el-select v-model="subscribeQos">
                    <el-option v-for="option in qosOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                </el-form-item>
              </div>
              <div class="action-buttons">
                <el-button type="primary" :disabled="!isConnected" @click="subscribe">订阅</el-button>
                <el-button type="primary" plain :disabled="!isConnected" @click="unsubscribe">取消订阅</el-button>
              </div>
            </el-form>
          </section>

          <section class="workspace-section debug-section">
            <div class="panel-title-row">
              <div class="panel-title">运行日志</div>
              <el-button text :icon="Delete" @click="clearLog">清空日志</el-button>
            </div>
            <el-divider />
            <div class="debug-box">
              <div v-if="!log" class="empty-tip">连接、订阅、发布、接收日志</div>
              <pre v-else class="debug-content">{{ log }}</pre>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mqtt-layout {
  display: grid;
  flex: 0 0 auto;
  grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
  height: calc(100vh - 130px);
  min-height: 540px;
}

.mqtt-side,
.mqtt-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 0;
}

.mqtt-side {
  overflow-y: auto;
}

.mqtt-main {
  flex: 1;
  overflow: hidden;
}

.mqtt-side .workspace-section {
  padding: 16px 20px;
}

.mqtt-side .workspace-section > .el-divider {
  margin: 10px 0 14px;
}

.field-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.field-grid :deep(.el-select),
.field-grid :deep(.el-input-number) {
  width: 100%;
}

.bottom-row {
  display: grid;
  flex: none;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  min-height: 0;
}

.subscribe-section {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.subscribe-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.subscribe-fields {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.subscribe-topic {
  flex: 1 1 130px;
  min-width: 0;
}

.subscribe-qos {
  flex: 0 0 96px;
}

.subscribe-qos :deep(.el-select) {
  width: 100%;
}

.actions-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  justify-content: space-between;
}

.action-buttons {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.send-section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.send-panel {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

.payload-field {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.payload-field :deep(.el-form-item__content) {
  flex: 1;
  flex-direction: column;
  align-items: stretch;
  min-height: 0;
}

.payload-input {
  display: flex;
  flex: 1;
  min-height: 140px;
}

.payload-input :deep(.el-textarea__inner) {
  height: 100%;
  min-height: 140px !important;
  resize: none;
  line-height: 1.6;
}

.send-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.send-row--split {
  justify-content: space-between;
}

.send-options {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
}

.qos-select {
  width: 100px;
}

.chat-section {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.chat-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
}

.chat-box {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding: 12px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--el-fill-color-blank);
}

.chat-empty {
  color: var(--el-text-color-placeholder);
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
  padding: 6px 10px;
  border: 1px solid var(--app-border);
  border-radius: 8px;
  background: var(--el-fill-color-light);
  font-size: 13px;
}

.chat-row--send .chat-bubble {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
}

.chat-meta,
.chat-topic {
  display: flex;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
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

.debug-section {
  display: flex;
  flex: none;
  flex-direction: column;
  min-height: 0;
}

.debug-box {
  flex: 1;
  min-height: 120px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--el-fill-color-blank);
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 13px;
  line-height: 1.5;
}

.debug-content {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  font: inherit;
}

.empty-tip {
  color: var(--el-text-color-placeholder);
  font-size: 13px;
}

@media (max-width: 1100px) {
  .mqtt-layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    height: auto;
    min-height: 0;
  }

  .mqtt-side,
  .mqtt-main {
    overflow: visible;
  }

  .chat-box {
    min-height: 280px;
    max-height: 420px;
  }
}

@media (max-width: 480px) {
  .field-grid,
  .bottom-row {
    grid-template-columns: 1fr;
  }
}
</style>
