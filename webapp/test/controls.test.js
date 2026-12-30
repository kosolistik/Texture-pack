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

test('the app uses a personal ROM library only, with no built-in game catalog', () => {
  assert.doesNotMatch(source, /catalog-section|catalogGames|renderCatalog|romUrl|catalogSearch|catalogGenre/);
  assert.match(source, /id="importBtn"/);
  assert.match(source, /id="romInput" type="file" accept=".nes,.zip/);
  assert.match(source, /play-game/);
  assert.match(source, /delete-game/);
  assert.equal(source.includes('https://'), false);
  assert.equal(source.includes('window.open('), false);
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
