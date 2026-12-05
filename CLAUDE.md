# PuzzlePieces — plan & conventions

Mobile-first photo jigsaw puzzle, shipped as an installable PWA. Spec: `README.md`.

**Status: PLAN — waiting for approval. No app code yet.**

## Stack

- **TypeScript (strict) + Vite**, vanilla DOM. No UI framework.
- **Rendering: DOM, not one big canvas.** Each piece is its own small `<canvas>`, drawn once when the
  puzzle is sliced, then moved with `transform: translate3d(...)`. The browser composites those on the
  GPU, so dragging doesn't redraw any pixels. That's the smoothest option on a mid-range Android phone,
  and hit-testing comes free from the DOM.
- **Input: Pointer Events only** (`pointerdown/move/up/cancel` + `setPointerCapture`). The board has
  `touch-action: none`, and the viewport meta disables zoom, so the page can't scroll or zoom while a
  piece is being dragged.
- **Image loading:** `createImageBitmap(file, { imageOrientation: 'from-image' })` applies the EXIF
  rotation. The image is then downscaled to ≤2000 px on its long edge on an offscreen canvas and kept
  as a JPEG Blob. That Blob is what gets saved.
- **PWA:** `vite-plugin-pwa` (Workbox) generates the service worker (precaches the whole app, works
  offline) and the manifest. Icons come from one committed SVG; `@vite-pwa/assets-generator` makes the
  PNGs during the build, so no binary icons go into git.
- **Persistence:** IndexedDB through `idb-keyval` (~1 KB). One record holds the photo Blob, grid size,
  piece positions, locked flags, move count and elapsed time. It saves on every drop, pause or hide,
  with a debounce.
- **Quality:** Vitest (+ `fake-indexeddb` for the storage tests), ESLint (typescript-eslint, flat
  config), Prettier, `tsc --noEmit`.
- **CI:** GitHub Actions runs lint, typecheck, test and build on every push and pull request (Node 22).
- **Deploy:** Cloudflare Pages through its Git integration: build `npm run build`, output `dist`. Every
  branch gets a preview URL automatically, and the repo needs no API tokens or secrets. The manual
  steps go in the PR. Fallback if that doesn't work out: GitHub Pages through an Actions workflow.

## Folder layout

```
src/
  core/                 # PURE logic: no DOM, no browser APIs, fully unit-tested
    types.ts            # PuzzleState, Piece, GridSize, Rect…
    slicing.ts          # grid math: piece source rects and board target rects
    shape.ts            # PieceShape interface + RectShape (v1); JigsawShape can drop in later
    shuffle.ts          # seeded RNG + scatter positions inside the tray area
    snapping.ts         # distance check, snap threshold, locking
    completion.ts       # isComplete(state)
    game.ts             # reducer-style state transitions (start, move, drop, restart, tick)
    serialize.ts        # state <-> stored record (versioned schema, validation)
  platform/             # browser glue (thin, not unit-tested beyond smoke)
    image.ts            # file -> oriented, downscaled Blob/ImageBitmap
    storage.ts          # idb-keyval adapter implementing core's Storage interface
  ui/
    board.ts            # creates piece canvases, positions them, drag handling
    controls.ts         # toolbar: reference toggle, moves, timer, restart, new photo
    screens.ts          # start screen (photo + grid picker), complete overlay
  main.ts               # wires everything together, resumes a saved game
  styles.css
public/
  icon.svg              # source for the generated PWA icons
tests/
  core/*.test.ts        # Vitest for every core module
  fixtures/             # tiny generated sample image (code-generated, no binaries)
.github/workflows/ci.yml
```

### Piece shape (swappable)

`PieceShape` takes a piece's grid position and the grid size and returns its outline as a list of path
commands, plus how far tabs stick out past the cell (`overhang`). `RectShape` returns the plain cell
rectangle with `overhang = 0`. `board.ts` only turns those commands into a `Path2D` clip, so a future
`JigsawShape` drops in without touching slicing, snapping or saving.

## Behaviour decisions (simplest option, noted in the PR)

- **Layout:** in portrait, the puzzle frame sits at the top and the scatter tray fills the area below
  it. Pieces can be dropped anywhere on the board.
- **Snap threshold:** 25% of the smaller side of a cell (in screen pixels). A snapped piece locks and
  can't be dragged again.
- **Move counter:** counts every drag that actually moved a piece (each pick-up-and-drop is one move).
- **Timer:** only runs while the page is visible and the puzzle isn't finished.
- **Coordinates:** stored as fractions of the board, so a saved game resumes correctly after a rotation
  or on a different screen size.
- **Saved games:** only one, the current game. "New photo" replaces it.

## Commands

```
npm install
npm run dev          # Vite dev server (add --host to open it on a phone over LAN)
npm run build        # typecheck + production build to dist/ (generates icons, SW)
npm run preview      # serve dist/ locally, to test the PWA/offline behaviour
npm test             # vitest run
npm run test:watch
npm run lint         # eslint .
npm run format       # prettier --write .
npm run typecheck    # tsc --noEmit
npm run check        # lint + typecheck + test (same as CI)
```

## Conventions

- `src/core` must not import from `platform/` or `ui/`, and must not touch `window`, `document` or
  `indexedDB`. ESLint enforces this with `no-restricted-imports`/`no-restricted-globals`.
- Core state transitions are pure functions (`(state, action) => state`). The UI renders from state.
- No `any`, and no non-null `!` unless a comment explains it. Named exports only.
- Every core change comes with a test. `npm run check` must pass before committing.
- Small commits with imperative messages (`Add snapping logic`). Work on the session branch, never `main`.
- No secrets and no large binaries in git. The test image is generated by code.
