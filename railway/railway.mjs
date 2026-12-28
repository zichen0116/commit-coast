import { demo } from '../src/calendar.mjs'
import { render } from '../src/render.mjs'

const byId = id => document.getElementById(id)
const scene = byId('scene')
const slider = byId('distance')
const play = byId('play')

// The same two <use> elements as the exported SVG. Only the simulator
// replaces their CSS clock so the reader can stop on the very last frame.
scene.innerHTML = render(demo())
const svg = scene.querySelector('svg')
svg.setAttribute('viewBox', '0 0 512 123')
svg.setAttribute('height', '246')
svg.setAttribute('aria-label', 'A train crossing a seaside railway at sunset')
const pair = svg.querySelector('.cc-train')
const copy = pair.lastElementChild
let frame, start

function draw() {
  const distance = slider.valueAsNumber
  pair.setAttribute('transform', 'translate(' + distance + ')')
  const left = Math.max(0, Math.min(210, distance - 151))
  const seconds = (18 * distance / 512).toFixed(2)
  byId('clock').value = seconds + ' s'
  byId('readout').textContent = copy.style.display === 'none'
    ? (210 - left) + ' units visible · ' + left + ' missing'
    : left + ' units in copy · ' + (210 - left) + ' in original'
}

function pause() {
  cancelAnimationFrame(frame)
  frame = null
  play.textContent = 'Play'
}

function tick(now) {
  slider.value = ((now - start) % 18000) * 512 / 18000
  draw()
  frame = requestAnimationFrame(tick)
}

play.onclick = () => {
  if (frame != null) return pause()
  start = performance.now() - slider.valueAsNumber * 18000 / 512
  play.textContent = 'Pause'
  frame = requestAnimationFrame(tick)
}
slider.oninput = () => { pause(); draw() }
byId('edge').onclick = () => {
  pause()
  slider.value = 256
  draw()
}
for (const id of ['one', 'two']) {
  byId(id).onclick = () => {
    copy.style.display = id === 'one' ? 'none' : ''
    byId('one').setAttribute('aria-pressed', id === 'one')
    byId('two').setAttribute('aria-pressed', id === 'two')
    draw()
  }
}
draw()
byId('options').hidden = byId('controls').hidden = false

const file = new Blob([byId('svg-code').textContent], { type: 'image/svg+xml' })
byId('download').href = byId('preview').src = URL.createObjectURL(file)
byId('sample').hidden = false
