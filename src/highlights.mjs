import { normalizeLogin } from './calendar.mjs'

function failure(code, message) {
  return Object.assign(new Error(message), { code })
}

function isDay(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  const time = Date.parse(day + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(day)
}

function cleanTitle(title) {
  // Keep untrusted titles on one line and prevent bidirectional overrides.
  if (typeof title !== 'string') return ''
  return title.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/[\s\u0000-\u001f\u007f-\u009f]+/g, ' ').trim()
}

function validRepoAndNumber(repo, number) {
  if (!Number.isSafeInteger(number) || number < 1 || typeof repo !== 'string') return false
  const [owner, name, ...extra] = repo.split('/')
  if (extra.length || !name || name === '.' || name === '..' || !/^[\w.-]{1,100}$/.test(name)) return false
  return owner.length <= 39 && /^[a-z0-9](?:-?[a-z0-9])*$/i.test(owner)
}

const pullURL = (repo, number) => `https://github.com/${repo}/pull/${number}`

function searchScope(login, data) {
  const author = normalizeLogin(login).toLowerCase()
  const { start, end } = data ?? {}
  if (!isDay(start) || !isDay(end) || end < start) throw failure('range', 'Choose a valid calendar range.')
  return { author, start, end }
}

function parsePull(item, { author, start, end }, ref) {
  const merged = ref ? item?.merged_at : item?.pull_request?.merged_at
  // A PR's updated_at and closed_at are not necessarily its merge time.
  if (typeof merged !== 'string' || !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?Z$/.test(merged)) return
  const date = merged.slice(0, 10)
  const time = Date.parse(merged)
  if (!isDay(date) || !Number.isFinite(time) || date < start || date > end) return
  if (typeof item.user?.login !== 'string' || item.user.login.toLowerCase() !== author) return
  if (item.repository?.private || (item.repository?.visibility && item.repository.visibility !== 'public')) return
  const title = cleanTitle(item.title)
  const { number, html_url: url } = item
  if (!title || typeof url !== 'string') return
  const repo = url.split('/').slice(3, 5).join('/')
  if (!validRepoAndNumber(repo, number) || url !== pullURL(repo, number)) return
  if (ref) {
    const base = item.base?.repo
    if (item.merged !== true || base?.full_name !== repo || base.private !== false) return
    if (base.visibility != null && base.visibility !== 'public') return
    if (repo.toLowerCase() !== ref.repo.toLowerCase() || number !== ref.number) return
  }
  if (item.repository_url != null && item.repository_url !== 'https://api.github.com/repos/' + repo) return
  if (item.pull_request?.html_url != null && item.pull_request.html_url !== url) return
  return { time, pull: { title, repo, number, date, url } }
}

async function request(path, signal) {
  let response, body
  try {
    response = await fetch('https://api.github.com' + path, {
      signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer'
    })
    if (response.ok) body = await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw error
    if (error.name === 'TimeoutError') throw failure('timeout', 'GitHub search timed out. Try again.')
    if (response) throw failure('highlights', 'GitHub returned invalid search results.')
    throw failure('network', 'Could not reach GitHub. Check your connection and try again.')
  }
  if (response.status === 403 || response.status === 429) {
    throw failure('limited', 'GitHub search is rate limited. Try again later.')
  }
  if (response.status === 404 || response.status === 410) return null
  if (!response.ok) throw failure('service', 'GitHub search is unavailable. Try again later.')
  return body
}

/** One opt-in, unauthenticated request. Search can sort by update, not merge,
 * so sort the returned page by the verified merge timestamp before limiting. */
export async function fetchHighlights(login, data, { signal = AbortSignal.timeout(20_000) } = {}) {
  const scope = searchScope(login, data)
  const query = new URLSearchParams({
    q: `is:pr is:merged is:public author:${scope.author} merged:${scope.start}..${scope.end}`,
    sort: 'updated', order: 'desc', per_page: '100'
  })
  const body = await request('/search/issues?' + query, signal)
  if (!Array.isArray(body?.items)) throw failure('highlights', 'GitHub returned invalid search results.')
  const unique = new Map()
  for (const item of body.items) {
    const parsed = parsePull(item, scope)
    if (parsed) unique.set(parsed.pull.url.toLowerCase(), parsed)
  }
  return [...unique.values()].sort((a, b) => b.time - a.time).slice(0, 50).map(entry => entry.pull)
}

// Keep the entire caption inside one explicit link. Escape control characters
// of Markdown, HTML, mentions and issue references as literal glyphs.
function label(title) {
  return title.replace(/[&<>@#!\[\]\\`|*_~$]|:(?=\/\/)|\.(?=\w)/g, c => `&#${c.charCodeAt(0)};`)
}

function selection(items) {
  if (!Array.isArray(items) || items.length > 3) throw failure('highlights', 'Choose up to three pull requests.')
  const seen = new Set()
  const selected = items.map(item => {
    const { repo, number, url, date } = item ?? {}
    const title = cleanTitle(item?.title)
    if (!title || !isDay(date) || !validRepoAndNumber(repo, number) || url !== pullURL(repo, number) || seen.has(url.toLowerCase())) {
      throw failure('highlights', 'Choose distinct GitHub pull requests with valid merge dates.')
    }
    seen.add(url.toLowerCase())
    return { title, repo, number, url, date }
  })
  return selected.sort((a, b) => a.date.localeCompare(b.date))
}

/** Format only the user's explicit choices, revalidating every target. */
export function highlightsMarkdown(items) {
  return selection(items)
    .map(({ repo, number, date, title, url }, i) =>
      `${i + 1}. ${date} · [\`${repo}#${number}\` — ${label(title)}](${url})`)
    .join('\n')
}

/** Only include stable identifiers in a share link. Never trust shared titles. */
export function shareRefs(items) {
  return selection(items).map(({ repo, number }) => `${repo}/${number}`).join(',')
}

function parseRefs(refs) {
  const invalid = () => failure('highlights', 'Invalid shared pull request references.')
  // 39 owner characters + 100 repo + 16 numeric + 2 slashes per reference.
  if (typeof refs !== 'string' || refs.length > 3 * 157 + 2) throw invalid()
  const parts = refs.split(',')
  if (parts.length > 3 || new Set(parts.map(s => s.toLowerCase())).size !== parts.length) throw invalid()
  return parts.map(part => {
    const [owner, name, digits] = part.split('/')
    const number = Number(digits)
    const repo = owner + '/' + name
    if (!validRepoAndNumber(repo, number) || part !== `${repo}/${number}`) throw invalid()
    return { repo, number }
  })
}

/** Recheck public visibility, author and actual merge date for every reference.
 * A removed or inaccessible PR shouldn't hide the remaining valid choices. */
export async function fetchShared(login, data, refs, { signal = AbortSignal.timeout(20_000) } = {}) {
  const scope = searchScope(login, data)
  if (refs === '') return []
  const targets = parseRefs(refs)
  const results = await Promise.allSettled(targets.map(async ref => {
    const item = await request(`/repos/${ref.repo}/pulls/${ref.number}`, signal)
    return parsePull(item, scope, ref)?.pull
  }))
  const aborted = results.find(r => r.reason?.name === 'AbortError')
  if (aborted) throw aborted.reason
  const items = results.flatMap(r => r.value ? [r.value] : [])
  const failed = results.find(r => r.status === 'rejected')
  if (!items.length && failed) throw failed.reason
  return selection(items)
}
