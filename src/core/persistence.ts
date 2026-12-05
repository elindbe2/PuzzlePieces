import { isComplete } from './game';
import { isGridSize, type GameState, type PieceState } from './types';

/** Minimal async key/value store; IndexedDB in the app, an in-memory map in tests. */
export interface KeyValueStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

export const STATE_KEY = 'game-state';
export const IMAGE_KEY = 'game-image';
export const SCHEMA_VERSION = 1;

export interface StateRecord extends GameState {
  version: typeof SCHEMA_VERSION;
}

export function toRecord(state: GameState): StateRecord {
  return {
    version: SCHEMA_VERSION,
    grid: state.grid,
    imageWidth: state.imageWidth,
    imageHeight: state.imageHeight,
    pieces: state.pieces.map((p) => ({ ...p })),
    moves: state.moves,
    elapsedMs: state.elapsedMs,
    completed: state.completed,
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isNonNegInt = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;

function parsePiece(v: unknown, grid: number): PieceState | null {
  if (!isObj(v)) return null;
  const { id, row, col, x, y, locked } = v;
  if (!isNonNegInt(id) || !isNonNegInt(row) || !isNonNegInt(col)) return null;
  if (row >= grid || col >= grid || id !== row * grid + col) return null;
  if (!isFiniteNum(x) || !isFiniteNum(y) || typeof locked !== 'boolean') return null;
  return { id, row, col, x, y, locked };
}

/** Validate an unknown stored value. Returns null for anything malformed or from another schema. */
export function fromRecord(v: unknown): GameState | null {
  if (!isObj(v) || v.version !== SCHEMA_VERSION) return null;
  const { grid, imageWidth, imageHeight, pieces, moves, elapsedMs } = v;
  if (!isGridSize(grid)) return null;
  if (!isFiniteNum(imageWidth) || !isFiniteNum(imageHeight)) return null;
  if (imageWidth <= 0 || imageHeight <= 0) return null;
  if (!isNonNegInt(moves) || !isFiniteNum(elapsedMs) || elapsedMs < 0) return null;
  if (!Array.isArray(pieces) || pieces.length !== grid * grid) return null;
  const parsed: PieceState[] = [];
  const seen = new Set<number>();
  for (const raw of pieces) {
    const p = parsePiece(raw, grid);
    if (!p || seen.has(p.id)) return null;
    seen.add(p.id);
    parsed.push(p);
  }
  const state: GameState = {
    grid,
    imageWidth,
    imageHeight,
    pieces: parsed,
    moves,
    elapsedMs,
    completed: false,
  };
  return { ...state, completed: isComplete(state) };
}

export async function saveState(store: KeyValueStore, state: GameState): Promise<void> {
  await store.set(STATE_KEY, toRecord(state));
}

export async function loadState(store: KeyValueStore): Promise<GameState | null> {
  return fromRecord(await store.get(STATE_KEY));
}

/** The photo is stored separately so frequent state saves don't rewrite it. */
export async function saveImage(store: KeyValueStore, image: unknown): Promise<void> {
  await store.set(IMAGE_KEY, image);
}

export async function loadImage(store: KeyValueStore): Promise<unknown> {
  return store.get(IMAGE_KEY);
}

export async function clearSaved(store: KeyValueStore): Promise<void> {
  await Promise.all([store.del(STATE_KEY), store.del(IMAGE_KEY)]);
}

/** In-memory store (tests, or fallback when IndexedDB is unavailable). */
export function memoryStore(): KeyValueStore {
  const map = new Map<string, unknown>();
  return {
    get: async (k) => (map.has(k) ? structuredClone(map.get(k)) : undefined),
    set: async (k, v) => {
      map.set(k, structuredClone(v));
    },
    del: async (k) => {
      map.delete(k);
    },
  };
}
