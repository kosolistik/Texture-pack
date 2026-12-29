import { NES, Controller } from 'jsnes';
import { registerSW } from 'virtual:pwa-register';
import './style.css';

const $ = (s) => document.querySelector(s);
const DB_NAME = 'dendy-classic-library';
const DB_VERSION = 1;
let db;
let emulator = null;
let frameHandle = 0;
let lastFrame = 0;
let imageData = null;
let currentRomId = null;
let updateSW;
let updateAvailable = false;

const app = $('#app');
app.innerHTML = `
  <header class="topbar">
    <div class="brand-mark">8<span>BIT</span></div>
    <div class="brand-copy"><strong>DENDY CLASSIC</strong><small>ТВОЯ РЕТРО-КОЛЛЕКЦИЯ</small></div>
    <button class="icon-button" id="installBtn" aria-label="Установить приложение" hidden>⇩</button>
  </header>
  <main>
    <section class="hero">
      <div class="hero-copy"><span class="eyebrow">КЛАССИКА ЖИВЁТ</span><h1>Вернись<br>в <em>8-битную</em><br>эпоху.</h1><p>Твои любимые приключения — в одном месте.</p></div>
      <div class="hero-cartridge"><div class="cart-label">DENDY<br><b>CLASSIC</b><i>★</i></div></div>
    </section>
    <section class="section-head"><div><span class="eyebrow">ТВОЯ КОЛЛЕКЦИЯ</span><h2>Мои игры</h2></div><button class="primary small" id="importBtn">＋ Добавить игру</button><input id="romInput" type="file" accept=".nes,application/octet-stream" hidden></section>
    <div id="library" class="library"><div class="empty-state"><div class="pixel-icon">?</div><strong>Пока пусто</strong><p>Добавь свой файл игры .nes с телефона — он останется в твоей коллекции.</p><button class="primary" id="emptyImport">Выбрать игру</button></div></div>
    <section class="feature-row">
      <article class="feature-card"><span class="feature-icon">◈</span><div><b>Твои игры</b><small>Файлы хранятся на устройстве</small></div></article>
      <article class="feature-card"><span class="feature-icon">⌁</span><div><b>Работает офлайн</b><small>После первой загрузки</small></div></article>
    </section>
    <section class="update-card"><div class="update-orb">↻</div><div class="update-copy"><b>Обновление приложения</b><small id="updateStatus">Версия 0.1.0 · Проверяй новые возможности</small></div><button class="outline" id="checkUpdate">Проверить</button></section>
    <footer>НЕОФИЦИАЛЬНЫЙ НЕЗАВИСИМЫЙ ПРОЕКТ · НЕ СВЯЗАН С NINTENDO</footer>
  </main>
  <section id="player" class="player hidden">
    <div class="player-top"><button id="backBtn" class="back-button">← БИБЛИОТЕКА</button><span id="playingTitle">ИГРА</span><button id="pauseBtn" class="outline">Пауза</button></div>
    <div class="screen-frame"><div class="screen-glow"><canvas id="screen" width="256" height="240"></canvas><div id="screenHint">ВЫБЕРИ ИГРУ</div></div></div>
    <div class="game-tools"><button id="saveBtn" class="outline">Сохранить</button><button id="loadSaveBtn" class="outline">Загрузить</button><button id="resetBtn" class="outline">Сброс</button><button id="fullBtn" class="outline">⛶</button></div>
    <div class="touch-area">
      <div class="dpad">
        <button data-key="up" class="up">▲</button><button data-key="left" class="left">◀</button><button data-key="right" class="right">▶</button><button data-key="down" class="down">▼</button><span class="dpad-center"></span>
      </div>
      <div class="action-pad"><button data-key="select" class="small-key">SELECT</button><button data-key="start" class="small-key">START</button><button data-key="b" class="action b">B</button><button data-key="a" class="action a">A</button></div>
    </div>
    <div class="control-caption">СЕНСОРНОЕ УПРАВЛЕНИЕ · УДЕРЖИВАЙ КНОПКИ ДЛЯ ДВИЖЕНИЯ</div>
  </section>
  <div id="toast" class="toast" role="status"></div>
`;

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('roms')) database.createObjectStore('roms', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('saves')) database.createObjectStore('saves', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function store(name, mode = 'readonly') { return db.transaction(name, mode).objectStore(name); }
function requestResult(request) {
  return new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
}
function toast(message) {
  const node = $('#toast'); node.textContent = message; node.classList.add('show');
  setTimeout(() => node.classList.remove('show'), 2600);
}
function formatSize(bytes) { return bytes < 1024 * 1024 ? (bytes / 1024).toFixed(0) + ' КБ' : (bytes / 1024 / 1024).toFixed(1) + ' МБ'; }
async function listRoms() {
  const games = await requestResult(store('roms').getAll());
  const library = $('#library');
  if (!games.length) {
    library.innerHTML = '<div class="empty-state"><div class="pixel-icon">?</div><strong>Пока пусто</strong><p>Добавь свой файл игры .nes с телефона — он останется в твоей коллекции.</p><button class="primary" id="emptyImport">Выбрать игру</button></div>';
    $('#emptyImport').onclick = () => $('#romInput').click();
    return;
  }
  library.innerHTML = games.map(game => `<article class="game-card"><div class="game-cover"><span>8</span><b>BIT</b><i>★</i></div><div class="game-info"><strong>${escapeHtml(game.name)}</strong><small>${formatSize(game.size)} · NES</small><div class="game-actions"><button class="primary play-game" data-id="${game.id}">Играть</button><button class="delete-game" data-id="${game.id}" aria-label="Удалить игру">×</button></div></div></article>`).join('');
  library.querySelectorAll('.play-game').forEach(button => button.onclick = () => playGame(button.dataset.id));
  library.querySelectorAll('.delete-game').forEach(button => button.onclick = async () => {
    await requestResult(store('roms', 'readwrite').delete(button.dataset.id)); await listRoms(); toast('Игра удалена из коллекции');
  });
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

$('#importBtn').onclick = () => $('#romInput').click();
$('#emptyImport').onclick = () => $('#romInput').click();
$('#romInput').onchange = async (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  if (!/\.nes$/i.test(file.name)) { toast('Пока поддерживаются файлы .nes'); event.target.value = ''; return; }
  if (file.size < 16 || file.size > 64 * 1024 * 1024) { toast('Размер файла не похож на корректную NES-игру'); event.target.value = ''; return; }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 4)) !== 'NES\x1a') { toast('Файл не прошёл проверку формата iNES'); event.target.value = ''; return; }
  const id = crypto.randomUUID();
  await requestResult(store('roms', 'readwrite').put({ id, name: file.name.replace(/\.nes$/i, ''), size: file.size, data: bytes, added: Date.now() }));
  event.target.value = ''; await listRoms(); toast('Игра добавлена в твою коллекцию');
};

async function playGame(id) {
  const game = await requestResult(store('roms').get(id)); if (!game) return;
  stopEmulator();
  currentRomId = id;
  $('#playingTitle').textContent = game.name.toUpperCase();
  $('#screenHint').classList.add('hidden');
  $('#player').classList.remove('hidden'); $('main').classList.add('hidden'); $('.topbar').classList.add('hidden');
  const canvas = $('#screen'); const ctx = canvas.getContext('2d', { alpha: false });
  imageData = ctx.createImageData(256, 240);
  try {
    emulator = new NES({
      emulateSound: false,
      onFrame(frame) {
        const pixels = imageData.data;
        for (let i = 0; i < frame.length; i++) {
          const pixel = frame[i] >>> 0, p = i * 4;
          pixels[p] = (pixel >>> 16) & 255;
          pixels[p + 1] = (pixel >>> 8) & 255;
          pixels[p + 2] = pixel & 255;
          pixels[p + 3] = 255;
        }
        ctx.putImageData(imageData, 0, 0);
      }
    });
    emulator.loadROM(game.data);
    lastFrame = 0;
    const loop = (time) => {
      if (!emulator) return;
      if (time - lastFrame >= 1000 / 60) { emulator.frame(); lastFrame = time; }
      frameHandle = requestAnimationFrame(loop);
    };
    frameHandle = requestAnimationFrame(loop);
  } catch (error) {
    stopEmulator(); toast('Не удалось запустить эту игру: ' + (error?.message || 'ошибка ROM'));
  }
}
function stopEmulator() { if (frameHandle) cancelAnimationFrame(frameHandle); frameHandle = 0; emulator = null; }
function returnLibrary() { stopEmulator(); $('#player').classList.add('hidden'); $('#screenHint').classList.remove('hidden'); $('main').classList.remove('hidden'); $('.topbar').classList.remove('hidden'); }
$('#backBtn').onclick = returnLibrary;
$('#pauseBtn').onclick = () => {
  if (!emulator) return;
  if (frameHandle) { cancelAnimationFrame(frameHandle); frameHandle = 0; $('#pauseBtn').textContent = 'Продолжить'; }
  else { lastFrame = 0; const loop = (t) => { if (!emulator) return; if (t-lastFrame >= 1000/60) { emulator.frame(); lastFrame=t; } frameHandle=requestAnimationFrame(loop); }; frameHandle=requestAnimationFrame(loop); $('#pauseBtn').textContent='Пауза'; }
};
$('#resetBtn').onclick = () => { if (emulator) { emulator.reset(); toast('Игра перезапущена'); } };
$('#saveBtn').onclick = async () => {
  if (!emulator || !currentRomId) return;
  await requestResult(store('saves', 'readwrite').put({ id: currentRomId, state: emulator.toJSON() })); toast('Состояние игры сохранено');
};
$('#loadSaveBtn').onclick = async () => {
  if (!emulator || !currentRomId) return;
  const save = await requestResult(store('saves').get(currentRomId));
  if (!save) { toast('Для этой игры пока нет сохранения'); return; }
  emulator.fromJSON(save.state); toast('Сохранение загружено');
};
$('#fullBtn').onclick = () => $('#player').requestFullscreen?.();

const keyMap = {
  up: Controller.BUTTON_UP, down: Controller.BUTTON_DOWN, left: Controller.BUTTON_LEFT, right: Controller.BUTTON_RIGHT,
  a: Controller.BUTTON_A, b: Controller.BUTTON_B, start: Controller.BUTTON_START, select: Controller.BUTTON_SELECT
};
document.querySelectorAll('[data-key]').forEach(button => {
  const code = keyMap[button.dataset.key];
  const down = (event) => { event.preventDefault(); button.classList.add('pressed'); if (emulator && code !== undefined) emulator.buttonDown(1, code); };
  const up = (event) => { event.preventDefault(); button.classList.remove('pressed'); if (emulator && code !== undefined) emulator.buttonUp(1, code); };
  button.addEventListener('pointerdown', down);
  ['pointerup','pointercancel','pointerleave'].forEach(name => button.addEventListener(name, up));
  button.addEventListener('contextmenu', event => event.preventDefault());
});

$('#checkUpdate').onclick = async () => {
  if (updateAvailable) { updateSW(true); return; }
  if (!('serviceWorker' in navigator)) { toast('Обновления недоступны в этом браузере'); return; }
  $('#updateStatus').textContent = 'Проверяем новую версию…';
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (registration) await registration.update();
    if (!updateAvailable) { $('#updateStatus').textContent = 'У тебя последняя версия'; toast('Обновлений пока нет'); }
  } catch { $('#updateStatus').textContent = 'Не удалось проверить обновления'; }
};

let deferredInstall;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); deferredInstall = event; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $('#installBtn').hidden = true; };
window.addEventListener('appinstalled', () => toast('DENDY CLASSIC установлено!'));

updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    updateAvailable = true;
    $('#updateStatus').textContent = 'Доступна новая версия';
    $('#checkUpdate').textContent = 'Обновить';
  },
  onOfflineReady() { toast('Приложение готово к работе офлайн'); }
});

async function initialize() {
  db = await openDB();
  await listRoms();
}
initialize().catch(error => toast('Не удалось открыть библиотеку: ' + (error?.message || 'ошибка хранилища')));
