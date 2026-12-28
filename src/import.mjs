import { calendar } from './calendar.mjs'

const DAY = 86_400_000
const MAX_BYTES = 5 * 1024 * 1024

function importError(message) {
  return Object.assign(new Error(message), { code: 'import' })
}

// Keep Git's author-local date as printed. UTC is just a stable way to step
// through calendar dates without a daylight-saving transition shifting a day.
function fromGit(text) {
  const counts = new Map()
  let last = -Infinity
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    const date = line.trim()
    if (!date) continue
    if (!counts.has(date)) {
      const time = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date + 'T00:00:00Z') : NaN
      if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date) {
        throw importError('Use one YYYY-MM-DD date per line or a contribution JSON file.')
      }
      last = Math.max(last, time)
    }
    counts.set(date, (counts.get(date) ?? 0) + 1)
  }

  const days = Array.from({ length: 365 }, (_, i) => {
    const date = new Date(last - (364 - i) * DAY).toISOString().slice(0, 10)
    return { date, count: counts.get(date) ?? 0 }
  })
  return calendar(days)
}

/**
 * Export a local repository with git log --format=%ad --date=short > days.txt
 * and open days.txt in the browser. One line counts as one commit.
 * JSON accepts daily {date, count, level?} entries in an array or under
 * the contributions key in a GitHub Contributions API response.
 */
export function parseFile(text) {
  const input = typeof text === 'string' ? text.trim() : ''
  if (!input) throw importError('Choose a non-empty file of Git dates or contribution JSON.')
  if (!input.startsWith('[') && !input.startsWith('{')) return fromGit(input)
  try {
    const data = JSON.parse(input)
    return calendar(Array.isArray(data) ? data : data?.contributions)
  } catch {
    // A native JSON parse error can include a snippet of the private file.
    throw importError('Use unique JSON dates, nonnegative counts and optional levels from 0 to 4.')
  }
}

/** Read UTF-8 or Windows PowerShell's UTF-16LE with BOM entirely on-device. */
export async function readCalendar(file) {
  if (file.size > MAX_BYTES) throw importError('Choose a file of 5 MB or less.')
  let text
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8'
    text = new TextDecoder(encoding, { fatal: true }).decode(bytes)
  } catch {
    throw importError('Could not read the file. Save as UTF-8 or UTF-16LE with BOM.')
  }
  return parseFile(text)
}
