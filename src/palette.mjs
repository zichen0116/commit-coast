// GIF uses a single transparent index. Keep the same color table on every
// frame so unchanged pixels never shift between shades as the train moves.
const TRANSPARENT = 255
const rgb = (bytes, i) => bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2]

function histogram(layers) {
  const colors = new Map()
  for (const [layer, bytes] of layers.entries()) {
    if (!(bytes instanceof Uint8ClampedArray || bytes instanceof Uint8Array) || bytes.length % 4) {
      throw new TypeError('Each layer must contain whole RGBA pixels.')
    }
    for (let i = 0; i < bytes.length; i += 4) {
      if (bytes[i + 3] < 128) continue
      const key = rgb(bytes, i)
      let point = colors.get(key)
      if (!point) {
        point = {
          key, r: bytes[i], g: bytes[i + 1], b: bytes[i + 2],
          count: 0, sprite: 0, index: 0, error: Infinity
        }
        colors.set(key, point)
      }
      point.count++
      if (layer > 0) point.sprite++
    }
  }
  return colors
}

// Give the eye's more sensitive green channel a little more weight.
function distance(a, b) {
  const r = a.r - b.r, g = a.g - b.g, blue = a.b - b.b
  return 2 * r * r + 3 * g * g + blue * blue
}

function consider(points, center, index) {
  for (const point of points) {
    const error = distance(point, center)
    if (error < point.error) {
      point.error = error
      point.index = index
    }
  }
}

// Move each non-sprite center toward the pixel-weighted mean. Snapping to a
// real sample keeps flat pixel-art fills exact and prevents duplicate centers.
function refine(points, centers, locked) {
  const groups = centers.map(() => [])
  for (const point of points) groups[point.index].push(point)
  let changed = false
  for (let i = locked; i < centers.length; i++) {
    const group = groups[i]
    if (group.length < 2) continue
    let r = 0, g = 0, b = 0, n = 0
    for (const p of group) {
      r += p.r * p.count
      g += p.g * p.count
      b += p.b * p.count
      n += p.count
    }
    const mean = { r: r / n, g: g / n, b: b / n }
    const best = group.reduce((a, b) => distance(a, mean) <= distance(b, mean) ? a : b)
    if (best !== centers[i]) {
      centers[i] = best
      changed = true
    }
  }
  if (changed) {
    for (const point of points) point.error = Infinity
    centers.forEach((center, i) => consider(points, center, i))
  }
  return changed
}

function choose(points) {
  points.sort((a, b) => b.sprite - a.sprite || b.count - a.count || a.key - b.key)
  if (points.length <= TRANSPARENT) {
    points.forEach((point, i) => { point.index = i })
    return points
  }

  // Even a one-pixel headlight matters. Reserve the sprite's flat colors
  // first, with a cap in case a caller passes a second gradient layer.
  const centers = points.slice(0, 32).filter(point => point.sprite)
  const locked = centers.length
  if (!locked) centers.push(points[0])
  centers.forEach((center, i) => consider(points, center, i))

  // Favor frequent fills, but soften their weight so a tiny high-contrast
  // detail can still win a slot over another nearly identical sky shade.
  for (const p of points) p.weight = Math.sqrt(p.count)
  while (centers.length < TRANSPARENT) {
    let best = points[0]
    for (const p of points) {
      if (p.error * p.weight > best.error * best.weight) best = p
    }
    consider(points, best, centers.length)
    centers.push(best)
  }
  if (refine(points, centers, locked)) refine(points, centers, locked)
  return centers
}

/** Layer zero is the background, subsequent layers are sprites. Returns
 * 256 packed 0xRRGGBB entries and a Uint8Array per input layer. Alpha below
 * 128 maps to index 255. All other pixels use indices 0 through 254. */
export function quantize(layers) {
  if (!Array.isArray(layers)) throw new TypeError('Expected an array of RGBA layers.')
  const colors = histogram(layers)
  const palette = Array(256).fill(0)
  choose([...colors.values()]).forEach((point, i) => { palette[i] = point.key })
  const indices = layers.map(bytes => {
    const out = new Uint8Array(bytes.length / 4)
    for (let i = 0; i < bytes.length; i += 4) {
      out[i / 4] = bytes[i + 3] < 128 ? TRANSPARENT : colors.get(rgb(bytes, i)).index
    }
    return out
  })
  return { palette, indices }
}
