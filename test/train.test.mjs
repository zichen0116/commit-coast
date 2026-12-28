import test from 'node:test';
import assert from 'node:assert/strict';
import { train } from '../src/train.mjs';

test('each palette renders a self-contained three-car sprite', () => {
  const posters = ['sunset', 'midnight', 'sakura'].map(theme => train(theme, false));
  assert.equal(new Set(posters).size, 3);
  for (const poster of posters) {
    const ids = [...poster.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    const refs = [...poster.matchAll(/ href="#([^"]+)" xlink:href="#([^"]+)"/g)];
    assert.equal(refs.filter(([, id]) => id.endsWith('-car')).length, 3);
    for (const [, ref, legacyRef] of refs) {
      assert.equal(legacyRef, ref);
      assert.ok(ids.includes(ref), ref);
    }
    assert.doesNotMatch(poster, /<style|animation|<animate/);
    assert.match(poster, /translate\(151 93\)/);
  }
});

test('animated cars wrap by one frame width and honor reduced motion', () => {
  const moving = train();
  assert.match(moving, /prefers-reduced-motion:no-preference/);
  assert.match(moving, /translateX\(512px\)/);
  assert.match(moving, /translate\(-512\)/);
  assert.match(moving, /18s linear infinite/);
});

test('unknown themes fall back to sunset without interpolating input', () => {
  assert.equal(train('__proto__'), train('sunset'));
  assert.equal(train('"><script/>'), train('sunset'));
});
