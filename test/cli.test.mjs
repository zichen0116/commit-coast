import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../cli.mjs', import.meta.url))
const days = [{ date: '2025-01-01', count: 2 }, { date: '2025-12-31', count: 8 }]
const token = 'dummy-test-token'

// Exercise the entry point the same way the runner does. Stub all network
// calls in the child process and do not inherit any developer credentials.
function fixture(t) {
  const base = resolve(tmpdir())
  const cwd = mkdtempSync(join(base, 'commit-coast-'))
  t.after(() => {
    assert.equal(dirname(cwd), base)
    rmSync(cwd, { recursive: true })
  })
  const stub = `globalThis.fetch = async (url, options) => {
    if (url === 'https://api.github.com/graphql' &&
        options.headers.Authorization === 'Bearer ${token}' &&
        JSON.parse(options.body).variables.login === 'octocat') {
      const contributionDays = ${JSON.stringify(days)}.map(({ date, count }) => ({
        date, contributionCount: count, contributionLevel: 'FIRST_QUARTILE'
      }))
      const contributionCalendar = { weeks: [{ contributionDays }] }
      return Response.json({ data: { user: { contributionsCollection: { contributionCalendar } } } })
    }
    if (url === 'https://github-contributions-api.jogruber.de/v4/octocat?y=last' && !options.headers &&
        !process.env.GH_TOKEN && !process.env.GITHUB_TOKEN && !process.env.INPUT_TOKEN) {
      return Response.json({ contributions: ${JSON.stringify(days)} })
    }
    throw new Error('Unexpected request')
  }`
  function run(args, env = {}) {
    const preload = 'data:text/javascript,' + encodeURIComponent(stub)
    return spawnSync(process.execPath, ['--import', preload, cli, ...args], {
      cwd, encoding: 'utf8', timeout: 10_000,
      env: { SystemRoot: process.env.SystemRoot, PATH: process.env.PATH, ...env }
    })
  }
  const action = {
    GITHUB_ACTIONS: 'true', GITHUB_WORKSPACE: cwd, GITHUB_REPOSITORY_OWNER: 'octocat',
    INPUT_TOKEN: token, INPUT_THEME: 'sakura', INPUT_MOTION: 'false', INPUT_OUTPUT: 'assets/coast.svg'
  }
  return { cwd, run, action, read: path => readFileSync(join(cwd, path), 'utf8') }
}

test('help and invalid arguments leave the destination untouched', t => {
  const { cwd, run } = fixture(t)
  const help = run(['--help'])
  assert.equal(help.status, 0, help.stderr)
  assert.match(help.stdout, /--input/)
  for (const args of [[], ['--demo', '--theme', 'unknown'], ['--demo', '--user', 'a'], ['--user', 'x/y']]) {
    assert.equal(run(args).status, 1)
  }
  assert.equal(existsSync(join(cwd, 'coast.svg')), false)
})

test('demo creates an animated SVG and can replace it with a still from local JSON', t => {
  const { cwd, run, read } = fixture(t)
  const demo = run(['--demo'])
  assert.equal(demo.status, 0, demo.stderr)
  assert.match(read('coast.svg'), /@keyframes/)
  for (const data of [days, { contributions: days }]) {
    writeFileSync(join(cwd, 'days.json'), JSON.stringify(data))
    const result = run(['--input', 'days.json', '--user', 'label', '--still', '--theme', 'midnight'])
    assert.equal(result.status, 0, result.stderr)
    assert.match(result.stdout, /@label \(10 contributions\)/)
    assert.doesNotMatch(read('coast.svg'), /@keyframes/)
  }
  const before = read('coast.svg')
  writeFileSync(join(cwd, 'days.json'), '{')
  assert.equal(run(['--input', 'days.json']).status, 1)
  assert.equal(read('coast.svg'), before)
})

test('CLI chooses GraphQL for either token variable and the public endpoint otherwise', t => {
  const { read, run } = fixture(t)
  for (const env of [{}, { GH_TOKEN: token }, { GITHUB_TOKEN: token }]) {
    const result = run(['--user', '@octocat'], env)
    assert.equal(result.status, 0, result.stderr)
    assert.ok(![result.stdout, result.stderr, read('coast.svg')].join('').includes(token))
  }
})

test('the action writes into the workspace, supports nested paths and accepts booleans as strings', t => {
  const { run, action, read } = fixture(t)
  const result = run([], action)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /@octocat/)
  assert.doesNotMatch(read('assets/coast.svg'), /@keyframes/)
  const animated = run([], { ...action, INPUT_MOTION: 'true', INPUT_USERNAME: 'octocat' })
  assert.equal(animated.status, 0, animated.stderr)
  assert.match(read('assets/coast.svg'), /@keyframes/)
  assert.equal(run([], { ...action, INPUT_MOTION: 'sometimes' }).status, 1)
})

test('the action rejects traversal, unrelated files, and symlinked paths', t => {
  const { cwd, run, action, read } = fixture(t)
  writeFileSync(join(cwd, 'other.svg'), '<svg/>')
  mkdirSync(join(cwd, 'target'))
  symlinkSync(join(cwd, 'target'), join(cwd, 'linked'), 'junction')
  for (const path of ['../coast.svg', '/coast.svg', 'C:/coast.svg', '.git/hook.svg', 'README.md', 'other.svg', 'linked/coast.svg']) {
    const result = run([], { ...action, INPUT_OUTPUT: path })
    assert.equal(result.status, 1, path)
    assert.ok(!result.stderr.includes(token))
  }
  assert.equal(read('other.svg'), '<svg/>')
  assert.equal(existsSync(join(cwd, 'target/coast.svg')), false)
})
