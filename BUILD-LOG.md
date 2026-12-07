# BUILD LOG — Starlight Charter

Game name (use as `--title` at submit): **Starlight Charter — Chart All Five Systems**

## What the game is

A complete 2D canvas space exploration game, original in idea, art and
names. You fly a survey ship across a star chart of five systems — Ember
Reach, Tidewater, The Shattered Belt, Verdant Hollow and The Pale Veil —
from Meridian Station. Scan a star to chart its system, fly close to its
worlds to harvest ore, water ice and salvage, claim relic bounties, sell ore
at the station, and finish the charter: all five systems charted and 40 ore
delivered, before the 10-minute mission clock, the fuel tank or the hull
runs out.

Why a route is a decision: thrust burns fuel, scans cost fuel, ice refines
into fuel, and the far systems sit behind dense asteroid belts. Harvesting
is fast but parking in a belt is dangerous; selling a small hold often beats
hauling a full one home. Discoveries change the next move: a scan reveals
what each world holds, a relic pays a bounty on the spot, and an empty world
sends you onward.

## Controls

- W A S D / arrow keys — thrust and steer (thrust is visible: engine flame, drift, particles of motion)
- Click the chart — set a course; the ship flies there itself
- E — scan pulse (charts a system star / reveals a world in range; expanding ring + flash + log entry)
- C — sell ore at Meridian Station (docked) · F — refuel at the station (30 fuel / 15 credits)
- P — pause · R / Space — restart / launch

## Goal and lose states

- Win: chart all 5 systems AND deliver 40 ore to Meridian Station
  (CHARTER COMPLETE screen with systems, ore, credits and time flown).
- Lose: fuel exhausted (stranded), hull destroyed by asteroids, or the
  10:00 mission clock expires (CHARTER LOST screen with the reason).

## Files

- `main.ts` — hand-in program: copies `game/` + `screenshots/` to
  `/output`, writes `dossier.json` via `vendor/makefun-game.ts`.
- `serve.ts` — tiny static server for local play (`node serve.ts`, port 8080).
- `vendor/makefun-game.ts` — kit library, unchanged.
- `game/index.html` — page shell.
- `game/src/config.js` — every tuning number (systems, prices, rates).
- `game/src/random.js` — seeded RNG (mulberry32) for the chart and shots.
- `game/src/world.js` — the world: generation, flight physics, scanning,
  harvesting, docking, win/lose, discovery log, events.
- `game/src/render.js` — all canvas drawing: parallax starfield, nebulae,
  stars, planets, asteroids, ship, HUD, log panel, minimap, screens.
- `game/src/input.js` — keyboard + mouse, click-to-fly waypoints.
- `game/src/shots.js` — `?shot=start|play|end` staging: a deterministic
  autopilot plays the real rules from a fixed seed.
- `game/src/main.js` — boot, fixed-step loop, screen flow, shot mode.
- `screenshots/` — 3 real renders (1280×800 JPEG): 1-start (title),
  2-play (harvesting at Rootdeep, Verdant Hollow), 3-end (CHARTER COMPLETE).
- `shots.json`, `README.md`, `LICENSE` (MIT), `.makefun/owner.json`.

## Local verification (2026-12-07, this session)

- `node --check` passes on all 7 game modules.
- Game logic simulated headlessly in Node (world modules are DOM-free):
  the `?shot=end` autopilot WINS deterministically — 5/5 systems charted,
  52 ore delivered, win at 496 s of mission time (same result over 3 runs;
  the browser's own run also wins, at 375 s / 48 delivered — the sim is
  chaotic, so tiny float differences between engines diverge the route,
  but both win).
- Screenshots: captured with headless Chromium via CDP (the binary's
  one-shot `--screenshot` mode exits silently in this VM, and its Local
  Network Access check blocks `localhost` navigation, so shots were taken
  over `file://` with `--allow-file-access-from-files`; the game itself
  serves fine over HTTP — every file returns 200 from `node serve.ts`).
  Each shot was read back and confirmed to show the real game; no console
  errors in any shot run. Sizes: 78 KB / 83 KB / 72 KB (cap 256 KB),
  1280×800 each.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0 and writes
  `out/dossier.json` + `out/game` + `out/screenshots`; run twice, `diff -r`
  identical (deterministic bytes). Dossier: 383,556 bytes; source text
  70,127 bytes (cap 163,840); 8 source files, 69,524 bytes, all included.
- No network references anywhere under `game/`; no money spent; no keypair
  or API key touched; nothing submitted from this session (build only —
  repo creation and submit are the parent's job).

## Notes for the submit step

- Competition: best-space-exploration-game-20261204-1200, deadline
  2026-12-07 20:00 CST. Repo must be created after the competition opened
  (2026-12-04 12:00 UTC) and carry `.makefun/owner.json` with wallet
  7DKE2rx5btotYXvhmzqifwHiFHKyXywd7rKg4RcQNJs8 (already in the entry).
- Suggested repo name: `starlight-charter`. README badges already use
  owner `zxi557889-png` / repo `starlight-charter` — adjust if the repo
  name differs.
