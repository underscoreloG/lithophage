# Lithophage

A mining roguelite in one HTML file. Tunnel to the heart of a living planet whose rock grows back on every heartbeat.

## Play

**https://underscorelog.github.io/lithophage/**

Or download `index.html` and open it: one standalone file, no dependencies, works offline. Progress is kept in the browser (localStorage).

![Digging through the magma of Cindermaw](screenshots/cindermaw.png)

| | |
|---|---|
| ![Glacine, the ice planet](screenshots/glacine.png) | ![Fighting the heart of a planet](screenshots/heart.png) |
| ![The main menu](screenshots/menu.png) | ![The ship list](screenshots/ships.png) |

## The game

You fly a small mining ship inside a living planet. Weapons carve the rock on their own. That fills a level bar, and every level is a free weapon or module, bolted onto the hull. It also pays cash, which buys boosts for the current run in the shop. Every heartbeat the planet heals back in, down to a small pocket around you. Tunnel to its heart and kill it.

An expedition is three planets with one ship: you pick the route, everything on the hull comes along, each new planet adds one weapon slot and one module slot, and you can stop between planets and continue later.

15 challenges, such as killing a heart with a single weapon, each unlock something new: a relic, a ship or a shop item. The menu lists them, and the pause screen shows which ones a run is on track for.

- 5 planets with their own geology, 8 weapons with 8 evolutions, 8 modules, 24 relics, 8 ships, 10 permanent upgrades, and Pressure levels after each win.
- Move: WASD (ZQSD on AZERTY), arrows, hold left mouse, or drag on touch. Aim: mouse. Pulse: Space or right click. Shop: E. Pause: Esc. Mute: M.

## Working on it

- `src/data.js` balance numbers, `src/sim.js` rules without any DOM (seeded), `src/pixels.js` every texture and sprite (drawn by code, including the ship and its upgrades), `src/render.js` WebGL2, `src/art.js` lettering and icons, `src/ui.js` input, audio, screens.
- `node build.mjs` glues `src/` into `index.html`.
- `node test/expedition.mjs 48 0` plays whole expeditions from a planet (0 to 4) and prints win rates per stop. `SEEK=4` first makes the bot dig up every relic, like a player who explores: it runs out of upgrades sooner.
- `sh test/goals.sh 16` plays bots that try each challenge, planet by planet. Challenges and their rewards are `GOALS` in `src/data.js`.
- `DONE=1` before `node test/bot.mjs` or `node test/expedition.mjs` unlocks every reward, `RELIC=volatile` before `node test/bot.mjs` starts with that relic, `BUY=nova` or `BUY=crate` (with `DONE=1`) spends on Recharge or Relic Crates.
- `sh test/all.sh 12` runs every balance bot in parallel, `node test/pocket.mjs` checks that rock never regrows on the ship, pasting `test/sprites.js` in the browser console shows every sprite enlarged, `sh test/weapons.sh` compares weapon output, `sh test/sweep.sh 12 '{rock:7}' '{rock:9}'` compares balance sets.

## Sounds

Real recordings, all CC0: Kenney Impact, Interface and Casino packs (rock, rock2, ore, gem, crash, thump, shot, zap, rail, whoosh, hurt, draft, pick, evo, relic, click, bell), BigSoundBank (grind, lumen, foe), qubodup (win).
