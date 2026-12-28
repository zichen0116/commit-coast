import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar, demo, fetchCalendar, fetchGraphQL, normalizeLogin } from '../src/calendar.mjs'

const day = (date, count) => ({ date, count })

test('accepts a GitHub login with an optional @, never a URL or query', () => {
  assert.equal(normalizeLogin('  @Octo-8-Cat '), 'Octo-8-Cat')
  assert.equal(normalizeLogin('Z'), 'Z')
  assert.equal(normalizeLogin('a'.repeat(39)), 'a'.repeat(39))
  for (const login of [null, 2, '', '@', '-a', 'b-', 'a--b', 'a/b', 'a b', 'x?y', '@@a', 'a'.repeat(40)]) {
    assert.throws(() => normalizeLogin(login), { code: 'login' })
  }
})

test('fills interior gaps, pads edge weeks, and computes streaks across Saturday and Sunday', () => {
  const days = [
    day('2024-03-03', 3), day('2024-02-28', 1), day('2024-03-02', 3), day('2024-03-01', 2)
  ]
  const original = structuredClone(days)
  const { weeks, ...stats } = calendar(days)
  assert.deepEqual(days, original)
  assert.deepEqual(weeks.map(week => week.map(d => d?.count ?? null)), [
    [null, null, null, 1, 0, 2, 3], [3, null, null, null, null, null, null]
  ])
  assert.deepEqual(weeks[0][4], { date: '2024-02-29', count: 0, level: 0 })
  assert.deepEqual(stats, {
    start: '2024-02-28', end: '2024-03-03', total: 9, activeDays: 4, longestStreak: 3,
    peak: { date: '2024-03-02', count: 3, level: 3 }
  })
})

test('infers missing levels from active days and keeps supplied levels', () => {
  const days = [0, 2, 3, 8, 16].map((n, i) => day('2024-09-0' + (i + 1), n))
  const levels = () => calendar(days).weeks.flat().filter(Boolean).map(d => d.level)
  assert.deepEqual(levels(), [0, 1, 2, 3, 4])
  days[1].level = 4
  assert.deepEqual(levels(), [0, 4, 2, 3, 4])
})

test('an empty activity history has a zero peak and no streak', () => {
  const result = calendar([day('2025-01-01', 0)])
  assert.equal(result.activeDays, 0)
  assert.equal(result.longestStreak, 0)
  assert.deepEqual(result.peak, { date: '2025-01-01', level: 0, count: 0 })
})

test('caps the date range before computing stats, including a 54th partial week', () => {
  const result = calendar([day('2009-07-08', 100), day('2023-01-01', 7)])
  assert.equal(result.start, '2022-01-01')
  assert.equal(result.total, 7)
  assert.equal(result.weeks.length, 54)
  assert.equal(result.weeks.flat().filter(Boolean).length, 366)
  assert.equal(result.weeks[53][0].count, 7)
})

test('rejects malformed, duplicate and unsafe entries', () => {
  const valid = day('2024-09-01', 2)
  for (const days of [
    null, {}, [], [null], [valid, valid], [day('2024-02-30', 0)], [day('2024-00-01', 0)],
    [day('2024-01-01T05:00:00Z', 0)], [day('2025-2-2', 0)],
    [valid, day('2024-09-02', Number.MAX_SAFE_INTEGER)],
    ...[-1, 1.2, Infinity, '1', null, Number.MAX_SAFE_INTEGER + 1].map(count => [{ ...valid, count }]),
    ...[-1, 1.2, 5, '1', null].map(level => [{ ...valid, level }])
  ]) {
    assert.throws(() => calendar(days), { code: 'calendar' })
  }
})

test('demo is self-contained, deterministic and contains all intensities', () => {
  const data = demo()
  const days = data.weeks.flat().filter(Boolean)
  assert.equal(days.length, 365)
  assert.deepEqual(new Set(days.map(d => d.level)), new Set([0, 1, 2, 3, 4]))
  assert.deepEqual(data, demo())
})

test('browser fetch only sends the public username and forwards cancellation', async t => {
  const signal = new AbortController().signal
  const contributions = [{ date: '2025-04-09', count: 4, level: 2 }]
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({ contributions }))
  assert.deepEqual(await fetchCalendar('@Octo-Cat', { signal }), calendar(contributions))
  const [url, options] = mock.mock.calls[0].arguments
  assert.equal(url, 'https://github-contributions-api.jogruber.de/v4/Octo-Cat?y=last')
  assert.equal(options.signal, signal)
  assert.equal(options.credentials, 'omit')
  assert.equal(options.headers, undefined)
  await assert.rejects(fetchCalendar('x?y=all'), { code: 'login' })
  assert.equal(mock.mock.callCount(), 1)
})

test('public API errors never produce a plausible fake calendar', async t => {
  let response
  t.mock.method(globalThis, 'fetch', async () => response)
  for (const [status, code] of [[404, 'missing'], [429, 'limited'], [503, 'service']]) {
    response = new Response(null, { status })
    await assert.rejects(fetchCalendar('user'), { code })
  }
  for (const body of ['<html>', '{}', '{"contributions":[]}', '{"contributions":[{"date":"bad"}]}']) {
    response = new Response(body)
    await assert.rejects(fetchCalendar('user'), { code: 'calendar' })
  }
})

test('aborted calendar requests propagate AbortError', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new DOMException('Cancelled', 'AbortError') })
  await assert.rejects(fetchCalendar('user'), { name: 'AbortError' })
})

function graphPayload(weeks) {
  return { data: { user: { contributionsCollection: { contributionCalendar: { weeks } } } } }
}

test('GraphQL uses a fixed endpoint, login variable, and GitHub intensity names', async t => {
  const weeks = [
    { contributionDays: [{ date: '2025-02-01', contributionCount: 0, contributionLevel: 'NONE' }] },
    { contributionDays: [{ date: '2025-02-02', contributionCount: 5, contributionLevel: 'FOURTH_QUARTILE' }] }
  ]
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(graphPayload(weeks)))
  const data = await fetchGraphQL('@Octo-Cat', 'test-token')
  const [url, options] = mock.mock.calls[0].arguments
  assert.equal(url, 'https://api.github.com/graphql')
  assert.equal(options.method, 'POST')
  assert.equal(options.headers.Authorization, 'Bearer test-token')
  assert.equal(options.redirect, 'error')
  assert.deepEqual(JSON.parse(options.body).variables, { login: 'Octo-Cat' })
  assert.ok(!options.body.includes('test-token'))
  assert.deepEqual(data.weeks.flat().filter(Boolean).map(d => d.level), [0, 4])
  assert.equal(data.total, 5)
})

test('GraphQL rejects partial data, unknown levels and missing credentials without exposing tokens', async t => {
  let response
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(response))
  await assert.rejects(fetchGraphQL('user', '   '), { code: 'auth' })
  assert.equal(mock.mock.callCount(), 0)
  for (const [payload, code] of [
    [{ data: { user: null } }, 'missing'],
    [{ errors: [{ type: 'NOT_FOUND' }] }, 'missing'],
    [{ errors: [{ message: 'invalid test-token' }], ...graphPayload([]) }, 'graphql'],
    [graphPayload([{}]), 'calendar'],
    [graphPayload([{ contributionDays: [{ date: '2025-02-02', contributionCount: 1 }] }]), 'calendar']
  ]) {
    response = payload
    await assert.rejects(fetchGraphQL('user', 'test-token'), error => {
      assert.equal(error.code, code)
      assert.doesNotMatch(error.message, /test-token/)
      return true
    })
  }
})
