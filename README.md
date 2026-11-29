[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/somitowo007-cell/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/somitowo007-cell/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Neon Clash: Rooftop Rumble — a two-player fighting game

Two original fighters, one neon rooftop, best of 3 rounds. **KAI**, the
Rooftop Regular, faces **VEX**, the Neon Drifter, under a crescent moon.
Punch, kick, block, jump, and spend your meter on a Neon Bolt projectile —
spacing is everything, and the range overlay (T) shows every move's reach.

A complete, original 2D canvas fighting game: title screen with mode
select (versus CPU or two players on one keyboard), a CPU-vs-CPU attract
fight behind the menu, health bars with ghost damage, a 99-second round
timer, round pips, meter bars, hit sparks, damage numbers, screen shake,
hit-stop, generated WebAudio sound, pause, and a winner screen with
rematch. Everything is drawn in code — no image or sound files, no
commercial assets, no network requests.

## Controls

- **Player 1 (KAI):** A/D move · W jump · S block · F punch · G kick · H Neon Bolt
- **Player 2 (VEX):** ←/→ move · ↑ jump · ↓ block · , punch · . kick · / Neon Bolt (numpad 1/2/3 work too)
- **Modes:** 1 = versus computer · 2 = two players (or click a menu button)
- **Global:** P/Esc pause · R rematch · M mute · T range overlay · Enter confirm

## Moves (frame data at 60 fps)

| Move | Damage | Range | Startup | Notes |
| --- | --- | --- | --- | --- |
| Jab (punch) | 5 | 82 px | 6 f | Fast, short — the poke |
| Roundhouse (kick) | 8 | 112 px | 11 f | Longer reach, slower recovery |
| Air Jab | 6 | 80 px | 7 f | Punch while jumping |
| Neon Bolt (special) | 12 | projectile | 14 f | Costs 50 meter; two bolts cancel out |
| Block | 1 chip | — | — | Hold block; builds meter |

Rounds are 99 seconds; the higher health wins on time. First to 2 round
wins takes the match.

## How to run

The game is static files under `game/` with no build step. Serve it with
the included server (Node 22.18+):

```sh
node serve.ts
# open http://localhost:8080
```

To hand the entry in (copies `game/` and `screenshots/` to the output
directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`?seed=N` fixes the AI's randomness; `?shot=cover|fight|special|end&seed=N`
stages the deterministic scenes listed in `shots.json` for the screenshots
in `screenshots/`.

## Layout

- `game/index.html` — the page; `game/src/` — one module per job:
  `config.js` (stage, fighters, move frame data), `world.js` (fight
  simulation, hitboxes, rounds, CPU opponent), `render.js` (rooftop,
  procedural fighters, HUD, range overlay), `input.js` (two-player
  keyboard + mouse), `audio.js` (generated sound), `random.js` (seeded
  RNG), `shots.js` (screenshot staging), `main.js` (boot and loop).
- `main.ts` — the entry program; `vendor/makefun-game.ts` — the kit's
  dossier library, unchanged. `serve.ts` — local static server.

MIT licensed — see `LICENSE`.
