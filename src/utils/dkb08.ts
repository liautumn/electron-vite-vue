// UPUS-DKB08 8 路充电控制板 RS-485 协议（默认 9600 8N1）

export const DKB08_HEADER = 0x55
export const DKB08_TYPE = 0xab
export const DKB08_DEFAULT_CHANNELS = 8
export const DKB08_MAX_CHANNELS = 32

export const FUNC_READ_CHANNEL_STATUS = 0xd1
export const FUNC_READ_CURRENT = 0xd5
export const FUNC_CHANNEL_CONTROL = 0xe1

export interface Dkb08Frame {
  address: number
  func: number
  data: Uint8Array
}

export const xorChecksum = (bytes: Uint8Array): number => {
  let result = 0
  for (const byte of bytes) result ^= byte
  return result
}

export const buildFrame = (address: number, func: number, data: number[] = []): Uint8Array => {
  const frame = new Uint8Array(6 + data.length)
  frame[0] = DKB08_HEADER
  frame[1] = DKB08_TYPE
  frame[2] = address
  frame[3] = func
  frame[4] = data.length
  frame.set(data, 5)
  frame[frame.length - 1] = xorChecksum(frame.subarray(0, frame.length - 1))
  return frame
}

export const buildReadChannelStatus = (address: number, channel = 0): Uint8Array =>
  buildFrame(address, FUNC_READ_CHANNEL_STATUS, [channel])

export const buildReadCurrents = (address: number, channel = 0): Uint8Array =>
  buildFrame(address, FUNC_READ_CURRENT, [channel])

export const buildChannelControl = (address: number, channel: number, working: boolean): Uint8Array =>
  buildFrame(address, FUNC_CHANNEL_CONTROL, [channel, working ? 1 : 0])

// 从字节流中提取完整且校验通过的帧，未消费的尾部字节留待下次拼接
export const parseFrames = (input: Uint8Array): { frames: Dkb08Frame[]; rest: Uint8Array } => {
  const frames: Dkb08Frame[] = []
  let offset = 0

  while (offset < input.length) {
    if (input[offset] !== DKB08_HEADER) {
      offset++
      continue
    }
    if (offset + 2 > input.length) break
    if (input[offset + 1] !== DKB08_TYPE) {
      offset++
      continue
    }
    if (offset + 5 > input.length) break

    const dataLength = input[offset + 4]
    const frameLength = 6 + dataLength
    if (offset + frameLength > input.length) break

    const raw = input.subarray(offset, offset + frameLength)
    if (xorChecksum(raw.subarray(0, frameLength - 1)) !== raw[frameLength - 1]) {
      offset++
      continue
    }

    frames.push({
      address: raw[2],
      func: raw[3],
      data: raw.slice(5, 5 + dataLength),
    })
    offset += frameLength
  }

  return {frames, rest: input.slice(offset)}
}

const readUint16BE = (bytes: Uint8Array, offset: number): number =>
  (bytes[offset] << 8) | bytes[offset + 1]

// D5 返回数据：数据 1 为通道号（0 表示全部），之后每 2 字节为一个大端的电流值（mA）
export const decodeChannelCurrents = (data: Uint8Array): number[] | null => {
  if (data[0] !== 0) return null
  const payloadLength = data.length - 1
  if (payloadLength < 2 || payloadLength % 2 !== 0) return null
  const channelCount = payloadLength / 2
  if (channelCount > DKB08_MAX_CHANNELS) return null
  return Array.from({length: channelCount}, (_, index) => readUint16BE(data, 1 + index * 2))
}

// D1 返回数据：数据 1 为通道号（0 表示全部），后续每个状态字节的二进制从左到右对应 8 路通道（1 工作中），多字节按通道顺序续接
export const decodeChannelStatus = (
  data: Uint8Array,
  channelCount = DKB08_DEFAULT_CHANNELS
): boolean[] | null => {
  if (data[0] !== 0) return null
  if (channelCount < 1 || channelCount > DKB08_MAX_CHANNELS) return null
  if (data.length < 1 + Math.ceil(channelCount / 8)) return null
  return Array.from({length: channelCount}, (_, index) => {
    const status = data[1 + Math.floor(index / 8)]
    return ((status >> (7 - (index % 8))) & 1) === 1
  })
}

// E1 返回数据：数据 1 为通道号，数据 2 为控制后的状态（0 停止，1 工作）
export const decodeChannelControl = (
  data: Uint8Array,
  channelCount = DKB08_DEFAULT_CHANNELS
): {channel: number; working: boolean} | null => {
  if (data.length !== 2) return null
  const [channel, state] = data
  if (channel < 1 || channel > channelCount || state > 1) return null
  return {channel, working: state === 1}
}
