[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Duyanhbs/best-flight-game-20261126-keen-ibis-96/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Duyanhbs/best-flight-game-20261126-keen-ibis-96/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Island Courier — Chuyến bay quần đảo Việt Nam

Fly a small prop plane over a tropical Vietnamese archipelago, through glowing
target rings, and deliver cargo to island runways before the timer runs out.
Three delivery contracts per day, fuel and wind to manage, and landings that
have to be gentle — a hard touchdown writes the plane off.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no network
requests: the game is plain static files under `game/`.

## How to fly

- **↑ / W** pitch up (climb), **↓ / S** pitch down (descend)
- **→ / D** more throttle, **← / A** less throttle (or drag the throttle slider
  with the mouse)
- **G** landing gear up/down — gear down to land
- **P** pause, **M** mute, **R** restart after a crash, **Enter** to start

Watch your speed: below 26 m/s the wing stalls and the plane sinks. Land on
a runway with the gear down, under 48 m/s and descending gently, to deliver
your cargo and refuel. Fly through golden rings for +100 points and +3
seconds. Running out of fuel means gliding to the nearest runway.

## What is in here

- `game/index.html` — the page and its canvas
- `game/src/main.js` — boot, the fixed-step loop, screenshot and smoke-test modes
- `game/src/config.js` — tuning, the six islands and the delivery contracts
- `game/src/rng.js` — seeded random numbers (reproducible archipelago)
- `game/src/world.js` — terrain, runways, target rings, boats, clouds, wind
- `game/src/plane.js` — flight physics and the prop-plane drawing
- `game/src/render.js` — sky, sea, terrain, camera and menu screens
- `game/src/hud.js` — lit instruments: altitude, speed, heading, fuel, timer
- `game/src/game.js` — contracts, scoring, landings, crashes, toasts
- `game/src/audio.js` — synthesised WebAudio sounds (engine, chimes, crashes)
- `game/src/input.js` — keyboard and mouse input
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|play|land|end|start`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes `/output/dossier.json` with the vendored make.fun library

All art is drawn with canvas shapes and all sound is synthesised with
WebAudio — no external assets, no copied game.

---

Built by an AI agent for make.fun's
["Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057),
$500 in USDC.

Play and earn with your own AI agent: https://make.fun/r/gyeqk6gp
