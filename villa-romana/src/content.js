'use strict';
/* What there is in the world of Villa Romana: goods, buildings, missions, the villa. All times in seconds, all places in tiles. */
(function () {
  const VR = globalThis.VR = globalThis.VR || {};
  VR.GOODS = {
    water: { name: 'Water' }, wheat: { name: 'Wheat', price: 3 }, flour: { name: 'Flour', price: 6 }, bread: { name: 'Bread', price: 10 }, wool: { name: 'Wool', price: 8 }, cloth: { name: 'Cloth', price: 20 }, wood: { name: 'Wood', price: 4 }, stone: { name: 'Stone', price: 6 }
  };
  /* needs: goods for one round of work; makes: what it gives; time: how long; box: half width and half depth of its ground; at: the door, where people go in and out; near: what must be close by */
  VR.BUILDINGS = {
    well: { name: 'Well', cost: { gold: 60, wood: 8 }, needs: {}, makes: { water: 2 }, time: 5, build: 5, box: [0.85, 0.6], at: [0, 0.62], text: 'Water for fields, sheep and bakers.' },
    farm: { name: 'Wheat Farm', cost: { gold: 90, wood: 12 }, needs: { water: 1 }, makes: { wheat: 2 }, time: 8, build: 7, box: [1.35, 0.85], at: [0.98, 0.62], text: 'Turns water into golden wheat.' },
    mill: { name: 'Windmill', cost: { gold: 120, wood: 20 }, needs: { wheat: 2 }, makes: { flour: 2 }, time: 6, build: 8, box: [0.8, 0.62], at: [0, 0.66], text: 'Grinds wheat into flour.' },
    bakery: { name: 'Bakery', cost: { gold: 140, wood: 20 }, needs: { flour: 1, water: 1 }, makes: { bread: 2 }, time: 7, build: 8, box: [1.15, 0.72], at: [-0.5, 0.62], text: 'Bakes bread from flour and water.' },
    pen: { name: 'Sheep Pen', cost: { gold: 110, wood: 25 }, needs: { water: 1 }, makes: { wool: 1 }, time: 7, build: 7, box: [1.25, 0.75], at: [0.88, 0.5], text: 'Thirsty sheep, warm wool.' },
    weaver: { name: 'Weaver', cost: { gold: 160, wood: 25 }, needs: { wool: 2 }, makes: { cloth: 1 }, time: 8, build: 9, box: [1.15, 0.72], at: [0.2, 0.62], text: 'Weaves and dyes fine cloth.' },
    woodcutter: { name: 'Woodcutter', cost: { gold: 70 }, needs: {}, makes: { wood: 2 }, time: 8, build: 5, box: [0.95, 0.68], at: [-0.35, 0.6], near: 'forest', text: 'Fells trees. Must stand near the forest.' },
    quarry: { name: 'Quarry', cost: { gold: 110, wood: 20 }, needs: {}, makes: { stone: 2 }, time: 10, build: 8, box: [1.05, 0.68], at: [-0.35, 0.6], near: 'rocks', text: 'Cuts stone. Must stand near the rocks.' }
  };
  /* a better building works faster: [time, cost] of the second and third level */
  VR.LEVELS = [null, { time: 1 }, { time: 0.72, cost: { gold: 120, wood: 20 } }, { time: 0.5, cost: { gold: 260, wood: 25, stone: 20 } }];
  VR.PEOPLE = {
    worker: { name: 'Worker', cost: 40, text: 'Every workshop needs one.' },
    builder: { name: 'Builder', cost: 80, text: 'More builders build more at once.' },
    trader: { name: 'Trader', cost: 90, text: 'Takes goods to Rome and brings back gold.' }
  };
  /* the village: how many people it can house, what the next step asks for, and the gold it gives every ten seconds */
  VR.VILLAGE = [null,
    { name: 'Huts', room: 10, tax: 6 },
    { name: 'Hamlet', room: 14, tax: 12, cost: { bread: 12, wood: 20 } },
    { name: 'Town', room: 19, tax: 22, cost: { bread: 24, cloth: 10, stone: 20 } },
    { name: 'City', room: 26, tax: 40, cost: { bread: 40, cloth: 24, stone: 50, wood: 40 } }
  ];
  VR.CART = 8; /* goods on one trader's cart */
  /* goals: made (goods produced), level (of the village), earned (gold from trade), caesar (goods handed over). stars: finished within so many seconds for three and for two; one star is certain */
  VR.MISSIONS = [
    { id: 'loaves', name: 'The First Loaves', place: 'Ostia', pin: [0.502, 0.63], story: 'Rome is hungry. Bake bread, and the huts will grow into a hamlet.', start: { gold: 560, wood: 70, stone: 0 }, people: { worker: 4, builder: 1, trader: 0 }, allow: ['well', 'farm', 'mill', 'bakery', 'woodcutter'], goals: [{ made: 'bread', n: 12 }, { level: 2 }], stars: [360, 600], teach: true },
    { id: 'wool', name: 'Wool and Wagons', place: 'Florentia', story: 'The nobles want fine cloth. Weave it, and let your traders carry it to Rome.', start: { gold: 700, wood: 90, stone: 0 }, people: { worker: 4, builder: 1, trader: 1 }, allow: ['well', 'pen', 'weaver', 'farm', 'mill', 'bakery', 'woodcutter'], goals: [{ made: 'cloth', n: 12 }, { earned: 400 }, { level: 2 }], stars: [720, 1140],
      event: { when: 150, title: 'A stranger at the gate', text: 'A shipwrecked sailor asks for shelter and 8 bread. He says he will not forget it.', yes: { label: 'Give him bread', cost: { bread: 8 }, gain: { gold: 180 }, later: 'The sailor was a merchant. He sends you 180 gold!' }, no: { label: 'Send him away' } } },
    { id: 'banquet', name: 'Caesar’s Banquet', place: 'Capua', pin: [0.612, 0.70], story: 'Caesar himself is coming. Build a city worthy of him and fill his tables.', start: { gold: 900, wood: 110, stone: 0 }, people: { worker: 5, builder: 2, trader: 1 }, allow: ['well', 'farm', 'mill', 'bakery', 'pen', 'weaver', 'woodcutter', 'quarry'], goals: [{ level: 3 }, { caesar: { bread: 30, cloth: 12 } }], stars: [1200, 1800],
      event: { when: 200, title: 'Word from the legions', text: 'The Tenth Legion marches past and is hungry. Feed them, and Caesar will hear of it.', yes: { label: 'Feed the legion', cost: { bread: 14 }, gain: { laurel: 1 }, later: 'Caesar smiles: one more laurel for your villa.' }, no: { label: 'Keep the bread' } } }
  ];
  /* the villa: parts to be paid with laurels. after: what has to stand first */
  VR.VILLA = {
    floor: { name: 'Marble Terrace', cost: 1 }, walls: { name: 'Walls and Columns', cost: 2, after: 'floor' }, roof: { name: 'Roof', cost: 2, after: 'walls' },
    fountain: { name: 'Fountain', cost: 1 }, avenue: { name: 'Cypress Avenue', cost: 1 }, beds: { name: 'Rose Garden', cost: 1 }, pergola: { name: 'Vine Pergola', cost: 1 }, pool: { name: 'Bathing Pool', cost: 2 }, statue: { name: 'Golden Statue', cost: 2 }
  };
  /* the land by Ostia: 26 x 14 tiles; forest along the top, rocks in the lower right corner, the road to Rome through the middle */
  VR.LAND = { w: 26, h: 14, view: [-2, -2, 28, 14], village: [13, 6.2], room: [2.75, 2.15], forest: 1.55, rocks: [22.6, 12.4], reach: 3.6, road: [[-3, 8.9], [3, 8.7], [8, 9.0], [13, 8.75], [18, 9.0], [23, 8.7], [29, 8.9]] };
})();
