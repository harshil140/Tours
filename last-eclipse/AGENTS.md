# The Last Eclipse

A survivors-like for one thumb, phone held upright. Plain HTML, CSS, JavaScript and WebGL2; no server.

- `node build.js` writes `dist/`. `node --test test/unit.test.js`; `node test/browser.js [folder]` plays with a thumb on three screens; `node tools/bot.js [runs] [class]` shows the balance (aim: this perfect dodger wins about half of its runs).
- `src/content.js`: every number and text. `src/sim.js`: the run, no picture in it, seeded; secondary effects go through a queue with a limit and carry their depth `d`. `src/gl.js` draws thousands of sprites in one pass (`add` 1 is light, 0 is paint), `src/view.js` paints a run and its events, `src/app.js` has screens, thumb and sounds. `src/audio.js` is Fernhold's, unchanged.
- The magic (slashes, blasts, rings, bolts, comets, cracks, circles) comes from `tools/magic.py`: grey pictures of heat in `magic.webp`, coloured in the shader by a palette of three (`LE.PAL`: dark edge, rich colour, glowing core). `View.magic` draws one shape, `cast_` plays a sequence (with `wait`), `crack`, `light`, `grow` (ice crystals) and `sparks` complete a blow. The player loves this: violet with golden edges, DARK green poison, golden chain lightning; no brown smoke.
- One hero (`LE.HERO`), any weapon. `tools/heroes.py` photographs the figure with empty hands, in two layers (legs, upper body), once for each of six ways of fighting (`SETS`: pole, heavy, dual, bow, staff, throw) into `src/art/k_<set>.webp`, and notes in `src/heroes.json` for every picture where the hands are and where the weapon points (`h`), and the cut-out weapons (`w`). `View.figure` puts legs, body and weapon together, `View.held` lays the weapon behind or before the body. `heroes.py portrait` makes `h_<weapon>.webp` (needs `packs.py <packs> big` first), `tools/cards.py` the pictures of the class cards from them. Only the figure of the weapon in hand is loaded (`App.ready`).
- A blow and its picture belong together: `Run.weapon` first says `swing` with `lead` (the arm goes back), and strikes exactly `lead` seconds later; `View.swing` stretches the ten pictures so that the moment of the blow (`hit` of the set) falls on it. A test holds every weapon to it.
- Class cards (`CLASSES` in gear.js, items `card_<class>`): seven perks, one for each rank, growing with every further rank; half as strong again (`BOND`) with a weapon of the class. `add` goes to the numbers, `c` to `Run.C` (`Run.blessed`, `hit`, `kill`, `hurt`), `p` happens by itself. The card also chooses the great skill (`LE.ULTS`) and which skills come more often. `Run.arm` changes weapon and card in the middle of a run. `LE.oneHero` turns old saves with several heroes into gold, weapons and cards, once.
- Skills: five steps. Step 5 wakes the ultimate (`LE.SUPERS`, `Run.crown`, `Run.super`). Any two skills of level 3 can be fused: a perfect pair makes one of the `FUSIONS`, every other pair a wild one (`~a+b`, both go on, each with the element of the other: `Run.blend`, `carry`); two of level 5, at least one fused, an Eclipse (`*a|b`, up to four parts). `LE.skill`, `LE.superOf`, `LE.partsOf` know every id; use `run.skills` for what is at work and `run.powers` for the places. A weapon of level 5 awakens with a skill of level 5 (`awaken`). The player calls it level, not step. Logos: linked rings fuse, star ultimate, black sun Eclipse.
- Cards of a level: general ones (`TRAITS` without `cls`), class cards (`cls`, only for the class of the weapon or of the card worn), skills. `Run.fitting` weighs each by the moment (hurt, crowd, great foe soon, fusion near) and gives the reason shown on it. In the hand slot there are general cards too (`general: true`).
- `LE.best` finds the outfit whose things strengthen each other (`LE.worth`), marked with a gold badge.
- The great ones live in `src/bosses.js`: Old Antler at 3:00, the Marsh King at 4:30, the Eclipse at 6:00 (`Run.min` is a 45 s night-minute, so the difficulty curve is that of the old 8-minute night) (`LE.PLAN`: the order of their attacks, calm, enraged, last). `Run.arrive` begins the entrance (`run.scene`: nobody can be hurt, foes stand still), `turning` makes sure the enraged half is always seen, `great` moves what they put on the ground (`lane`, `shock`, `beam`, `dusk`, `bog`; `of` ties it to its maker). Everything that hurts is announced first; a test lets a simple dodger escape most of it. Pictures: `View.great`, `threat`, `night`; the toad is `king` in `tools/cast.py`.
- `* { touch-action: none }` stops scrolling on every element: pages must give `pan-y` to all their children (`browser.js` swipes from things and buttons).
- The look of attacks: strokes lie flat and round, centred on the hero (`w_greatsword`, `w_jade`, `w_tide` are one painted sweep in other colours: `flames` in `packs.py`; `w_glaive` is computed, `cosy` there: soft fire in the manner of the ice scythe, whose sweep the player loves most: wisps, a thin bright line, see-through, no dark lines, no hard edge); no rising or upright shapes, nothing solid. `View.trail` draws light where the head of the weapon really was. Things that were photographed as flat glow get an edge and depth in `pack.py` (`depth`). `gl.pal = 1` around `figure` paints the hero in moonlight. The painted naginata strokes carry a skull and are left out of the atlas.
- `View.aura` shows the mark of an elite on its body (wind, stones, fire, healing, double); `View.bar` draws every health bar in the world (round, with the last blow sinking behind it, `late`). `App.bump` lets a number in the HUD jump, at most every 1.5 s: it must stay calm. `App.count` runs the numbers up on the last page.
- `src/arms.js`: the own way of every weapon (`LE.WAYS`, `Run.living` all the time, `way` before a strike, `touch` when it hits, `fallen` when a foe falls) and its final form (`LE.PRIME`, the sixth step: `finale`, `remains`, `orbit`). `LE.GROW` is its strength at each step, `LE.HEFT` evens the weapons out: a weapon should do about 40% of all damage, and the bot with a Normal weapon win about 55% of its runs (what the player calls a good difficulty). A weapon card is sure to come at levels 4, 7, 11, 15 and 20. `run.fuel` is the gauge at the feet.
- `src/signs.js`: the signature of every weapon (`LE.SIGNS`), one ability of its own from Mythic on with four stages (Mythic, Legendary, S, Eclipse); each stage must change something that can be seen. In a dense crowd they bring the damage of the weapon to about 1.2, 1.4, 1.9 and 3.2 times. The old `a` and `b` of `ARMS` are no longer used. `own_`/`flyOwn` (spirits that circle, discs that hunt), `signZone`, `View.shackles`, `starfall`.
- Cards cannot be skipped: one is taken, or new ones are drawn (the player's wish). `pick(-1)` is only for tests and for walking on from an offer.
- No clouds: Thunderstrike is lightning straight from the sky.
- The last page (`#over.last`) keeps its buttons on the screen; only its panel scrolls.
- `src/talents.js`: the sky of talents. Six constellations (`LE.SKY`) of 13 stars, `LE.GATE` opens the rows, the last row holds three crowns of which one shines; 15 synergies (`LE.LINKS`) wake by themselves when two constellations hold `LE.LINK_AT` points. Points come only from slain foes, won or lost (`Run.souls`, `save.slain`, `LE.pointsOf`; darker nights and elites count more); taking them back is free. `LE.heaven(tree)` turns a tree into numbers (`Run.A`), rules shared with the class cards (`Run.C`) and rules of its own (`Run.T`, `Run.L`). A run without a tree must stay as it was: Night I is the difficulty the player likes. Aim for later nights: no wall, a climb.
- Bows: the archer stays calm (the player's wish): the bow is raised once (`h.raise`) and stays drawn while there is something to shoot at; only the arrow (`nock`) leaves and comes again. The arrows are drawn by `arrow` and `trail` in `tools/packs.py` (`ar_<bow>`, `ar_trail` in the paint atlas) and flown by `View.dartly`; they leave from the string and glide into their way within .2 s.
- Nothing on the map stands in the way (the player's wish); what covers the hero becomes glassy (`View.prop`, `see`).
- Since 0.12 the player wants realistic, sharp, HD pictures and animations on the level of Fernhold (before that the simple look was to be kept). The foes, Old Antler and the Eclipse are the player's own painted figures, brought to life by `tools/puppets.py` (bones, `turn` rolls a face towards the way it goes; `rows: 5` with a picture from behind, `rows: 3` without one, then `pack.py` repeats them). `hound` is the crystal beetle, `moth` the jelly ghost, `brute` the thorn creature. A tree giant is cut out too, for a later land. The figures modelled in Blender (`cast.py`, `heroes.py`) have real materials (`KIND` in cast.py: cloth, fur, stone ...), folds (`robe`) and hair (`tufts`).
- The hero is a 3D figure again, on the player's wish (a video of theirs showed how): `tools/scout.py`. Seen steeply from above, always crouched and leaning forward, a wide hat over her face from every side, the cape flying, the whole body in every blow. `base` photographs what all sets share (legs, falling, fist), then one run per set, then `pack` and `portrait`, then `cards.py`. heroes.py still holds the sets, weapon angles and the packing. (`tools/sela.py`, the painted hero with her face, is no longer used: the player did not like to see the face.) The Marsh King is painted. What is worn and the six first weapons are the player's paintings: `tools/wear.py`. The cut-out pictures of the player (also a frozen forest with six foes and a great one) are not in this repository.
- Where the hero looks is decided in one place, `View.turned` (the player's wish): on the run always the way she runs, never backwards; standing she turns to the foe she strikes, at rest her back.
- 33 weapons. A new one needs: `gear.js` (W or N, and `arms` of its class), `arms.js` (WAYS, HEFT, what it does), `signs.js`, `heroes.py` (SETS, angle), an icon `a_<k>` and strokes from `tools/packs.py <old packs> new fx` with `LE_NEW=<cut-outs>`, then `tools/sela.py` (sets and `portrait`), and its stroke in `View.stroke`.
- The six common foes are 3D figures after the player's paintings (`tools/troupe.py`), seen from above like the hero: the player found the bent paintings paper flat. The three great ones are figures too (`tools/great.py`, one direction at a time or they do not fit into the memory); `tools/puppets.py` is no longer used. Their faces must be tipped up, or the steep view hides them.
- A blow must appear when the arm is where it strikes: `hit` of a set in heroes.py/heroes.json. The body turns fully to what it strikes; the legs never run backwards.
- Melee sweeps are `View.edge`: a razor edge and a brushed-metal body (`magic.py`, `edge` and `rim`), coloured by the palette. The player wants them sharp, like the great role-playing games. Only the Glacial Scythe keeps its soft painted sweep, which they love.
- The player's wishes on how she fights: short narrow cape (arms and weapons must be seen), weapons drawn a little larger (`GRAND` in view.js), the bow held flat with the arm out, the Book of Storms floats (`View.tome`), a swing is slow back and fast through (`View.swing`), with speed lines and a swirl at the blow (`View.impact`).
- Smooth play comes before beauty (the player's wish): `View.pace` measures how long the pictures take and gives way step by step (sharpness, shadows, small lights). `pack.py` keeps the sheets only as large as a phone shows them. Measure with many foes before adding anything that is drawn for each of them.
- `View.shade`: everything that stands throws a shadow of its own shape.
- The player's rules: ONE weapon, in the hand; skills come from cards; no six-weapon inventory and no shop between waves. No skulls, no blood, no screen shake, no knockback, nothing flattened, no solid slabs of colour as effects, no plucked sounds. Little reading. New sounds only after the player has heard a clip.
- Pictures: `tools/cast.py` (all characters, 5 directions; the game mirrors), `forest.py` with `land.py` (three seamless grounds `g_grass`, `g_heath`, `g_stone`, all trees, plants and ruins; `VR_SPP` sets the quality), `items.py`, `key.py` (title, portraits, icon) model and render with Blender's python and the kit in `../villa-romana/tools` (needs `VR_WORK`, see there); then `tools/pack.py` makes `sheet0`, `sheet1` and `sheets.json`, and `tools/icons.py` makes `icons.json`. Painted effects and trait icons come from Fernhold.
- The world: `LE.path`, `LE.heath` and `LE.land` in `sim.js` are smooth chance, always the same; `gl.js` `chart` turns them into a small map from which the shader weaves the three grounds. Foes must stand out: `DIM` in `view.js` keeps the wood darker and bluer than they are. Whatever crosses the border of a ground picture needs the same shade on both sides. Never compute hashes in the shader (they showed square seams): `n()` looks into a small picture of chance.
- The colours and the night mood stay as they are. Every page must fit the screen without scrolling to its main button, also with a camera area of 48 pixels at the top (`browser.js` sets `--t`). Every run pays, also a lost one (`Run.bounty`).
- Speed: 1000 foes take about 2 ms per step in node; the player wants thousands without a hot phone. `save.cool` draws 60 pictures a second.
- What stays between runs: `src/gear.js` (no picture in it): ranks Normal, Rare, Epic, Mythic, Legendary, S-Legendary, Eclipse; 21 weapons (`ARMS`, each with a form of striking, an ability from Mythic and a second from S), six kinds of pieces in four families, chests with open odds, levels, merging three into one. An ability is a trigger (`WHEN`) and a deed (`DEEDS`); `Run.stir` and `Run.deed` carry it out. `LE.mend` accepts any broken save. `node tools/nights.js <night> <rank> <level> [runs] [weapon...]` shows the balance: a full set of the right rank should win its night, the next one should push back. ONE weapon in the hand still holds: the worn weapon takes the place of the hero's own and floats at the shoulder.
- The player's generated art comes in packs (not in this repository, only what the game needs of them): `tools/packs.py <folder>` makes `paint.webp` (bursts and weapon strokes), `packs.json` (icons, frames, loot), title, camp and app icon; `tools/gear.py` models the pieces. No skulls: `w_naginata4` is never used.
- Android: `android/build.sh <keystore> <password file> <out.apk>`, package `com.lasteclipse.game`; raise the first number in `android/version.txt` for every release. The keystore never belongs in this public repository.

## Pace (0.26)
Levels need less XP and ultimates charge sooner; foes get up to 1.5x health (bosses 1.35x) to match.

## Chain sickle (0.30)
The hidden `kusari` became the Crimson Chain Sickle, a seventh shown weapon (warlock). Lifesteal: `arts.js` wraps `Run.hit` (3% of what it cuts, at most 3% of full life a second). In hand it is mesh `kama` with chain and ball (`Hero3D.links`); while thrown, `View.thrown` in `six.js` draws it. Saves from before get one once (`gear.seven`).

## The six weapons (0.24)
- Only `LE.SHOWN` (src/arts.js) is offered: great sword, hammer, ember staff (id `voidorb`), wind bow, twin fangs, reaper’s scythe. The player asked to **hide, not delete** the others: keep their code and tests.
- Those six are not painted: `src/hero3d.js` draws the hero live with plain solid weapons (also the menu pictures), `src/fx.js` computes slashes, rings, seals and fire in a shader, `src/six.js` joins both to the view, `src/arts.js` gives each weapon its great art.
- The player’s wish: hero and weapon small, the field drawn well back, all the richness in trails, slashes and arts. Night play: no white-hot light, no rays.

## Surprises, clever foes, mastery, balance (0.33, src/events.js)
- Surprises at fixed times (`LE.SURPRISES`): glimmer (flees, pays gold, a magnet and a chest), moon shrine (stand 3 s: heal and a gift), red rush (20 s, then a chest). Held back while a great one is on the field. The name "blood moon" and `bloodT` belong to a talent: do not reuse.
- Clever foes (all melee): pouncer (leaps to a marked spot), warden (shield takes 3/4 of blows until 4 have landed), brood (splits into 2 sprouts). They wear other foes' figures (`as`, `tint`, `size`); own art would need pictures from the player.
- Mastery: 600 foes = colour, 2500 = the weapon's own skill, 6000 and a night won = second colour. The weapon's own colour stays the default.
- Balance measured with tools/bot.js, which always backs away, so short weapons look weaker than for a person. 10 nights each: every weapon wins 3 to 8.

## 0.40
- New weapon `fans` (Moonshade Fans, assassin): hero style `fan` in hero3d.js, icon drawn into packs.json (`a_fans`), art `art_fans`, card skill Petal Storm, mastery Night Blossom. Handed out once through `gear.eight`.
- The chain sickle's chain (`V.chainTo`) is a slim gold-to-crimson light whip. No linked rings or plain lines in its skills (the player's wish): Anchor is claws of light, the great art hooks with claws and draws souls back.

## 0.45
- `chakram` shown again as Eclipse Rings (assassin): hero style `ring` in hero3d.js, FX kind `halo` (fx.js), rings/gate/guard drawn in six.js; rings curve (`curl`) and come back; a full Catch opens a Moon Gate (rift zone, art chakram); card skill Halo Guard, art Eclipse Wheel, mastery Twin Eclipse. Handed out through `gear.nine`.

## 0.46
- `tonfa` shown again as Moonshadow Claws (assassin): hero style `claw`, three-streak swipes and `rake` marks (six.js), skill Rending Moon, art Night Hunt, mastery Triple Fang. No animal, no hand ribbons. Handed out through `gear.ten`.

## 0.47
- Claws: repainted icon (`a_tonfa`, drawn in canvas); `rake` is three curved strokes; Night Hunt pounces (`e.from`) and ends in three curved great strokes.

## 0.48
- Claw effects rolled back to 0.46 (six.js, arts.js) at the user’s wish; only the new `a_tonfa` picture is kept from 0.47.

## 0.49
- `mirrors` shown again as Twin Moon Sickles (assassin): hero style `sickle` (ember and frost blades, ribbons to match), `twoMoons` circle, skill Crescent Hooks, art Execution Vortex, mastery Ember and Frost. Handed out through `gear.eleven`.

## 0.50
- Sickles: card skill Crescent Hooks replaced by Moon Snare (`snare` event, two small two-colour circles on each foe). Nothing else changed.

## 0.51
- Rolled back 0.50 at the user’s wish: sickles use Crescent Hooks again, exactly as in 0.49.

## 0.52
- Sickles back to Moon Snare (as 0.50). `shadowchain` shown again as Shadow Katana (assassin): hero style `katana` (two hands), crescent wave every 3rd cut, skill Phantom Cuts, art Passing Night (dash out and back, then delayed cuts), mastery Black Moon. Handed out through `gear.twelve`.

## 0.53
- `runes` shown as Shadow Shurikens, moved to the assassin class: stars are `own_` discs that leap foe to foe (`top` speed), drawn as FX kind 7; hero uses the ring pose with a `shuriken` mesh. Skill Star Wheel, art Thousand Stars, mastery Night Flower. Handed out through `gear.thirteen`.

## 0.54
- `book` shown as Elemental Gauntlets (mage): fire orb, frost shard, lightning in turn (`throwGem`), hero style gaunt, skill Prism Burst, art Elemental Convergence, mastery Three as One, `gear.fourteen`.
- `tally()` in view.js: ring of ticks at the feet shows the great skill charge (one tick a foe, at most 64); the weapon gauge moved inside it.
- Gems: at MAXGEMS unclaimed a magnet fires by itself; when full, drop() gives up the farthest item, never the new one.
- 0.55: runes stars fly straight and pierce (flyOwn, no seeking); new a_book picture.
- 0.56: `soul` is Lantern of the Damned (Necromancer Class, id warlock): homing wisps, risen ghosts (`raise`, zone 'ghost'), skill Spirit Bell, art Procession of the Dead, mastery Death Knell, `gear.fifteen`.
- 0.57: `venombow` is Thorn of Eden (ranger): `vine`/`flowerUp` zones, skill Garden of Eden, art Corrupted Forest, mastery Full Bloom, `gear.sixteen`. The lantern staff mesh is `soulstaff` (`lamp` is the hip lantern). Check new method and mesh names against existing ones.
- 0.58: `icebow` is Frost Bow (ranger): mesh `frostbow`, skill Winter Dragon (kept), art Glacier Volley, mastery Frost Bloom, `gear.seventeen`.
- 0.59: Thorn of Eden is now a circling whip (zone 'eden', hero style 'lash', `whiphilt` while swung); skills unchanged.
- 0.60: new class `mystic` (7th) with `hourglass` (zones 'sand'/'clock', hero style 'glass', `gear.eighteen`, traits y1-y4). From now on: NO homing on new weapons (the player's wish).
- 0.61: `tarot` (mystic): cards fly straight (own_ art 'tarot'), zone 'arcana' for the great art, hero style 'deck', `gear.nineteen`. build.js needs src/art/h_<key>.webp before the portrait can be rendered (copy any first).
- 0.63: soldier danger marks (and the toad's landing, `clear`) drawn over effects by `V.warn`; toad leap slower to land; star cost 1/2/3 by row, sky reset once (`save.sky2`).
- 0.65/0.66: `celestial` (hammer class): slim staff with the blades' swing (style 'pole', mesh `ruyi`), golden waves (own_ art 'celestial'), zones 'pole'/'wheel', `gear.twenty`. The player disliked the first thick, giant staff.
- 0.67: engine gained `GL.quad` and `View.ribbon` (smooth tapered curves); `riftfang` (assassin): zones 'ink'/'gash'/'snake'/'coil', rune circle drawn via `V.tally`, `gear.twentyone`.
- 0.68: polish pass: `V.night_life` (fireflies, leaves; off when calm), rune circle on the Ready screen, corona on the title, panel and button trim (end of style.css).
- 0.69: `naginata` shown again as the Jade Naginata (blade): 'pole' cuts drawn as ribbons, windblade (own_ art 'naginata', straight), leaf ring (wheel, leaf:1), jade dragon (zones 'coil'), `gear.twentytwo`. Portrait scripts must pass the style and blade: check the h_ picture by eye.
- 0.70: tarot cards held out to the side (hidden behind the body before); item panel a little tighter so the longest weapons stay within the test's limit.
- 0.71: foes gain health over a run (`Run.nightGrows`): none before 1:00, up to +40% at 6:00, great ones +20% (the player felt too strong late on).
- 0.72: rune circle only with the great skill of riftfang/naginata (zones 'coil'); fire redone: `View.flame` (burning foes, ground fire, marks; at most 40 a frame), `View.fireTail`, `V.fireBloom`, plum-and-ember palettes. The player dislikes thin stringy flames.
- 0.73: red ring-and-cross marks of 0.63 removed (soft marks again); the leaper no longer spawns (w: 0).
- 0.74: riftfang's serpent replaced by the fang bite (zone 'bite').
- 0.75: `nightstep` (assassin): zones 'xcut'/'slit'/'warp'/'chainrun', `Run.surge` meter, `App.chainTick`/`chainBind` (hold #chain, drag, release), hit-freeze, `navigator.vibrate` (VIBRATE permission), `gear.twentythree`. Chain sounds await the player's approval.
- 0.76: the player chose chain sound A (`FX.chainhit`, `FX.chainend` added to audio.js).
- 0.77: #surge bar shows the chain meter until the button replaces it.
- 0.78: Chain Slash starts by itself (`Run.chainPick`, `App.chainTick`/`chainPace`), no button; nightstep has the chain sickle's lifesteal.
- 0.79: only the Chain Slash teleports: the blink cut became the moon wheel (zone 'whorl'), Night Unseen became crossing crescents.
- 0.79: during the chain and Night Unseen nightstep hits harder and each foe felled gives back 1.5% life (at most 20% in three seconds).
- 0.80: the Reaper's thrown frost scythe (Dance of Frost) is drawn as a slim ribbon crescent (`View.frostMoon`).
- 0.81: eight more fusions (blizzard, phoenix, thunderblade, galaxy, plague, worldtree, pyredragon, thundermoon), each with its own ultimate (`superOf().own`). New icons were added without running all of tools/icons.py (it needs a hero picture that is gone).
- 0.82: a second land, the Drowned Temple (`LE.map`, `View.setMap`, tools/temple.py, src/art/temple.webp + g_moss/g_pool/g_paving). Land only so far: same foes and bosses; seals, new foes and the Jade Serpent are still to come.
- 0.83: the temple has its own folk (tools/temple_cast.py, LE.TEMPLEFOLK: same strength as the wood's) and seals (LE.seal, Run.sealing). The Jade Serpent is still to come.
- 0.84: the temple's last foe is the Jade Serpent (FOES.serpent, src/bosses.js, View.serpent, tools/temple_serpent.py). Only its head can be hit.
- 0.85: `inkbrush` Spirit Brush (mystic): zones 'stroke' (curved ink that stays), 'koi' (straight, never homing), 'pond' (great art The Still Circle); drawn by `V.inkbrush`/`V.koi_`, mesh `inkbrush` with hero style 'pole', `gear.twentyfour`.
