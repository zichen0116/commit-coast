import assert from 'node:assert/strict'
import test from 'node:test'
import { quantize } from '../src/palette.mjs'

const rgba = colors => new Uint8ClampedArray(colors.flatMap(c => [c >> 16, c >> 8 & 255, c & 255, 255]))

test('lossless for up to 255 colors, including opaque black', () => {
  const colors = Array.from({ length: 255 }, (_, i) => i * 0x010101)
  const { palette, indices } = quantize([rgba(colors), rgba([0, 0xfefefe])])
  assert.equal(palette.length, 256)
  assert.ok(indices.every(row => row instanceof Uint8Array && !row.includes(255)))
  assert.deepEqual(Array.from(indices[0], i => palette[i]), colors)
  assert.deepEqual(Array.from(indices[1], i => palette[i]), [0, 0xfefefe])
})

test('transparent pixels do not consume palette slots or recolor opaque pixels', () => {
  const bytes = new Uint8ClampedArray([12, 34, 56, 0, 77, 88, 99, 127, 12, 34, 56, 128])
  const { palette, indices } = quantize([new Uint8ClampedArray(8), bytes])
  assert.deepEqual(indices[0], Uint8Array.of(255, 255))
  assert.deepEqual(indices[1], Uint8Array.of(255, 255, 0))
  assert.equal(palette[0], 0x0c2238)
  assert.equal(palette[255], 0)
  assert.deepEqual(quantize([new Uint8ClampedArray(4)]).indices[0], Uint8Array.of(255))
})

test('compresses a 4096-shade sky while retaining rare text and one-pixel sprite details', () => {
  const colors = Array.from({ length: 4096 }, (_, i) => {
    const x = i % 64, y = i >> 6
    return (90 + 2 * x) << 16 | (40 + y) << 8 | (120 + Math.round((x - y) * 0.4))
  })
  const sky = rgba([...colors, ...colors, 0xffffff])
  const accents = [0x123456, 0x123455, 0xeba170, 0x253655, 0xbd7144]
  const sprite = rgba(accents)
  const before = sky.slice()
  const result = quantize([sky, sprite])
  assert.deepEqual(sky, before)
  assert.deepEqual(result, quantize([sky, sprite]))
  const { palette, indices: [background, foreground] } = result
  assert.equal(palette[background.at(-1)], 0xffffff)
  assert.deepEqual(Array.from(foreground, i => palette[i]), accents)
  assert.equal(new Set([...background, ...foreground]).size, 255)
  let error = 0
  for (let i = 0; i < background.length; i++) {
    const color = palette[background[i]]
    error += (sky[4 * i] - (color >> 16)) ** 2
    error += (sky[4 * i + 1] - (color >> 8 & 255)) ** 2
    error += (sky[4 * i + 2] - (color & 255)) ** 2
  }
  assert.ok(Math.sqrt(error / (3 * background.length)) < 2)
})

test('handles a gradient in the sprite layer and rejects malformed input', () => {
  const sprite = rgba(Array.from({ length: 512 }, (_, i) => i * 257))
  const { indices } = quantize([rgba([0xffffff]), sprite])
  assert.equal(indices[1].length, 512)
  assert.ok(!indices[1].includes(255))
  assert.throws(() => quantize([new Uint8ClampedArray(5)]), TypeError)
  assert.throws(() => quantize([[0, 0, 0, 255]]), TypeError)
})
