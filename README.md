# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/alter2728/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/alter2728/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Palm Loop Kart GP** — an original 8-kart item racer in the browser. You start on a
countdown grid against 7 AI rivals (Mango, Lagoon, Basil, Plum, Coral, Slate, Cocoa),
race 3 laps of the Palm Loop circuit, and cross the finish first — or get spun out
trying.

- **Complete race loop**: grid + countdown lights, lap counter, live standings tower,
  position, minimap, speedometer, finish results with your time and best lap, restart.
- **Items you pick up**: rainbow `?` boxes grant a Chili Boost, a Peel to drop, a
  homing Coconut, or a Star Shield. Rolls are comeback-weighted — leaders mostly get
  peels, trailers get stars and boosts. Hits spin a kart exactly once, then it is
  briefly invulnerable; a star blocks everything.
- **Feel**: hold Shift through a corner to drift — sparks turn blue when the drift
  boost is ready, release for the burst. Orange boost pads, grass that slows you, and
  a plank shortcut across the west hairpin reward learning the racing line.
- **Controls**: WASD / arrow keys drive, Shift drifts, Space (or click) uses your
  item, holding the mouse steers toward the pointer, P pauses, M mutes, R restarts.
  Buttons under the canvas work too.
- **Sound**: tiny WebAudio synth (countdown, pickup, boost, spin-out, fanfare) —
  no audio files.

Source is split by job under `game/src/`: `track.js` (circuit geometry),
`engine.js` (physics, AI, items, laps — pure and node-testable), `render.js`
(canvas + HUD), `input.js` (keyboard + mouse), `audio.js` (synth), `main.js`
(boot, loop, screenshot staging via `?shot=grid|race|drift|finish&seed=8`).
No network requests, no external libraries or fonts, no build step.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Hand-in (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6e6p7qpw&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
