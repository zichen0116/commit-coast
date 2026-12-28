import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fetchCalendar } from '../src/calendar.mjs'

const site = new URL('https://zichen0116.github.io/commit-coast/')
async function asset(path, mime, marker) {
  const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(20000) })
  assert.equal(response.status, 200, `${path} HTTP ${response.status}`)
  assert.match(response.headers.get('content-type') || '', mime)
  assert.ok((await response.text()).includes(marker), `Unexpected contents at ${path}`)
}

const svg = await readFile('smoke/coast.svg', 'utf8')
assert.match(svg, /<title>@octocat · [0-9]+ GitHub contributions/)
await Promise.all([
  asset('./', /text\/html/, 'Commit Coast'),
  asset('site/app.mjs', /javascript/, 'fetchCalendar'),
  asset('site/animate.mjs', /javascript/, 'quantize'),
  asset('examples/sunset.svg', /image\/svg\+xml/, 'cc-train')
])
const result = await fetchCalendar('octocat')
assert.ok(result.weeks.length >= 52, 'Expected a year of weekly public contributions')
console.log('Published Action, website, sample SVG and public calendar passed.')
