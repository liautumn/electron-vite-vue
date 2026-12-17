<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref, watch} from 'vue'
import {ElMessage, type TableInstance} from 'element-plus'
import {Connection, Refresh, VideoPause, VideoPlay} from '@element-plus/icons-vue'
import {
  buildChannelControl,
  buildReadChannelStatus,
  buildReadCurrents,
  decodeChannelControl,
  decodeChannelCurrents,
  decodeChannelStatus,
  parseFrames,
  DKB08_DEFAULT_CHANNELS,
  DKB08_MAX_CHANNELS,
  FUNC_CHANNEL_CONTROL,
  FUNC_READ_CHANNEL_STATUS,
  FUNC_READ_CURRENT,
  type Dkb08Frame,
} from '../utils/dkb08'

defineOptions({name: 'board-test'})

type ChannelRow = {
  channel: number
  current: number
  working: boolean
}

type PortOption = {
  value: string
  label: string
}

interface PendingRequest {
  address: number
  func: number
  resolve: (frame: Dkb08Frame) => void
  reject: (error: Error) => void
  timer?: ReturnType<typeof setTimeout>
}

const SESSION_ID = 1
const POLL_INTERVAL = 500
const REQUEST_TIMEOUT = 500

const baudOptions = [9600, 19200, 38400, 57600, 115200]

const createRows = (count: number): ChannelRow[] =>
  Array.from({length: count}, (_, index) => ({
    channel: index + 1,
    current: 0,
    working: false,
  }))

const session = window.serial.getSessionById(SESSION_ID)

const connected = ref(false)
const busy = ref(false)
const portPath = ref('')
const baudRate = ref(9600)
const address = ref(1)
const channelCount = ref(DKB08_DEFAULT_CHANNELS)
const portOptions = ref<PortOption[]>([{value: '', label: '请选择串口'}])
const rows = ref<ChannelRow[]>(createRows(DKB08_DEFAULT_CHANNELS))
const tableRef = ref<TableInstance>()
const selectedRows = ref<ChannelRow[]>([])
const lastError = ref('')
const lastUpdatedAt = ref('')

const controlDisabled = computed(
  () => !connected.value || busy.value || selectedRows.value.length === 0
)
const pollStatusText = computed(() => {
  if (lastError.value) return `通信异常：${lastError.value}`
  if (lastUpdatedAt.value) return `最近更新 ${lastUpdatedAt.value}`
  return '等待数据'
})

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error))
const bytesToHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
const hexToBytes = (hex: string) => {
  const bytes = new Uint8Array(hex.length / 2)
  for (let index = 0; index < bytes.length; index++) {
    bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}
const formatClock = () => new Date().toTimeString().slice(0, 8)
const getAddress = () => {
  const value = Math.floor(Number(address.value))
  return value >= 1 && value <= 32 ? value : 1
}
const getChannelCount = () => {
  const value = Math.floor(Number(channelCount.value))
  return value >= 1 && value <= DKB08_MAX_CHANNELS ? value : DKB08_DEFAULT_CHANNELS
}

watch(channelCount, () => {
  rows.value = createRows(getChannelCount())
  selectedRows.value = []
  tableRef.value?.clearSelection()
})

const resetChannels = () => {
  rows.value.forEach((row) => {
    row.current = 0
    row.working = false
  })
}

const refreshPorts = async () => {
  try {
    const list = await window.serial.list()
    portOptions.value = [
      {value: '', label: '请选择串口'},
      ...list.map((item) => ({value: item.path, label: item.path})),
    ]
  } catch (error) {
    ElMessage.error(`获取串口失败：${errorMessage(error)}`)
  }
}

const connect = () => {
  if (!portPath.value) {
    ElMessage.warning('请先选择串口')
    return
  }
  lastError.value = ''
  void window.serial
    .open({
      sessionId: SESSION_ID,
      path: portPath.value,
      baudRate: Number(baudRate.value) || 9600,
      dataBits: 8,
      parity: 'none',
      stopBits: 1,
    })
    .catch((error: unknown) => {
      ElMessage.error(`打开串口失败：${errorMessage(error)}`)
    })
}

const disconnect = () => {
  void session.close()
}

// 串口是裸字节流，RS-485 回复可能拆包或粘包，这里攒缓冲区逐帧解析
let rxBuffer: Uint8Array = new Uint8Array(0)
let pending: PendingRequest | null = null
let queue: Promise<unknown> = Promise.resolve()

const clearPending = (error?: Error, frame?: Dkb08Frame) => {
  if (!pending) return
  const current = pending
  pending = null
  clearTimeout(current.timer)
  if (frame) current.resolve(frame)
  else current.reject(error ?? new Error('请求已取消'))
}

const handleFrame = (frame: Dkb08Frame) => {
  if (!pending || frame.func !== pending.func || frame.address !== pending.address) return
  clearPending(undefined, frame)
}

const handleData = (hex: string) => {
  const incoming = hexToBytes(hex)
  const merged = new Uint8Array(rxBuffer.length + incoming.length)
  merged.set(rxBuffer)
  merged.set(incoming, rxBuffer.length)
  const {frames, rest} = parseFrames(merged)
  rxBuffer = rest
  frames.forEach(handleFrame)
}

const request = (payload: Uint8Array, func: number, timeout = REQUEST_TIMEOUT): Promise<Dkb08Frame> => {
  const run = () =>
    new Promise<Dkb08Frame>((resolve, reject) => {
      if (!connected.value) {
        reject(new Error('串口未连接'))
        return
      }
      const entry: PendingRequest = {address: payload[2], func, resolve, reject}
      entry.timer = setTimeout(() => {
        if (pending !== entry) return
        rxBuffer = new Uint8Array(0)
        clearPending(new Error('响应超时'))
      }, timeout)
      pending = entry
      void session
        .write(bytesToHex(payload))
        .then((ok) => {
          if (!ok && pending === entry) clearPending(new Error('串口发送失败'))
        })
        .catch(() => {
          if (pending === entry) clearPending(new Error('串口发送失败'))
        })
    })
  const result = queue.then(run, run)
  queue = result.catch(() => undefined)
  return result
}

let pollTimer: ReturnType<typeof setTimeout> | undefined
let polling = false

const stopPolling = () => {
  if (pollTimer !== undefined) {
    clearTimeout(pollTimer)
    pollTimer = undefined
  }
}

const schedulePoll = () => {
  stopPolling()
  if (!connected.value) return
  pollTimer = setTimeout(() => {
    void pollOnce()
  }, POLL_INTERVAL)
}

const pollOnce = async () => {
  if (!connected.value || polling) return
  polling = true
  try {
    const target = getAddress()

    const currentFrame = await request(buildReadCurrents(target), FUNC_READ_CURRENT)
    const currents = decodeChannelCurrents(currentFrame.data)
    if (currents) {
      rows.value.forEach((row, index) => {
        row.current = currents[index] ?? 0
      })
    }

    const statusFrame = await request(buildReadChannelStatus(target), FUNC_READ_CHANNEL_STATUS)
    const statuses = decodeChannelStatus(statusFrame.data, getChannelCount())
    if (statuses) {
      rows.value.forEach((row, index) => {
        row.working = statuses[index] ?? false
      })
    }

    lastError.value = ''
    lastUpdatedAt.value = formatClock()
  } catch (error) {
    if (connected.value) lastError.value = errorMessage(error)
  } finally {
    polling = false
    schedulePoll()
  }
}

const controlChannels = async (working: boolean) => {
  if (!connected.value) {
    ElMessage.warning('请先连接串口')
    return
  }
  const targets = selectedRows.value.map((row) => row.channel)
  if (targets.length === 0) {
    ElMessage.warning('请先选择通道')
    return
  }

  busy.value = true
  try {
    for (const channel of targets) {
      const frame = await request(
        buildChannelControl(getAddress(), channel, working),
        FUNC_CHANNEL_CONTROL
      )
      const result = decodeChannelControl(frame.data, getChannelCount())
      if (result) {
        const row = rows.value[result.channel - 1]
        if (row) row.working = result.working
      }
    }
    ElMessage.success(`通道 ${targets.join('、')} 已${working ? '开始' : '停止'}充电`)
  } catch (error) {
    ElMessage.error(`通道控制失败：${errorMessage(error)}`)
  } finally {
    busy.value = false
  }
}

const handleSelectionChange = (selection: ChannelRow[]) => {
  selectedRows.value = selection
}

const disposers: Array<() => void> = []

onMounted(() => {
  void refreshPorts()

  disposers.push(
    session.onOpen(() => {
      connected.value = true
      busy.value = false
      rxBuffer = new Uint8Array(0)
      lastError.value = ''
      lastUpdatedAt.value = ''
      resetChannels()
      void pollOnce()
    })
  )

  disposers.push(
    session.onClose(() => {
      connected.value = false
      stopPolling()
      clearPending(new Error('串口已断开'))
      rxBuffer = new Uint8Array(0)
      lastError.value = ''
      lastUpdatedAt.value = ''
      resetChannels()
    })
  )

  disposers.push(
    session.onData((payload) => {
      handleData(payload.data)
    })
  )

  disposers.push(
    session.onError((payload) => {
      lastError.value = payload.message
      ElMessage.error(`串口错误：${payload.message}`)
    })
  )
})

onUnmounted(() => {
  connected.value = false
  stopPolling()
  clearPending(new Error('页面已关闭'))
  disposers.forEach((dispose) => dispose())
  void session.close()
})
</script>

<template>
  <div class="workspace-page">
    <div class="page-stack">
      <section class="workspace-section">
        <div class="panel-title-row">
          <div class="panel-title">RS-485 连接</div>
          <el-tag :type="connected ? 'success' : 'info'" effect="plain">
            {{ connected ? '已连接' : '未连接' }}
          </el-tag>
        </div>
        <el-divider />
        <el-form label-position="top" class="connection-form">
          <el-form-item label="串口" class="endpoint-field">
            <el-select v-model="portPath" :disabled="connected" placeholder="选择串口">
              <el-option
                v-for="option in portOptions"
                :key="option.value"
                :label="option.label"
                :value="option.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="波特率" class="field-rate">
            <el-select
              v-model="baudRate"
              :disabled="connected"
              filterable
              allow-create
              default-first-option
            >
              <el-option v-for="rate in baudOptions" :key="rate" :label="String(rate)" :value="rate" />
            </el-select>
          </el-form-item>
          <el-form-item label="设备地址 (1~32)" class="address-field">
            <el-input-number
              v-model="address"
              :min="1"
              :max="32"
              :disabled="connected"
              controls-position="right"
            />
          </el-form-item>
          <el-form-item :label="`通道数 (1~${DKB08_MAX_CHANNELS})`" class="address-field">
            <el-input-number
              v-model="channelCount"
              :min="1"
              :max="DKB08_MAX_CHANNELS"
              :disabled="connected"
              controls-position="right"
            />
          </el-form-item>
          <div class="action-buttons connection-actions">
            <el-button type="primary" :icon="Connection" :disabled="connected" @click="connect">
              连接
            </el-button>
            <el-button :disabled="!connected" @click="disconnect">断开</el-button>
            <el-tooltip content="刷新串口">
              <el-button :icon="Refresh" aria-label="刷新串口" @click="refreshPorts" />
            </el-tooltip>
          </div>
        </el-form>
      </section>

      <section class="workspace-section">
        <div class="panel-title-row">
          <div class="panel-title">通道电流与充电控制</div>
          <div class="channel-toolbar">
            <span class="poll-status" :class="{'poll-status--error': Boolean(lastError)}">
              {{ pollStatusText }}
            </span>
            <el-button
              type="primary"
              :icon="VideoPlay"
              :disabled="controlDisabled"
              @click="controlChannels(true)"
            >
              开始充电
            </el-button>
            <el-button
              :icon="VideoPause"
              :disabled="controlDisabled"
              @click="controlChannels(false)"
            >
              停止充电
            </el-button>
          </div>
        </div>
        <el-divider />
        <el-table ref="tableRef" :data="rows" row-key="channel" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="48" />
          <el-table-column label="通道" width="120">
            <template #default="{row}">USB{{ row.channel }}</template>
          </el-table-column>
          <el-table-column label="充电状态">
            <template #default="{row}">
              <el-tag :type="row.working ? 'success' : 'info'" effect="plain" size="small">
                {{ row.working ? '充电中' : '已停止' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="实时电流">
            <template #default="{row}">
              <span class="current-value">{{ row.current }} mA</span>
            </template>
          </el-table-column>
        </el-table>
      </section>
    </div>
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

.connection-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.endpoint-field {
  width: 260px;
  max-width: 100%;
}

.field-rate {
  width: 130px;
}

.address-field {
  width: 170px;
}

.connection-actions {
  min-height: 32px;
}

.channel-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.poll-status {
  color: var(--app-text-secondary);
  font-size: 13px;
}

.poll-status--error {
  color: var(--el-color-danger);
}

.current-value {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
}

@media (max-width: 600px) {
  .endpoint-field {
    width: 100%;
  }
}
</style>
