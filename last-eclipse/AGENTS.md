# The Last Eclipse

A survivors-like for one thumb, phone held upright. Plain HTML, CSS, JavaScript and WebGL2; no server.

- `node build.js` writes `dist/`. `node --test test/unit.test.js`; `node test/browser.js [folder]` plays with a thumb on three screens; `node tools/bot.js [runs] [hero]` shows the balance (aim: this perfect dodger wins about half of its runs).
- `src/content.js`: every number and text. `src/sim.js`: the run, no picture in it, seeded; secondary effects go through a queue with a limit and carry their depth `d`. `src/gl.js` draws thousands of sprites in one pass (`add` 1 is light, 0 is paint), `src/view.js` paints a run and its events, `src/app.js` has screens, thumb and sounds. `src/audio.js` is Fernhold's, unchanged.
- Heroes are drawn in two layers (legs, upper body) from `src/art/k_<hero>.webp` and `src/heroes.json`, made by `tools/heroes.py`; `View.hero` puts them together, so that they run one way and strike another. The great skill charges with fallen foes (`ultNeed`) and fires by itself; there is no button for it.
- The player likes the foes plain as they are, and wants the simple look kept.
- The player's rules: ONE weapon, in the hand; skills come from cards; no six-weapon inventory and no shop between waves. No skulls, no blood, no screen shake, no knockback, nothing flattened, no solid slabs of colour as effects, no plucked sounds. Little reading. New sounds only after the player has heard a clip.
- Pictures: `tools/cast.py` (all characters, 5 directions; the game mirrors), `land.py` (seamless ground, trees, ruins), `items.py`, `key.py` (title, portraits, icon) model and render with Blender's python and the kit in `../villa-romana/tools` (needs `VR_WORK`, see there); then `tools/pack.py` makes `sheet0`, `sheet1` and `sheets.json`, and `tools/icons.py` makes `icons.json`. Painted effects and trait icons come from Fernhold.
- Android: `android/build.sh <keystore> <password file> <out.apk>`, package `com.lasteclipse.game`; raise the first number in `android/version.txt` for every release. The keystore never belongs in this public repository.
