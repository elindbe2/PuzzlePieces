# PuzzlePieces — plan & conventions

Mobile-first photo jigsaw puzzle, shipped as an installable PWA. Spec: `README.md`.

**Status: plan approved; v1 implemented.**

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
- **Photo from the web (added on request):** "Search images" opens Google/Bing/Openverse in the
  browser. The photo comes back through the **Web Share Target API**: the manifest's `share_target`
  makes the installed app show up in Android's share sheet, and `src/sw.ts` takes the POSTed file,
  puts it in Cache Storage and redirects to `/?shared=1`. As a fallback, "Paste image" reads the
  clipboard after "Copy image". There is also a generated "Sample picture".
- **Persistence:** IndexedDB through `idb-keyval` (~1 KB). One record holds the photo Blob, grid size,
  piece positions, locked flags, move count and elapsed time. It saves on every drop, pause or hide,
  with a debounce.
- **Quality:** Vitest (+ `fake-indexeddb` for the storage tests), ESLint (typescript-eslint, flat
  config), Prettier, `tsc --noEmit`.
- **CI:** GitHub Actions runs lint, typecheck, test and build on every push and pull request (Node 22).
- **Deploy:** Cloudflare Workers Builds (static assets) through its Git integration. `wrangler.jsonc`
  serves `dist/` as an SPA. Build `npm run build`, deploy `npx wrangler deploy`; preview builds give
  each branch its own URL. No API tokens or secrets in the repo. Fallback: GitHub Pages (manual workflow).

## Folder layout

```
src/
  core/                 # PURE logic: no DOM, no browser APIs, fully unit-tested
    types.ts            # GameState, PieceState, GridSize, Rect
    slicing.ts          # grid math: piece source rects and board target rects
    shape.ts            # PieceShape interface + RectShape (v1); JigsawShape can drop in later
    snapping.ts         # distance check, snap threshold
    game.ts             # state transitions (new, drop, tick, restart, clamp) + isComplete
    layout.ts           # frame/tray split for portrait & landscape, unit conversion
    scatter.ts          # jittered-grid scatter of pieces in the tray
    random.ts           # seeded RNG + shuffle
    persistence.ts      # KeyValueStore interface, versioned record, save/load, validation
    share.ts            # image-search URLs + share-target constants
  platform/             # browser glue (thin)
    image.ts            # file -> oriented, downscaled JPEG Blob + ImageBitmap
    storage.ts          # idb-keyval adapter implementing KeyValueStore
    share.ts            # pick up a shared image, read the clipboard
    sample.ts           # generated sample picture (no binary assets)
  ui/
    board.ts            # piece canvases, layout, pointer dragging
    dom.ts              # typed element lookup
  main.ts               # controller: screens, toolbar, timer, autosave, resume
  sw.ts                 # service worker: precache/offline + share target
  styles.css
public/
  favicon.svg           # source for the generated PWA icons
  _headers              # Cloudflare cache headers
wrangler.jsonc          # Cloudflare deploy config (name must match the dashboard project)
tests/core/*.test.ts    # Vitest for every core module (+ IndexedDB via fake-indexeddb)
.github/workflows/ci.yml     # lint, format, typecheck, test, build
.github/workflows/pages.yml  # manual fallback deploy to GitHub Pages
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
npm run check        # lint + format check + typecheck + test (CI also builds)
```

## Conventions

- `src/core` must not import from `platform/` or `ui/`, and must not touch `window`, `document` or
  `indexedDB`. ESLint enforces this with `no-restricted-imports`/`no-restricted-globals`.
- Core state transitions are pure functions (`(state, action) => state`). The UI renders from state.
- No `any`, and no non-null `!` unless a comment explains it. Named exports only.
- Every core change comes with a test. `npm run check` must pass before committing.
- Small commits with imperative messages (`Add snapping logic`). Work on the session branch, never `main`.
- No secrets and no large binaries in git. The test image is generated by code.
