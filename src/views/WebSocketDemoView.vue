<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue'
import {storeToRefs} from 'pinia'
import {useI18n} from 'vue-i18n'
import {Connection, Delete, Position} from '@element-plus/icons-vue'
import type {WsCloseEvent, WsErrorEvent, WsMessageEvent} from '../../electron/preload/mod/ws'
import {createLogger} from '../utils/logger'
import {useWebsocketConfigStore} from '../stores/websocketConfig'

defineOptions({name: 'websocket-demo'})

type ConnectionState = 'idle' | 'connecting' | 'open' | 'closing' | 'closed'
type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger'
type DebugLogType = 'info' | 'success' | 'warning' | 'danger'
type SelectOption<T = string> = { label: string; value: T }

type DebugLogItem = {
  id: number
  type: DebugLogType
  time: string
  content: string
}

type ChatMessage = {
  id: number
  direction: 'send' | 'receive'
  timestamp: string
  payload: string
  binary: boolean
}

const MAX_MESSAGES = 500
const MAX_DEBUG_LOGS = 200

const protocolOptions: SelectOption[] = [
  {label: 'ws://', value: 'ws'},
  {label: 'wss://', value: 'wss'},
]

const {t} = useI18n()

const log = createLogger('websocket-demo')

const {protocol, host, port, path, heartbeatSeconds, jsonDecode} = storeToRefs(useWebsocketConfigStore())

const connectionState = ref<ConnectionState>('idle')
const connectingUrl = ref('')

const sendContent = ref('')

const heartbeatRunning = ref(false)
const clearOnReceive = ref(false)
const pauseReceive = ref(false)

const messages = ref<ChatMessage[]>([])
const debugLogs = ref<DebugLogItem[]>([])
const chatBox = ref<HTMLElement | null>(null)
const debugBox = ref<HTMLElement | null>(null)

let messageId = 0
let debugId = 0
let heartbeatTimer: ReturnType<typeof setInterval> | null = null

const disposers: Array<() => void> = []

const wsUrl = computed(() => {
  const hostValue = host.value.trim()
  if (!hostValue) return ''

  const pathValue = path.value.trim()
  const normalizedPath =
    pathValue && !pathValue.startsWith('/') && !pathValue.startsWith('?')
      ? `/${pathValue}`
      : pathValue
  const portValue = port.value ? `:${port.value}` : ''

  return `${protocol.value}://${hostValue}${portValue}${normalizedPath}`
})

const isConnected = computed(() => connectionState.value === 'open')
const canConnect = computed(() =>
  connectionState.value === 'idle' || connectionState.value === 'closed'
)

const statusLabel = computed(() => {
  switch (connectionState.value) {
    case 'connecting':
      return t('demos.websocket.status.connecting')
    case 'open':
      return t('demos.websocket.status.open')
    case 'closing':
      return t('demos.websocket.status.closing')
    case 'closed':
      return t('demos.websocket.status.closed')
    default:
      return t('demos.websocket.status.idle')
  }
})

const statusType = computed<TagType>(() => {
  switch (connectionState.value) {
    case 'open':
      return 'success'
    case 'connecting':
    case 'closing':
      return 'warning'
    default:
      return 'info'
  }
})

const pad = (value: number, length = 2) => String(value).padStart(length, '0')

const formatClock = (date: Date, withMs = false) => {
  const base = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return withMs ? `${base}.${pad(date.getMilliseconds(), 3)}` : base
}

const formatChatTime = (timestamp: string) => formatClock(new Date(timestamp), true)

const normalizeError = (error: unknown) => (error instanceof Error ? error.message : String(error))

const appendDebug = (type: DebugLogType, content: string) => {
  debugLogs.value.push({id: ++debugId, type, time: formatClock(new Date()), content})
  if (debugLogs.value.length > MAX_DEBUG_LOGS) {
    debugLogs.value.splice(0, debugLogs.value.length - MAX_DEBUG_LOGS)
  }
  void nextTick(() => debugBox.value?.scrollTo({top: debugBox.value.scrollHeight}))
}

const appendMessage = (
  direction: ChatMessage['direction'],
  payload: string,
  binary = false,
  timestamp = new Date().toISOString()
) => {
  messages.value.push({id: ++messageId, direction, payload, binary, timestamp})
  if (messages.value.length > MAX_MESSAGES) {
    messages.value.splice(0, messages.value.length - MAX_MESSAGES)
  }
  void nextTick(() => chatBox.value?.scrollTo({top: chatBox.value.scrollHeight}))
}

const formatPayload = (message: ChatMessage) => {
  if (message.binary || !jsonDecode.value) return message.payload

  try {
    return JSON.stringify(JSON.parse(message.payload), null, 2)
  } catch {
    return message.payload
  }
}

const clearMessages = () => {
  messages.value = []
}

const connect = async () => {
  if (!wsUrl.value) {
    appendDebug('warning', t('demos.websocket.debug.hostRequired'))
    return
  }

  const url = wsUrl.value
  connectingUrl.value = url
  connectionState.value = 'connecting'
  appendDebug('info', t('demos.websocket.debug.connecting', {url}))

  try {
    await window.ws.connect({url})
  } catch (error) {
    const message = normalizeError(error)
    connectionState.value = 'idle'
    log.error('WebSocket connect failed', {url, error: message})
    appendDebug('danger', t('demos.websocket.debug.connectFailed', {message}))
  }
}

const disconnect = async () => {
  if (!isConnected.value && connectionState.value !== 'connecting') return

  connectionState.value = 'closing'
  try {
    await window.ws.disconnect()
  } catch (error) {
    const message = normalizeError(error)
    connectionState.value = 'closed'
    log.error('WebSocket disconnect failed', {error: message})
    appendDebug('danger', t('demos.websocket.debug.disconnectFailed', {message}))
  }
}

const sendMessage = async (content: string) => {
  if (!isConnected.value) {
    appendDebug('warning', t('demos.websocket.debug.notConnected'))
    return false
  }

  try {
    await window.ws.send(content)
  } catch (error) {
    const message = normalizeError(error)
    log.error('WebSocket send failed', {error: message})
    appendDebug('danger', t('demos.websocket.debug.sendFailed', {message}))
    return false
  }

  appendMessage('send', content)
  return true
}

const sendManual = async () => {
  if (!sendContent.value) {
    appendDebug('warning', t('demos.websocket.debug.emptyContent'))
    return
  }

  await sendMessage(sendContent.value)
}

const clearHeartbeatTimer = () => {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

const stopHeartbeat = () => {
  clearHeartbeatTimer()
  heartbeatRunning.value = false
}

const handleHeartbeatChange = (enabled: string | number | boolean) => {
  if (!enabled) {
    stopHeartbeat()
    appendDebug('info', t('demos.websocket.debug.heartbeatStopped'))
    return
  }

  if (!sendContent.value) {
    heartbeatRunning.value = false
    appendDebug('warning', t('demos.websocket.debug.emptyContent'))
    return
  }

  clearHeartbeatTimer()
  const seconds = Math.max(1, Number(heartbeatSeconds.value) || 1)
  appendDebug(
    'info',
    t('demos.websocket.debug.heartbeatStarted', {seconds, content: sendContent.value})
  )
  heartbeatTimer = setInterval(() => {
    if (!isConnected.value) {
      stopHeartbeat()
      return
    }
    if (!sendContent.value) return
    void sendMessage(sendContent.value)
  }, seconds * 1000)
}

onMounted(() => {
  appendDebug('success', t('demos.websocket.debug.ready'))

  disposers.push(
    window.ws.onOpen(() => {
      connectionState.value = 'open'
      log.info('WebSocket opened', {url: connectingUrl.value})
      appendDebug('success', t('demos.websocket.debug.connected', {url: connectingUrl.value}))
    }),
    window.ws.onMessage((payload: WsMessageEvent) => {
      if (pauseReceive.value) return
      if (clearOnReceive.value) messages.value = []
      appendMessage('receive', payload.data, payload.binary, payload.timestamp)
    }),
    window.ws.onClose((payload: WsCloseEvent) => {
      stopHeartbeat()
      connectionState.value = 'closed'
      const detail = `code ${payload.code}${payload.reason ? `, ${payload.reason}` : ''}`
      log.info('WebSocket closed', {url: connectingUrl.value, detail})
      appendDebug(
        payload.wasClean ? 'info' : 'warning',
        t('demos.websocket.debug.closed', {detail})
      )
    }),
    window.ws.onError((payload: WsErrorEvent) => {
      log.error('WebSocket error', {url: connectingUrl.value, message: payload.message})
      appendDebug('danger', t('demos.websocket.debug.connectionError', {message: payload.message}))
    })
  )
})

onUnmounted(() => {
  stopHeartbeat()
  disposers.forEach((dispose) => dispose())
  void window.ws.disconnect().catch(() => undefined)
})
</script>

<template>
  <div class="workspace-page">
    <div class="ws-layout">
      <div class="ws-side">
        <section class="workspace-section">
          <div class="panel-title-row">
            <div class="panel-title">{{ t('demos.websocket.connection.title') }}</div>
            <el-tag :type="statusType" effect="plain">{{ statusLabel }}</el-tag>
          </div>
          <el-divider />
          <el-form label-position="top" class="panel-stack">
            <div class="address-grid">
              <el-form-item :label="t('demos.websocket.connection.protocol')">
                <el-select v-model="protocol" :aria-label="t('demos.websocket.connection.protocol')">
                  <el-option v-for="option in protocolOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item :label="t('demos.websocket.connection.host')">
                <el-input v-model="host" placeholder="127.0.0.1" />
              </el-form-item>
              <el-form-item :label="t('demos.websocket.connection.port')">
                <el-input-number v-model="port" :min="1" :max="65535" controls-position="right" />
              </el-form-item>
              <el-form-item :label="t('demos.websocket.connection.path')">
                <el-input v-model="path" placeholder="/" />
              </el-form-item>
            </div>
            <div class="url-preview">
              <span class="inline-label">{{ t('demos.websocket.connection.composedUrl') }}</span>
              <code>{{ wsUrl || '—' }}</code>
            </div>
            <div class="action-buttons">
              <el-button type="primary" :icon="Connection" :disabled="!canConnect" @click="connect">{{ t('demos.websocket.connection.connect') }}</el-button>
              <el-button :disabled="canConnect" @click="disconnect">{{ t('demos.websocket.connection.disconnect') }}</el-button>
            </div>
          </el-form>
        </section>

        <section class="workspace-section send-section">
          <div class="panel-title-row">
            <div class="panel-title">{{ t('demos.websocket.send.title') }}</div>
          </div>
          <el-divider />
          <div class="send-panel">
            <el-input
              v-model="sendContent"
              type="textarea"
              class="content-input"
              :placeholder="t('demos.websocket.send.placeholder')"
              :aria-label="t('demos.websocket.send.contentAria')"
            />
            <div class="send-row send-row--split">
              <div class="send-timer">
                <span class="row-label">{{ t('demos.websocket.send.timedSend') }}</span>
                <el-switch v-model="heartbeatRunning" :disabled="!isConnected" @change="handleHeartbeatChange" />
                <el-input-number
                  v-model="heartbeatSeconds"
                  :min="1"
                  :max="3600"
                  controls-position="right"
                  :disabled="heartbeatRunning"
                />
                <span class="row-label">{{ t('demos.websocket.send.seconds') }}</span>
              </div>
              <el-button type="primary" :icon="Position" :disabled="!isConnected" @click="sendManual">{{ t('demos.websocket.send.send') }}</el-button>
            </div>
          </div>
        </section>
      </div>

      <div class="ws-main">
        <section class="workspace-section chat-section">
          <div class="panel-title-row">
            <div class="panel-title">{{ t('demos.websocket.messages.title') }}</div>
            <div class="chat-toolbar">
              <el-checkbox v-model="jsonDecode">{{ t('demos.websocket.messages.jsonDecode') }}</el-checkbox>
              <el-checkbox v-model="clearOnReceive">{{ t('demos.websocket.messages.clearOnReceive') }}</el-checkbox>
              <el-checkbox v-model="pauseReceive">{{ t('demos.websocket.messages.pauseReceive') }}</el-checkbox>
              <el-button text :icon="Delete" @click="clearMessages">{{ t('demos.websocket.messages.clear') }}</el-button>
            </div>
          </div>
          <el-divider />
          <div ref="chatBox" class="chat-box" :aria-label="t('demos.websocket.messages.ariaLabel')">
            <div v-if="!messages.length" class="chat-empty">{{ t('demos.websocket.messages.empty') }}</div>
            <div
              v-for="item in messages"
              :key="item.id"
              class="chat-row"
              :class="item.direction === 'send' ? 'chat-row--send' : 'chat-row--receive'"
            >
              <div class="chat-bubble">
                <div class="chat-meta">
                  <span>
                    {{ item.direction === 'send' ? t('demos.websocket.messages.sent') : t('demos.websocket.messages.received') }}
                    <template v-if="item.binary"> · BINARY</template>
                  </span>
                  <span>{{ formatChatTime(item.timestamp) }}</span>
                </div>
                <pre class="chat-payload">{{ formatPayload(item) || '(empty)' }}</pre>
              </div>
            </div>
          </div>
        </section>

        <section class="workspace-section debug-section">
          <div class="panel-title-row">
            <div class="panel-title">{{ t('demos.websocket.debug.title') }}</div>
          </div>
          <el-divider />
          <div ref="debugBox" class="debug-box">
            <div v-if="!debugLogs.length" class="empty-tip">{{ t('demos.websocket.debug.empty') }}</div>
            <div v-for="item in debugLogs" :key="item.id" class="debug-line">
              <span class="debug-time">{{ item.time }} =></span>
              <span :class="`debug-${item.type}`">{{ item.content }}</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ws-layout {
  display: grid;
  flex: 0 0 auto;
  grid-template-columns: minmax(0, 420px) minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 16px;
  height: calc(100vh - 130px);
  min-height: 540px;
}

.ws-side,
.ws-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 0;
}

.ws-side {
  overflow-y: auto;
}

.ws-main {
  flex: 1;
  overflow: hidden;
}

.ws-side .workspace-section {
  padding: 16px 20px;
}

.ws-side .workspace-section > .el-divider {
  margin: 10px 0 14px;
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

.content-input {
  display: flex;
  flex: 1;
  min-height: 140px;
}

.content-input :deep(.el-textarea__inner) {
  height: 100%;
  min-height: 140px !important;
  resize: none;
  line-height: 1.6;
}

.send-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
}

.send-row--split {
  justify-content: space-between;
  gap: 8px 12px;
}

.send-timer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.send-timer :deep(.el-input-number) {
  width: 100px;
}

.row-label {
  color: var(--app-text-secondary);
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}

.address-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.address-grid :deep(.el-select),
.address-grid :deep(.el-input-number) {
  width: 100%;
}

.url-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--el-fill-color-light);
}

.url-preview code {
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: calc(13px * var(--app-font-scale));
}

.inline-label {
  color: var(--app-text-secondary);
  font-size: calc(13px * var(--app-font-scale));
  white-space: nowrap;
}

.debug-section {
  display: flex;
  flex: none;
  flex-direction: column;
  min-height: 0;
}

.debug-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  height: 120px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--app-border);
  border-radius: 4px;
  background: var(--el-fill-color-blank);
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: calc(13px * var(--app-font-scale));
  line-height: 1.5;
}

.debug-line {
  overflow-wrap: anywhere;
}

.debug-time {
  color: var(--app-text-secondary);
}

.debug-info {
  color: var(--app-text-secondary);
}

.debug-success {
  color: var(--el-color-success);
}

.debug-warning {
  color: var(--el-color-warning);
}

.debug-danger {
  color: var(--el-color-danger);
}

.empty-tip {
  color: var(--el-text-color-placeholder);
  font-size: calc(13px * var(--app-font-scale));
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
  font-size: calc(13px * var(--app-font-scale));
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
  font-size: calc(13px * var(--app-font-scale));
}

.chat-row--send .chat-bubble {
  border-color: var(--el-color-primary-light-5);
  background: var(--el-color-primary-light-9);
}

.chat-meta {
  display: flex;
  gap: 8px;
  color: var(--el-text-color-secondary);
  font-size: calc(12px * var(--app-font-scale));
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
  .ws-layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto;
    height: auto;
    min-height: 0;
  }

  .ws-side,
  .ws-main {
    overflow: visible;
  }

  .chat-box {
    min-height: 280px;
    max-height: 420px;
  }
}

@media (max-width: 480px) {
  .address-grid {
    grid-template-columns: 1fr;
  }
}
</style>
