const DAY = 86_400_000
const isoDate = time => new Date(time).toISOString().slice(0, 10)

function failure(code, message) {
  return Object.assign(new Error(message), { code })
}

export function normalizeLogin(input) {
  const login = typeof input === 'string' ? input.trim().replace(/^@/, '') : ''
  if (login.length > 39 || !/^[a-z0-9](?:-?[a-z0-9])*$/i.test(login)) {
    throw failure('login', 'Enter a GitHub username with up to 39 letters, numbers or single hyphens.')
  }
  return login
}

function invalidCalendar() {
  return failure('calendar', 'The contribution calendar is missing or invalid. Check the data and try again.')
}

function readDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw invalidCalendar()
  const time = Date.parse(date + 'T00:00:00Z')
  // Some engines silently roll February 30 into March.
  if (!Number.isFinite(time) || isoDate(time) !== date) throw invalidCalendar()
  return time
}

// Local imports can omit levels. Keep ties together at the first quartile
// containing their value, and leave GitHub's own levels untouched.
function quantiles(days) {
  const counts = days.map(day => day.count).filter(n => n > 0).sort((a, b) => a - b)
  return [1, 2, 3].map(i => counts[Math.ceil(i * counts.length / 4) - 1])
}

/** Convert daily counts to Sunday-first weeks. Internal gaps are zeroes.
 * Only the slots outside the date range in the edge weeks are null. */
export function calendar(days) {
  if (!Array.isArray(days) || !days.length) throw invalidCalendar()
  const byTime = new Map()
  let first = Infinity
  let last = -Infinity
  for (const entry of days) {
    const { date, count, level } = entry ?? {}
    const time = readDate(date)
    if (byTime.has(time) || !Number.isSafeInteger(count) || count < 0) throw invalidCalendar()
    if (level !== undefined && (!Number.isInteger(level) || level < 0 || level > 4)) throw invalidCalendar()
    byTime.set(time, { date, count, level })
    first = Math.min(first, time)
    last = Math.max(last, time)
  }

  // Bound the loop even for sparse files covering many years.
  first = Math.max(first, last - 365 * DAY)
  const window = []
  for (let time = first; time <= last; time += DAY) {
    window.push(byTime.get(time) ?? { date: isoDate(time), count: 0, level: 0 })
  }
  const thresholds = quantiles(window)
  const weeks = []
  let weekday = new Date(first).getUTCDay()
  let total = 0
  let activeDays = 0
  let streak = 0
  let longestStreak = 0
  let peak = window[0]
  for (const day of window) {
    if (day.level === undefined) {
      day.level = day.count === 0 ? 0 : 1 + thresholds.filter(limit => day.count > limit).length
    }
    if (!weeks.length || weekday === 0) weeks.push(Array(7).fill(null))
    weeks.at(-1)[weekday] = day
    weekday = (weekday + 1) % 7
    total += day.count
    if (!Number.isSafeInteger(total)) throw invalidCalendar()
    if (day.count > 0) activeDays++
    streak = day.count > 0 ? streak + 1 : 0
    longestStreak = Math.max(longestStreak, streak)
    if (day.count > peak.count) peak = day
  }
  return { weeks, total, activeDays, longestStreak, peak, start: isoDate(first), end: isoDate(last) }
}

/** A fictional year with launches, quieter weeks and a summer break. */
export function demo() {
  let seed = 321
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const intensity = [0.28, 0.58, 0.83, 0.44, 0.68, 0.99, 0.37, 0.66, 0.9, 0.53, 0.76, 0.96, 0.68, 0.49]
  return calendar(Array.from({ length: 365 }, (_, i) => {
    const time = Date.UTC(2025, 0, 1) + i * DAY
    const weekend = new Date(time).getUTCDay() % 6 === 0
    const pace = intensity[Math.floor(i / 28)]
    const active = random() < pace + (weekend ? -0.31 : 0.12)
    const count = active && (i < 173 || i > 185) ? 1 + Math.floor(random() ** 1.8 * pace * 32) : 0
    return { date: isoDate(time), count }
  }))
}

async function request(url, options) {
  let response
  try {
    response = await fetch(url, { credentials: 'omit', redirect: 'error', ...options })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    if (error.name === 'TimeoutError') throw failure('timeout', 'The calendar request timed out. Try again.')
    throw failure('network', 'Could not reach the calendar service. Check your connection and try again.')
  }
  if (response.status === 404) throw failure('missing', 'GitHub profile not found. Check the username.')
  if (response.status === 401) throw failure('auth', 'GitHub rejected the token. Check its validity.')
  if (response.status === 403 || response.status === 429) {
    throw failure('limited', 'Calendar access is limited. Try again later or check your permissions.')
  }
  if (!response.ok) throw failure('service', 'The calendar service is unavailable. Try again later.')
  try {
    return await response.json()
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw invalidCalendar()
  }
}

/** Browser preview. This request sends only the public username to the API. */
export async function fetchCalendar(login, { signal = AbortSignal.timeout(20_000) } = {}) {
  const url = 'https://github-contributions-api.jogruber.de/v4/' + normalizeLogin(login) + '?y=last'
  const data = await request(url, { signal })
  return calendar(data?.contributions)
}

const query = `query Calendar($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE']

/** CLI and GitHub Action only. Never include credentials in browser bundles. */
export async function fetchGraphQL(login, token) {
  if (typeof token !== 'string' || !token.trim()) throw failure('auth', 'A GitHub token is required.')
  const data = await request('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { login: normalizeLogin(login) } }),
    signal: AbortSignal.timeout(20_000)
  })
  if (data?.errors?.[0]?.type === 'NOT_FOUND' || data?.data?.user === null && !data.errors) {
    throw failure('missing', 'GitHub profile not found. Check the username.')
  }
  if (data?.errors?.length) {
    throw failure('graphql', 'GitHub could not load the calendar. Check token permissions and rate limits.')
  }
  const weeks = data?.data?.user?.contributionsCollection?.contributionCalendar?.weeks
  if (!Array.isArray(weeks)) throw invalidCalendar()
  return calendar(weeks.flatMap(week => {
    if (!Array.isArray(week?.contributionDays) || !week.contributionDays.length) throw invalidCalendar()
    return week.contributionDays.map(day => ({
      date: day?.date,
      count: day?.contributionCount,
      level: levels.indexOf(day?.contributionLevel)
    }))
  }))
}
