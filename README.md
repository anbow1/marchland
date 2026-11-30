# Marchland

A medieval real-time strategy game in TypeScript and three.js
(`WebGPURenderer`, WebGL2 fallback), built to [`BRIEF.md`](BRIEF.md) (the plan,
in Polish). You run a town against the computer through three ages (the middle ages,
the early modern age, the 19th century): townspeople carry grain to the mill and
bread to the houses, ore to the smelter and iron to the smithy; regiments of up to
a hundred men a side (more in the campaign) fight in formation, with morale, flanks, charges, archers,
crossbows, muskets, rifles and guns that limber up and unlimber. Every name,
banner and faction is invented.

Until 27.11.2026 the game lived in `marchland/` of the `anbow1/FPS` repository; it moved here with its
whole history (177 commits).

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # economy, combat, archery, camera, whole games played headless
npm run build
```

## Play it: web, iPad, Windows — offline after the first start

Every push to `main` publishes the game at **https://anbow1.github.io/marchland/**
(`.github/workflows/web.yml`, pushed to the `gh-pages` branch; once: Settings → Pages →
Source: *Deploy from a branch* → `gh-pages`, `/ (root)`).
Its service worker (`src/ui/offline.ts`, `tools/pwa/`) keeps every file on the device after the first
visit, so it plays without the internet; a new version downloads in the background, only the files
that changed, and starts next time (or at once from the note at the top of the screen). Saves stay.

- **iPad / iPhone:** open the address in Safari once with the internet → Share → *Add to Home
  Screen*. Start it from the icon: full screen, offline.
- **Android:** Chrome → *Install app*.
- **Windows:** `Marchland.exe` from the *marchland-windows* release (`desktop/`, built by
  `.github/workflows/desktop.yml`): a window onto the same address that keeps the game on
  the disk. The first start needs the internet; after that it plays offline and updates itself. Not
  code-signed: Windows asks on the first start (*More info* → *Run anyway*). F11: full screen.

Status: playable from the first building to the fall of a keep, in skirmish (two or three sides, any
starting age) and in a five-mission campaign. The ground, walls and roofs are scanned CC0 surfaces;
soldiers, horses, guns, weapons and most buildings are CC0 / CC BY models and Mixamo motion (credited in
[`docs/ASSETS.md`](docs/ASSETS.md) and the `CREDITS.md` files); the rest is still geometry made in code.
The numbers: [`docs/UNITS.md`](docs/UNITS.md) (every unit), [`docs/BUILDINGS.md`](docs/BUILDINGS.md) (every
building, its levels and chains), [`docs/ECONOMY.md`](docs/ECONOMY.md) (people, carriers, food) — all generated
from `src/config.ts` by `npm run docs`. Further:
[`docs/RULES.md`](docs/RULES.md) (every rule of play with its numbers, generated from the config, in Polish), [`docs/MANUAL.md`](docs/MANUAL.md) (the player's manual, in Polish: menus and settings, every value on screen, every panel, mouse, keyboard and touch, the army, the economy, the animations, the campaign), [`docs/GAMEPLAY.md`](docs/GAMEPLAY.md) (the gameplay plan and milestones), [`docs/ASSETS.md`](docs/ASSETS.md) (models and animations: what we have and what we still need),
[`docs/PLAYBOOK.md`](docs/PLAYBOOK.md) (how the game is made: every technique, the asset pipeline, the
pitfalls; `node tools/pack-assets.mjs` packs every ready asset with a three.js loader, see
[`asset-pack/README.md`](asset-pack/README.md)),
[`docs/BLENDER.md`](docs/BLENDER.md) (models and animations to make in Blender,
with the file contract) and [`docs/ROUTINE.md`](docs/ROUTINE.md) (routine tasks
written out for a weaker model); what was measured is in [`RESULTS.md`](RESULTS.md).
All three documents are in Polish.

## Controls

| | Mouse and keyboard | Touch |
|---|---|---|
| Move the map | W A S D, arrows, the screen's edge, drag with the middle button | drag with one finger |
| Zoom | wheel (towards the cursor), + / − | pinch |
| Turn the camera | Q / E | — |
| Select | left click on a soldier or his card; drag a box; Shift adds; Ctrl+A the whole army | tap |
| Order a march | right click; twice for a run; drag to set the front; B (or the Pace buttons) switches march / run for the selected and for the next orders | tap the ground; twice for a run; the Pace buttons |
| Order an attack | right click an enemy regiment, its card, a building or the keep | tap it |
| Halt | H | the Halt button |
| Build, upgrade, recruit | click a plot or a building in your town, then the panel | the same |
| Deselect / pause | Esc | Menu |
| Measurements | F3 | — |

## The town

Goods lie in the keep and the storehouses and are carried on foot (handcarts and wagons later) to the
workshops, the building sites and the houses. A building has five levels (the last two with the keep of a
new age): it works faster and gives more — the market narrows its spread, the chapel and the cathedral add
morale, the watchtower holds more shooters further out. Townsfolk and soldiers eat rations (a loaf is one, a
sausage two); a starving town works at half speed, pays no tax and its soldiers lose heart. The player's arms
workshops make arms only on order (the recruiting panel's order cards).

```
woodcutter ─ wood ─┬─ building, shields, guns ─ sawmill ─ planks
quarry ─ stone ────┘
field ─ grain ─┬─ bakery ─ bread
               ├─ pig farm ─┬─ meat ─ butcher ─ sausages
               │            └─ hides ─ tannery ─ leather armour
               └─ stable ─ horses
iron mine ─ ore ─ smelter ─ iron ─┬─ smithy (+ wood) ─ weapons
                                  ├─ armourer ─ mail
                                  ├─ gun foundry ─ guns
                                  └─ gunsmith (+ wood) ─ muskets
wood + stone ─ powder mill ─ powder
wood ─ fletcher ─ bows and crossbows
house ─ tax in gold        keep ─ a small income
```

## The army

| Age | Keep | Foot | Horse | Guns (gun foundry) |
|---|---|---|---|---|
| Middle ages | 1–3 | militia, pikemen, archers, swordsmen, landsknechts (heavy pikemen), crossbowmen | light cavalry, knights | cannon, mortar |
| Early modern | 4 | musketeers | cuirassiers, dragoons | falconets, culverins |
| 19th century | 5 | line infantry, riflemen | hussars | horse guns, field guns |

Prices, equipment, statistics, ranges, re-arming paths and the guns' limbering are in
[`docs/UNITS.md`](docs/UNITS.md).

## Layout

- `src/sim/` — the game's rules, no three.js, fixed 60 Hz step, seeded: tested in Node.
- `src/render/` — scene, light, terrain, towns, armies; `src/app/` — camera, controls, the game loop; `src/ui/` — HUD, menus, sound, strings (Polish and English: `?lang=en`).
- `src/config.ts` — every tunable, with units.
- `src/assets/photo/` — the scanned surfaces and their licence; `tools/fetch_textures.py` downloads them again, `tools/encode_surfaces.mjs` compresses them to `public/surfaces/*.ktx2` (what the game loads).

## Measuring

`?autostart` skips the menu, `&q=high|low` picks the preset, `&debug` exposes
`window.__debug.place({x, z, distance, yaw})` and `.spot('town' | 'rally' |
'field' | 'close' | 'enemy' | 'overview')`, `&scene=battle|town` starts in a
prepared situation, `&seed=` fixes the random numbers. The scripts in
`tools/measure` run it as `--game generic`.
