import { demo, fetchCalendar, normalizeLogin } from '../src/calendar.mjs'
import { readCalendar } from '../src/import.mjs'
import { render, grid, dimensions, themes } from '../src/render.mjs'
import { palettes } from '../src/coast.mjs'
import { workflow } from '../src/workflow.mjs'
import { initProfile } from './profile-ui.mjs'
import { shareRefs, fetchShared } from '../src/highlights.mjs'
import { en, zh, errors } from './strings.mjs'

const $ = id => document.getElementById(id)
const all = selector => document.querySelectorAll(selector)
const params = new URLSearchParams(location.search)
const repo = 'https://github.com/zichen0116/commit-coast'
const state = {
  lang: params.get('lang') || (navigator.language.startsWith('zh') ? 'zh' : 'en'),
  theme: themes.includes(params.get('theme')) ? params.get('theme') : 'sunset',
  motion: params.get('motion') !== 'off' && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  data: demo(), source: 'demo', login: 'demo', highlights: [],
}
let messages, url, svg, timer, pending

function translate() {
  messages = state.lang === 'zh' ? zh : en
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en'
  for (const el of all('[data-t]')) el.textContent = messages[el.dataset.t]
  $('lang').textContent = state.lang === 'zh' ? 'English' : '中文'
  $('gallery').href = 'gallery/?lang=' + (state.lang === 'zh' ? 'zh' : 'en')
  $('username').placeholder = messages.username
  $('gif').title = messages.gifTitle
  $('username').setAttribute('aria-label', messages.username)
  $('filter').placeholder = messages.filter
  $('filter').setAttribute('aria-label', messages.filter)
  document.querySelector('.themes').setAttribute('aria-label', messages.theme)
  document.querySelector('dialog form button').setAttribute('aria-label', messages.close)
  $('error').hidden = true
}

function draw() {
  const { data, source, login, theme, motion } = state
  const viewing = !!state.sharedView
  $('editor').hidden = $('setup').hidden = $('copyWork').hidden = viewing
  $('sharedHead').hidden = !viewing
  if (viewing) {
    $('author').textContent = '@' + login + ' ↗'
    $('author').href = 'https://github.com/' + login
    $('makeOwn').href = './?theme=' + theme + '&lang=' + (state.lang === 'zh' ? 'zh' : 'en')
  }
  svg = render(data, state)
  if (url) URL.revokeObjectURL(url)
  url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  $('picture').src = url
  $('picture').alt = `@${login} · ${data.total} ${messages.contributions} · ${messages[theme]}`
  $('active').textContent = data.activeDays
  $('streak').textContent = data.longestStreak
  $('peak').textContent = data.peak.count
  $('peak').title = data.peak.count ? data.peak.date : ''
  $('source').textContent = messages[source]
  $('link').hidden = source === 'local'
  $('nextSteps').hidden = source !== 'live'
  profile.drawWork()
  const label = motion ? messages.pause : messages.play
  $('motion').title = label
  $('motion').setAttribute('aria-label', label)
  $('motion').querySelector('use').setAttribute('href', motion ? '#pause' : '#play')
  for (const button of all('[data-theme]')) {
    button.setAttribute('aria-pressed', String(theme === button.dataset.theme))
  }
  all('.levels i').forEach((el, i) => { el.style.backgroundColor = palettes[theme].grid[i] })
  hideTip()
}

function link() {
  const url = new URL(location.pathname, location.href)
  if (state.source === 'live') url.searchParams.set('user', state.login)
  if (state.highlights.length) url.searchParams.set('work', shareRefs(state.highlights))
  if (state.theme !== 'sunset') url.searchParams.set('theme', state.theme)
  if (!state.motion) url.searchParams.set('motion', 'off')
  if (params.has('lang') || state.lang === 'zh') url.searchParams.set('lang', state.lang)
  return url.href
}

function refresh() {
  draw()
  history.replaceState(null, '', link())
}

$('lang').onclick = () => {
  state.lang = state.lang === 'zh' ? 'en' : 'zh'
  params.set('lang', state.lang)
  translate()
  refresh()
}
$('motion').onclick = () => { state.motion = !state.motion; refresh() }
$('refine').onclick = () => { state.sharedView = false; draw() }
for (const button of all('[data-theme]')) {
  button.onclick = () => { state.theme = button.dataset.theme; refresh() }
}

async function load(file, { refs } = {}) {
  pending?.abort()
  const controller = pending = new AbortController()
  $('error').hidden = true
  $('sharedStatus').hidden = true
  for (const id of ['setup','chooseWork','link']) $(id).disabled = true
  $('generate').setAttribute('aria-busy', 'true')
  $('generate').firstElementChild.textContent = messages.loading
  try {
    const login = file ? 'local' : normalizeLogin($('username').value)
    const data = file ? await readCalendar(file) : await fetchCalendar(login, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])
    })
    if (controller.signal.aborted) return
    Object.assign(state, { data, login, source: file ? 'local' : 'live', highlights: [], sharedView: false })
    profile.reset()
    $('username').value = file ? '' : login
    if (refs) draw()
    else refresh()
    if (refs && !file) {
      $('sharedStatus').textContent = messages.loading
      $('sharedStatus').hidden = false
      let work
      try {
        work = await fetchShared(login, data, refs, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) })
      } catch {
        work = []
      }
      if (controller.signal.aborted) return
      state.highlights = work
      state.sharedView = work.length > 0
      $('sharedStatus').hidden = work.length === refs.split(',').length
      $('sharedStatus').textContent = messages.partial
      refresh()
    }
  } catch (error) {
    if (controller.signal.aborted) return
    $('error').textContent = state.lang === 'zh' ? errors[error.code] || errors.network : error.message
    $('error').hidden = false
  } finally {
    if (controller === pending) {
      for (const id of ['setup','chooseWork','link']) $(id).disabled = false
      $('generate').removeAttribute('aria-busy')
      $('generate').firstElementChild.textContent = messages.generate
    }
  }
}
$('lookup').onsubmit = event => { event.preventDefault(); load() }

// Map pointer coordinates to the same Sunday-first grid used by the SVG.
function hideTip() { $('tooltip').hidden = $('cursor').hidden = true }
function inspect(event) {
  const box = $('art').getBoundingClientRect()
  const sx = box.width / dimensions.width
  const sy = box.height / dimensions.height
  const { weeks } = state.data
  const pos = grid(weeks)
  const i = Math.floor(((event.clientX - box.left) / sx - pos.x) / pos.dx)
  const j = Math.floor(((event.clientY - box.top) / sy - pos.y) / pos.dy)
  const day = weeks[i]?.[j]
  if (!day) return hideTip()
  const x = sx * (pos.x + i * pos.dx)
  const y = sy * (pos.y + j * pos.dy)
  const tip = $('tooltip')
  tip.hidden = $('cursor').hidden = false
  tip.textContent = `${day.date} · ${day.count} ${messages.contributions}`
  tip.style.left = Math.min(box.width - tip.offsetWidth / 2, Math.max(tip.offsetWidth / 2, x + 4 * sx)) + 'px'
  tip.style.top = y + 'px'
  Object.assign($('cursor').style, { left: x + 'px', top: y + 'px', width: 8 * sx + 'px', height: 7 * sy + 'px' })
}
$('art').onpointermove = $('art').onpointerdown = inspect
$('art').onpointerleave = event => { if (event.pointerType !== 'touch') hideTip() }
document.addEventListener('pointerdown', e => { if (!$('art').contains(e.target)) hideTip() })

function toast(text) {
  const box = $($('modal').open ? 'status' : 'toast')
  clearTimeout(timer)
  $('status').hidden = $('toast').hidden = true
  box.hidden = false
  box.textContent = text
  timer = setTimeout(() => { box.hidden = true }, 3200)
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    toast(messages.copied)
  } catch {
    window.prompt(messages.copyError, text)
  }
}

function download(href, filename) {
  const a = document.createElement('a')
  a.href = href
  a.download = filename
  a.click()
}
$('link').onclick = () => copy(link())
$('svg').onclick = () => download(url, 'coast.svg')
$('gif').onclick = async () => {
  const snapshot = { ...state }
  const button = $('gif')
  const label = button.querySelector('span')
  button.disabled = true
  label.textContent = '0%'
  try {
    const { animate } = await import('./animate.mjs')
    const bytes = await animate(snapshot, n => { label.textContent = n + '%' })
    const file = URL.createObjectURL(new Blob([bytes], { type: 'image/gif' }))
    download(file, 'coast-' + snapshot.theme + '.gif')
    setTimeout(() => URL.revokeObjectURL(file), 60000)
  } catch {
    toast(messages.gifError)
  } finally {
    label.textContent = 'GIF'
    button.disabled = false
  }
}
$('png').onclick = async () => {
  const img = new Image()
  const src = URL.createObjectURL(new Blob([render(state.data, { ...state, motion: false })], { type: 'image/svg+xml' }))
  const filename = 'coast-' + state.theme + '.png'
  try {
    img.src = src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = dimensions.width * 4
    canvas.height = dimensions.height * 4
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    download(canvas.toDataURL('image/png'), filename)
  } catch {
    toast(messages.outputError)
  } finally {
    URL.revokeObjectURL(src)
  }
}

function dialog(id) {
  for (const section of all('#modal > section')) section.hidden = section.id !== id
  $('status').hidden = true
  $('modal').showModal()
  $('modal').scrollTop = 0
}

const profile = initProfile({ state, messages: () => messages, dialog, copy, refresh })
$('setup').onclick = () => {
  const local = state.source === 'local'
  const contents = $('yaml').textContent = workflow(state)
  const profile = state.login
  $('openGit').hidden = state.source !== 'live'
  if (state.source === 'live') {
    const target = new URL(`https://github.com/${profile}/${profile}/new/HEAD`)
    target.searchParams.set('filename', '.github/workflows/coast.yml')
    target.searchParams.set('value', contents)
    $('openGit').href = target.href
  }
  for (const el of all('#setupPage .row, #setupPage details, #setupPage p')) el.hidden = local
  const intro = document.querySelector('[data-t=setupIntro]')
  intro.hidden = false
  intro.textContent = local ? messages.localSetup : messages.setupIntro
  $('markdown').textContent = `[![Commit Coast](./coast.svg)](${repo})`
  dialog('setupPage')
}
$('copyYaml').onclick = () => copy($('yaml').textContent)
$('copyMD').onclick = () => copy($('markdown').textContent)
$('importFile').onclick = () => dialog('filePage')
$('copyCmd').onclick = () => copy($('cmd').textContent)
$('choose').onclick = () => $('file').click()
$('file').onchange = () => {
  const file = $('file').files[0]
  if (!file) return
  $('file').value = ''
  $('modal').close()
  load(file)
}
document.ondragover = e => { if (e.dataTransfer.types.includes('Files')) e.preventDefault() }
document.ondrop = e => {
  const file = e.dataTransfer.files[0]
  if (file) {
    e.preventDefault()
    if ($('modal').open) $('modal').close()
    load(file)
  }
}

translate()
draw()
if (params.has('user')) {
  $('username').value = params.get('user')
  load(undefined, { refs: params.get('work') })
}
