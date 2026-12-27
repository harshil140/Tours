# Hidden figures
Not shipped: `build.js` only reads the pictures directly in `src/painted`. In each folder `a.webp` is the walk, `x.webp` the blow, `d.webp` the fall, `icon.webp` the still picture.

To bring one back in place of an enemy `<type>`: copy the four files to `src/painted/a_<type>.webp`, `x_<type>.webp`, `d_<type>.webp`, `<type>.webp`, then set its line in `CUT`, `U` and `PACE` (src/art-painted.js), its blow in `ATTACK` (src/art-motion.js) and its name in src/content.js, and run `node build.js`. For a wholly new enemy add a new type to `ENEMIES` too.

| folder | was | CUT | U h | PACE | ATTACK |
|---|---|---|---|---|---|
| swordsman | `grunt`, "Husk" | n 6, x 15, xb 300, db 246 | 33 | .8 | .7, 7, slash |
| red_wolf | `runner`, "Skitter" | n 12, x 15, xb 220, db 170 | 25 | .6 | .45, 9, claw |
| grey_wolf | `hound`, "Dire Hound" | n 12, x 15, xb 220, db 192 | 28 | .55 | .45, 9, claw |
| runeback | not used yet | ROUND | 30 | 1.2 | 1, 6, claw |
| bronze_dome | not used yet | ROUND | 35 | 1 | 1.1, 6, claw |
| thorn_star | not used yet | n 12, x 15, xb 220, db 220 | 24 | 1 | .9, 7, bite |

`lantern_jelly` and `watcher` are in the game now; only the jelly's blow (`x.webp`) stays here, as nobody can fight it.

The human heroes `h_*`, `p_*` (alchemist, marshal, sunpriest) with their powers `e_*`, `i_*`: replaced by the Dragon, the Titan and the Phoenix. To bring one back: copy the files up, remove the id from `MYTH` (src/art-hero.js), set `SMOOTH` to 12 (sunpriest 6) and restore its lines in src/hero.js and src/art-powers.js from the git history before version 3.2.

The same for engineer, merchant, tempest and necromancer (`h_*`, `p_*`, `e_*`, `i_*`), replaced in version 3.3 by the Storm Golem, the Golden Griffin, the Sky Stag and the Moon Moth; their lines are in the git history before version 3.3.
