# Villa Romana

A calm Roman town builder for Android phones held sideways, plain HTML, CSS and JavaScript, no server. The kind of game the player knows from an old PC title; every picture, name and mission is our own.

- `node build.js` writes `dist/` (index.html with code, styles and fonts; `art/`). `node --test test/unit.test.js`, `node test/browser.js [folder]` (plays the first town with taps), `node tools/bot.js` (can every mission be won, how fast).
- `src/content.js`: goods, buildings, missions, villa, the land. `src/sim.js`: the town, no screen, deterministic, `step(dt)`. Every workshop has one worker who works, carries and fetches: distance is the strategy. `src/view.js` paints; `src/app.js` screens and fingers. `src/audio.js` comes from Fernhold unchanged (the player approved those sounds; new ones only after they have heard a clip).
- The player's wishes: no losing and no timer that ends the game (stars instead), peaceful, little reading, big buttons, nothing cramped, never blurry.
- Pictures are modelled in Blender's python (`pip install bpy scipy pillow`): `tools/kit.py` (light, camera, Roman tiles, walls, columns; `shot()` photographs one thing with its shadow and notes its foot in `src/art.json`), `buildings.py`, `people.py`, `villa.py`; `scene.py` with `latium.json` renders the land (`OMW_MAP=latium`), `empire.py` the map from Natural Earth coastlines. `VR_WORK` is a scratch folder that needs `plain.npz` (from `OMW_MAP=plain terrain.py`) and `kinds.json`; `VR_ONLY="name name"` renders a few.
- Android: `android/build.sh <keystore> <password file> <out.apk>`, package `com.villaromana.game`. Raise the first number in `android/version.txt` for every release. The keystore never belongs in this public repository.
