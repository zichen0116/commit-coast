const word = n => [n & 255, n >> 8]
const ascii = s => [...s].map(c => c.charCodeAt(0))
const valid = (n, min = 0, max = 65535) => Number.isInteger(n) && n >= min && n <= max

// GIF packs variable-width LZW codes least-significant bit first, then
// splits the byte stream into length-prefixed blocks of at most 255 bytes.
function compress(pixels, depth, table, chunks) {
  const block = new Uint8Array(256)
  let used = 0, bits = 0, pending = 0
  function flush() {
    block[0] = used
    chunks.push(block.slice(0, used + 1))
    used = 0
  }

  const clear = 1 << depth, end = clear + 1
  let next = end + 1, width = depth + 1
  const keys = new Uint32Array(4096)
  function reset() {
    // Clear only occupied slots in the shared prefix + color lookup table.
    while (next > end + 1) table[keys[--next]] = 0
    width = depth + 1
  }
  function write(code) {
    pending |= code << bits
    bits += width
    while (bits >= 8) {
      block[++used] = pending & 255
      if (used === 255) flush()
      pending >>>= 8
      bits -= 8
    }
    // The decoder learns a new phrase one emission later than the encoder.
    if (next === 1 << width && width < 12) width++
  }

  write(clear)
  let prefix = pixels[0]
  for (let i = 1; i < pixels.length; i++) {
    const color = pixels[i]
    const key = (prefix << depth) | color
    if (table[key]) {
      prefix = table[key]
      continue
    }
    write(prefix)
    if (next === 4096) {
      write(clear)
      reset()
    } else {
      keys[next] = key
      table[key] = next++
    }
    prefix = color
  }
  write(prefix)
  write(end)
  reset()
  if (bits) block[++used] = pending
  if (used) flush()
  flush() // Zero-length terminator.
}

/** Looping GIF89a with one shared palette of packed 0xRRGGBB colors.
 * Frames are opaque rectangles in row-major order. Pixels outside each
 * rectangle persist. Delay is in hundredths of a second.
 */
export function gif(canvasWidth, canvasHeight, palette) {
  if (!valid(canvasWidth, 1) || !valid(canvasHeight, 1)) throw new RangeError('Invalid GIF dimensions')
  const count = palette?.length
  if (!valid(count, 1, 256)) throw new RangeError('Use 1 to 256 GIF colors')
  const depth = Math.max(1, Math.ceil(Math.log2(count)))
  const colors = new Uint8Array(3 << depth)
  for (let i = 0; i < count; i++) {
    const rgb = palette[i]
    if (!valid(rgb, 0, 0xffffff)) throw new RangeError('Invalid RGB color')
    colors.set([rgb >> 16, rgb >> 8, rgb], 3 * i)
  }
  const chunks = [
    Uint8Array.of(...ascii('GIF89a'), ...word(canvasWidth), ...word(canvasHeight), 0xf0 | (depth - 1), 0, 0),
    colors,
    Uint8Array.of(0x21, 0xff, 11, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0)
  ]
  const minCodeSize = Math.max(2, depth)
  const table = new Uint16Array(4096 << minCodeSize)
  let output, frames = 0
  return {
    frame(pixels, { x = 0, y = 0, width = canvasWidth, height = canvasHeight, delay = 8 } = {}) {
      if (output) throw new Error('GIF is already finished')
      if (!valid(x) || !valid(y) || !valid(width, 1, canvasWidth - x) || !valid(height, 1, canvasHeight - y)) {
        throw new RangeError('GIF frame exceeds the canvas')
      }
      if (!valid(delay)) throw new RangeError('Invalid GIF delay')
      if (!(pixels instanceof Uint8Array) || pixels.length !== width * height) {
        throw new RangeError('Expected one byte per GIF pixel')
      }
      if (count < 256) {
        for (const pixel of pixels) if (pixel >= count) throw new RangeError('Unknown palette index')
      }
      chunks.push(Uint8Array.of(
        0x21, 0xf9, 4, 4, ...word(delay), 0, 0, // Disposal 1 keeps the canvas.
        0x2c, ...word(x), ...word(y), ...word(width), ...word(height), 0, minCodeSize
      ))
      compress(pixels, minCodeSize, table, chunks)
      frames++
      return this
    },
    finish() {
      if (!frames) throw new Error('A GIF needs at least one frame')
      if (output) return output
      output = new Uint8Array(chunks.reduce((size, chunk) => size + chunk.length, 1))
      let offset = 0
      for (const chunk of chunks) {
        output.set(chunk, offset)
        offset += chunk.length
      }
      output[offset] = 0x3b
      chunks.length = 0
      return output
    }
  }
}
