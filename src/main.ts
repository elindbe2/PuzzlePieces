import './styles.css';
import { clampPieces, dropPiece, formatTime, newGame, restart, tick } from './core/game';
import {
  loadImage,
  loadState,
  memoryStore,
  saveImage,
  saveState,
  type KeyValueStore,
} from './core/persistence';
import { RectShape } from './core/shape';
import { imageSearchUrl, SEARCH_PROVIDERS } from './core/share';
import { GRID_SIZES, type GameState, type GridSize } from './core/types';
import { openPrepared, prepareImage, type PreparedImage } from './platform/image';
import { sampleImage } from './platform/sample';
import { readClipboardImage, takeSharedImage } from './platform/share';
import { idbStore } from './platform/storage';
import { Board } from './ui/board';
import { byId } from './ui/dom';

// ---------- Elements ----------
const startScreen = byId('start', HTMLElement);
const gameScreen = byId('game', HTMLElement);
const preview = byId('preview', HTMLDivElement);
const fileInput = byId('file', HTMLInputElement);
const searchForm = byId('search', HTMLFormElement);
const queryInput = byId('query', HTMLInputElement);
const providerSelect = byId('provider', HTMLSelectElement);
const pasteBtn = byId('paste', HTMLButtonElement);
const sampleBtn = byId('sample', HTMLButtonElement);
const gridsEl = byId('grids', HTMLDivElement);
const startBtn = byId('startBtn', HTMLButtonElement);
const resumeBtn = byId('resumeBtn', HTMLButtonElement);
const statusEl = byId('status', HTMLParagraphElement);
const movesEl = byId('moves', HTMLSpanElement);
const timerEl = byId('timer', HTMLSpanElement);
const refBtn = byId('refBtn', HTMLButtonElement);
const restartBtn = byId('restartBtn', HTMLButtonElement);
const newBtn = byId('newBtn', HTMLButtonElement);
const boardEl = byId('board', HTMLDivElement);
const frameEl = byId('frame', HTMLDivElement);
const referenceImg = byId('reference', HTMLImageElement);
const completeEl = byId('complete', HTMLDivElement);
const summaryEl = byId('summary', HTMLParagraphElement);
const againBtn = byId('againBtn', HTMLButtonElement);
const completeNewBtn = byId('completeNewBtn', HTMLButtonElement);

// ---------- App state ----------
const store: KeyValueStore = 'indexedDB' in window ? idbStore() : memoryStore();
let game: GameState | null = null;
let image: PreparedImage | null = null;
let imageUrl: string | null = null;
/** Photo chosen on the start screen but not yet started. */
let pending: PreparedImage | null = null;
let pendingUrl: string | null = null;
let selectedGrid: GridSize = 4;
let dirty = false;

const board = new Board(boardEl, frameEl, RectShape, {
  onDrop(id, x, y) {
    if (!game) return;
    const res = dropPiece(game, id, x, y);
    if (res.state === game) return;
    game = res.state;
    board.sync(game);
    if (res.snapped) navigator.vibrate?.(15);
    updateHud();
    markDirty();
    if (game.completed) showComplete();
  },
});

// ---------- Persistence ----------
let saveTimer: number | undefined;
function markDirty(): void {
  dirty = true;
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => void saveNow(), 400);
}

async function saveNow(): Promise<void> {
  window.clearTimeout(saveTimer);
  if (!game || !dirty) return;
  dirty = false;
  try {
    await saveState(store, game);
  } catch (err) {
    console.warn('Saving failed', err);
  }
}

// ---------- Screens ----------
function showStart(): void {
  void saveNow();
  gameScreen.hidden = true;
  startScreen.hidden = false;
  resumeBtn.hidden = !game;
}

function showGame(): void {
  startScreen.hidden = true;
  gameScreen.hidden = false;
  completeEl.hidden = !game?.completed;
}

function setStatus(msg: string): void {
  statusEl.textContent = msg;
}

// ---------- Start screen ----------
for (const n of GRID_SIZES) {
  const label = document.createElement('label');
  label.innerHTML = `<input type="radio" name="grid" value="${n}"><span>${n}×${n}</span>`;
  const input = label.querySelector('input');
  if (input) {
    input.checked = n === selectedGrid;
    input.addEventListener('change', () => (selectedGrid = n));
  }
  gridsEl.appendChild(label);
}

for (const p of SEARCH_PROVIDERS) {
  providerSelect.add(new Option(p.label, p.id));
}

async function choose(blob: Blob | null | undefined): Promise<void> {
  if (!blob) return;
  setStatus('Preparing photo…');
  startBtn.disabled = true;
  try {
    const prepared = await prepareImage(blob);
    if (pending && pending !== image) pending.bitmap.close();
    if (pendingUrl) URL.revokeObjectURL(pendingUrl);
    pending = prepared;
    pendingUrl = URL.createObjectURL(prepared.blob);
    const img = new Image();
    img.src = pendingUrl;
    img.alt = 'Selected photo';
    preview.replaceChildren(img);
    startBtn.disabled = false;
    setStatus('');
  } catch (err) {
    console.warn(err);
    setStatus("Couldn't open that image. Try a different one.");
  }
}

fileInput.addEventListener('change', () => {
  void choose(fileInput.files?.[0]);
  fileInput.value = '';
});

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  window.open(imageSearchUrl(providerSelect.value, queryInput.value), '_blank', 'noopener');
});

pasteBtn.addEventListener('click', async () => {
  try {
    const blob = await readClipboardImage();
    if (blob) await choose(blob);
    else setStatus('No image on the clipboard. In the browser, long-press a photo → Copy image.');
  } catch {
    setStatus('Clipboard access was blocked. Allow it, or use Share instead.');
  }
});

document.addEventListener('paste', (e) => {
  if (startScreen.hidden) return;
  const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
  if (file) {
    e.preventDefault();
    void choose(file);
  }
});

sampleBtn.addEventListener('click', async () => void choose(await sampleImage()));

startBtn.addEventListener('click', () => {
  if (!pending) return;
  const img = pending;
  pending = null;
  startBtn.disabled = true;
  preview.replaceChildren(
    Object.assign(document.createElement('span'), { textContent: 'Pick a photo to begin' }),
  );
  void startGame(img, selectedGrid);
});

resumeBtn.addEventListener('click', showGame);

// ---------- Game ----------
function setImage(next: PreparedImage): void {
  if (image && image !== next) image.bitmap.close();
  image = next;
  if (imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = URL.createObjectURL(next.blob);
  referenceImg.src = imageUrl;
}

async function startGame(img: PreparedImage, grid: GridSize): Promise<void> {
  setImage(img);
  showGame();
  board.measure(img.height / img.width);
  game = newGame(grid, img.width, img.height, board.trayUnits(), Math.random);
  board.load(img.bitmap, game);
  updateHud();
  dirty = true;
  try {
    await saveImage(store, img.blob);
  } catch (err) {
    console.warn('Saving image failed', err);
  }
  await saveNow();
}

function updateHud(): void {
  if (!game) return;
  movesEl.textContent = `${game.moves} ${game.moves === 1 ? 'move' : 'moves'}`;
  timerEl.textContent = formatTime(game.elapsedMs);
}

function showComplete(): void {
  if (!game) return;
  summaryEl.textContent = `${game.grid}×${game.grid} in ${game.moves} moves · ${formatTime(game.elapsedMs)}`;
  completeEl.hidden = false;
  void saveNow();
}

function doRestart(): void {
  if (!game || !image) return;
  board.measure(game.imageHeight / game.imageWidth);
  game = restart(game, board.trayUnits(), Math.random);
  board.load(image.bitmap, game);
  completeEl.hidden = true;
  updateHud();
  markDirty();
}

refBtn.addEventListener('click', () => {
  const on = referenceImg.hidden;
  referenceImg.hidden = !on;
  refBtn.setAttribute('aria-pressed', String(on));
});

restartBtn.addEventListener('click', () => {
  if (game && !game.completed && game.moves > 0 && !confirm('Shuffle and start this puzzle over?'))
    return;
  doRestart();
});
againBtn.addEventListener('click', doRestart);
newBtn.addEventListener('click', showStart);
completeNewBtn.addEventListener('click', showStart);

new ResizeObserver(() => {
  if (!game || gameScreen.hidden) return;
  board.relayout();
  const clamped = clampPieces(game, board.boundsUnits());
  if (clamped !== game) {
    game = clamped;
    board.sync(game);
    markDirty();
  }
}).observe(boardEl);

// Timer: only counts while the puzzle is on screen and the app is visible.
let last = performance.now();
let sinceSave = 0;
window.setInterval(() => {
  const now = performance.now();
  const dt = now - last;
  last = now;
  if (!game || game.completed || gameScreen.hidden || document.hidden) return;
  game = tick(game, Math.min(dt, 2000));
  updateHud();
  sinceSave += dt;
  if (sinceSave > 5000) {
    sinceSave = 0;
    dirty = true;
    void saveNow();
  }
}, 250);

document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden && game) {
    dirty = true;
    void saveNow();
  }
});
window.addEventListener('pagehide', () => {
  dirty = true;
  void saveNow();
});

// ---------- Boot ----------
async function boot(): Promise<void> {
  const shared = await takeSharedImage().catch(() => null);
  try {
    const [saved, blob] = await Promise.all([loadState(store), loadImage(store)]);
    if (saved && blob instanceof Blob) {
      const img = await openPrepared(blob);
      if (img.width === saved.imageWidth && img.height === saved.imageHeight) {
        setImage(img);
        game = saved;
        showGame();
        board.measure(img.height / img.width);
        game = clampPieces(game, board.boundsUnits());
        board.load(img.bitmap, game);
        updateHud();
      }
    }
  } catch (err) {
    console.warn('Could not resume saved game', err);
  }
  if (shared) {
    showStart();
    await choose(shared);
  } else if (!game) {
    showStart();
  }
}

void boot();
