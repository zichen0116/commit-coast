// Rasterize two layers once. Reusing the same palette for the entire trip
// keeps stationary pixel art steady, including during the wrap at the edge.
import { render, dimensions } from '../src/render.mjs'
import { train } from '../src/train.mjs'
import { quantize } from '../src/palette.mjs'
import { gif } from '../src/gif.mjs'

async function raster(svg) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const w = canvas.width = image.naturalWidth
    const h = canvas.height = image.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    return ctx.getImageData(0, 0, w, h).data
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function animate(state, progress) {
  const width = dimensions.width * 2
  const height = dimensions.height * 2
  const [scene, sprite] = await Promise.all([
    raster(render(state.data, { ...state, motion: false, withTrain: false })),
    raster(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
      width="420" height="62" viewBox="151 85 210 31" shape-rendering="crispEdges">
      ${train(state.theme, false)}</svg>`)
  ])
  const { palette, indices: [background, car] } = quantize([scene, sprite])
  const file = gif(width, height, palette)
  const step = 4
  const frames = width / step
  const strip = new Uint8Array(width * 62)
  const timing = i => Math.round(1800 * i / frames)
  for (let i = 0; i < frames; i++) {
    const left = (302 + i * step) % width
    const delay = timing(i + 1) - timing(i)
    // Cover both the old and new positions. During a wrap these are
    // disjoint, so send the whole rail strip in a single frame.
    const wrap = left < step || left + 420 > width
    const x = wrap ? 0 : left - step
    const w = wrap ? width : 420 + step
    for (let y = 0; y < 62; y++) {
      const start = (170 + y) * width + x
      strip.set(background.subarray(start, start + w), y * w)
      for (let j = 0; j < 420; j++) {
        const pixel = car[y * 420 + j]
        if (pixel !== 255) strip[y * w + (left + j) % width - x] = pixel
      }
    }
    if (i === 0) {
      const initial = background.slice()
      for (let y = 0; y < 62; y++) {
        initial.set(strip.subarray(y * w, y * w + w), (170 + y) * width + x)
      }
      file.frame(initial, { delay })
    } else {
      file.frame(strip.subarray(0, w * 62), { x, y: 170, width: w, height: 62, delay })
    }
    if (i % 12 === 0) {
      progress(Math.round((i + 1) * 100 / frames))
      await new Promise(done => setTimeout(done, 0))
    }
  }
  return file.finish()
}
