# Demo data conventions

Datasets and replay logs for the demo islands in `src/components/react/demos/`.
Every demo runs fully static/offline — the rules below are non-negotiable
(master plan: `Carlton Portfolio/live-demos/00_MASTER_PLAN.md`).

## Rules

1. **Synthetic or recorded-then-sanitized only.** No client names, no client
   logos, no proprietary data, no API keys, no live API calls. Demos must work
   with the network cable pulled.
2. **Honest labeling.** Every dataset carries a `_meta` block declaring what it
   is (`"synthetic": true` or `"recorded": true, "sanitized": true`). The demo
   UI surfaces the matching DemoFrame label (`live` / `recreation`).
3. **Deterministic.** Anything "random" uses a seeded PRNG so every visitor
   sees the same thing and replays are reproducible.
4. **Gate-able.** Futurity reserves the right to move any project behind a
   password later — keep each demo's data in its own file(s) so a demo can be
   moved to `/private` without touching the others.

## File naming

`<project>-<topic>.json` — e.g. `futurescaper-ocean-plastics.json`.
Replay logs: `<project>-<topic>.replay.jsonl` (one `{t, event, data}` per line,
`t` in ms from recording start; see `_shared/useReplay.js`).

## Sanitization checklist (for recorded logs)

- [ ] No client or partner names anywhere (strings AND ids)
- [ ] No internal hostnames, ports, request ids, user ids, emails
- [ ] No API keys / tokens (grep for `key`, `token`, `bearer`, `sk-`)
- [ ] Research topic is one of the agreed public-interest topics
- [ ] Timestamps normalized to t=0 start

## Current datasets

| File | Demo | Kind |
|---|---|---|
| `engine/smr-run.js` | `demos/engine/` (Engine workflow demo) | Hand-authored synthetic run, generated from `engine/smr-run.source.mjs` by `scripts/engine-run/build-engine-run.mjs` (see `engine/README.md`) |
| `fast-lab-builder.js` | `demos/fast/FastLabBuilderDemo.jsx` | Hand-authored synthetic Lab Builder run: answers, draft, subject searches, board, three revision requests |
| `futurescaper-ocean-plastics.json` | `demos/futurescaper/FuturescaperDemo.jsx` | Hand-authored synthetic futurescape (46 nodes incl. 3 actions, 5 orders, 1 DAG node) |
| `futurescaper-agents-build.json` | `demos/futurescaper/` (the live map, from step 7 of the port) | One real Asymmetric Priority build recorded from the product and sanitized: 37 cards in the product's own shape, 15 batches in the order the build made them. Checked by `tests/unit/futurescaper-fixtures.test.mjs` |
| `futurescaper-agents-balance.json` | same | The 9 cards one recorded Balance run added to that build: 3 each for Environmental and Ethical (the thin ones) and Technological |
