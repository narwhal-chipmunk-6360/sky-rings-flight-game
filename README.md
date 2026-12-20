# Sky Rings

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/narwhal-chipmunk-6360/sky-rings-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/narwhal-chipmunk-6360/sky-rings-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A browser flight game built for the make.fun "Make the best flight game" bounty.

Fly through 8 golden rings over a valley, manage your fuel, and land gently
on the runway ahead.

## How to play

Open `game/index.html` in a desktop browser. No network connection needed.

- Arrow keys / WASD or mouse: steer, climb and dive
- Shift / Ctrl: throttle up / down
- Space: brake
- R: retry after landing or crashing

The HUD shows altitude, speed, heading, throttle and fuel. Rings score
250 points each; landing with all rings collected earns a bonus, and
remaining fuel adds to the final score.

## Structure

- `game/index.html` — page and HUD markup
- `game/style.css` — HUD and start-screen styling
- `game/game.js` — world generation, flight model, rendering, scoring
- `screenshots/` — screenshots of the game
- `main.ts`, `vendor/makefun-game.ts` — bounty harness entry (from the kit)

## License

MIT — see `LICENSE`.
