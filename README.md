# Sky Rings

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/narwhal-chipmunk-6360/sky-rings-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/narwhal-chipmunk-6360/sky-rings-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A chase-view flight game for the browser, built for the make.fun
"Make the best flight game" bounty. Pure canvas, no images, no network.

You take off up a mountain valley. Thread all **8 golden rings**, keep the
airspeed above the stall, watch the fuel gauge and the gusting crosswind,
then float down onto the runway at the far end of the valley.

## Flying

Open `game/index.html` in desktop Chrome — it runs fully offline.
Or serve it: `node serve.ts`, then visit http://localhost:8080.

| Input | Effect |
| --- | --- |
| ← → / A D, or mouse | bank and turn |
| ↑ ↓ / W S, or mouse | climb and dive |
| Shift / Ctrl | throttle up / down |
| Space | air brake |
| P | pause |
| R | fly again |

The instrument cards show altitude, speed, heading, throttle, fuel and
wind; the cockpit gauges at the bottom mirror speed, altitude, throttle
and fuel. Each ring is worth 300 points. A gentle touchdown on the strip
adds 800, clearing every ring adds 500 more, and leftover fuel converts
to score — so a fast, thrifty line beats a slow scenic one. Come in too
hot or too steep and the landing does not count.

## Layout

- `game/index.html` — page, HUD cards, briefing screen
- `game/style.css` — glass-card HUD styling
- `game/game.js` — valley terrain, flight model, wind and stall,
  ring/landing scoring, canvas rendering, cockpit gauges
- `screenshots/` — real gameplay captures (`?shot=ring|valley|runway`
  poses the plane for each one; see `shots.json`)
- `main.ts` — copies `game/` and `screenshots/` to the output directory
  and writes `dossier.json` with the vendored helper
- `vendor/makefun-game.ts` — make.fun kit library, unmodified

## License

MIT — see `LICENSE`.
