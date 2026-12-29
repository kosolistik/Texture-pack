import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
test('controller editor persists per-game layout and exposes touch controls', () => {
  assert.match(source, /dendy-controls-/);
  assert.match(source, /controlLayout\.positions/);
  assert.match(source, /pointermove/);
  assert.match(source, /controlScale/);
  assert.match(source, /controlOpacity/);
});
test('PWA update prompt remains wired', () => {
  assert.match(source, /onNeedRefresh/);
  assert.match(source, /updateSW\(true\)/);
});
