# Futurescaper port

The Futurescaper case study runs the product's own map page: its canvas, cards, edges, sidebar,
filters and layout code, copied unchanged from the product repo. This file lists what was copied,
what was replaced, and why. The method is written up in `docs/DEMO_PORTING.md`.

## Layout

| Path | What |
|---|---|
| `vendor/` | The product's files, byte for byte, at their paths under `frontend/`. Never edited. |
| `vendor.lock.json` | Each vendored file with a content hash, from the last sync. |
| `port.json` | Entry points and the seams. |
| `shims/` | One module per seam. |
| `runtime/` | Glue: the demo document's root and its in-page network. |
| `src/pages/demos/futurescaper.astro` | The demo document the case study's frame loads. |
| `FuturescaperView.jsx`, `futurescaper-view.css` | The case study's side: the frame, the Play button and the cover that keeps the map from taking the page's scroll. |
| `HeroMap.jsx`, `CardSpecimen.jsx`, `card-parts.jsx`, `liveMapData.js`, `futurescaper.css` | Hand-made drawings for the top of the case study. They sit on the page itself, so they don't use the product's Chakra components. |

## Why a document of its own

The map page fills its window (`100vh`), listens on the window for keys and mouse moves, and opens
its dialogs, tooltips and banners on the document body. Chakra's `base` and `md` props are media
queries, so inside a case-study card they would read the portfolio's width. So the product runs in
its own document at `/demos/futurescaper/` and the case study shows it in a frame.

That document is also the only place Chakra, Emotion and lucide load. No other page on the site
imports them (`tests/unit/ports.test.mjs` checks).

## Seams

| Import | Replaced by | Why |
|---|---|---|
| `react-router-dom` | `shims/router.tsx` | The map is the only route. Navigation goes nowhere, so the demo never adds to the visitor's Back button. |
| `../data/subjects` | `shims/subjects.ts` | The subject catalog is 117 KB. Left empty, so related subjects show the product's empty state. |
| `../data/gallery` | `shims/gallery.ts` | The gallery of example maps (788 KB of JSON). The demo has one map. |
| `./Turnstile` | `shims/turnstile.tsx` | Cloudflare's captcha. Nothing here reaches a server. |
| `./ExportPanel` | `shims/export-panel.tsx` | Export and share links write files and addresses for a map that only exists in the page. Also keeps pako out. |
| `./AccountButton` | `shims/account-button.tsx` | The demo has no accounts. |

Save and Publish are left out with the product's own `hideSaveToCloud` prop, so they need no seam.

Seams are matched on the import as written. These six are each written one way in the product
today. If the product adds a second file imported as `./Turnstile` from another folder, give the
seam a longer path here.

## Glue

- `runtime/api.ts` answers every request the product makes to `/api/…` inside the demo document.
  The product's client modules (`api/proxy.ts`, `api/usage.ts`, `api/auth.ts`) are untouched: they
  call `fetch` and open an `EventSource` as they do in production. The backend's job protocol is
  kept: a POST is accepted with a job address, and the result arrives there as one event. Signed
  out for `/api/auth/me`, a fixed allowance for `/api/futurescape/usage`, an empty list for
  related subjects.
- `runtime/recording-core.js` (bound to the fixtures in `recording.ts`) answers the build and
  Balance from the recorded run, call by call:
  `/generate` gets the first-order cards, `/expand` the recorded children of the parent it names,
  `/ideas` the recorded action for its target. The product's own build code decides which calls
  to make and where each card goes. A Balance call for a dimension the recording did not balance
  gets an empty list, so nothing is added for it. Each answer waits 0.6 to 1 second, which makes
  the build take about 8 seconds, as the recording did.
- The report is not in the demo. The usage answer says the day's one report is used, so the
  product shows its own "limit reached" card and never asks for one. Its Sign in button does
  nothing here. Any other endpoint gets a 503.
- Opened by itself the document builds at once. In the case study (`?start=wait`) it waits for
  the Play button. With reduced motion it shows the recorded map whole.
- `runtime/FrameEntry.tsx` mirrors the product's `main.tsx` and `App.tsx`: the same providers in
  the same order around `FuturescapeMap`. It attaches the product's `index.css` as shipped, minus
  three font rules: the Google Fonts import (the site hosts JetBrains Mono itself, one weight) and
  two `@font-face` rules for a face nothing on the map page uses. When the build ends it presses
  the product's own "fit view" control once, so the window shows the whole map.

## Data

`src/data/demos/futurescaper-agents-build.json` and `futurescaper-agents-balance.json`: one real
Asymmetric Priority build and one Balance run, recorded from the product and sanitized. What was
changed is written in each file's `_meta` and checked by `tests/unit/futurescaper-fixtures.test.mjs`.
The Balance file keeps the three Technological cards from the recording, because the product's
picker lets a visitor tick that dimension.

## Size

Measured from the built demo document, gzipped: 288 KB of script with React 19, about 230 KB
without, and 2.5 KB of CSS.

## Updating

```
node scripts/port-sync.mjs futurescaper ../futurescaper/frontend
```

Rewrites `vendor/` from the product's current source and prints what changed. Then build and open
`/demos/futurescaper/`. A file the product imports only for its types is not found by the sync:
list it under `include` in `port.json` (today: `components/nodes/draftState.ts`).

Source: the `futurescaper` repo, `frontend/`, synced 2026-12-08 at `cf37136`, the commit before
the "AI" mark on cards, which is being rolled back. 85 files, 6 seams, zero edits. Sync from a
checkout of the commit you want.

## Label

LIVE.
