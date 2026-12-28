import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { workflow } from '../src/workflow.mjs'

test('profile workflow example matches the default download', () => {
  const example = readFileSync(new URL('../examples/coast.yml', import.meta.url), 'utf8')
  assert.equal(workflow(), example.replaceAll('\r\n', '\n'))
})

test('only the validated theme and motion settings can change the workflow', () => {
  for (const theme of ['sunset', 'sakura', 'midnight']) {
    for (const motion of [true, false]) {
      const expected = workflow().replace('theme: sunset', 'theme: ' + theme)
        .replace("motion: 'true'", "motion: '" + motion + "'")
      assert.equal(workflow({ theme, motion, login: 'ignored', output: 'other.svg' }), expected)
    }
  }
  for (const theme of ['sunset\n      - run: unwanted', '__proto__', ['sunset'], null]) {
    assert.throws(() => workflow({ theme }), /theme/)
  }
  assert.throws(() => workflow({ motion: 'false' }), /boolean/)
})

test('publish only changed artwork on the default branch', () => {
  const yaml = workflow()
  assert.ok(yaml.includes("paths: ['.github/workflows/coast.yml']"))
  assert.ok(yaml.includes("github.ref_type == 'branch' && github.ref_name == github.event.repository.default_branch"))
  assert.match(yaml, /git add -- coast\.svg\n +if git diff --cached --quiet -- coast\.svg; then exit 0; fi/)
  assert.match(yaml, /git commit -m "[^"]+" -- coast\.svg\n +git push origin "HEAD:\$GITHUB_REF"/)
})
