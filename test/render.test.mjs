import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { calendar, demo } from '../src/calendar.mjs'
import { dimensions, grid, render, themes } from '../src/render.mjs'
import { en, zh } from '../site/strings.mjs'

for (const theme of themes) {
  test(`${theme} renders the committed example without external resources`, async () => {
    const output = render(demo(), { theme })
    assert.equal(output, await readFile(new URL(`../examples/${theme}.svg`, import.meta.url), 'utf8'))
    assert.doesNotMatch(output, /<script|<foreignObject|href="(?!#)|url\((?!#)/i)
    assert.match(output, /prefers-reduced-motion/)
    assert.doesNotMatch(render(demo(), { theme, motion: false }), /@keyframes|<animate|<style/)
    const ids = [...output.matchAll(/ id="([^"]+)"/g)].map(m => m[1])
    assert.equal(new Set(ids).size, ids.length)
    for (const ref of output.matchAll(/(?:href="|url\()#([\w-]+)/g)) assert.ok(ids.includes(ref[1]), ref[1])
    assert.ok(output.length < 60000)
  })
}

test('54 weeks fit the frame and one day produces one light', () => {
  const data = calendar([{date:'2022-01-01',count:1},{date:'2023-01-01',count:3}])
  assert.equal(data.weeks.length, 54)
  const pos = grid(data.weeks)
  assert.ok(pos.x > 0 && pos.x + pos.dx * 54 <= dimensions.width)
  assert.equal(render(data).match(/h8v7h-8z/g).length, 366)
  assert.equal(render(calendar([{date:'2023-01-01',count:0}])).match(/h8v7h-8z/g).length, 1)
})

test('rejects arbitrary XML in usernames and themes', () => {
  assert.throws(() => render(demo(), { login: '<svg/>' }))
  assert.throws(() => render(demo(), { theme: 'constructor' }))
})

test('highlights mark a merge day once, without embedding titles or external links', () => {
  const data = calendar([{date:'2026-12-29',count:4}])
  const pick = {date:'2026-12-29', title:'<script>bad()</script>', url:'https://example.org/'}
  const plain = render(data)
  const single = render(data, {highlights:[pick]})
  assert.notEqual(single, plain)
  assert.doesNotMatch(single, /bad\(\)|example\.org/)
  assert.equal(render(data, {highlights:[pick, pick]}), single)
  assert.equal(render(data, {highlights:[{date:'2026-12-28'}]}), plain)
})

test('all translated interface elements have matching text', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort())
  for (const [, key] of html.matchAll(/data-t="(\w+)"/g)) {
    assert.ok(en[key] && zh[key], key)
  }
})
