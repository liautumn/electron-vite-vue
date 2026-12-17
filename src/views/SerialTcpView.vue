<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref, watch} from 'vue'
import { Clock, Connection, Delete, Position, Refresh } from '@element-plus/icons-vue'
import type { SerialDataBits, SerialParity, SerialStopBits } from '../../electron/preload/mod/serial'
import {
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassCheckbox,
  GlassDialog,
  GlassInput,
  GlassSelect,
  GlassTabs,
} from '@thegw/liquidglass-vue'
import { badgeWidth } from '../utils/badge'

type SelectOption = {
  label: string
  value: string
  disabled?: boolean
}

type SessionEvent = {
  sessionId: number
}

type DataEvent = SessionEvent & {
  data: string
}

type ErrorEvent = SessionEvent & {
  message: string
}

defineOptions({name: 'serial-tcp-demo'})

type Mode = 'serial' | 'tcp'
type DisplayFormat = 'text' | 'hex' | 'both'
type LineEnding = 'none' | 'cr' | 'lf' | 'crlf'
type SendHistoryItem = { value: string; hex: boolean }

const SESSION_ID = 0

const modeOptions = [
  {label: '串口', value: 'serial'},
  {label: 'TCP', value: 'tcp'}
]

const baudOptions: SelectOption[] = [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600]
  .map((rate) => ({label: String(rate), value: String(rate)}))
const dataBitsOptions: SelectOption[] = [
  {label: '7', value: '7'},
  {label: '8', value: '8'}
]
const parityOptions: SelectOption[] = [
  {label: '无', value: 'none'},
  {label: '偶校验', value: 'even'},
  {label: '奇校验', value: 'odd'}
]
const stopBitsOptions: SelectOption[] = [
  {label: '1', value: '1'},
  {label: '2', value: '2'}
]
const flowControlOptions: SelectOption[] = [
  {label: '无', value: 'none'},
  {label: '硬件', value: 'hardware'}
]
const displayFormatOptions: SelectOption[] = [
  {label: '文本', value: 'text'},
  {label: '十六进制', value: 'hex'},
  {label: '文本+十六进制', value: 'both'}
]
const lineEndingOptions: SelectOption[] = [
  {label: '无', value: 'none'},
  {label: 'CR (\\r)', value: 'cr'},
  {label: 'LF (\\n)', value: 'lf'},
  {label: 'CR+LF (\\r\\n)', value: 'crlf'}
]

const mode = ref<Mode>('serial')
const log = ref('')
const logRef = ref<HTMLElement | null>(null)

const serialConnected = ref(false)
const tcpConnected = ref(false)

const portPath = ref('')
const baudRate = ref('9600')
const dataBits = ref<SerialDataBits>(8)
const parity = ref<SerialParity>('none')
const stopBits = ref<SerialStopBits>(1)
const flowControl = ref<'none' | 'hardware'>('none')
const comList = ref<SelectOption[]>([
  {value: '', label: '请选择串口'}
])

const host = ref('')
const tcpPort = ref('8160')

const sendInput = ref('')
const hexSend = ref(true)
const lineEnding = ref<LineEnding>('none')
const autoSend = ref(false)
const sendInterval = ref('1000')
const displayFormat = ref<DisplayFormat>('hex')
const autoScroll = ref(true)
const historyVisible = ref(false)
const sendHistory = ref<SendHistoryItem[]>([])

const bytesSent = ref(0)
const bytesReceived = ref(0)
const elapsedSeconds = ref(0)

const isSerial = computed(() => mode.value === 'serial')
const modeLabel = computed(() => (isSerial.value ? '串口' : 'TCP'))
const isConnected = computed(() =>
  isSerial.value ? serialConnected.value : tcpConnected.value
)
const durationText = computed(() => {
  const total = elapsedSeconds.value
  const h = String(Math.floor(total / 3600)).padStart(2, '0')
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, '0')
  const s = String(total % 60).padStart(2, '0')
  return `${h}:${m}:${s}`
})
const dataRate = computed(() =>
  Math.round(bytesReceived.value / Math.max(elapsedSeconds.value, 1))
)
const sendPlaceholder = computed(() =>
  hexSend.value ? '输入 HEX，例如 AA 01 02' : '输入要发送的数据'
)

// 规范化 HEX 输入，便于校验与发送。
const normalizeHex = (input: string) => input.replace(/\s+/g, '').toUpperCase()
const isValidHex = (hex: string) => hex.length % 2 === 0 && /^[0-9A-F]+$/.test(hex)
const formatHex = (hex: string) => normalizeHex(hex).match(/.{1,2}/g)?.join(' ') ?? ''
const bytesToHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
const hexToBytes = (hex: string) => {
  const normalized = normalizeHex(hex)
  const bytes = new Uint8Array(normalized.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(normalized.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}
const decodeText = (hex: string) => new TextDecoder().decode(hexToBytes(hex))
const escapeText = (text: string) => text.replace(/\r/g, '\\r').replace(/\n/g, '\\n')

// 按当前显示格式转换 HEX 数据。
const formatPayload = (hex: string) => {
  if (displayFormat.value === 'hex') return formatHex(hex)
  const text = escapeText(decodeText(hex))
  if (displayFormat.value === 'text') return text
  return `${text} | HEX: ${formatHex(hex)}`
}

// 精确到毫秒的时间戳。
const formatTimestamp = (date = new Date()) => {
  const pad = (value: number, length = 2) => String(value).padStart(length, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`
}
// 统一日志追加，确保格式一致。
const appendLog = (message: string) => {
  log.value += `[${formatTimestamp()}] ${message}\n`
}

watch(log, async () => {
  if (!autoScroll.value) return
  await nextTick()
  const box = logRef.value
  if (box) box.scrollTop = box.scrollHeight
})

// 连接统计。
let statsTimer: ReturnType<typeof setInterval> | null = null
let statsOwner: Mode | null = null
let connectedAt = 0

const stopStats = (owner?: Mode) => {
  if (owner && statsOwner && statsOwner !== owner) return
  if (statsTimer) {
    clearInterval(statsTimer)
    statsTimer = null
  }
  if (statsOwner) {
    elapsedSeconds.value = Math.floor((Date.now() - connectedAt) / 1000)
    statsOwner = null
  }
}

const startStats = (owner: Mode) => {
  stopStats()
  bytesSent.value = 0
  bytesReceived.value = 0
  elapsedSeconds.value = 0
  statsOwner = owner
  connectedAt = Date.now()
  statsTimer = setInterval(() => {
    elapsedSeconds.value = Math.floor((Date.now() - connectedAt) / 1000)
  }, 1000)
}

// 刷新串口列表。
const refreshPorts = async () => {
  comList.value = [{value: '', label: '请选择串口'}]
  try {
    const list = await window.serial.list()
    list.forEach((item: any) => {
      comList.value?.push({
        value: item.path,
        label: item.friendlyName || item.path
      })
    })
    appendLog('串口列表刷新成功')
  } catch (e) {
    appendLog(`获取串口失败: ${e}`)
  }
}

// 按模式连接。
const connectSerial = () => {
  if (!portPath.value) {
    appendLog('请选择串口')
    return
  }
  window.serial.open({
    sessionId: SESSION_ID,
    path: portPath.value,
    baudRate: Number(baudRate.value),
    dataBits: dataBits.value,
    parity: parity.value,
    stopBits: stopBits.value,
    rtscts: flowControl.value === 'hardware'
  })
}

const connectTcp = () => {
  const targetHost = host.value.trim()
  const targetPort = Number(tcpPort.value)
  if (!targetHost || !Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) {
    appendLog('请填写 TCP 地址与端口')
    return
  }
  window.tcp.connect({
    sessionId: SESSION_ID,
    host: targetHost,
    port: targetPort
  })
}

const connect = () => {
  if (isSerial.value) {
    connectSerial()
    return
  }
  connectTcp()
}

const closeByMode = (target: Mode) => {
  if (target === 'serial') {
    window.serial.getSessionById(SESSION_ID).close()
    return
  }
  window.tcp.getSessionById(SESSION_ID).disconnect()
}

const disconnect = () => {
  closeByMode(mode.value)
}

// 按当前模式构造要发送的字节。
const buildPayload = () => {
  const raw = sendInput.value.trim()
  if (!raw) return null

  if (hexSend.value) {
    const hex = normalizeHex(raw)
    if (!isValidHex(hex)) {
      appendLog('发送内容不是有效的 HEX')
      return null
    }
    return {bytes: hexToBytes(hex), hex, input: raw}
  }

  const endings: Record<LineEnding, string> = {
    none: '',
    cr: '\r',
    lf: '\n',
    crlf: '\r\n'
  }
  const bytes = new TextEncoder().encode(`${raw}${endings[lineEnding.value]}`)
  return {bytes, hex: bytesToHex(bytes), input: raw}
}

const addHistory = (item: SendHistoryItem) => {
  sendHistory.value = [
    item,
    ...sendHistory.value.filter((entry) => !(entry.value === item.value && entry.hex === item.hex))
  ].slice(0, 20)
}

// 校验并按当前模式发送。
const sendData = async () => {
  const payload = buildPayload()
  if (!payload) return

  if (!isConnected.value) {
    appendLog(`${modeLabel.value} 未连接`)
    return
  }

  const session = isSerial.value
    ? window.serial.getSessionById(SESSION_ID)
    : window.tcp.getSessionById(SESSION_ID)
  const ok = await session.write(payload.hex)
  if (!ok) {
    appendLog(`${modeLabel.value} 发送失败`)
    return
  }

  bytesSent.value += payload.bytes.length
  appendLog(`${modeLabel.value} TX: ${formatPayload(payload.hex)}`)
  addHistory({value: payload.input, hex: hexSend.value})
}

const clearSendInput = () => {
  sendInput.value = ''
}

const useHistory = (item: SendHistoryItem) => {
  sendInput.value = item.value
  hexSend.value = item.hex
  historyVisible.value = false
}

const clearHistory = () => {
  sendHistory.value = []
}

// 自动发送定时器。
let autoSendTimer: ReturnType<typeof setInterval> | null = null

const stopAutoSend = () => {
  if (autoSendTimer) {
    clearInterval(autoSendTimer)
    autoSendTimer = null
  }
}

const startAutoSend = () => {
  stopAutoSend()
  const interval = Math.min(60000, Math.max(100, Number(sendInterval.value) || 1000))
  autoSendTimer = setInterval(() => {
    if (isConnected.value && sendInput.value.trim()) {
      void sendData()
    }
  }, interval)
}

watch(autoSend, (enabled) => {
  if (enabled) startAutoSend()
  else stopAutoSend()
})

watch(sendInterval, () => {
  if (autoSend.value) startAutoSend()
})

// 统一接收日志。
const handleRx = (source: string, data: string) => {
  const hex = normalizeHex(String(data))
  if (!hex) return
  bytesReceived.value += Math.floor(hex.length / 2)
  appendLog(`${source} RX: ${formatPayload(hex)}`)
}

const clearLog = () => {
  log.value = ''
}

// 切换模式时关闭旧连接。
watch(mode, (next, prev) => {
  closeByMode(prev)
})

// 注册 IPC 事件监听。
onMounted(() => {
  refreshPorts()

  const serialSession = window.serial.getSessionById(SESSION_ID)
  const tcpSession = window.tcp.getSessionById(SESSION_ID)
  const disposers: Array<() => void> = []

  disposers.push(serialSession.onOpen(() => {
    serialConnected.value = true
    startStats('serial')
    appendLog('串口 已连接')
  }))

  disposers.push(serialSession.onClose(() => {
    serialConnected.value = false
    stopStats('serial')
    appendLog('串口 已断开')
  }))

  disposers.push(serialSession.onData((payload: DataEvent) => {
    handleRx('串口', payload.data)
  }))

  disposers.push(serialSession.onError((payload: ErrorEvent) => {
    appendLog(`串口 错误: ${payload.message}`)
  }))

  disposers.push(tcpSession.onConnect(() => {
    tcpConnected.value = true
    startStats('tcp')
    appendLog('TCP 已连接')
  }))

  disposers.push(tcpSession.onClose(() => {
    tcpConnected.value = false
    stopStats('tcp')
    appendLog('TCP 已断开')
  }))

  disposers.push(tcpSession.onData((payload: DataEvent) => {
    handleRx('TCP', payload.data)
  }))

  disposers.push(tcpSession.onError((payload: ErrorEvent) => {
    appendLog(`TCP 错误: ${payload.message}`)
  }))

  onUnmounted(() => {
    disposers.forEach((dispose) => dispose())
  })
})

onUnmounted(() => {
  stopAutoSend()
  stopStats()
  closeByMode('serial')
  closeByMode('tcp')
})
</script>

<template>
  <div class="workspace-page">
    <div class="page-stack">
      <GlassCard class="workspace-section">
        <div class="panel-title-row">
          <div class="panel-title">连接方式</div>
          <GlassBadge
            class="status-badge"
            :class="isConnected ? 'status-badge--success' : 'status-badge--info'"
            :text="isConnected ? '已连接' : '未连接'"
            :style="{ width: badgeWidth(isConnected ? '已连接' : '未连接') }"
            :speed="0"
          />
        </div>
        <div class="panel-divider" />
        <form class="connection-form" @submit.prevent="connect">
          <div class="field field-mode">
            <span class="field-label">协议</span>
            <GlassTabs
              :model-value="mode"
              :options="modeOptions"
              label="连接方式"
              size="lg"
              @update:model-value="mode = $event === 'tcp' ? 'tcp' : 'serial'"
            />
          </div>
          <template v-if="isSerial">
            <div class="field endpoint-field">
              <span class="field-label">串口</span>
              <GlassSelect
                compact
                label="串口"
                placeholder="选择串口"
                :options="comList"
                :model-value="portPath"
                @update:model-value="portPath = $event ?? ''"
              />
            </div>
            <div class="field field-rate">
              <span class="field-label">波特率</span>
              <GlassSelect
                compact
                label="波特率"
                :options="baudOptions"
                :model-value="baudRate"
                @update:model-value="baudRate = $event ?? '9600'"
              />
            </div>
            <div class="field field-sm">
              <span class="field-label">数据位</span>
              <GlassSelect
                compact
                label="数据位"
                :options="dataBitsOptions"
                :model-value="String(dataBits)"
                @update:model-value="dataBits = Number($event) as SerialDataBits"
              />
            </div>
            <div class="field field-md">
              <span class="field-label">校验位</span>
              <GlassSelect
                compact
                label="校验位"
                :options="parityOptions"
                :model-value="parity"
                @update:model-value="parity = ($event ?? 'none') as SerialParity"
              />
            </div>
            <div class="field field-sm">
              <span class="field-label">停止位</span>
              <GlassSelect
                compact
                label="停止位"
                :options="stopBitsOptions"
                :model-value="String(stopBits)"
                @update:model-value="stopBits = Number($event) as SerialStopBits"
              />
            </div>
            <div class="field field-md">
              <span class="field-label">流控</span>
              <GlassSelect
                compact
                label="流控"
                :options="flowControlOptions"
                :model-value="flowControl"
                @update:model-value="flowControl = ($event ?? 'none') as 'none' | 'hardware'"
              />
            </div>
          </template>
          <template v-else>
            <div class="endpoint-field">
              <GlassInput v-model="host" label="TCP 地址" placeholder="192.168.1.100" class="w-full" />
            </div>
            <div class="field-port">
              <GlassInput v-model="tcpPort" label="端口" placeholder="8160" :clearable="false" class="w-full" />
            </div>
          </template>
          <div class="action-buttons connection-actions">
            <GlassButton type="submit" material="tinted" class="btn-primary" icon-position="start" :disabled="isConnected">
              <template #icon><Connection aria-hidden="true" /></template>连接
            </GlassButton>
            <GlassButton :disabled="!isConnected" @click="disconnect">断开</GlassButton>
            <GlassButton v-if="isSerial" class="icon-button" aria-label="刷新串口" title="刷新串口" @click="refreshPorts">
              <template #icon><Refresh aria-hidden="true" /></template>
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      <GlassCard class="workspace-section">
        <div class="panel-title-row">
          <div class="panel-title">发送与接收</div>
          <div class="log-toolbar">
            <div class="display-format-select">
              <GlassSelect
                compact
                label="显示格式"
                :options="displayFormatOptions"
                :model-value="displayFormat"
                @update:model-value="displayFormat = ($event ?? 'hex') as DisplayFormat"
              />
            </div>
            <GlassCheckbox v-model="autoScroll" label="自动滚动" />
            <GlassButton class="icon-button" aria-label="清空日志" title="清空日志" @click="clearLog">
              <template #icon><Delete aria-hidden="true" /></template>
            </GlassButton>
          </div>
        </div>
        <div class="panel-divider" />
        <div class="panel-stack">
          <div class="send-box">
            <el-input
              v-model="sendInput"
              type="textarea"
              :rows="2"
              :placeholder="sendPlaceholder"
              aria-label="发送内容"
              class="send-input"
            />
            <div class="send-options">
              <GlassCheckbox v-model="hexSend" label="HEX 发送" />
              <div class="inline-field">
                <span class="inline-label">行结束符</span>
                <div class="line-ending-select">
                  <GlassSelect
                    compact
                    label="行结束符"
                    :disabled="hexSend"
                    :options="lineEndingOptions"
                    :model-value="lineEnding"
                    @update:model-value="lineEnding = ($event ?? 'none') as LineEnding"
                  />
                </div>
              </div>
              <GlassCheckbox v-model="autoSend" label="自动发送" />
              <label class="inline-field">
                <span class="inline-label">间隔 (ms)</span>
                <div class="interval-input">
                  <GlassInput v-model="sendInterval" :clearable="false" placeholder="1000" class="w-full" />
                </div>
              </label>
              <div class="action-buttons send-actions">
                <GlassButton material="tinted" class="btn-primary" icon-position="start" @click="sendData">
                  <template #icon><Position aria-hidden="true" /></template>发送
                </GlassButton>
                <GlassButton @click="clearSendInput">清空</GlassButton>
                <GlassButton icon-position="start" @click="historyVisible = true">
                  <template #icon><Clock aria-hidden="true" /></template>发送历史
                </GlassButton>
              </div>
            </div>
          </div>

          <div ref="logRef" class="log-output" role="log" aria-label="收发日志" tabindex="0">
            <pre class="output-content">{{ log || '收发日志' }}</pre>
          </div>

          <div class="stats-row">
            <span class="stat-item">已发送：<strong>{{ bytesSent }}</strong> 字节</span>
            <span class="stat-item">已接收：<strong>{{ bytesReceived }}</strong> 字节</span>
            <span class="stat-item">连接时间：<strong>{{ durationText }}</strong></span>
            <span class="stat-item">数据速率：<strong>{{ dataRate }}</strong> B/s</span>
          </div>
        </div>
      </GlassCard>
    </div>

    <GlassDialog v-model="historyVisible" title="发送历史">
      <div v-if="sendHistory.length === 0" class="history-empty">暂无发送历史</div>
      <div v-else class="history-list">
        <button
          v-for="(item, index) in sendHistory"
          :key="`${item.hex}-${index}-${item.value}`"
          type="button"
          class="history-item"
          @click="useHistory(item)"
        >
          <GlassBadge
            class="status-badge"
            :class="item.hex ? 'status-badge--warning' : 'status-badge--info'"
            :text="item.hex ? 'HEX' : '文本'"
            :style="{ width: badgeWidth(item.hex ? 'HEX' : '文本') }"
            :speed="0"
          />
          <span class="history-value">{{ item.value }}</span>
        </button>
      </div>
      <template #actions>
        <div class="dialog-actions">
          <GlassButton size="lg" :disabled="sendHistory.length === 0" @click="clearHistory">清空历史</GlassButton>
          <GlassButton size="lg" material="tinted" class="btn-primary" @click="historyVisible = false">关闭</GlassButton>
        </div>
      </template>
    </GlassDialog>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}

.page-stack > .workspace-section:last-child {
  flex: 1;
}

.connection-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.field-mode :deep(> div) {
  min-height: 48px;
  align-items: center;
}

.endpoint-field {
  width: 260px;
  max-width: 100%;
}

.field-rate {
  width: 130px;
}

.field-sm {
  width: 96px;
}

.field-md {
  width: 120px;
}

.field-port {
  width: 120px;
}

.field .field-label {
  margin-bottom: 8px;
}

.connection-actions {
  min-height: 48px;
}

.log-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.display-format-select {
  width: 140px;
}

.send-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.send-options {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
}

.inline-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

.inline-label {
  color: var(--app-text-secondary);
  font-size: 13px;
  white-space: nowrap;
}

.line-ending-select {
  width: 130px;
}

.interval-input {
  width: 110px;
}

.send-actions {
  margin-left: auto;
}

.log-output {
  flex: 1;
  min-height: 220px;
  overflow: auto;
  border: 1px solid var(--app-inset-border);
  border-radius: 16px;
  background: var(--app-inset-bg);
  padding: 12px;
}

.output-content {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  line-height: 1.5;
}

.stats-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 24px;
  color: var(--app-text-secondary);
  font-size: 13px;
}

.stat-item strong {
  color: var(--app-text-primary);
  font-weight: 600;
}

.history-empty {
  color: var(--app-text-secondary);
  font-size: 13px;
  text-align: center;
  padding: 24px 0;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 320px;
  overflow-y: auto;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--app-inset-border);
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.history-item:hover {
  border-color: var(--el-color-primary);
}

.history-value {
  min-width: 0;
  overflow-wrap: anywhere;
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  font-size: 13px;
}

@media (max-width: 600px) {
  .endpoint-field {
    width: 100%;
  }

  .send-actions {
    margin-left: 0;
  }
}
</style>
