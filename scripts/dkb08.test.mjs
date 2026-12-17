import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildChannelControl,
  buildFrame,
  buildReadChannelStatus,
  buildReadCurrents,
  decodeChannelControl,
  decodeChannelCurrents,
  decodeChannelStatus,
  parseFrames,
} from '../src/utils/dkb08.ts'

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
const bytes = (text) => Uint8Array.from(text.trim().split(/\s+/), (b) => parseInt(b, 16))

const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

test('buildFrame 与文档示例一致', () => {
  assert.equal(hex(buildFrame(0xff, 0xdf)), '55ABFFDF00DE')
  assert.equal(hex(buildReadChannelStatus(1)), '55AB01D101002F')
  assert.equal(hex(buildReadCurrents(1)), '55AB01D501002B')
  assert.equal(hex(buildChannelControl(1, 1, true)), '55AB01E10201011C')
  assert.equal(hex(buildChannelControl(1, 2, false)), '55AB01E10202001E')
})

test('D5 解析全通道电流（文档示例 530mA）', () => {
  const frame = bytes(`55 AB 01 D5 11 00 02 12 ${'00 '.repeat(14).trim()} 2B`)
  const {frames, rest} = parseFrames(frame)
  assert.equal(rest.length, 0)
  assert.equal(frames.length, 1)
  assert.equal(frames[0].func, 0xd5)
  assert.equal(frames[0].address, 1)
  assert.deepEqual(decodeChannelCurrents(frames[0].data), [530, 0, 0, 0, 0, 0, 0, 0])
})

test('E1 解析通道控制结果', () => {
  const {frames} = parseFrames(bytes('55 AB 01 E1 02 01 01 1C'))
  assert.deepEqual(decodeChannelControl(frames[0].data), {channel: 1, working: true})
  assert.equal(decodeChannelControl(Uint8Array.of(9, 1)), null)
})

test('D1 解析全通道状态', () => {
  assert.deepEqual(decodeChannelStatus(Uint8Array.of(0, 0x80)), [true, false, false, false, false, false, false, false])
  assert.deepEqual(decodeChannelStatus(Uint8Array.of(0, 0x03)), [false, false, false, false, false, false, true, true])
  assert.equal(decodeChannelStatus(Uint8Array.of(1, 1)), null)
})

test('通道数量可配置', () => {
  assert.deepEqual(decodeChannelCurrents(Uint8Array.of(0, 0x01, 0x00, 0x00, 0x64)), [256, 100])
  assert.equal(decodeChannelCurrents(Uint8Array.of(0, 0x01)), null)

  assert.deepEqual(decodeChannelStatus(Uint8Array.of(0, 0x80), 4), [true, false, false, false])
  assert.deepEqual(
    decodeChannelStatus(Uint8Array.of(0, 0x80, 0x40), 16),
    [true, false, false, false, false, false, false, false, false, true, false, false, false, false, false, false]
  )
  assert.equal(decodeChannelStatus(Uint8Array.of(0, 0x80), 9), null)

  assert.deepEqual(decodeChannelControl(Uint8Array.of(12, 1), 16), {channel: 12, working: true})
  assert.equal(decodeChannelControl(Uint8Array.of(12, 1)), null)
})

test('parseFrames 处理拆包、粘包、前导干扰和校验错误', () => {
  const first = buildReadChannelStatus(1)
  const second = buildChannelControl(1, 2, false)

  let buffer = concat(Uint8Array.of(0x00, 0x55, 0x12), first.subarray(0, 4))
  let result = parseFrames(buffer)
  assert.equal(result.frames.length, 0)
  buffer = concat(result.rest, first.subarray(4), second)

  result = parseFrames(buffer)
  assert.equal(result.frames.length, 2)
  assert.equal(result.rest.length, 0)
  assert.equal(result.frames[0].func, 0xd1)
  assert.deepEqual(Array.from(result.frames[1].data), [2, 0])

  const corrupt = concat(Uint8Array.of(0x55, 0xab, 0x01, 0xd1, 0x01, 0x00, 0x00), first)
  result = parseFrames(corrupt)
  assert.equal(result.frames.length, 1)
  assert.equal(result.rest.length, 0)
  assert.equal(result.frames[0].func, 0xd1)
})
