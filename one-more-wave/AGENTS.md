# Notes for agents and contributors

- Vanilla JS, no runtime dependencies. `index.html` is generated: edit `src/`, then `node build.js` and commit both. The game is several files: `index.html`, picture packs `art/pack-*.json`, `src/painted/world_*.webp` and the sharp map pieces `src/painted/hd/`; `node build.js --files` lists them for the upload, served at the same paths. `src/loader.js` fetches them, so run it through `node tools/serve.js`, never file://. Host rules: at most 32 MiB a file, no AVIF, no file with hundreds of data addresses.
- Simulation (`core, towers, mutations, content, sim, hero, run`) must stay DOM-free and deterministic: use `sim.rng` or `Run.rnd`, never `Math.random`, there.
- New synergy = new entry in `mutations.js` using events and `sim` helpers. Do not special-case tower pairs in `sim.js`.
- A new tower needs a definition in `towers.js`, art in `art-towers.js`, and an existing `kind` or a new branch in `Sim.attack`/`Sim.land`.
- Effects go through `sim.fx` / `sim.synergy` so headless runs stay silent.
- Respect the limits in `OMW.LIMIT`. Explosions must be queued with `sim.explode`, passing `ev.chain` on.
- Touch first: no hover-only behaviour, targets about 40px or larger, no horizontal overflow.
- Bump `OMW.VERSION` if the saved run format changes (old saves are discarded).
- Before committing: `node --test test/unit.test.js`, `node tools/balance.js`, and the browser test if UI changed.
- The React app at the repository root is unrelated; leave it alone.

## The commander
- `src/hero.js`: fighting, the two powers, the special 4th blow, levels (`run.heroXp`) and skills (`run.heroSk`). Damage is in units of `Hero.unit(sim)`, which follows enemy health. `Hero.auto` and `Hero.autoTrain` play for the balance bots.
- `src/art-rig.js` draws the seven jointed figures (idle, walk, strike, cast, fall); `src/art-hero.js` plays them and shows the powers. Painted sheets `h_<id>`, `h_<id>_atk`, `h_<id>_fall` replace a figure as soon as they exist.
- `tools/slice_actions.py` turns attack and death sheets into `x_<type>` and `d_<type>` at the scale of the walk strips; monsters and guards use them automatically.

## Maps and effects
- Add a map by appending to `OMW.MAPS`; the road is a smooth curve through `way`, left edge to right edge, on a 22x8 board; an optional `river` is bridged where they cross. Tiles are road, wild (woods, water, doors) or open: use `MAP.isOpen`. Tune `hp` with `node tools/maps.js 8 normal id=0.8`. Call `OMW.useMap(run.map)` before reading `OMW.MAP`.
- Attack visuals live in `src/fx.js` and must never be read by the simulation.

## Art direction: "The Carved Bastion"
- Dark masonry, bronze frames with gold corners, parchment text, sandstone road, energy links between neighbouring towers.
- Walk cycles (`a_*`), ornaments (`o_*`), icons (`u_*`) and shots (`f_*`) are cut by `tools/slice_walks.py` (outlines in `tools/ornaments.txt`). `src/art-upgrades.js` holds what each upgrade level adds to a tower; it loads before `art-painted.js`.
- All art is procedural (`src/art-towers.js`, `art-units.js`, `art-world.js`, `art-screens.js`, `art-fx.js`, `art-attacks.js`, `art-motion.js`, `art-terrain.js`, `art-menu.js`, `art-juice.js`, `art-painted.js`, `art-ground.js` and `art-props.js` (the painted sprites and textures in `src/painted`, cut from source sheets by `tools/slice.py` and `tools/slice_props.py` and embedded by `build.js`; the drawn art stays as a fallback); shared icons and cards in `art.js`); drawing units are `Art.TILE` (41.5) per board tile.
- A tower is a building (`building()` in `art-towers.js`) with a small head on top (`HEADS`, placed by `SEAT`). Keep it within about one tile wide. Shop icons draw the head alone. The renderer caches tower and enemy sprites, so anything animated must be part of the sprite key or drawn live (bosses, portal, links).
- Fonts are embedded by `build.js` from `src/fonts/` (Cinzel as "OMW Head", Alegreya Sans as "OMW Body"). Keep `src/fonts/OFL.txt` with them. No network assets.
- Links follow range: a tower links with everything inside its own range circle (`Run.reach`, `Run.inReach`, `sim.neighbors`), never less than `OMW.LINK`. Support flows from the source: Chronos hastes, Reactors feed on and boost what THEIR circle holds; Grid, Kinship, Siege Choir and Glacial Clock count what their own tower's circle holds; a pair can fuse when either circle holds the other (`Run.paired`). Several Chronos on one tower count 1, 1/2, 1/4. Only Hermit's Oath asks who stands close by (`OMW.linked`). `sim.pairs()` lists the links that are drawn; long ones stay thin until a tower is picked.
- Frost: `src/art-frost.js` draws the Frost Bomb (all enemies frozen 5 s, bosses 2 s, no aiming) and the snow, breath, shards and rime of the Frost tower, chilled enemies and frozen fusions.
- Fused towers use `r1_<name>` (stages 0-1) and `r2_<name>` (2-3), cut by `tools/slice_real.py` (8th argument). `gate.webp` is the castle at the road's end.
- Link colours: gold = fusion pair, teal = Chronos, blue = Reactor, tower colour = same type, bronze = other neighbours.

Barracks: `Sim.postSquad(tower, x, y)` posts a squad within `reach(tower)` and stores it as `tower.post` (saved); in the UI via "Move troops" or a tap on a soldier (`cmd.kind === 'rally'`). No skull images anywhere (tools/no_skulls.py).

Balance knobs in `src/content.js`: `RISK_*` (how each damage type keeps pace on higher risk), `GOLD_START` (risk gold grows with the danger), `SURGE`/`RESTRIKE` (spare lightning returns to the toughest foe), `DOOM` (Doomsday cap). Targets: about 55-95% on Normal, 35-80% on Elite over all maps. Start screens show faction emblems, not faces.

`src/art-polish.js` holds the baked sprites that replace flat shapes: `Art.smoke`, `Art.crater`, `Art.stain`, `Art.shot`, `Art.ward` (shields) and `Renderer.bar` (all health bars). Use these rather than plain circles or rectangles. No skull shapes anywhere, drawn ones included.

`src/art-powers.js` plays the painted hero powers (`e_*` strips, `i_*` buttons, cut by `tools/slice_powers.py`). Flat rings are drawn in the ground pass, standing art in front. If a sheet is missing, `art-hero.js` falls back to its drawn version.

## Painted interface
`src/ui-art/*.webp` is cut from the user's interface sheets by `tools/slice_ui.py`; `build.js` exposes each as the css variable `--ui-<name>`. The kit rules are at the end of `src/style.css` (buttons, frames and ribbons are `border-image`, so they stretch only along their plain parts). `logo`, `end_win`, `end_loss` live in `src/painted`.

## Lands and header
`tools/slice_maps.py` cuts a maps pack into `m_<land>_ground|road|water|1..16` and `m_bridge_0..7`. `Art.land(kind)` switches a land to its own kit once those files exist (all four lands have one; props are chosen in `OWN` and `LANDMARKS` in `art-props.js`). The board runs behind the header: `Renderer.resize` keeps tiles below `#hud`. `art-hud.js` paints the two header plates to fit their contents, dressed per land.

## Start page and relics
`Art.dawn` (art-menu.js) paints the start page and the ground behind every menu: `vista_tall` or `vista_wide`, a snowbound citadel rendered by `tools/world/vista.py`, with a slow drift, flickering torches found in the picture, and snow. No towers, enemies or sunbeams there (the user's wish). `tools/slice_relics.py` cuts one icon per mutation (`r_<id>`); a new mutation without an icon falls back to the drawn emblem.

## Animated effects
`tools/slice_fx.py` cuts the 8-cell effect sheets into `z_<name>` strips and writes their frame sizes into `src/art-sheets.js`, which plays them (`playSheet` for bursts, `drawUnit` for status loops). Older effects check for the matching `z_` image and step aside.

## Layout, maps and walking
- The map fills the screen between the header and footer plates (`#foot` in shell.html). Every panel (`#dock`: `shopping`, `placing`, `tower`, `chief`) floats over it and is closed until asked for; `R.resize` must give the same board size whatever is open.
- Boards are 22x8 tiles. `OMW.MAPS` holds `way`, optional `river`, `grove` (tiles taken by woods) and `hp`, which is tuned per map with the bots: re-tune it after changing a road.
- The commander and soldiers walk across open country with `MAP.route`/`MAP.stride`: over bridges only, around towers. `run.hero` is a spot `{x, y}`; older saves are converted.
- Unit tests with fixed plots use their own `drill` map.

## Rendered 3D maps (Citadel Walk, The Gorge and The Lost Temple; the five old flat maps were removed at the user's wish, new lands follow one by one)
- `big: true` in `OMW.MAPS`: 32x16 board, larger than the screen, never turned in portrait. The picture is `src/painted/world_<id>.webp`, modelled and lit in Blender's engine; nothing of it is drawn at run time except water, mist and fires (`src/art-world3d.js`).
- Rules for a land with a side road (`side` in core.js; no land uses it now, a unit test does): a second rift opens at wave `side.from`; enemies carry `lane` (0/1), `d` is always progress towards the gate on the main road's scale, `out` is the distance walked from their own rift, and `MAP.pos(d, out, lane)` places them. A spot on the side road is named by a negative number (`MAP.spots`, `MAP.progress`). `MAP.high` plots get +18% range, `sim.hurried` makes enemies run where nothing guards the road.
- Realistic art: `tools/slice_real.py` cuts it. Its last argument takes the commanders (their blow lands in the fourth frame). `r1_|r2_|r3_<tower>` are the buildings for no upgrades, tiers 1-2 and tier 3 (`REAL` in art-painted.js holds each roof height); `rw_` are weapons that turn, or flip when they stand on a base of their own (`flip`). Path one lights gold lanterns at the foot, path two blue ones. Enemies in `WALK` have a walk (`a_`) and, once cut, `x_` attack and `d_` fall strips at the same scale; without them the attack is the lunge in art-motion.js and their fall is drawn in `drawFallen`.
- Sharpness: the canvas follows the phone's own pixels up to `OMW.SHARP`; a slow device steps down by itself and remembers it (`omw.sharp`). The lands are rendered at 220 pixels per tile, 24 samples, in four strips with .2 tile overlap (about 15 minutes each); `tools/world/pack.py` joins them, writes `world_<id>.webp` at 110 and 8 x 5 pieces at 220 that `src/art-hd.js` lays over it near the player's view.
- Ground details (leaves, flowers, stones, snow drifts, thin grass on sand, wind grain on snow) are baked into the finished render, never drawn at run time: `cut_details.py <sheets> <pieces>`, then `details.py <id> <joined render> <work> <pieces> <work>/whole.png`, then `pack.py <id> <work>`. Counts, sizes and rules are the `scatter(...)` lines; clearings only get flat things, the road stays clear. Always start from the clean joined render, or details pile up.
- The big map is drawn from small tiles (`cut` in art-world3d.js); never draw the whole picture each frame. Trees rest while the map is dragged, and art-alive.js stops them and lowers the resolution (`R.cap`, saved as `omw.pace`) when frames are slow.
- The Gorge (`tools/world/gorge.json`, `"theme": "snow"`) is the second rendered map; both lands have one road only (the user had the side roads removed). `terrain.py` and `scene.py` take `OMW_MAP=<id>`, use one work folder per map; `src/relief.js` holds one line per map. `fords` are ice sheets the hero and soldiers may cross (`MAP.ice`), enemies use the bridge. After rendering, refresh the tree list in art-alive.js (`/*GORGE*/`) from `woods.json`: x, y - .9s (pine) or 1.04s, 0, .8s or s.
- To change the land edit `tools/world/<id>.json` (keep `way`, `river`, `grove` equal to core.js), then: `terrain.py <work>` (writes `src/relief.js`: heights and cliffs), dump `MAP._kind`/`lift` to `<work>/kinds.json` with `node tools/world/kinds.js`, `scene.py <work> 104 18` (about 10 minutes; use 40 pixels and a crop for tests), and save `render.png` as the webp. Needs `pip install bpy scipy pillow` (Python 3.13). Painted terrain pieces for all four lands are in `tools/world/art`.
- `MAP.lift(x, y)` raises things on screen; `R.sy(x, y)` already includes it, so always pass both coordinates. `MAP.crag` marks cliffs: no building, no walking.
- Camera: `R.look`, `R.dragCam`, `R.zoomTo`, `R.wholeMap`. A tap counts on finger lift, a drag of 9 px or more never does.
- Placement (all maps): towers stand on a grid of quarter tiles. `MAP.sites`/`MAP.isOpen` list where a tower's middle may be; `zones` (ellipses `[x, y, rx, ry]` in core.js, the same list in `<id>.json`) are the clearings of a rendered map. Every tower keeps a circle of `OMW.SPACE` tiles across (`Run.crowd`, `Run.canPlace`). Links follow range (see below): use `Run.inReach`/`sim.neighbors`, never compare tiles. `src/art-plan.js` draws the grid, the circles and the tower in hand; in ui.js `setGhost`, `aimGhost`, `grabs`, `edgeScroll` drag it. Empty clearings carry no marker (the user asked for the signs to go): the grid shows once a tower is picked. `OMW_SIGN=mine scene.py` renders the landmine. `trees` in the json is the frozen list of leaf trees (`OMW_TREES=1` prints a fresh one); `terrain.py` turns their crowns into blocked ground.
- `src/items.js`: single-use battle items (`run.items`, `OMW.ITEMS`, `OMW.Items.use/step/refill`). One of each at the start, one more after every 5th wave, at most 3 (Frost Bomb 15, Royal Purse 10: `stock`). The purse (500 gold) is a gift: no price, `calm` lets it be used between waves too. The balance bots never use them. Reinforcements are a temporary squad in `sim.camps`, and run through the barracks code.
- The reactor shows its charge in its own crystals (`R.crystal` in art-polish.js), never as a ring.
- Citadel rules on its map definition (core.js): `haze` (tiles from a rift where enemies take half damage), `learns` (a damage type above half of a wave's damage is resisted by `OMW.LEARNT` next wave, `run.learn`), `grants` (waves that pay for a free tower, `run.grants`), `boss` (boss health factor). `node tools/metrics.js <map> <seed> [strategies] [difficulty]` measures first hit, quiet time, where enemies die, the strongest tower's share and towers built.
- `src/art-alive.js`: soft outlines, bigger enemies, swaying trees, the mill, pennants, battle marks, rift haze. Drawing only. Mill pictures: `OMW_MILL=bare|sails scene.py` with a crop; tree positions: `woods.json` written by scene.py.
- Interface wood is generated: `tools/make_wood.py` writes `wood.webp` (rosewood, large boards) and `burl.webp` (small tiles) into `src/ui-art`; the header plates use a 512px copy in `src/painted/wood.webp`; `tools/kit_wood.py` lays it into the round Towers and relic buttons. Keep the dark layers over the wood light so the grain shows.
- Soldiers: `a_`/`x_`/`d_` + `guard` (Barracks), `knight` (Royal Guard); freed souls are `a_spirit`. The Gorge has its own snowfall (`snowfall` in `src/art-terrain.js`).

## The hours of the day
- `src/art-sky.js`: `run.clock` counts seconds while the map is up (building too; a pause holds it) and only drawing reads it. `HOURS` holds the palette per hour, `DIAL` how long each part lasts. `R.daylight` multiplies one small light map over the finished picture, then bars, shots and numbers are drawn on top. Lamps along the road come from `street()`; windows, the fir and lamps already in a picture are listed in `LIVE`. The lantern is rendered with `OMW_SIGN=lamp scene.py <work> 220 48 -0.5 -1.3 0.7 0.3`.
- Light: each hour in `HOURS` has two colours, `mul` (sun side) and `far` (shadow side) and no visible light rays (the user had them removed: their edges showed while dragging). A day is 150 s (`DIAL`), over a third of it night. The haze picture is 96 px and repainted only when the light changes; cloud shadows go into the light map.

## The merchant (shop)
- `Run.stock` fills `run.shop` after every wave (4 cards, 5 on Nightmare); `Run.buyCard`, `Run.reroll`, `Run.cardPrice`, prices in `OMW.CARD_PRICE`, wave income in `OMW.clearBonus`. There is no `reward` phase any more. `App.openShop` / `App.ware` draw the stall; `tools/world/stall.py` renders its button.
- There is no early call of the next wave (the user had it removed). Fusing works during a wave too.

## Enemies that test the whole road
- `raven` (flies along `MAP.sky`), `hound` (bolts when wounded), `pavise` (shield over its neighbours). Each map has its own list in `OMW.WAVES`. Art: `tools/world/raven.py`, `tools/slice_real.py` (ninth folder: the user's hound and pavise sheets), `src/art-foes.js`. The first of each kind in a run is announced (`NEWCOMER` in ui.js).

## Attacks made of light
- `tools/slice_attacks.py <attacks_1> <attacks_2>` turns black-background sheets into see-through strips: `z_` hits and loops, `q_` shots, `b_` beams. `src/art-light.js` draws beams, flying shots, gusts and storm forks; the older drawings in `fx.js` are only a fallback.
- Boss rules: bosses stop for soldiers and commander like everyone else (`OMW.BOSS_HIT`, `BOSS_SMITE`, and `BOSS_HP` in return); one fighter per enemy, extras pass, spare fighters join in on a boss (`stepSquads`). `OMW.toll` (what a leak costs), `herald` on a map (its first bosses tougher), `cast` (the shade's readable wind-up, broken by ice), `omens()` in ui.js (the warning a wave ahead). Fused towers inspire plain ones in their circle (`OMW.INSPIRE`); no fused tower should do nearly all the damage.
- Health bars: `R.bar` in `art-polish.js`, parts painted once per size.
- A boss carries its health over its own head; off screen it is the ring round the edge marker. No bar across the screen.
- `dot` in a map's entry (core.js) sets how much poison and fire gain on Elite and Nightmare; it keeps the infection build from being a sure win.
- Soldiers look for enemies around the spot where they stand (`rally`), not around their barracks.
- `src/art-wind.js`: the Gale Spire's sails are a separate picture (`k1..k3_gale`, cut by `tools/slice_sails.py`) turned by `R.sailTurn`; the gust is fine threads, dust and leaves, never solid shapes. Pushes go through `sim.shove(e, n)`: the enemy slides back over about half a second and `drawUnit` leans it.
- The stall has two sides: Cards and Skills (`openShop(still, skills)`). Skills are the battle items: `price` and `shelf` (how many per visit) in `OMW.ITEMS`, `Run.buyItem`, `run.taken` counts this visit. Keep them cheaper than any card.
- Every upgrade widens a tower's circle by `OMW.GROW` (5%): `Run.widen`, used by both `sim.stats4` and `Run.reach`.
- `src/art-light.js`: how each tower strikes; the table above `CUT` lists which are lobbed, straight, breath, coin or beam. The user's rules: cannons throw round shot on a curve; bolts and shards fly straight and stay clearly visible; Tesla is one beam running from foe to foe; Frost keeps its painted ice sheet.
- `src/audio.js`: volumes are 0-100 sliders (`settings.musicVol`, `settings.soundVol`, 50 by default). The player uses earphones: keep the warm low notes and never brighten for loudness. Music is evened out by a compressor before the volume, because the digital ceiling is close; check level and distortion at 50 and 100. medieval, meditative, all synthesised (wooden flute, low flute, soft held chords, few bells, frame drum in one stone hall). The user dislikes guitar-like sound: nothing plucked, in music or effects. Everything, effects included, stays in D dorian; battle adds a soft drum, never a new tempo; the hour picks who leads. `Audio.sketch` renders to an OfflineAudioContext for checking levels.

## Smooth sheets (16 cells) and the finish on characters
- `python -I tools/slice_smooth.py <folder>` cuts 2048 sheets of 4x4 cells (`walk_`, `attack_`, `fall_`). Its tables hold what each sheet needed: `STEP`/`BLOW` which cells play, `TRAILS`/`FLASH` make painted light see-through, `FIX` repairs a gear slip, `GROW` evens out sizes. Run it one folder at a time (about a minute). `OMW_OUT` sends the strips elsewhere.
- Enemies: `CUT` in `src/art-painted.js` says how many cells the strips have (walk 6 or 12, blow 12 or 15, the hit is the eighth). A type that is not listed still has 8-cell strips (tank walks on the old one). Soldiers: 6 steps + 3 breathing cells. Commanders: `SMOOTH` in `src/art-hero.js`, 6 or 12 steps + 3 standing, then `_atk` and `_fall` with 15.
- `Art.finish` / `Art.finished` lay the sun and the shade on a character, `Art.contact` the soft shadow at the feet.
- All seven commanders are women (user's wish). Portraits `p_<id>` come from `tools/slice_faces.py`.
- `src/art-body.js` gives every fighter weight: `Art.body` (springs for shove, lean, turn, squash), `R.clash` when a blow lands, `R.tread`/`R.footfall` (dust, prints in the snow), `R.shadowOf` (shadow in the shape of the figure). Visual only, never read by the rules; `R.calm` turns the costly parts off.
- `src/art-water.js` moves the rivers and the fall. Its mask `water_<id>.webp` comes from `tools/world/water.py <id>` and must be made again when a map is rendered anew.
- Bosses (`BOSS` in `src/art-painted.js` and in the slicer): 8 steps picked and ordered by foot position (`STEP`), 15 cells for blow and fall, at the size of the picture. `R.brace` draws a big body half a step back from whoever holds it.
- `e.holdT` of .1 is only the grip of the fighter in front; stun stars show above .11.
- Fighters at one enemy each take their own place beside it (`e.near` in `stepSquads`), so nobody stands inside another.

## Small things and light (latest rules)
- `src/art-bits.js` draws coins, splinters and leaves (`Art.coin`, `Art.chip`, `Art.leaf`); effects use these, not plain dots.
- A lamp pulls the ground towards a pale lamp colour with source-over (`pale` in art-sky.js). Adding light turned the rims green and pink.
- The river mirrors the sky (art-water.js). `tools/world/foam.py` repaints the foam under the Citadel fall and needs the untouched pictures as input.
- Strips differ in length: read `CUT` and `Art.stepN(type)` in art-painted.js, never assume 8 cells. `db`/`xb` keep old fall and blow strips at the right scale. The raven is lined up by its eye, everything else by its feet.
- `a_archer` holds 8 poses for the archers of the Ballista's second path (`R.bowmen`), `a_slime` the slime at the Venom's foot.
- Walking pace: `OMW.PACE` (enemies), `SPEED` in hero.js, the stride in sim.js/art-world.js (soldiers). The user wants a calm march. A slower enemy stays longer under fire, so `OMW.STAND` (health) moves with `OMW.PACE`.
- The Gorge's ten lanterns are drawn in the picture; `LIVE.gorge.lamps` in art-sky.js holds foot (tiles) and lantern (picture) for each: measure them again after a new render. `spread` there stacks health bars in a crowd. `depth` in art-water.js tints shallows and deep water from the outline.
- Fight effects are soft baked light in `art-finesse.js` (`Art.swing` blade arc, `Art.glint`, the Chronos dial, `Art.flock`): never white star bursts, flat strokes or black smoke. `Art.facing` in art-body.js decides where a fighter looks; do not use the sim's `face` directly when drawing, it flips from step to step. Glow and soot are weaker and greyer on snow.
- `art-craft.js`: how towers stand and grow (`R.footing` plants or snow at the foot from `foot_<map>.webp`, `Art.snowcap`, `Art.jewels` for tiers, `R.sheen` on an upgrade, `R.aura`) and embers or breath on monsters (`R.lively`). No light pillars, cartoon clouds, dashed rings or flat pips. `tools/clean_edges.py` takes the pale rim off new fighter strips; `tools/world/make_footing.py` builds the footing strips.
- The interface kit is the user's weathered wood with moss, ivy and flowers, cut by `tools/slice_oldwood.py` from flat-magenta sheets (`btn-*`, `panel`, `card-*`, `round-*`, `beam-sign` for headings, `wood`, `burl` into `src/ui-art`; `g_*` plants and `wood` into `src/painted` for the corner boards of art-hud.js). Never red-brown or glossy.

## Android app
- `android/` wraps the finished game in one full-screen WebView activity (no Gradle, no libraries, no permissions). `android/build.sh <keystore> <password file> <out.apk>` builds and signs it with Ubuntu's own packages; raise the number in `android/version.txt` for every release.
- The keystore belongs to the user and is never committed: this repository is public. An update signed with another key cannot be installed over the old app.
- The page is served from the app's assets at `https://onemorewave.game.invalid/`, so everything must be a relative address. `App.back()` answers the phone's back button. Controls keep clear of the camera hole through `--sat/--sar/--sab/--sal`; the land runs beneath it.
- Sharpness: Settings, Picture (`R.setQuality`, `R.watch` in art-alive.js). The app starts at `best`, which never lowers the picture; `auto` steps down to 2.4 pixels a point at worst and climbs back. The sharp map pieces do not depend on `calm`.
- Smoothness (`src/art-smooth.js`): the rules step 30 times a second; `Art.mark` / `Art.between` draw everyone part-way between two steps and put them back, so renderer code must never store a drawn `x`/`y` into the simulation. `Art.ready` unpacks the pictures of this wave and the next beforehand; anything new that is large and first seen in a fight belongs in it. `OMW.Pace` halves a 90 to 120 Hz screen when frames come late. Never animate `filter` over the board.
- Big battles: `r.crowd` (0 to 1, foes in view) thins small touches out evenly; new per-foe or per-tower effects must respect it and `r.seen(px, py, margin)`. Draw glowing things (`lighter`) in one go, never switch back and forth per particle. Text over the board is painted once through `sprite()`. There is no screen shake (the player's wish).
- The Lost Temple (`tools/world/temple.json`, `"theme": "jungle"`, `WILD` in scene.py) is modelled without any painted input: palms, ferns, giants, pyramid, serpent, huts, rope bridge, stepping stones (`fords`). `src/art-jungle.js` adds torch fire, showers (`Art.shower`), butterflies; keep its `/*TORCH*/` list equal to the torches in the json. Trees that sway: `/*TEMPLE*/` in art-alive.js, from `woods.json`. The first boss there is the colossus on purpose: the Broodmother with hounds at wave 5 beat nearly every plan.
- A new land also needs: `gate_<id>.webp` (`tools/gate.py <id>`), `water_<id>.webp` and its boxes in art-water.js, `foot_<id>.webp`, `LIVE` in art-world3d.js and art-sky.js, `BY_MAP` in art-world.js, `OMW.WAVES`, the castle spot in `Art.mapThumb`.
