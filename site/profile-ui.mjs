import { fetchHighlights, highlightsMarkdown } from '../src/highlights.mjs'

const $ = id => document.getElementById(id)
const byDate = (a, b) => a.date.localeCompare(b.date)

function element(tag, text) {
  const el = document.createElement(tag)
  el.textContent = text
  return el
}

function workLink(item) {
  const link = element('a', item.title)
  link.href = item.url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  return link
}

export function initProfile({ state, messages, dialog, copy, refresh }) {
  let controller, choices, selected
  const signal = () => {
    controller?.abort()
    controller = new AbortController()
    return controller.signal
  }
  $('modal').addEventListener('close', () => {
    if (!$('modal').open) controller?.abort()
  })

  function reset() {
    controller?.abort()
    choices = undefined
    selected = new Map()
    $('picks').replaceChildren()
  }

  function drawWork() {
    $('highlights').hidden = !state.highlights.length
    $('workList').replaceChildren(...state.highlights.map(item => {
      const line = document.createElement('li')
      const label = element('span', item.date + ' · ' + item.repo + '#' + item.number)
      line.append(label, workLink(item))
      return line
    }))
  }

  $('copyWork').onclick = () => copy(highlightsMarkdown(state.highlights))

  function updateCount() {
    $('countWork').textContent = selected.size + ' / 3'
    for (const box of $('picks').querySelectorAll('input')) box.disabled = selected.size >= 3 && !box.checked
    $('clearWork').disabled = !selected.size
  }

  function list() {
    const term = $('filter').value.trim().toLowerCase()
    const results = choices.filter(item => (item.repo + ' ' + item.title + ' #' + item.number).toLowerCase().includes(term))
    $('pickStatus').textContent = results.length ? '' : choices.length ? messages().filterEmpty : messages().noWork
    $('picks').replaceChildren(...results.map(item => {
      const row = document.createElement('div')
      const label = document.createElement('label')
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = selected.has(item.url)
      box.onchange = () => {
        if (box.checked) selected.set(item.url, item)
        else selected.delete(item.url)
        updateCount()
      }
      const description = element('span', item.title)
      description.append(element('small', item.date + ' · ' + item.repo + '#' + item.number))
      label.append(box, description)
      const link = workLink(item)
      link.setAttribute('aria-label', item.repo + '#' + item.number)
      link.textContent = '↗'
      row.append(label, link)
      return row
    }))
    updateCount()
  }

  $('chooseWork').onclick = async () => {
    if (state.source !== 'live') return
    const current = signal()
    const t = messages()
    selected = new Map(state.highlights.map(item => [item.url, item]))
    $('filter').value = ''
    $('picks').replaceChildren()
    $('pickStatus').textContent = t.loading
    $('filter').disabled = $('applyWork').disabled = $('clearWork').disabled = true
    $('countWork').textContent = ''
    dialog('workPage')
    try {
      if (!choices) {
        const items = await fetchHighlights(state.login, state.data, {
          signal: AbortSignal.any([current, AbortSignal.timeout(15000)])
        })
        if (current.aborted) return
        const all = new Map(selected)
        for (const item of items) all.set(item.url, item)
        choices = [...all.values()]
      }
      $('filter').disabled = $('applyWork').disabled = false
      list()
    } catch (error) {
      if (!current.aborted) $('pickStatus').textContent = error.code === 'limited' ? t.limited : t.workError
    }
  }
  $('filter').oninput = list
  $('clearWork').onclick = () => { selected.clear(); list() }
  $('applyWork').onclick = () => {
    state.highlights = [...selected.values()].sort(byDate)
    $('sharedStatus').hidden = true
    $('modal').close()
    refresh()
    if (state.highlights.length) $('highlights').scrollIntoView({block:'nearest'})
  }

  return { reset, drawWork }
}
