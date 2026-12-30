# Sudoku Snap for Android

Sudoku Snap (`assets/index.html`) in a small native shell. It asks for no
permissions and works without internet.

- Take a photo, pick a picture, or share a picture to the app.
- Back returns to the start screen, then leaves the app.
- Puzzles are saved on the phone. Uninstalling the app deletes them.

Install: open `SudokuSnap.apk` on the phone and allow installing from that
source when Android asks.

Build: `KEYSTORE=... KEYSTORE_PASS=... ./build.sh` (see the comments in
`build.sh`). The signing key is not stored in this repository.
