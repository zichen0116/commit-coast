import assert from 'node:assert/strict'
import test from 'node:test'
import { fetchHighlights, fetchShared, highlightsMarkdown, shareRefs } from '../src/highlights.mjs'

const data = { start: '2024-02-28', end: '2024-03-01' }
const login = 'Blue-Sky'
const repo = 'Coast-Team/railway.js'
const publicURL = 'https://github.com/' + repo + '/pull/'
const apiURL = 'https://api.github.com/repos/' + repo
const pull = (number, date = '2024-02-29') => ({
  title: 'Update the skyline', repo, number, date, url: publicURL + number
})
const result = (number, merged = '2024-02-29T08:01:00Z') => ({
  number, title: pull(number).title, html_url: publicURL + number, user: { login },
  repository_url: apiURL, pull_request: { merged_at: merged, html_url: publicURL + number },
  closed_at: '2024-03-01T18:00:00Z'
})
const full = (n, date = '2024-02-29') => ({
  number: n, title: pull(n).title, html_url: publicURL + n, user: { login },
  base: { repo: { full_name: repo, private: false, visibility: 'public' } },
  merged: true, merged_at: date + 'T08:01:00Z'
})

test('search uses one public request and the real UTC merge dates, including both boundaries', async t => {
  const signal = new AbortController().signal
  const items = [result(1, '2024-02-28T00:00:00Z'), result(2), result(3, '2024-02-29T08:02:00Z'),
    result(4, '2024-03-01T23:59:59Z'), result(4, '2024-03-01T23:59:59Z')]
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ items }))
  const found = await fetchHighlights('@blue-sky', data, { signal })
  assert.deepEqual(found, [pull(4, data.end), pull(3), pull(2), pull(1, data.start)])
  assert.equal(mock.mock.callCount(), 1)
  const [href, options] = mock.mock.calls[0].arguments
  const url = new URL(href)
  assert.equal(url.origin + url.pathname, 'https://api.github.com/search/issues')
  assert.equal(url.searchParams.get('q'), 'is:pr is:merged is:public author:blue-sky merged:2024-02-28..2024-03-01')
  assert.equal(url.searchParams.get('per_page'), '100')
  assert.deepEqual(options, { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
})

test('ignores wrong authors, unrelated URLs, issues and impossible or unknown merge times', async t => {
  const items = [null, {}, { ...result(1), user: null }, { ...result(1), user: { login: 'not-me' } },
    { ...result(1), title: '  ' }, { ...result(1), title: {} }, { ...result(1), number: 2 },
    { ...result(1), repository: { private: true } }, { ...result(1), repository_url: 'https://other.org' },
    { ...result(1), html_url: 'https://example.org/' + repo + '/pull/1' },
    { ...result(1), pull_request: { ...result(1).pull_request, html_url: publicURL + '2' } },
    { ...result(1), pull_request: null }, ...[null, '2024-03-02T00:00:00Z', '2024-02-27T11:00:00Z',
      '2024-02-30T00:00:00Z', '2024-02-29T24:00:00Z', '2024-02-29', '2024-02-29T12:00:00+01:00']
      .map(time => result(1, time))]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ items }))
  assert.deepEqual(await fetchHighlights(login, data), [])
})

test('keeps at most 50 matches and rejects bad input before fetch', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    items: Array.from({ length: 100 }, (_, i) => result(i + 1))
  }))
  await assert.rejects(fetchHighlights('foo search:secret', data), { code: 'login' })
  await assert.rejects(fetchHighlights(login, { ...data, start: '2024-02-30' }), { code: 'range' })
  await assert.rejects(fetchHighlights(login, { ...data, end: '2024-01-01' }), { code: 'range' })
  assert.equal(mock.mock.callCount(), 0)
  assert.equal((await fetchHighlights(login, data)).length, 50)
})

test('Markdown and shared IDs describe only the selected PRs in chronological order', () => {
  const selected = [pull(5), pull(9, data.start)]
  assert.equal(highlightsMarkdown([]), '')
  assert.equal(highlightsMarkdown(selected), [
    '1. 2024-02-28 · [`Coast-Team/railway.js#9` — Update the skyline](' + publicURL + '9)',
    '2. 2024-02-29 · [`Coast-Team/railway.js#5` — Update the skyline](' + publicURL + '5)'
  ].join('\n'))
  assert.equal(shareRefs(selected), repo + '/9,' + repo + '/5')
  assert.equal(shareRefs([]), '')
  assert.equal(selected[0].number, 5)
  for (const fn of [highlightsMarkdown, shareRefs]) {
    for (const bad of [null, [null], [pull(1), pull(1)], [pull(1), pull(2), pull(3), pull(4)],
      [{ ...pull(1), number: '1' }], [{ ...pull(1), date: '2024-02-30' }],
      [{ ...pull(1), url: publicURL + '1)\n- bad' }], [{ ...pull(1), title: '' }]]) {
      assert.throws(() => fn(bad), { code: 'highlights' })
    }
  }
})

test('PR titles stay literal in one Markdown link, with no mentions or additional issue refs', () => {
  const title = '修复 @org/team #20 <img> ``x``\n![abc](https://example.org) [link](evil) &lt; \\] \u202e**x**'
  const md = highlightsMarkdown([{ ...pull(2), title }])
  assert.match(md, /修复 &#64;org\/team &#35;20 &#60;img&#62;/)
  assert.doesNotMatch(md, /[\r\n@<>\u202e]| #20|https:\/\/example|&lt;|\*\*x\*\*/)
  assert.equal(md.match(/\]\(/g).length, 1)
  assert.ok(md.endsWith('](' + publicURL + '2)'))
})

test('shared refs cannot supply URLs, aliases, arguments, traversal or excess requests', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(full(1)))
  for (const refs of [null, 1, 'a/b/0', 'a/b/1.0', 'a/b/0001', 'a/b/1e3', 'a/b/9007199254740992',
    'a/b/1,c/d/2,e/f/3,g/h/4', 'a/b/1,A/B/1', 'a/b/1,', 'a/b/1,d/../2', 'a/./1',
    'a/b%2Fc/1', 'a/b/1/../x', 'a/b/1/2', 'a/b/1?foo', 'a/b/1#bar', '//x/1',
    'a--b/repo/2', '@a/b/1', 'a/x\\y/5', 'https://third-party.example/repo/1']) {
    await assert.rejects(fetchShared(login, data, refs), { code: 'highlights' })
  }
  assert.deepEqual(await fetchShared(login, data, ''), [])
  assert.equal(mock.mock.callCount(), 0)
})

test('shared links resolve to the correct public pulls and tolerate one removed entry', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async url => {
    if (url.endsWith('/1')) return new Response(null, { status: 404 })
    if (url.endsWith('/2')) return Response.json(full(2))
    return Response.json(full(3, data.start))
  })
  const signal = new AbortController().signal
  const result = await fetchShared(login, data, shareRefs([pull(1), pull(2), pull(3)]), { signal })
  assert.deepEqual(result, [pull(3, data.start), pull(2)])
  assert.equal(mock.mock.callCount(), 3)
  for (const [index, invocation] of mock.mock.calls.entries()) {
    assert.deepEqual(invocation.arguments, [apiURL + '/pulls/' + (index + 1),
      { signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' }])
  }
})

test('shared responses must verify author, real date, original number and public base repo', async t => {
  let body
  t.mock.method(globalThis, 'fetch', async () => Response.json(body))
  for (body of [null, {}, full(2), full(1, '2024-03-02'), { ...full(1), user: { login: 'other' } },
    { ...full(1), merged: false }, { ...full(1), merged_at: null }, { ...full(1), base: null },
    ...[{ private: true }, { full_name: 'someone/else' }, { visibility: 'internal' }]
      .map(change => ({ ...full(1), base: { repo: { ...full(1).base.repo, ...change } } }))]) {
    assert.deepEqual(await fetchShared(login, data, repo + '/1'), [])
  }
})

test('API failures do not leak server messages, and cancellation propagates', async t => {
  let handler
  t.mock.method(globalThis, 'fetch', async () => handler())
  for (const [status, code] of [[403, 'limited'], [429, 'limited'], [502, 'service'], [200, 'highlights']]) {
    handler = () => new Response('private message', { status })
    await assert.rejects(fetchHighlights(login, data), { code })
    await assert.rejects(fetchShared(login, data, repo + '/1'), { code })
  }
  handler = () => { throw new DOMException('Cancelled', 'AbortError') }
  await assert.rejects(fetchShared(login, data, repo + '/1'), { name: 'AbortError' })
  handler = () => { throw new DOMException('Timeout', 'TimeoutError') }
  await assert.rejects(fetchHighlights(login, data), { code: 'timeout' })
  handler = () => { throw new Error('private message') }
  await assert.rejects(fetchHighlights(login, data), { code: 'network' })
})
