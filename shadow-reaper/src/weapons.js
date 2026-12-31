// Data-driven weapon definitions. Attack moves are keyframed hand poses in the
// character's local space: [forward, right, up]. The same pose drives drawing,
// trails and hit detection, so effects always match the weapon.
//
// Key fields: t time 0..1, r/l hand position, ry/rp and ly/lp weapon yaw/pitch
// (degrees), tw torso twist, spin whole-body turn, lean, drop (crouch depth),
// ext (blade length multiplier).
// Move fields: dur seconds, hit [start,end] active window, hand 'r'|'l'|'both',
// dmg, knock, lunge (px), queue (earliest time the next combo step may start).

const m = (dur, hit, hand, dmg, keys, extra = {}) => ({ dur, hit, hand, dmg, keys, knock: 90, lunge: 14, queue: 0.62, ...extra });

const DUAL_STANCE = { r: [6, 10, 25], ry: 30, rp: -30, l: [6, -10, 25], ly: -30, lp: -30, tw: 0, spin: 0, lean: 0.05, drop: 1, ext: 1 };

const dualMoves = (speed, dmg) => [
  m(0.25 / speed, [0.28, 0.62], 'r', dmg, [
    { t: 0.24, r: [0, 15, 38], ry: 120, rp: 5, tw: 28 },
    { t: 0.6, r: [17, -3, 30], ry: -70, rp: -5, tw: -30, lean: 0.22 },
    { t: 0.78, r: [13, -6, 27], ry: -95, rp: -20, tw: -30, lean: 0.18 },
  ]),
  m(0.26 / speed, [0.28, 0.62], 'l', dmg * 1.05, [
    { t: 0.24, l: [0, -15, 36], ly: -120, lp: 5, tw: -30 },
    { t: 0.6, l: [17, 3, 31], ly: 70, lp: 8, tw: 30, lean: 0.22 },
    { t: 0.78, l: [13, 6, 28], ly: 95, lp: -10, tw: 30, lean: 0.18 },
  ]),
  m(0.46 / speed, [0.2, 0.74], 'both', dmg * 1.7, [
    { t: 0.16, r: [2, 14, 30], ry: 100, rp: 0, l: [2, -14, 30], ly: -100, lp: 0, spin: -40, drop: 6 },
    { t: 0.45, r: [6, 18, 32], ry: 80, rp: 0, l: [6, -18, 32], ly: -80, lp: 0, spin: 170, drop: 4, lean: 0.1 },
    { t: 0.74, r: [12, 14, 30], ry: 40, rp: 0, l: [12, -14, 30], ly: -40, lp: 0, spin: 360, drop: 7, lean: 0.3 },
  ], { knock: 220, lunge: 26, queue: 0.82, finisher: true }),
];

const dualHeavy = (dmg) => m(0.62, [0.45, 0.66], 'both', dmg * 3, [
  { t: 0.3, r: [-6, 10, 44], ry: 40, rp: 50, l: [-6, -10, 44], ly: -40, lp: 50, drop: 9, lean: -0.15 },
  { t: 0.56, r: [18, -2, 28], ry: -40, rp: -25, l: [18, 2, 28], ly: 40, lp: -25, drop: 8, lean: 0.4 },
  { t: 0.8, r: [15, -6, 22], ry: -60, rp: -35, l: [15, 6, 22], ly: 60, lp: -35, drop: 9, lean: 0.35 },
], { knock: 260, lunge: 56, queue: 0.85, finisher: true });

// two-handed: the left hand is solved from the weapon grip
const twoStance = (over) => ({ r: [9, 5, 24], ry: -8, rp: 38, l: [8, -2, 22], ly: 0, lp: 0, tw: 8, spin: 0, lean: 0.06, drop: 2, ext: 1, ...over });

export const WEAPONS = {
  daggers: {
    name: 'Shadow Daggers', cost: 0, hands: 'dual', color: 0xffc766, blade: 'dagger', len: 14, reach: 56, arc: 36,
    stealth: 5, speed: 1.08, stance: DUAL_STANCE,
    desc: 'Very fast, short reach. The strongest stealth strikes.',
    strength: 'Mobility, assassinations', weakness: 'Short reach, weak against armour',
    special: 'Spinning finisher. Dodge-cancel any strike.', armorPen: 0.6,
    moves: dualMoves(1, 13), heavy: dualHeavy(13),
    upgrade: { name: 'Twin Fangs', desc: 'Third strike bleeds enemies.' },
  },
  katana: {
    name: 'Void Katana', cost: 60, hands: 'two', grip: 7, color: 0x7c8bff, blade: 'katana', len: 33, reach: 76, arc: 24,
    stealth: 3.5, speed: 1, stance: twoStance(),
    desc: 'Cuts leave rifts that strike again a moment later.',
    strength: 'Delayed double damage', weakness: 'Slower recovery',
    special: 'Dimensional rift: every hit repeats after 0.45s.', armorPen: 0.85,
    moves: [
      m(0.4, [0.34, 0.62], 'r', 17, [
        { t: 0.3, r: [0, 12, 42], ry: 115, rp: 35, tw: 35 },
        { t: 0.6, r: [15, -5, 27], ry: -85, rp: -10, tw: -35, lean: 0.25 },
        { t: 0.8, r: [10, -8, 24], ry: -110, rp: -20, tw: -35, lean: 0.2 },
      ]),
      m(0.4, [0.3, 0.6], 'r', 18, [
        { t: 0.26, r: [3, -9, 26], ry: -125, rp: -20, tw: -40 },
        { t: 0.58, r: [15, 8, 34], ry: 80, rp: 15, tw: 32, lean: 0.2 },
        { t: 0.8, r: [8, 11, 36], ry: 110, rp: 28, tw: 34 },
      ]),
      m(0.56, [0.42, 0.66], 'r', 31, [
        { t: 0.34, r: [-2, 2, 52], ry: 0, rp: 130, lean: -0.2 },
        { t: 0.55, r: [17, 1, 36], ry: 0, rp: 20, lean: 0.25 },
        { t: 0.68, r: [15, 1, 20], ry: 0, rp: -30, lean: 0.45, drop: 8 },
        { t: 0.86, r: [14, 1, 19], ry: 0, rp: -32, lean: 0.4, drop: 8 },
      ], { knock: 200, lunge: 30, queue: 0.86, finisher: true }),
    ],
    heavy: m(0.75, [0.5, 0.66], 'r', 46, [
      { t: 0.4, r: [-8, 9, 24], ry: 160, rp: 0, tw: 55, drop: 9, lean: 0.2 },
      { t: 0.62, r: [17, -6, 30], ry: -100, rp: 0, tw: -55, drop: 7, lean: 0.35 },
      { t: 0.85, r: [10, -10, 30], ry: -130, rp: 5, tw: -55, drop: 6 },
    ], { knock: 260, lunge: 70, queue: 0.9, finisher: true, ext: 1.25 }),
    upgrade: { name: 'Riftwalker', desc: 'Rifts strike twice.' },
  },
  bow: {
    name: 'Phantom Bow', cost: 80, hands: 'bow', color: 0x5ff0e0, blade: 'bow', len: 22, reach: 430, arc: 8,
    stealth: 3, speed: 1, ranged: true,
    stance: { r: [4, 8, 26], ry: 0, rp: 0, l: [10, -8, 28], ly: 0, lp: 0, tw: -12, spin: 0, lean: 0.02, drop: 1, ext: 1 },
    desc: 'Spectral arrows that pierce. Hold to draw for a marking shot.',
    strength: 'Silent range', weakness: 'Fragile up close',
    special: 'Charged arrows pierce and leave a soul burst.', armorPen: 0.5,
    moves: [
      m(0.4, [0.55, 0.58], 'none', 20, [
        { t: 0.3, l: [18, -2, 38], r: [6, 1, 38], tw: -38 },
        { t: 0.52, l: [19, -2, 38], r: [-7, 4, 40], tw: -42, drop: 3 },
        { t: 0.66, l: [20, -3, 37], r: [-11, 9, 40], tw: -40, drop: 3 },
      ], { knock: 60, lunge: 0, queue: 0.8, shoot: 1 }),
    ],
    heavy: m(0.55, [0.6, 0.63], 'none', 52, [
      { t: 0.3, l: [19, -1, 39], r: [4, 1, 39], tw: -42, drop: 6 },
      { t: 0.58, l: [20, -1, 39], r: [-10, 4, 41], tw: -48, drop: 7 },
      { t: 0.74, l: [20, -3, 38], r: [-15, 10, 41], tw: -44, drop: 6 },
    ], { knock: 220, lunge: 0, queue: 0.85, shoot: 2 }),
    upgrade: { name: 'Splinter Shot', desc: 'Arrows fire in a fan of three.' },
  },
  scythe: {
    name: 'Soul Scythe', cost: 110, hands: 'two', grip: 11, color: 0x6dff9c, blade: 'scythe', len: 36, reach: 84, arc: 46,
    stealth: 3, speed: 0.9, stance: twoStance({ r: [6, 8, 24], ry: 25, rp: 62 }),
    desc: 'Huge sweeps. Slain foes may rise as soul wisps.',
    strength: 'Crowds, companions', weakness: 'Long wind-up', special: 'Kills spawn a fighting soul wisp.', armorPen: 0.8,
    moves: [
      m(0.55, [0.34, 0.68], 'r', 21, [
        { t: 0.3, r: [-2, 13, 32], ry: 140, rp: 8, tw: 45, drop: 4 },
        { t: 0.66, r: [14, -8, 28], ry: -115, rp: -8, tw: -45, lean: 0.25, drop: 5 },
        { t: 0.84, r: [8, -11, 28], ry: -135, rp: 0, tw: -42 },
      ], { knock: 140 }),
      m(0.56, [0.34, 0.68], 'r', 23, [
        { t: 0.3, r: [5, -12, 30], ry: -140, rp: 5, tw: -45, drop: 4 },
        { t: 0.66, r: [12, 11, 28], ry: 115, rp: -6, tw: 45, lean: 0.2, drop: 5 },
        { t: 0.84, r: [6, 13, 30], ry: 135, rp: 5, tw: 42 },
      ], { knock: 140 }),
      m(0.82, [0.24, 0.76], 'r', 34, [
        { t: 0.2, r: [-3, 12, 30], ry: 110, rp: 4, drop: 7, spin: -50 },
        { t: 0.5, r: [12, 8, 30], ry: 70, rp: 0, drop: 5, spin: 170, lean: 0.15 },
        { t: 0.76, r: [12, 6, 26], ry: 20, rp: -6, drop: 8, spin: 360, lean: 0.3 },
      ], { knock: 250, queue: 0.88, finisher: true }),
    ],
    heavy: m(0.95, [0.5, 0.72], 'r', 55, [
      { t: 0.42, r: [-4, 4, 52], ry: 10, rp: 125, lean: -0.25, drop: 4 },
      { t: 0.62, r: [17, 1, 30], ry: 0, rp: 0, lean: 0.4 },
      { t: 0.74, r: [15, 0, 18], ry: -5, rp: -35, lean: 0.5, drop: 9 },
      { t: 0.9, r: [14, 0, 18], ry: -5, rp: -35, lean: 0.45, drop: 9 },
    ], { knock: 260, lunge: 28, queue: 0.92, finisher: true }),
    upgrade: { name: 'Reaper Choir', desc: 'Every third hit summons a wisp.' },
  },
  spear: {
    name: 'Thunder Spear', cost: 100, hands: 'two', grip: 13, color: 0x7fd4ff, blade: 'spear', len: 40, reach: 108, arc: 17,
    stealth: 3, speed: 1, stance: twoStance({ r: [2, 8, 27], ry: -6, rp: 8 }),
    desc: 'Long thrusts. Lightning leaps between enemies.',
    strength: 'Reach, chain damage', weakness: 'Narrow arc', special: 'Every third hit chains lightning.', armorPen: 1,
    moves: [
      m(0.36, [0.36, 0.6], 'r', 16, [
        { t: 0.3, r: [-8, 8, 29], ry: -4, rp: 2, tw: 30, lean: -0.05 },
        { t: 0.55, r: [20, 3, 32], ry: -1, rp: 0, tw: -22, lean: 0.3 },
        { t: 0.72, r: [18, 3, 31], ry: -1, rp: 0, tw: -18, lean: 0.26 },
      ], { lunge: 20 }),
      m(0.34, [0.34, 0.6], 'r', 17, [
        { t: 0.28, r: [-6, 8, 34], ry: -8, rp: -8, tw: 28 },
        { t: 0.55, r: [20, 2, 27], ry: 2, rp: 3, tw: -24, lean: 0.32 },
        { t: 0.72, r: [17, 2, 27], ry: 2, rp: 3, tw: -18, lean: 0.26 },
      ], { lunge: 20 }),
      m(0.62, [0.3, 0.68], 'r', 30, [
        { t: 0.26, r: [-2, 12, 34], ry: 120, rp: 5, tw: 40, drop: 4 },
        { t: 0.66, r: [13, -8, 31], ry: -120, rp: -4, tw: -42, lean: 0.25, drop: 5 },
        { t: 0.84, r: [8, -10, 30], ry: -135, rp: 0, tw: -40 },
      ], { knock: 260, queue: 0.86, finisher: true, arc: 34 }),
    ],
    heavy: m(0.7, [0.5, 0.7], 'r', 44, [
      { t: 0.44, r: [-12, 9, 32], ry: 0, rp: 0, tw: 42, drop: 10, lean: 0.15 },
      { t: 0.6, r: [23, 2, 30], ry: 0, rp: 0, tw: -30, drop: 8, lean: 0.45 },
      { t: 0.84, r: [21, 2, 29], ry: 0, rp: 0, tw: -26, drop: 8, lean: 0.4 },
    ], { knock: 240, lunge: 120, queue: 0.88, finisher: true }),
    upgrade: { name: 'Stormcaller', desc: 'Lightning chains on every hit.' },
  },
  chain: {
    name: 'Abyssal Chain Blade', cost: 130, hands: 'one', color: 0xff5f8a, blade: 'chain', len: 24, reach: 118, arc: 34,
    stealth: 3, speed: 1,
    stance: { r: [7, 11, 24], ry: 20, rp: -45, l: [5, -9, 27], ly: 0, lp: 0, tw: 0, spin: 0, lean: 0.05, drop: 1, ext: 0.5 },
    desc: 'A living chain with vast sweeps that drag foes in.',
    strength: 'Width, crowd control', weakness: 'Low single-target damage', special: 'Heavy attack hooks and drags enemies.', armorPen: 0.7,
    moves: [
      m(0.46, [0.3, 0.7], 'r', 15, [
        { t: 0.26, r: [-2, 14, 36], ry: 140, rp: 10, tw: 35, ext: 1.2 },
        { t: 0.68, r: [14, -4, 30], ry: -120, rp: -4, tw: -35, ext: 4.2, lean: 0.18 },
        { t: 0.85, r: [8, -7, 28], ry: -150, rp: -10, tw: -32, ext: 1.6 },
      ], { knock: 80 }),
      m(0.46, [0.3, 0.7], 'r', 16, [
        { t: 0.26, r: [4, -8, 34], ry: -140, rp: 8, tw: -35, ext: 1.2 },
        { t: 0.68, r: [12, 13, 30], ry: 120, rp: -4, tw: 35, ext: 4.2, lean: 0.18 },
        { t: 0.85, r: [7, 14, 28], ry: 150, rp: -10, tw: 32, ext: 1.6 },
      ], { knock: 80 }),
      m(0.74, [0.2, 0.8], 'r', 25, [
        { t: 0.18, r: [2, 14, 40], ry: 100, rp: 10, ext: 2, spin: -40 },
        { t: 0.5, r: [6, 14, 36], ry: 90, rp: 0, ext: 4.4, spin: 180 },
        { t: 0.8, r: [8, 14, 32], ry: 60, rp: -5, ext: 3.6, spin: 360, drop: 5 },
      ], { knock: 220, queue: 0.88, finisher: true }),
    ],
    heavy: m(0.7, [0.45, 0.66], 'r', 26, [
      { t: 0.4, r: [-7, 11, 42], ry: 10, rp: 40, tw: 30, ext: 1, lean: -0.15 },
      { t: 0.62, r: [20, 3, 31], ry: 0, rp: 0, tw: -25, ext: 6.5, lean: 0.35 },
      { t: 0.86, r: [6, 9, 30], ry: 10, rp: -10, tw: 5, ext: 1 },
    ], { knock: -320, lunge: 0, queue: 0.9, arc: 22 }),
    upgrade: { name: 'Hunger', desc: 'Heavy attack heals per enemy hooked.' },
  },
  frost: {
    name: 'Frost Blades', cost: 120, hands: 'dual', color: 0x9fe8ff, blade: 'frost', len: 20, reach: 62, arc: 34,
    stealth: 4, speed: 1, stance: DUAL_STANCE,
    desc: 'Twin blades of rime that slow, then freeze.',
    strength: 'Control', weakness: 'Lower damage', special: 'Three hits freeze solid. Frozen foes shatter.', armorPen: 0.6,
    moves: dualMoves(0.9, 12), heavy: dualHeavy(12),
    upgrade: { name: 'Deep Winter', desc: 'Freeze after two hits.' },
  },
  hammer: {
    name: 'Gravity Hammer', cost: 150, hands: 'two', grip: 10, color: 0xffb04a, blade: 'hammer', len: 27, reach: 74, arc: 46,
    stealth: 2.2, speed: 0.8, stance: twoStance({ r: [7, 8, 23], ry: 30, rp: 50, drop: 3 }),
    desc: 'Slow, crushing blows that bend gravity.',
    strength: 'Armour, shields, stagger', weakness: 'Very slow, loud', special: 'Slams pull enemies in and release a shockwave.', armorPen: 1.4, loud: true,
    moves: [
      m(0.72, [0.45, 0.68], 'r', 32, [
        { t: 0.42, r: [-4, 13, 38], ry: 130, rp: 30, tw: 45, lean: -0.1, drop: 5 },
        { t: 0.66, r: [14, -5, 27], ry: -80, rp: -5, tw: -40, lean: 0.3, drop: 6 },
        { t: 0.86, r: [10, -8, 24], ry: -105, rp: -15, tw: -35, drop: 5 },
      ], { knock: 260, queue: 0.82 }),
      m(0.92, [0.54, 0.68], 'r', 50, [
        { t: 0.46, r: [-4, 3, 54], ry: 0, rp: 122, lean: -0.3, drop: 2 },
        { t: 0.64, r: [17, 1, 30], ry: 0, rp: 5, lean: 0.35, drop: 6 },
        { t: 0.7, r: [15, 1, 17], ry: 0, rp: -38, lean: 0.55, drop: 11 },
        { t: 0.9, r: [14, 1, 17], ry: 0, rp: -38, lean: 0.5, drop: 11 },
      ], { knock: 280, queue: 0.9, finisher: true, shock: 74 }),
    ],
    heavy: m(1.15, [0.62, 0.74], 'r', 78, [
      { t: 0.5, r: [-8, 2, 55], ry: 0, rp: 140, lean: -0.4, drop: 8 },
      { t: 0.72, r: [16, 1, 16], ry: 0, rp: -40, lean: 0.6, drop: 12 },
      { t: 0.9, r: [14, 1, 16], ry: 0, rp: -40, lean: 0.55, drop: 12 },
    ], { knock: 320, lunge: 46, queue: 0.92, finisher: true, shock: 128, pull: true }),
    upgrade: { name: 'Singularity', desc: 'Every slam pulls enemies in.' },
  },
  mirror: {
    name: 'Mirror Blades', cost: 160, hands: 'dual', color: 0xe4d8ff, blade: 'mirror', len: 25, reach: 68, arc: 30,
    stealth: 4, speed: 1, stance: DUAL_STANCE,
    desc: 'Your reflection repeats each finishing strike.',
    strength: 'Burst, echoes', weakness: 'Echoes need you to finish combos', special: 'Finishers and heavies are repeated by a shadow copy.', armorPen: 0.7,
    moves: dualMoves(0.95, 13), heavy: dualHeavy(13),
    upgrade: { name: 'Endless Hall', desc: 'Every strike is echoed.' },
  },
};

export const ASSASSINATE = m(0.55, [0.36, 0.5], 'r', 9999, [
  { t: 0.3, r: [-4, 11, 48], ry: 10, rp: 55, l: [15, -3, 36], tw: 30, drop: 3, lean: -0.1 },
  { t: 0.46, r: [18, 0, 30], ry: 0, rp: -45, l: [14, -5, 34], tw: -25, drop: 7, lean: 0.45 },
  { t: 0.74, r: [17, 0, 28], ry: 0, rp: -50, l: [13, -6, 32], tw: -25, drop: 8, lean: 0.4 },
], { knock: 0, lunge: 0, queue: 1 });

export const CAST = m(0.34, [2, 2], 'none', 0, [
  { t: 0.4, l: [15, -5, 44], tw: 18, lean: -0.08 },
  { t: 0.72, l: [19, -3, 37], tw: 26, lean: 0.12 },
], { knock: 0, lunge: 0, queue: 0.5 });

// enemy attack moves (long wind-up = readable telegraph)
export const ENEMY_MOVES = {
  slash: m(0.95, [0.56, 0.7], 'r', 11, [
    { t: 0.42, r: [-4, 14, 44], ry: 130, rp: 40, tw: 38, lean: -0.12 },
    { t: 0.55, r: [-4, 14, 44], ry: 134, rp: 40, tw: 40, lean: -0.12 },
    { t: 0.7, r: [16, -6, 27], ry: -95, rp: -10, tw: -35, lean: 0.3 },
    { t: 0.86, r: [10, -9, 25], ry: -110, rp: -20, tw: -30 },
  ], { lunge: 18 }),
  overhead: m(1.25, [0.62, 0.74], 'r', 20, [
    { t: 0.45, r: [-4, 3, 52], ry: 0, rp: 125, lean: -0.25 },
    { t: 0.6, r: [-4, 3, 53], ry: 0, rp: 130, lean: -0.28 },
    { t: 0.72, r: [16, 1, 18], ry: 0, rp: -35, lean: 0.5, drop: 8 },
    { t: 0.9, r: [14, 1, 18], ry: 0, rp: -35, lean: 0.4, drop: 8 },
  ], { lunge: 24 }),
  thrust: m(0.85, [0.55, 0.7], 'r', 13, [
    { t: 0.45, r: [-10, 8, 30], ry: 0, rp: 0, tw: 34 },
    { t: 0.56, r: [-10, 8, 30], ry: 0, rp: 0, tw: 34 },
    { t: 0.68, r: [21, 2, 31], ry: 0, rp: 0, tw: -22, lean: 0.35 },
  ], { lunge: 46 }),
  flurry: m(0.6, [0.42, 0.66], 'both', 12, [
    { t: 0.36, r: [-2, 15, 38], ry: 115, l: [-2, -15, 36], ly: -115, drop: 6 },
    { t: 0.66, r: [16, -4, 30], ry: -60, l: [16, 4, 30], ly: 60, lean: 0.3, drop: 4 },
  ], { lunge: 50 }),
  shoot: m(1.2, [0.66, 0.68], 'none', 10, [
    { t: 0.4, l: [18, -2, 38], r: [4, 1, 38], tw: -38 },
    { t: 0.64, l: [19, -2, 38], r: [-9, 5, 40], tw: -44 },
    { t: 0.74, l: [20, -3, 37], r: [-13, 10, 40], tw: -40 },
  ], { lunge: 0 }),
  spell: m(1.3, [0.68, 0.7], 'none', 14, [
    { t: 0.45, l: [8, -10, 50], r: [6, 9, 46], rp: 75, lean: -0.15 },
    { t: 0.66, l: [8, -10, 52], r: [6, 9, 48], rp: 80, lean: -0.18 },
    { t: 0.76, l: [18, -5, 34], r: [18, 6, 34], rp: 10, lean: 0.2 },
  ], { lunge: 0 }),
  bash: m(0.9, [0.58, 0.7], 'r', 12, [
    { t: 0.45, r: [-6, 9, 30], l: [-2, -6, 32], tw: 26, lean: -0.1, drop: 5 },
    { t: 0.68, r: [6, 10, 30], l: [20, -1, 32], tw: -18, lean: 0.35 },
  ], { lunge: 56 }),
  bite: m(0.8, [0.52, 0.72], 'none', 12, [{ t: 0.5, drop: 6, lean: -0.2 }, { t: 0.68, drop: 0, lean: 0.4 }], { lunge: 62 }),
};
