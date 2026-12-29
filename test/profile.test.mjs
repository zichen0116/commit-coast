import assert from 'node:assert/strict'
import test from 'node:test'
import { profileLinks } from '../src/profile.mjs'

const profile = 'https://github.com/Octo-cat'
const repo = profile + '/Octo-cat'
const api = 'https://api.github.com/repos/Octo-cat/Octo-cat'
const metadata = { default_branch: 'trunk' }
const file = { type: 'file', path: 'ReadMe.md', html_url: 'https://example.org/untrusted' }
const notFound = () => new Response(null, { status: 404 })

test('links to the actual branch and root file using anonymous GETs only', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async url => Response.json(url === api ? metadata : file))
  const result = await profileLinks(' @Octo-cat ')
  assert.equal(result.status, 'ready')
  assert.equal(result.url, repo + '/edit/trunk/ReadMe.md')
  assert.equal(result.workflowUrl, repo + '/new/trunk')
  assert.equal(result.profileUrl, profile)
  assert.deepEqual(mock.mock.calls.map(call => call.arguments[0]), [api + '/readme', api])
  for (const { arguments: [, options] } of mock.mock.calls) {
    assert.equal(options.method ?? 'GET', 'GET')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.equal(options.referrerPolicy, 'no-referrer')
    assert.equal(options.headers, undefined)
    assert.equal(options.body, undefined)
    assert.ok(options.signal instanceof AbortSignal)
  }
})

test('a matching GitHub blob path resolves the editor with one request', async t => {
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({
    ...file, html_url: repo.toLowerCase() + '/blob/team/stable/ReadMe.md'
  }))
  const result = await profileLinks('Octo-cat')
  assert.equal(mock.mock.callCount(), 1)
  assert.equal(result.url, repo + '/edit/team/stable/ReadMe.md')
  assert.equal(result.workflowUrl, repo + '/new/team/stable')
})

test('a missing public repo links to a prefilled form for the signed-in owner', async t => {
  const mock = t.mock.method(globalThis, 'fetch', notFound)
  const result = await profileLinks('Octo-cat')
  assert.equal(mock.mock.callCount(), 2)
  assert.equal(result.status, 'missing')
  assert.equal(result.workflowUrl, null)
  assert.equal(result.url, result.createUrl)
  const url = new URL(result.createUrl)
  assert.equal(url.origin + url.pathname, 'https://github.com/new')
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    owner: '@me', name: 'Octo-cat', visibility: 'public'
  })
})

test('a repo without a root README.md opens a new file editor', async t => {
  let readme
  t.mock.method(globalThis, 'fetch', async url => url === api ? Response.json(metadata) : readme)
  for (readme of [notFound(), Response.json({ ...file, path: 'docs/README.md' }), Response.json({ ...file, path: 'README.txt' })]) {
    const result = await profileLinks('Octo-cat')
    assert.equal(result.status, 'empty')
    assert.equal(result.workflowUrl, repo + '/new/trunk')
    assert.equal(result.url, repo + '/new/trunk?filename=README.md')
  }
})

test('encodes branch characters without adding query or fragment components', async t => {
  const branch = 'release/春+#1%2f'
  t.mock.method(globalThis, 'fetch', async url => Response.json(url === api ? { default_branch: branch } : file))
  const result = await profileLinks('Octo-cat')
  assert.equal(result.url, repo + '/edit/release/%E6%98%A5%2B%231%252f/ReadMe.md')
  assert.equal(result.workflowUrl, repo + '/new/release/%E6%98%A5%2B%231%252f')
})

test('rejects invalid logins before fetch and refuses malformed branches', async t => {
  let ref
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ default_branch: ref }))
  await assert.rejects(profileLinks('a/b'), { code: 'login' })
  assert.equal(mock.mock.callCount(), 0)
  for (ref of ['', undefined, null, 42, 'HEAD', 'main/../x', 'x?y', '//malicious', 'a b', 'a\\b', 'ref[1]', 'foo.lock']) {
    const result = await profileLinks('Octo-cat')
    assert.equal(result.status, 'unavailable')
    assert.equal(result.url, profile)
    assert.equal(result.workflowUrl, null)
  }
})

test('rate limits, outages and missing metadata leave a profile link', async t => {
  let response
  t.mock.method(globalThis, 'fetch', async () => response())
  for (response of [
    () => new Response(null, { status: 403 }),
    () => new Response(null, { status: 429 }),
    () => new Response('broken JSON'),
    () => { throw new TypeError('network failure') },
    () => { throw new DOMException('timeout', 'TimeoutError') }
  ]) {
    const result = await profileLinks('Octo-cat')
    assert.equal(result.status, 'unavailable')
    assert.equal(result.url, profile)
  }
  response = () => Response.json(metadata)
  const result = await profileLinks('Octo-cat')
  assert.equal(result.status, 'unavailable')
  assert.equal(result.workflowUrl, repo + '/new/trunk')
})

test('propagates caller cancellation instead of reporting a missing profile', async t => {
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    controller.abort()
    signal.throwIfAborted()
  })
  await assert.rejects(profileLinks('Octo-cat', { signal: controller.signal }), { name: 'AbortError' })
})
