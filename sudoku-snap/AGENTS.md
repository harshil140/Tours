# Sudoku Snap

Turns a photo of a printed sudoku into one that can be played. One HTML file, no server; photos never leave the phone. The player wants it very simple and basic, with a history.

- `node build.js`; `node --test test/unit.test.js`; `python tools/pages.py <fonts> <out> 100` invents photos and `node test/eye.js <out>` reads them (114 of 116 without a mistake at the last count; the rest are half-size photos in deep shadow); `node test/browser.js <photo> <81 digits>` clicks through the app. Real photos of the player are private and are never committed.
- `src/read.js`: finds the grid, flattens curved paper line by line, cuts out digits, names them with a small net (`src/digits.js`, made by `tools/teach.py`). `src/logic.js`: solver, and `mend`, which repairs one or two misread digits. `src/app.js`: screens and history (localStorage `sudoku-snap`).
- Android: `android/build.sh <keystore> <password file> <out.apk>`, package `com.sudokusnap.app`; `Photos.java` gives the camera a place for its photo, `ACTION_SEND` takes pictures shared from other apps. Raise the first number in `android/version.txt` for every release.
