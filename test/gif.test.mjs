import assert from 'node:assert/strict'
import test from 'node:test'
import { gif } from '../src/gif.mjs'

test('writes a looping GIF89a with a padded RGB table and 80 ms default', () => {
  const bytes = gif(1, 1, [0x123456]).frame(Uint8Array.of(0)).finish()
  assert.ok(bytes instanceof Uint8Array)
  const text = new TextDecoder()
  assert.equal(text.decode(bytes.subarray(0, 6)), 'GIF89a')
  assert.deepEqual([...bytes.subarray(6, 19)], [1, 0, 1, 0, 0xf0, 0, 0, 18, 52, 86, 0, 0, 0])
  assert.equal(text.decode(bytes.subarray(22, 33)), 'NETSCAPE2.0')
  assert.deepEqual([...bytes.subarray(33, 46)], [3, 1, 0, 0, 0, 0x21, 0xf9, 4, 4, 8, 0, 0, 0])
  assert.deepEqual([...bytes.slice(-6)], [2, 2, 0x44, 1, 0, 0x3b])
})

test('LZW grows from three to four bits at the decoder boundary', () => {
  const bytes = gif(4, 1, [0, 1, 2, 3]).frame(Uint8Array.of(0, 1, 2, 3)).finish()
  // Clear, 0, 1, 2 at three bits each. Then 3 and end at four bits each.
  assert.deepEqual([...bytes.slice(-7)], [2, 3, 0x44, 0x34, 0x05, 0, 0x3b])
})

test('rectangular updates preserve the canvas and encode little-endian offsets and delay', () => {
  const enc = gif(1024, 416, [0, 0xffffff])
  enc.frame(new Uint8Array(1024 * 416))
  enc.frame(Uint8Array.of(1), { x: 1023, y: 415, width: 1, height: 1, delay: 303 })
  const bytes = enc.finish()
  assert.ok(bytes.length < 2000, 'solid frame should compress to far below its pixel count')
  assert.deepEqual([...bytes.slice(-24, -6)], [
    0x21, 0xf9, 4, 4, 47, 1, 0, 0,
    0x2c, 255, 3, 159, 1, 1, 0, 1, 0, 0
  ])
  assert.deepEqual(enc.finish(), bytes)
  assert.throws(() => enc.frame(new Uint8Array(1024 * 416)), /finished/)
})

test('large noisy frames span sub-blocks and start with clean dictionaries', () => {
  const enc = gif(256, 256, Array.from({ length: 256 }, (_, n) => n))
  let seed = 11
  const noise = Uint8Array.from({ length: 65536 }, () => (seed = seed * 16807 % 2147483647) % 256)
  const bytes = enc.frame(noise).frame(noise).finish()
  const start = 13 + 768 + 19
  let at = start + 18
  assert.equal(bytes[at++], 8)
  assert.equal(bytes[at], 255)
  while (bytes[at]) at += bytes[at] + 1
  assert.equal(bytes[at++], 0)
  assert.deepEqual(bytes.subarray(start, at), bytes.subarray(at, -1))
})

test('rejects invalid sizes, colors, delays and indices before appending a frame', () => {
  for (const args of [[0, 1, [0]], [1, 65536, [0]], [1, 1, []], [1, 1, Array(257).fill(0)], [1, 1, [-1]]]) {
    assert.throws(() => gif(...args), RangeError)
  }
  const enc = gif(1, 1, [0])
  for (const opts of [{ x: 1 }, { y: -1 }, { height: 0 }, { width: 1.5 }, { delay: 65536 }]) {
    assert.throws(() => enc.frame(Uint8Array.of(0), opts), RangeError)
  }
  assert.throws(() => enc.frame(Uint8Array.of(1)), /palette/)
  assert.throws(() => enc.frame(new Uint8Array(2)), /pixel/)
  assert.throws(() => enc.finish(), /frame/)
})
