import { profileLinks } from '../src/profile.mjs'
import { fetchHighlights, highlightsMarkdown } from '../src/highlights.mjs'
import { workflow } from '../src/workflow.mjs'

const $ = id => document.getElementById(id)
const byDate = (a, b) => a.date.localeCompare(b.date)
const snippet = '[![Commit Coast](./coast.svg)](https://github.com/zichen0116/commit-coast)'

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

export function initProfile({ state, messages, artwork, dialog, copy, refresh }) {
  let controller, choices, links, selected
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
    choices = links = undefined
    selected = new Map()
    $('picks').replaceChildren()
    $('mini').removeAttribute('src')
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

  function showLink(info) {
    const t = messages()
    const { status, url, workflowUrl } = info
    $('editProfile').href = url
    $('editProfile').textContent = status === 'local' ? t.localEdit : t[status]
    $('where').textContent = t[status + 'Hint'].replaceAll('{login}', state.login)
    $('recheck').hidden = !['missing', 'empty', 'unavailable'].includes(status)
    $('openGit').hidden = !workflowUrl
    if (workflowUrl) {
      const target = new URL(workflowUrl)
      target.searchParams.set('filename', '.github/workflows/coast.yml')
      target.searchParams.set('value', $('yaml').textContent)
      $('openGit').href = target.href
    } else {
      $('openGit').removeAttribute('href')
    }
  }

  async function locate() {
    if (state.source === 'local') {
      return showLink({ status: 'local', url: 'https://github.com/' })
    }
    if (links?.status === 'ready') return showLink(links)
    const current = signal()
    $('editProfile').textContent = messages().checking
    $('editProfile').removeAttribute('href')
    $('where').textContent = ''
    $('recheck').hidden = $('openGit').hidden = true
    try {
      const found = await profileLinks(state.login, { signal: current })
      if (current.aborted) return
      links = found
      showLink(found)
    } catch {
      if (!current.aborted) showLink({ status: 'unavailable', url: 'https://github.com/' + state.login })
    }
  }

  function open() {
    const t = messages()
    const demo = state.source === 'demo'
    $('demoPrompt').hidden = !demo
    $('guide').hidden = demo
    if (demo) {
      $('demoName').value = $('username').value
      dialog('setupPage')
      $('demoName').focus()
      return
    }
    for (const el of $('guide').querySelectorAll('details')) el.open = false
    $('mini').src = artwork()
    $('snapshotNote').textContent = state.motion ? t.snapshot : t.snapshotStill
    $('saveArt').querySelector('span').textContent = t.saveArt
    $('pasteWork').hidden = !state.highlights.length
    $('auto').hidden = state.source !== 'live'
    $('yaml').textContent = workflow(state)
    const work = highlightsMarkdown(state.highlights)
    $('markdown').textContent = $('autoCode').textContent = snippet + (work ? '\n\n' + work : '')
    dialog('setupPage')
    locate()
  }

  $('setup').onclick = $('quickSetup').onclick = open
  $('recheck').onclick = locate
  $('saveArt').onclick = () => {
    $('svg').click()
    $('saveArt').querySelector('span').textContent = messages().saved
  }
  $('copyYaml').onclick = () => copy($('yaml').textContent)
  $('copyMD').onclick = $('copyAuto').onclick = () => copy($('markdown').textContent)
  $('copyWork').onclick = $('pasteLinks').onclick = () => copy(highlightsMarkdown(state.highlights))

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

  return { reset, drawWork, open }
}
