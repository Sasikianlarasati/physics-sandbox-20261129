# TUMBLEFORGE — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Sasikianlarasati/physics-sandbox-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Sasikianlarasati/physics-sandbox-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox that runs entirely offline in a desktop browser — no
libraries, no network. Build towers, bridges, rockets and domino runs from
balls, boxes, planks, wheels, balloons, ropes, springs and bombs, then knock
them down. A custom rigid-body engine (circles + rotating boxes, SAT
collision, impulse + friction + restitution, rope and spring joints, gravity,
wind and balloon buoyancy) keeps the chaos fair with a fixed timestep.

## Play

- **Tools (toolbar, keys 1–0):** Ball, Box, Plank, Wheel, Balloon, Rope,
  Spring, Bomb, Pin/Anchor, Eraser. Click to place (grid snap + ghost
  preview); drag a placed body to throw it; drag from one body to another
  with Rope or Spring selected to link them.
- **Goals beyond free play:** three gold stars to knock down (+100 each),
  **Launch the Rocket** (+250 when it clears the top star) and the
  **Bridge Test** (+200 when the bridge holds its load for 5 seconds).
- **Controls:** gravity and wind sliders, pause (Space), slow-mo, clear (C),
  grid toggle (G), sound toggle. Score, best score, parts used, structures
  standing and a live "collapse" meter are always visible.
- **Feel:** screen shake, impact particles, thud/pop/chime sounds
  synthesised with WebAudio (no audio files), fixed-timestep simulation with
  substeps and an iteration cap so big collapses stay stable.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open `http://localhost:8080` in desktop Chrome. No build step, no network
request — every file the game loads lives under `game/`.

Deterministic screenshots: `?shot=1&seed=1` (tower mid-collapse),
`?shot=2&seed=1` (rocket mid-flight), `?shot=3&seed=1` (bridge being built),
`?shot=4&seed=1` (result: rubble + stars + score). The same seed always
draws the same frame.

## Structure

| File | Job |
| --- | --- |
| `game/src/config.js` | All tunable numbers + tool definitions |
| `game/src/rng.js` | Seeded RNG (mulberry32) |
| `game/src/physics.js` | Custom rigid-body engine |
| `game/src/world.js` | Bodies, presets, scoring, challenges |
| `game/src/tools.js` | Toolbar logic |
| `game/src/input.js` | Mouse + keyboard |
| `game/src/render.js` | Canvas drawing |
| `game/src/audio.js` | WebAudio synth effects |
| `game/src/shots.js` | Deterministic screenshot scenes |
| `game/src/main.js` | Game loop + HUD |

Entry for the make.fun competition
[Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
MIT licensed.
