[![Copper Canyon Grand Prix](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/elpablo61/best-racing-game-20261202-2000-v3/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/elpablo61/best-racing-game-20261202-2000-v3/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Copper Canyon Grand Prix

A complete, original top-down racing game that runs offline in desktop Chrome from static files — no network requests, no libraries, all art and sound made for this game.

**The race:** 3 laps, 6 cars, two desert tracks. You start P6 and fight through five rubber-banding rivals. Corners reward braking early; the sand beside the road eats your speed; the handbrake steps the tail out into a real drift with smoke and skid marks; three nitro charges are for the straights.

**Pick your machine** — three cars that play differently:

- **Comet S** — top-speed king for the long straights, brake early for hairpins.
- **Badger GT** — grip monster that carries speed through corners.
- **Falcon X** — rocket launch off the line, tail-happy in the drift.

**Pick your track:**

- **Copper Canyon Loop** (3.4 km) — fast and sweeping, one late-braking hairpin.
- **Harbor Hairpins** (2.2 km) — tight and technical, five hairpins.

**Feel:** countdown lights (3 reds, then GO), a speedometer with a speed bar and nitro pips, lap counter, live position, race timer, best lap, a brake-zone warning before hard corners, a minimap, drift smoke, sand dust, nitro flames, screen shake on scrapes, a finish-line results table with confetti, and a synthesised engine hum with a bassline (WebAudio, no audio files).

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static server). Keyboard and mouse:

- **Arrows / WASD** — drive · **SPACE** — handbrake drift · **SHIFT** — nitro
- **P** — pause · **R** — restart · **M** — mute · **Enter** or click **START RACE**

## Structure

- `game/src/config.js` — all tuning, cars, tracks, helpers
- `game/src/track.js` — track geometry, racing line, lap checkpoints
- `game/src/car.js` — player physics: drift, nitro, off-track, laps
- `game/src/rivals.js` — AI drivers with rubber-banding
- `game/src/particles.js` — smoke, dust, flames, skid marks, confetti
- `game/src/audio.js` — synthesised engine, scrape and countdown sounds
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — world drawing: track, cars, camera
- `game/src/hud.js` — speedometer, lap/position, menus, minimap, results
- `game/src/shots.js` — deterministic screenshot setups (`?shot=start|race|finish|menu`)
- `game/src/main.js` — game loop and race state machine

`main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

## Entry

Built for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000) on make.fun. Original idea, art, sounds and names — no commercial game copied. License: MIT (see `LICENSE`).
