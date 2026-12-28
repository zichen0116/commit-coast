import assert from 'node:assert/strict'
import test from 'node:test'
import { calendar } from '../src/calendar.mjs'
import { parseFile, readCalendar } from '../src/import.mjs'

test('Git dates count repeated commits and cover 365 days ending on the newest date', () => {
  const result = parseFile('\uFEFF2024-03-01  \r\n2023-03-02\r\n\r\n 2024-02-29\r\n2024-03-01\n2023-03-03')
  assert.equal(result.start, '2023-03-03')
  assert.equal(result.end, '2024-03-01')
  assert.equal(result.total, 4)
  assert.equal(result.activeDays, 3)
  assert.equal(result.longestStreak, 2)
  assert.equal(result.peak.date, '2024-03-01')
  assert.equal(result.peak.count, 2)
  const days = result.weeks.flat().filter(Boolean)
  assert.equal(days.length, 365)
  assert.equal(days[0].count, 1)
  assert.equal(days[1].count, 0)
})

test('one Git date gets 364 leading zeroes, independent of the current date', () => {
  const result = parseFile('1999-12-31')
  assert.equal(result.start, '1999-01-01')
  assert.equal(result.end, '1999-12-31')
  assert.equal(result.total, 1)
  assert.ok(result.weeks.flat().filter(Boolean).slice(0, 364).every(day => day.count === 0))
})

test('raw arrays and wrapped API responses retain JSON date ranges and levels', () => {
  const contributions = [{ date: '2025-05-22', count: 4, level: 3 }, { date: '2025-05-20', count: 1 }]
  for (const data of [contributions, { years: [], contributions }]) {
    assert.deepEqual(parseFile('\uFEFF' + JSON.stringify(data) + '\r\n'), calendar(contributions))
  }
})

test('invalid dates, full Git logs and malformed JSON never echo private data', () => {
  for (const text of [
    '', '\uFEFF  \n', '2025-02-29', '2024-02-30\n2026-01-01', '2024-1-01',
    'commit PRIVATE\nAuthor: PRIVATE', '2024-04-14 PRIVATE', '2024-04-14\nPRIVATE',
    '[PRIVATE]', '{"contributions":"PRIVATE"}', '[{"date":"PRIVATE","count":1}]', '[]'
  ]) {
    assert.throws(() => parseFile(text), error => {
      assert.equal(error.code, 'import')
      assert.doesNotMatch(error.message, /PRIVATE/)
      return true
    })
  }
})

test('browser File imports UTF-8 and PowerShell UTF-16LE locally', async t => {
  const requests = t.mock.method(globalThis, 'fetch', assert.fail)
  const text = '2024-12-27\r\n2024-12-26\r\n'
  for (const data of [text, '\uFEFF' + text, Buffer.from('\uFEFF' + text, 'utf16le')]) {
    const file = new File([data], 'days.txt')
    assert.deepEqual(await readCalendar(file), parseFile(text))
  }
  assert.equal(requests.mock.callCount(), 0)
})

test('large files are rejected before reading and decoding errors are sanitized', async () => {
  const large = { size: 5 * 1024 * 1024 + 1, arrayBuffer: assert.fail }
  await assert.rejects(readCalendar(large), /5 MB/)
  const invalid = new File([Uint8Array.of(0xff, 0xfe, 0x31)], 'PRIVATE')
  await assert.rejects(readCalendar(invalid), /UTF-8/)
  const unreadable = { size: 10, arrayBuffer: async () => { throw new Error('PRIVATE') } }
  await assert.rejects(readCalendar(unreadable), { code: 'import', message: /UTF-8/ })
})
