import { NES, Controller } from 'jsnes';
import { unzipSync } from 'fflate';
import { registerSW } from 'virtual:pwa-register';
import './style.css';
import packageJson from '../package.json';

const $ = (s) => document.querySelector(s);
const DB_NAME = 'dendy-classic-library';
const DB_VERSION = 1; // Keep existing local ROMs and saves when the catalog is updated.
let db;
let emulator = null;
let frameHandle = 0;
let lastFrame = 0;
let imageData = null;
let currentRomId = null;
let updateSW;
let updateAvailable = false;
let controlEditorOpen = false;
let controlLayout = null;
let dragState = null;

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
    <section class="section-head"><div><span class="eyebrow">ТВОЯ КОЛЛЕКЦИЯ</span><h2>Мои игры</h2></div><button class="primary small" id="importBtn">＋ Добавить игру</button><input id="romInput" type="file" accept=".nes,.zip,application/octet-stream" hidden></section>
    <div id="library" class="library"><div class="empty-state"><div class="pixel-icon">?</div><strong>Пока пусто</strong><p>Добавь свой файл игры .nes с телефона — он останется в твоей коллекции.</p><button class="primary" id="emptyImport">Выбрать игру</button></div></div>
    <section class="catalog-section">
      <div class="section-head catalog-heading"><div><span class="eyebrow">ИГРЫ ОТ НЕЗАВИСИМЫХ АВТОРОВ</span><h2>Каталог игр</h2></div><span id="catalogCount" class="catalog-count"></span></div>
      <p class="catalog-note">Выбирай игру по обложке и описанию. Нажми «Установить» — ROM загрузится прямо в приложение и появится в твоей библиотеке. Установленные игры можно запускать или удалять здесь же.</p>
      <div class="catalog-filters"><input id="catalogSearch" type="search" placeholder="Поиск по названию…" aria-label="Поиск игр"><select id="catalogGenre" aria-label="Жанр"><option value="all">Все жанры</option><option value="Платформер">Платформеры</option><option value="Файтинг">Файтинги</option><option value="Приключение">Приключения</option><option value="Головоломка">Головоломки</option></select><button id="catalogFavorites" class="outline" aria-pressed="false">☆ Избранное</button></div>
      <div id="catalog" class="catalog-grid"></div>
    </section>
    <section class="feature-row">
      <article class="feature-card"><span class="feature-icon">◈</span><div><b>Твои игры</b><small>Файлы хранятся на устройстве</small></div></article>
      <article class="feature-card"><span class="feature-icon">⌁</span><div><b>Работает офлайн</b><small>После первой загрузки</small></div></article>
    </section>
    <section class="update-card"><div class="update-orb">↻</div><div class="update-copy"><b>Обновление приложения</b><small id="updateStatus">Версия ${packageJson.version} · Проверяй новые возможности</small></div><button class="outline" id="checkUpdate">Проверить</button></section>
    <footer>НЕОФИЦИАЛЬНЫЙ НЕЗАВИСИМЫЙ ПРОЕКТ · НЕ СВЯЗАН С NINTENDO</footer>
  </main>
  <section id="player" class="player hidden">
    <div class="player-top"><button id="backBtn" class="back-button">← БИБЛИОТЕКА</button><span id="playingTitle">ИГРА</span><button id="pauseBtn" class="outline">Пауза</button></div>
    <div class="screen-frame"><div class="screen-glow"><canvas id="screen" width="256" height="240"></canvas><div id="screenHint">ВЫБЕРИ ИГРУ</div></div></div>
    <div class="game-tools"><button id="saveBtn" class="outline">Сохранить</button><button id="loadSaveBtn" class="outline">Загрузить</button><button id="resetBtn" class="outline">Сброс</button><button id="fullBtn" class="outline">⛶</button><button id="editControlsBtn" class="outline">Настроить</button></div>
    <div class="touch-area">
      <div class="dpad">
        <button data-key="up" class="up">▲</button><button data-key="left" class="left">◀</button><button data-key="right" class="right">▶</button><button data-key="down" class="down">▼</button><span class="dpad-center"></span>
      </div>
      <div class="action-pad"><button data-key="select" class="small-key">SELECT</button><button data-key="start" class="small-key">START</button><button data-key="b" class="action b">B</button><button data-key="a" class="action a">A</button></div>
    </div>
    <div class="control-caption">СЕНСОРНОЕ УПРАВЛЕНИЕ · УДЕРЖИВАЙ КНОПКИ ДЛЯ ДВИЖЕНИЯ</div>
    <section id="controlEditor" class="control-editor hidden"><div class="editor-heading"><b>Настройка управления</b><button id="closeEditor" class="outline">Готово</button></div><p>Перетаскивай кнопки прямо на экране. Настройки сохраняются отдельно для каждой игры.</p><div class="editor-presets"><button data-layout="classic" class="outline">Классическая</button><button data-layout="compact" class="outline">Компактная</button><button data-layout="custom" class="outline">Своя</button></div><label>Размер <input id="controlScale" type="range" min="70" max="140" value="100"></label><label>Прозрачность <input id="controlOpacity" type="range" min="35" max="100" value="100"></label><button id="resetControls" class="outline">Сбросить расположение</button></section>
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
    await requestResult(store('roms', 'readwrite').delete(button.dataset.id)); await listRoms(); await renderCatalog(); toast('Игра удалена из коллекции');
  });
}
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }


const catalogGames = [
  {
    id: 'lawn-mower', name: 'Lawn Mower', genre: 'Аркада', players: '1 игрок',
    description: 'Садись на газонокосилку и приведи в порядок десять участков. Следи за бензином, собирай канистры и объезжай камни с цветами.',
    author: 'Shiru · 2011', license: 'Public Domain', sizeLabel: '24 КБ',
    image: 'https://raw.githubusercontent.com/linkingtechnologies/libre-arcade/main/lawn-mower/cover.webp',
    romUrl: 'https://raw.githubusercontent.com/OpenEmu/OpenEmu-Update/master/Homebrew/NES/Lawn%20Mower/Lawn_Mower.nes',
    credit: 'Игра и исходный код выпущены автором в общественное достояние.'
  },
  {
    id: 'concentration-room', name: 'Concentration Room', genre: 'Головоломка', players: '1–2 игрока',
    description: 'Классическая игра на память: открывай карточки, находи одинаковые символы и проходи сюжетный режим или играй вдвоём.',
    author: 'Damian Yerrick · 2010', license: 'GPL-3.0 + исключение автора', sizeLabel: '24 КБ',
    image: 'https://raw.githubusercontent.com/retrobrews/nes-games/master/croom.png',
    romUrl: 'https://raw.githubusercontent.com/retrobrews/nes-games/master/croom.nes',
    credit: 'Точная опубликованная ROM-версия; автор разрешает распространять точные копии iNES/UNIF.'
  }
];
let catalogShowFavorites = false;
function getCatalogFavorites() {
  try { return JSON.parse(localStorage.getItem('dendy-catalog-favorites') || '[]'); } catch { return []; }
}
async function getInstalledCatalogIds() {
  const games = await requestResult(store('roms').getAll());
  return new Set(games.filter(game => game.catalogId).map(game => game.catalogId));
}
async function removeCatalogGame(id) {
  await requestResult(store('roms', 'readwrite').delete(id));
  await requestResult(store('saves', 'readwrite').delete(id));
  await listRoms();
  await renderCatalog();
  toast('Игра удалена с устройства');
}
async function installCatalogGame(id, button) {
  const game = catalogGames.find(item => item.id === id);
  if (!game) return;
  button.disabled = true;
  button.textContent = 'Загрузка…';
  try {
    const response = await fetch(game.romUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error('Источник временно недоступен (' + response.status + ')');
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 16 || bytes.length > 64 * 1024 * 1024 ||
        String.fromCharCode(...bytes.slice(0, 4)) !== 'NES\\x1a') {
      throw new Error('Источник вернул файл, который не является корректным NES ROM');
    }
    const mapper = (bytes[6] >> 4) | (bytes[7] & 0xf0);
    if (mapper !== 0) throw new Error('Эта игра использует mapper ' + mapper + ', который пока не поддерживается эмулятором');
    await requestResult(store('roms', 'readwrite').put({
      id: game.id, catalogId: game.id, name: game.name, size: bytes.length,
      data: bytes, added: Date.now(), author: game.author, license: game.license
    }));
    await listRoms();
    await renderCatalog();
    toast(game.name + ' установлена — можно играть!');
  } catch (error) {
    button.disabled = false;
    button.textContent = '↓ Установить';
    toast(error?.message || 'Не удалось загрузить игру');
  }
}
async function renderCatalog() {
  const query = ($('#catalogSearch')?.value || '').trim().toLowerCase();
  const genre = $('#catalogGenre')?.value || 'all';
  const favorites = getCatalogFavorites();
  const installed = await getInstalledCatalogIds();
  const items = catalogGames.filter(game =>
    (!query || (game.name + ' ' + game.description + ' ' + game.author).toLowerCase().includes(query)) &&
    (genre === 'all' || game.genre === genre) &&
    (!catalogShowFavorites || favorites.includes(game.id))
  );
  $('#catalogCount').textContent = items.length + ' игры';
  $('#catalogFavorites').setAttribute('aria-pressed', String(catalogShowFavorites));
  $('#catalogFavorites').textContent = catalogShowFavorites ? '★ Избранное' : '☆ Избранное';
  $('#catalog').innerHTML = items.length ? items.map(game => {
    const favorite = favorites.includes(game.id);
    const isInstalled = installed.has(game.id);
    const action = isInstalled
      ? '<button class="primary catalog-play" data-play="' + game.id + '">▶ Играть</button><button class="catalog-remove" data-remove="' + game.id + '" title="Удалить игру">Удалить</button>'
      : '<button class="primary catalog-install" data-install="' + game.id + '">↓ Установить</button>';
    return '<article class="catalog-card">' +
      '<div class="catalog-cover"><img src="' + game.image + '" alt="Обложка игры ' + escapeHtml(game.name) + '" loading="lazy" onerror="this.style.display=\'none\';this.parentElement.classList.add(\'cover-fallback\')"><span class="cover-fallback-title">' + escapeHtml(game.name) + '</span><span class="cover-system">DENDY · NES</span></div>' +
      '<div class="catalog-info"><div class="catalog-meta"><span>' + escapeHtml(game.genre) + '</span><span>' + escapeHtml(game.players) + '</span></div>' +
      '<strong>' + escapeHtml(game.name) + '</strong><p>' + escapeHtml(game.description) + '</p>' +
      '<small class="catalog-author">Автор: ' + escapeHtml(game.author) + '</small>' +
      '<div class="catalog-license">' + escapeHtml(game.license) + ' · ' + escapeHtml(game.sizeLabel) + '</div>' +
      '<div class="catalog-actions">' + action + '<button class="catalog-fav" data-fav="' + game.id + '" aria-label="В избранное">' + (favorite ? '★' : '☆') + '</button></div>' +
      (isInstalled ? '<small class="installed-note">✓ Установлена на устройстве</small>' : '<small class="installed-note">' + escapeHtml(game.credit) + '</small>') +
      '</div></article>';
  }).join('') : '<div class="empty-state catalog-empty"><strong>Ничего не найдено</strong><p>Попробуй другой запрос или отключи фильтр избранного.</p></div>';
  $('#catalog').querySelectorAll('[data-install]').forEach(button => button.onclick = () => installCatalogGame(button.dataset.install, button));
  $('#catalog').querySelectorAll('[data-play]').forEach(button => button.onclick = () => playGame(button.dataset.play));
  $('#catalog').querySelectorAll('[data-remove]').forEach(button => button.onclick = () => removeCatalogGame(button.dataset.remove));
  $('#catalog').querySelectorAll('[data-fav]').forEach(button => button.onclick = () => {
    const id = button.dataset.fav;
    const next = getCatalogFavorites();
    const index = next.indexOf(id);
    if (index >= 0) next.splice(index, 1); else next.push(id);
    localStorage.setItem('dendy-catalog-favorites', JSON.stringify(next));
    renderCatalog();
  });
}
$('#catalogSearch').addEventListener('input', () => renderCatalog());
$('#catalogGenre').addEventListener('change', () => renderCatalog());
$('#catalogFavorites').onclick = () => { catalogShowFavorites = !catalogShowFavorites; renderCatalog(); };


$('#importBtn').onclick = () => $('#romInput').click();
$('#emptyImport').onclick = () => $('#romInput').click();
$('#romInput').onchange = async (event) => {
  const file = event.target.files?.[0]; if (!file) return;
  if (!/\.(nes|zip)$/i.test(file.name)) { toast('Поддерживаются файлы .nes и .zip с ROM внутри'); event.target.value = ''; return; }
  if (file.size < 16 || file.size > 64 * 1024 * 1024) { toast('Размер файла не похож на корректную NES-игру'); event.target.value = ''; return; }
  let bytes = new Uint8Array(await file.arrayBuffer());
  let gameName = file.name.replace(/\.(nes|zip)$/i, '');
  if (/\.zip$/i.test(file.name) || bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const entries = unzipSync(bytes);
      const romEntry = Object.entries(entries).find(([name]) => /\.nes$/i.test(name));
      if (!romEntry) throw new Error('В архиве не найден файл .nes');
      bytes = romEntry[1];
      gameName = romEntry[0].split('/').pop().replace(/\.nes$/i, '') || gameName;
    } catch (error) {
      toast(error?.message || 'Не удалось распаковать ZIP'); event.target.value = ''; return;
    }
  }
  if (bytes.length < 16 || bytes.length > 64 * 1024 * 1024 || String.fromCharCode(...bytes.slice(0, 4)) !== 'NES\x1a') { toast('В файле не найден корректный NES ROM (iNES)'); event.target.value = ''; return; }
  const id = crypto.randomUUID();
  await requestResult(store('roms', 'readwrite').put({ id, name: gameName, size: bytes.length, data: bytes, added: Date.now() }));
  event.target.value = ''; await listRoms(); toast('Игра добавлена в твою коллекцию');
};

async function playGame(id) {
  const game = await requestResult(store('roms').get(id)); if (!game) return;
  stopEmulator();
  currentRomId = id;
  loadControlLayout();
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

function defaultControlLayout() { return { scale: 100, opacity: 100, positions: {} }; }
function controlStorageKey() { return 'dendy-controls-' + (currentRomId || 'default'); }
function loadControlLayout() {
  try { controlLayout = { ...defaultControlLayout(), ...(JSON.parse(localStorage.getItem(controlStorageKey()) || '{}')) }; }
  catch { controlLayout = defaultControlLayout(); }
  applyControlLayout();
}
function saveControlLayout() { if (controlLayout) localStorage.setItem(controlStorageKey(), JSON.stringify(controlLayout)); }
function applyControlLayout() {
  if (!controlLayout) return;
  document.querySelectorAll('[data-key]').forEach(button => {
    const pos = controlLayout.positions?.[button.dataset.key] || { x: 0, y: 0 };
    button.style.setProperty('--move-x', pos.x + 'px');
    button.style.setProperty('--move-y', pos.y + 'px');
    button.style.setProperty('--control-scale', String(controlLayout.scale / 100));
    button.style.setProperty('--control-opacity', String(controlLayout.opacity / 100));
  });
  $('#controlScale').value = controlLayout.scale;
  $('#controlOpacity').value = controlLayout.opacity;
}
function setControlEditor(open) {
  controlEditorOpen = open;
  $('#controlEditor').classList.toggle('hidden', !open);
  $('#player').classList.toggle('editing-controls', open);
  $('#editControlsBtn').textContent = open ? 'Закрыть настройку' : 'Настроить';
  if (!open) saveControlLayout();
}
$('#editControlsBtn').onclick = () => setControlEditor(!controlEditorOpen);
$('#closeEditor').onclick = () => setControlEditor(false);
$('#controlScale').oninput = event => { controlLayout.scale = Number(event.target.value); applyControlLayout(); saveControlLayout(); };
$('#controlOpacity').oninput = event => { controlLayout.opacity = Number(event.target.value); applyControlLayout(); saveControlLayout(); };
$('#resetControls').onclick = () => { controlLayout = defaultControlLayout(); applyControlLayout(); saveControlLayout(); toast('Расположение кнопок сброшено'); };
document.querySelectorAll('[data-layout]').forEach(button => button.onclick = () => {
  controlLayout = defaultControlLayout();
  if (button.dataset.layout === 'compact') controlLayout.scale = 82;
  if (button.dataset.layout === 'custom') controlLayout.scale = 110;
  applyControlLayout(); saveControlLayout(); toast('Раскладка применена');
});
document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    if (!controlEditorOpen) return;
    event.preventDefault(); event.stopImmediatePropagation();
    button.setPointerCapture(event.pointerId);
    const pos = controlLayout.positions[button.dataset.key] || { x: 0, y: 0 };
    dragState = { key: button.dataset.key, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, baseX: pos.x, baseY: pos.y };
  }, true);
  button.addEventListener('pointermove', event => {
    if (!controlEditorOpen || !dragState || dragState.pointerId !== event.pointerId) return;
    const pos = { x: Math.round(dragState.baseX + event.clientX - dragState.startX), y: Math.round(dragState.baseY + event.clientY - dragState.startY) };
    controlLayout.positions[dragState.key] = pos; applyControlLayout();
  }, true);
  const finishDrag = event => { if (dragState?.pointerId === event.pointerId) { dragState = null; saveControlLayout(); } };
  button.addEventListener('pointerup', finishDrag, true);
  button.addEventListener('pointercancel', finishDrag, true);
});
function returnLibrary() { if (controlEditorOpen) setControlEditor(false); stopEmulator(); $('#player').classList.add('hidden'); $('#screenHint').classList.remove('hidden'); $('main').classList.remove('hidden'); $('.topbar').classList.remove('hidden'); }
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
  await renderCatalog();
}
initialize().catch(error => toast('Не удалось открыть библиотеку: ' + (error?.message || 'ошибка хранилища')));
