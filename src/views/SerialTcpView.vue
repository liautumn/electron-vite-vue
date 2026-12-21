<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref, watch} from 'vue'
import type { InputInstance } from 'element-plus'
import { Clock, Connection, Delete, Position, Refresh } from '@element-plus/icons-vue'
import type { SerialDataBits, SerialParity, SerialStopBits } from '../../electron/preload/mod/serial'

type SelectOption<T = string | number | boolean> = {
  label: string
  value: T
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

const baudOptions = [9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600]
const dataBitsOptions: SelectOption<SerialDataBits>[] = [
  {label: '7', value: 7},
  {label: '8', value: 8}
]
const parityOptions: SelectOption<SerialParity>[] = [
  {label: '无', value: 'none'},
  {label: '偶校验', value: 'even'},
  {label: '奇校验', value: 'odd'}
]
const stopBitsOptions: SelectOption<SerialStopBits>[] = [
  {label: '1', value: 1},
  {label: '2', value: 2}
]
const flowControlOptions: SelectOption<'none' | 'hardware'>[] = [
  {label: '无', value: 'none'},
  {label: '硬件', value: 'hardware'}
]
const displayFormatOptions: SelectOption<DisplayFormat>[] = [
  {label: '文本', value: 'text'},
  {label: '十六进制', value: 'hex'},
  {label: '文本+十六进制', value: 'both'}
]
const lineEndingOptions: SelectOption<LineEnding>[] = [
  {label: '无', value: 'none'},
  {label: 'CR (\\r)', value: 'cr'},
  {label: 'LF (\\n)', value: 'lf'},
  {label: 'CR+LF (\\r\\n)', value: 'crlf'}
]

const mode = ref<Mode>('serial')
const log = ref('')
const logRef = ref<InputInstance>()

const serialConnected = ref(false)
const tcpConnected = ref(false)

const portPath = ref('')
const baudRate = ref<number>(9600)
const dataBits = ref<SerialDataBits>(8)
const parity = ref<SerialParity>('none')
const stopBits = ref<SerialStopBits>(1)
const flowControl = ref<'none' | 'hardware'>('none')
const comList = ref<SelectOption<string>[]>([
  {value: '', label: '请选择串口'}
])

const host = ref('')
const tcpPort = ref(8160)

const sendInput = ref('')
const hexSend = ref(true)
const lineEnding = ref<LineEnding>('none')
const autoSend = ref(false)
const sendInterval = ref(1000)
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
  const textarea = logRef.value?.textarea
  if (textarea) textarea.scrollTop = textarea.scrollHeight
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
  if (!targetHost || !tcpPort.value) {
    appendLog('请填写 TCP 地址与端口')
    return
  }
  window.tcp.connect({
    sessionId: SESSION_ID,
    host: targetHost,
    port: tcpPort.value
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
  const interval = Math.max(100, Number(sendInterval.value) || 1000)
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
    <div class="io-layout">
      <div class="io-side">
        <section class="workspace-section">
          <div class="panel-title-row">
            <div class="panel-title">连接方式</div>
            <el-tag :type="isConnected ? 'success' : 'info'" effect="plain">
              {{ isConnected ? '已连接' : '未连接' }}
            </el-tag>
          </div>
          <el-divider />
          <el-form label-position="top" class="connection-form">
            <el-form-item label="协议" class="protocol-field">
              <el-segmented v-model="mode" :options="modeOptions" aria-label="连接方式" />
            </el-form-item>
            <template v-if="isSerial">
              <el-form-item label="串口" class="endpoint-field">
                <el-select v-model="portPath" placeholder="选择串口">
                  <el-option v-for="option in comList" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="波特率" class="field-rate">
                <el-select v-model="baudRate" filterable allow-create default-first-option>
                  <el-option v-for="rate in baudOptions" :key="rate" :label="String(rate)" :value="rate" />
                </el-select>
              </el-form-item>
              <el-form-item label="数据位">
                <el-select v-model="dataBits">
                  <el-option v-for="option in dataBitsOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="校验位">
                <el-select v-model="parity">
                  <el-option v-for="option in parityOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="停止位">
                <el-select v-model="stopBits">
                  <el-option v-for="option in stopBitsOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
              <el-form-item label="流控">
                <el-select v-model="flowControl">
                  <el-option v-for="option in flowControlOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
            </template>
            <template v-else>
              <el-form-item label="TCP 地址" class="endpoint-field">
                <el-input v-model="host" placeholder="192.168.1.100" @keyup.enter="connect" />
              </el-form-item>
              <el-form-item label="端口" class="field-port">
                <el-input-number v-model="tcpPort" :min="1" :max="65535" controls-position="right" />
              </el-form-item>
            </template>
            <div class="action-buttons connection-actions">
              <el-button type="primary" :icon="Connection" :disabled="isConnected" @click="connect">连接</el-button>
              <el-button :disabled="!isConnected" @click="disconnect">断开</el-button>
              <el-tooltip v-if="isSerial" content="刷新串口">
                <el-button :icon="Refresh" aria-label="刷新串口" @click="refreshPorts" />
              </el-tooltip>
            </div>
          </el-form>
        </section>

        <section class="workspace-section">
          <div class="panel-title-row">
            <div class="panel-title">发送</div>
          </div>
          <el-divider />
          <div class="send-box">
            <el-input
              v-model="sendInput"
              type="textarea"
              :rows="4"
              class="send-input"
              :placeholder="sendPlaceholder"
              aria-label="发送内容"
            />
            <div class="send-options">
              <el-checkbox v-model="hexSend">HEX 发送</el-checkbox>
              <div class="inline-field">
                <span class="inline-label">行结束符</span>
                <el-select v-model="lineEnding" :disabled="hexSend" class="line-ending-select">
                  <el-option v-for="option in lineEndingOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </div>
              <el-checkbox v-model="autoSend">自动发送</el-checkbox>
              <el-input-number
                v-model="sendInterval"
                :min="100"
                :max="60000"
                :step="100"
                :disabled="!autoSend"
                controls-position="right"
                class="interval-input"
              />
              <span class="inline-label">ms</span>
              <div class="action-buttons send-actions">
                <el-button type="primary" :icon="Position" @click="sendData">发送</el-button>
                <el-button @click="clearSendInput">清空</el-button>
                <el-button :icon="Clock" @click="historyVisible = true">发送历史</el-button>
              </div>
            </div>
          </div>
        </section>
      </div>

      <section class="workspace-section receive-panel">
        <div class="panel-title-row">
          <div class="panel-title">接收</div>
          <div class="log-toolbar">
            <el-select v-model="displayFormat" class="display-format-select" aria-label="显示格式">
              <el-option v-for="option in displayFormatOptions" :key="option.value" :label="option.label" :value="option.value" />
            </el-select>
            <el-checkbox v-model="autoScroll">自动滚动</el-checkbox>
            <el-tooltip content="清空日志">
              <el-button text :icon="Delete" aria-label="清空日志" @click="clearLog" />
            </el-tooltip>
          </div>
        </div>
        <el-divider />
        <div class="panel-stack receive-stack">
          <el-input
            ref="logRef"
            v-model="log"
            readonly
            type="textarea"
            class="log-textarea"
            :rows="14"
            aria-label="收发日志"
            placeholder="收发日志"
          />

          <div class="stats-row">
            <span class="stat-item">已发送：<strong>{{ bytesSent }}</strong> 字节</span>
            <span class="stat-item">已接收：<strong>{{ bytesReceived }}</strong> 字节</span>
            <span class="stat-item">连接时间：<strong>{{ durationText }}</strong></span>
            <span class="stat-item">数据速率：<strong>{{ dataRate }}</strong> B/s</span>
          </div>
        </div>
      </section>
    </div>

    <el-dialog v-model="historyVisible" title="发送历史" width="520px">
      <div v-if="sendHistory.length === 0" class="history-empty">暂无发送历史</div>
      <div v-else class="history-list">
        <button
          v-for="(item, index) in sendHistory"
          :key="`${item.hex}-${index}-${item.value}`"
          type="button"
          class="history-item"
          @click="useHistory(item)"
        >
          <el-tag size="small" :type="item.hex ? 'warning' : 'info'" effect="plain">
            {{ item.hex ? 'HEX' : '文本' }}
          </el-tag>
          <span class="history-value">{{ item.value }}</span>
        </button>
      </div>
      <template #footer>
        <el-button :disabled="sendHistory.length === 0" @click="clearHistory">清空历史</el-button>
        <el-button @click="historyVisible = false">关闭</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
.io-layout {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 4fr) minmax(0, 6fr);
  gap: 16px;
  min-height: 0;
}

.io-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 0;
}

.io-side > .workspace-section {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
  overflow: auto;
}

.connection-form {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(80px, 1fr));
  gap: 12px;
}

.connection-form .protocol-field,
.connection-form .endpoint-field,
.connection-actions {
  grid-column: 1 / -1;
}

.connection-form .field-rate,
.connection-form .field-port {
  grid-column: span 2;
}

.connection-actions {
  min-height: 32px;
}

.receive-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.receive-stack {
  flex: 1;
  min-height: 0;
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
  flex: 1;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

.send-input {
  display: flex;
  flex: 1;
  min-height: 96px;
}

.send-input :deep(textarea) {
  height: 100%;
  resize: none;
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
  width: 120px;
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
  color: var(--app-text-primary, inherit);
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
  border: 1px solid var(--app-border);
  border-radius: 4px;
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

@media (max-width: 900px) {
  .io-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .io-side > .workspace-section,
  .send-box,
  .send-input {
    flex: none;
  }

  .io-side > .workspace-section {
    overflow: visible;
  }
}
</style>
