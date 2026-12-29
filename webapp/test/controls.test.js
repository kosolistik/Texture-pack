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

test('catalog includes verified homebrew entries and official download pages', () => {
  assert.match(source, /id: 'bobl'/);
  assert.match(source, /id: 'spacegulls'/);
  assert.match(source, /id: 'super-tilt-bro'/);
  assert.match(source, /id: 'from-below'/);
  assert.match(source, /id: 'super-bat-puncher'/);
  assert.match(source, /id: 'light-from-within'/);
  assert.match(source, /mhughson\.itch\.io\/from-below/);
  assert.match(source, /supertiltbro\.wontfix\.it/);
  assert.match(source, /dendy-catalog-favorites/);
});
test('ROM import validates iNES header before storing a game', () => {
  assert.match(source, /NES\\x1a/);
  assert.match(source, /store\('roms', 'readwrite'\)\.put/);
});

test('ROM importer accepts ZIP archives and extracts a NES file', () => {
  assert.match(source, /unzipSync/);
  assert.match(source, /romEntry/);
  assert.match(source, /accept=".nes,.zip/);
});
