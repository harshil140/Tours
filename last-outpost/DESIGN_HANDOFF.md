# Design handoff: The Last Outpost

## Your task
Redesign the visuals of a working mobile game. Gameplay, layout logic and code are done. You are
replacing the look only. I will attach screenshots of the current build and of my references.

## The game in three lines
A portrait, touch-first roguelike base defence. A small outpost sits mid-map; the player places towers
and troop squads, undead attack in 15 waves from four directions, and after each wave the player picks
one of three cards. Runs last about 15 minutes.

## Art direction
Reference: **Thronefall** (plus the other references I attach). Stylised, not realistic.

- Flat-shaded low-poly. Every object is a few large faces: one lit, one mid, one shadow.
- **No painted textures, noise, grass blades, photo detail or realistic environment.**
- Large calm areas of ground colour. Decoration is sparse and grouped, never scattered evenly.
- Chunky, toy-like proportions: big heads and weapons, simple bodies. Buildings like wooden miniatures.
- One light direction (top left). Long, soft-edged, single-tone shadows.
- Limited palette, about 12 to 16 colours plus effects. Muted and warm, clean rather than murky.
- Camera: fixed angled top-down (about 45 degrees). No perspective distortion between objects.
- Readability first: on a phone a soldier is only about 30 to 45 px tall.

Colour roles (propose exact values):
- Friendlies: cool blue with cream and gold accents.
- Enemies: ashen bone and dark plum or charcoal with one glowing eye colour. Red is for danger only.
- Outpost: warm roof, glowing windows. It is the focal point of every screen.
- Ground: desaturated green or ochre, with clearly lower contrast than anything that moves.

Do not copy Thronefall's assets, characters, logo or UI. Make an original set in a similar spirit.

## Deliver in this order
1. **One style frame** (390 x 844) of a battle: ground, outpost, two towers, each troop, five enemy
   types, HUD. Stop for my approval before producing anything else.
2. Palette and a one-page style sheet (shape rules, shadow rule, outline rule).
3. The assets below.
4. UI screens.

## Asset format
- SVG preferred (flat shapes, no filters, masks or embedded rasters). Otherwise transparent PNG at 3x.
- Sizes below are the design box in game units (width x height). Keep the box and the anchor exactly.
- Characters face **right** (the game mirrors them for left). Feet at 95% of box height, centred.
- **No baked ground shadows** on units. The game draws them. Buildings may include their own.
- One pose per unit is enough: the game animates bob, lunge and tilt in code. Optional extra: separate
  `idle`, `walk1`, `walk2`, `attack` poses in the same box.

### Troops (box 32 x 44)
| File | Unit | Silhouette cue |
| --- | --- | --- |
| troop_infantry | Infantry | sword and round shield |
| troop_archer | Archer | hood and bow |
| troop_guardian | Guardian | wide, tower shield, halberd |
| troop_mage | Mage | pointed hat, glowing staff |
| troop_champion | Champion | gold armour, red cape (shown 65% larger) |

### Enemies
| File | Name | Box | Silhouette cue |
| --- | --- | --- | --- |
| enemy_undead | Risen | 32 x 44 | hunched, rusty blade |
| enemy_runner | Ghoul | 32 x 44 | lean, long claws, low posture |
| enemy_swarm | Gravemite | 24 x 20 | small many-legged bug |
| enemy_brute | Hulk | 48 x 56 | huge shoulders, horns, maul |
| enemy_spitter | Hexer | 32 x 44 | robed caster, green orb |
| enemy_armoured | Iron Revenant | 36 x 46 | heavy plate and shield |
| enemy_gravewarden | Boss, wave 5 | 80 x 90 | giant armoured warden, great axe |
| enemy_matriarch | Boss, wave 10 | 80 x 90 | bone wings, crown, purple glow |
| enemy_hollowking | Boss, wave 15 | 96 x 106 | horned crown, red cape, burning sword |

### Buildings
| File | Box | Anchor (x, y from top left) |
| --- | --- | --- |
| hut (the outpost), plus a damaged variant | 120 x 112 | 50%, 100% |
| tower_arrow, tower_cannon, tower_frost, tower_lightning | 60 x 80 | 50%, 92% |
| turret_arrow, turret_cannon (rotating heads, pointing right) | 32 x 20 | 35%, 50% |
| slot (empty tower foundation) | 56 x 32 | centre |
| torch | 12 x 24 | 50%, 100% |
| banner_infantry, _archer, _guardian, _mage (squad markers) | 32 x 48 | 20%, 100% |

Towers must be told apart by shape alone, and look upgradeable (levels 1 to 5 scale up slightly).

### Projectiles and effects (flat shapes, brightest things on screen)
arrow (22 x 5), fire orb, cannonball, frost shard, green hex bolt, slash arc, shockwave ring,
particle shard, soft glow. Also a colour and shape guide for: explosion, chain lightning, freeze,
burn, resurrection, summon, boss attack warning ring.

### Battlefield
Game space is **720 wide x 1200 tall**. The outpost is at (360, 610). The camera pans and zooms, so
ground must extend to x from -800 to 1520 and y from -350 to 1550, fading into forest.

- Four paths lead in: top (x 260 to 460), bottom (x 260 to 460), upper left (y 310 to 450),
  lower right (y 760 to 900). Keep them clear.
- Blocked terrain, drawn as hills, tree groups or rocks (ellipse centre, radius x, radius y):
  (70,150,140,110) (645,230,130,175) (75,960,140,180) (655,1090,130,105) (35,640,80,70) (690,540,80,70)
- Eight tower slots: (248,492) (475,494) (560,620) (492,746) (360,804) (228,746) (160,620) (362,420)
- Deliver separate props so they can be placed in code: 3 trees, 3 rocks, 2 hill shapes, 1 fence
  or ruin piece, plus ground and path colours.

## UI
Portrait phone, 360 to 430 px wide. Must also work sideways and on desktop. Touch targets 44 px minimum.
Minimal and game-like, never a web dashboard. No hover-only information. No emoji.

Screens: main menu; battle HUD (wave and phase, enemies left, troops alive, build button, pause,
outpost health bar, perk strip, map button, speed button, large Start Wave button); card choice
(three stacked wide cards, Claim, Reroll, My build, Look); pause; settings; current build list;
card collection with locked state; run history; victory; defeat results with stats.

Text must be readable at 12 px or larger. Give me fonts (free licence, embeddable), colour tokens,
corner radius, borders, button states and panel style.

## Cards
78 cards. Do not paint 78 illustrations. Deliver:
- Frames for five rarities: Common grey, Uncommon green, Rare blue, Epic purple, Legendary gold
  (legendary also gets an animated border and reveal idea).
- A consistent flat icon set (64 x 64, single colour SVG): infantry, archer, guardian, mage, banner,
  horn, crown, rune, sword, bow, armour, boot, eye, arrow, shield, staff, helmet, target, axe, drop,
  fist, four towers, spyglass, bomb, hammer, volley, snow, bolt, gear, wall, flame, heart, thorn,
  burst, meteor, shatter, skull, ghost, phoenix, storm, castle.
- Nine backdrops by category: Troops, Training, New Tower, Tower Upgrade, Outpost, Elemental,
  Ability, Synergy, Legendary. The art window is a tall column on phones and wide sideways, so keep
  the subject inside a centred square.
- Optional: unique art for the nine legendary cards.

## Technical limits
- Rendered with Phaser 3. UI is HTML and CSS.
- Everything ships inside one offline HTML file: keep all art and fonts under 3 MB.
- 60 FPS target with 150+ enemies on screen: no blur, live filters or heavy gradients.

## Handback
A zip with `/assets` (file names exactly as above), `/ui` (mockups and CSS tokens), `palette.json`
and a short note on anything you changed.
