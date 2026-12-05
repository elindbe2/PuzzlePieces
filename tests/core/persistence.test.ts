import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { dropPiece, newGame, tick } from '../../src/core/game';
import {
  clearSaved,
  fromRecord,
  loadImage,
  loadState,
  memoryStore,
  saveImage,
  saveState,
  toRecord,
} from '../../src/core/persistence';
import { seededRng } from '../../src/core/random';
import { idbStore } from '../../src/platform/storage';

const tray = { x: 0, y: 1.05, w: 1, h: 0.9 };
const game = () =>
  tick(dropPiece(newGame(4, 800, 600, tray, seededRng(3)), 5, 0.4, 1.2).state, 4200);

describe('record round trip', () => {
  it('restores an identical state', () => {
    const g = game();
    expect(fromRecord(JSON.parse(JSON.stringify(toRecord(g))))).toEqual(g);
  });
  it('rejects malformed or foreign data', () => {
    const rec = toRecord(game());
    expect(fromRecord(null)).toBeNull();
    expect(fromRecord('nope')).toBeNull();
    expect(fromRecord({ ...rec, version: 99 })).toBeNull();
    expect(fromRecord({ ...rec, grid: 5 })).toBeNull();
    expect(fromRecord({ ...rec, pieces: rec.pieces.slice(1) })).toBeNull();
    expect(fromRecord({ ...rec, elapsedMs: -1 })).toBeNull();
    const dup = rec.pieces.map((p) => ({ ...p, id: 0, row: 0, col: 0 }));
    expect(fromRecord({ ...rec, pieces: dup })).toBeNull();
    const nan = rec.pieces.map((p, i) => (i === 0 ? { ...p, x: Number.NaN } : p));
    expect(fromRecord({ ...rec, pieces: nan })).toBeNull();
  });
  it('recomputes the completed flag from pieces', () => {
    const rec = toRecord(game());
    const allLocked = { ...rec, pieces: rec.pieces.map((p) => ({ ...p, locked: true })) };
    expect(fromRecord(allLocked)?.completed).toBe(true);
    expect(fromRecord({ ...rec, completed: true })?.completed).toBe(false);
  });
});

describe.each([
  ['memory', memoryStore],
  ['IndexedDB', idbStore],
])('save/load with %s store', (_name, makeStore) => {
  it('saves and resumes state and image', async () => {
    const store = makeStore();
    await clearSaved(store);
    expect(await loadState(store)).toBeNull();
    const g = game();
    await saveState(store, g);
    await saveImage(store, { kind: 'fake-image', bytes: [1, 2, 3] });
    expect(await loadState(store)).toEqual(g);
    expect(await loadImage(store)).toEqual({ kind: 'fake-image', bytes: [1, 2, 3] });
    await clearSaved(store);
    expect(await loadState(store)).toBeNull();
    expect(await loadImage(store)).toBeUndefined();
  });
});
