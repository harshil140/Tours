'use strict';
/* What there is in the world of Villa Romana: goods, buildings, missions, the villa. All times in seconds, all places in tiles. */
(function () {
  const VR = globalThis.VR = globalThis.VR || {};
  VR.GOODS = {
    water: { name: 'Water' }, wheat: { name: 'Wheat', price: 3 }, flour: { name: 'Flour', price: 6 }, bread: { name: 'Bread', price: 10 }, wool: { name: 'Wool', price: 8 }, cloth: { name: 'Cloth', price: 20 }, wood: { name: 'Wood', price: 4 }, stone: { name: 'Stone', price: 6 },
    fish: { name: 'Fish', price: 7 }, pork: { name: 'Ham', price: 9 }, sausage: { name: 'Sausages', price: 17 }, grapes: { name: 'Grapes', price: 6 }, wine: { name: 'Wine', price: 26 }, flax: { name: 'Flax', price: 4 }, clay: { name: 'Clay', price: 4 }, pottery: { name: 'Pottery', price: 18 }, furniture: { name: 'Furniture', price: 24 }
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
    quarry: { name: 'Quarry', cost: { gold: 110, wood: 20 }, needs: {}, makes: { stone: 2 }, time: 10, build: 8, box: [1.05, 0.68], at: [-0.35, 0.6], near: 'rocks', text: 'Cuts stone. Must stand near the rocks.' },
    fishery: { name: 'Fishery', cost: { gold: 120, wood: 25 }, needs: {}, makes: { fish: 2 }, time: 9, build: 8, box: [1.2, 0.62], at: [0.52, 0.62], near: 'shore', text: 'Boats bring fish. Must stand by the sea.' },
    piggery: { name: 'Pig Farm', cost: { gold: 130, wood: 25 }, needs: { wheat: 1, water: 1 }, makes: { pork: 1 }, time: 7, build: 8, box: [1.25, 0.75], at: [0.78, 0.6], text: 'Happy pigs eat wheat and give ham.' },
    smoke: { name: 'Smokehouse', cost: { gold: 170, wood: 30 }, needs: { pork: 1, wood: 1 }, makes: { sausage: 2 }, time: 8, build: 9, box: [1.2, 0.72], at: [0.0, 0.62], text: 'Smokes ham over wood into sausages.' },
    vineyard: { name: 'Vineyard', cost: { gold: 150, wood: 25 }, needs: { water: 1 }, makes: { grapes: 2 }, time: 9, build: 9, box: [1.3, 0.8], at: [0.92, 0.55], text: 'Sweet grapes for good wine.' },
    winery: { name: 'Wine Press', cost: { gold: 210, wood: 35 }, needs: { grapes: 3 }, makes: { wine: 1 }, time: 8, build: 10, box: [1.2, 0.74], at: [-0.38, 0.64], text: 'Presses grapes into wine, dear and dark.' }
  };
  /* a better building works faster: [time, cost] of the second and third level */
  Object.assign(VR.BUILDINGS, {
    flax: { name: 'Flax Field', cost: { gold: 90, wood: 10 }, needs: { water: 1 }, makes: { flax: 2 }, time: 8, build: 7, box: [1.3, 0.92], at: [0.92, 0.52], text: 'Blue flowers whose stalks become linen.' },
    loom: { name: 'Linen Weaver', cost: { gold: 160, wood: 30 }, needs: { flax: 2 }, makes: { cloth: 1 }, time: 7, build: 9, box: [1.25, 0.74], at: [0.0, 0.64], text: 'Weaves flax into fine cloth.' },
    claypit: { name: 'Clay Pit', cost: { gold: 110, wood: 15 }, needs: {}, makes: { clay: 2 }, time: 9, build: 7, box: [1.25, 0.76], at: [-0.7, 0.5], text: 'Digs soft red clay out of the ground.' },
    potter: { name: 'Potter', cost: { gold: 180, wood: 30 }, needs: { clay: 2, wood: 1 }, makes: { pottery: 1 }, time: 7, build: 9, box: [1.25, 0.76], at: [-0.26, 0.6], text: 'Turns clay on the wheel and fires it in the kiln.' },
    carpenter: { name: 'Carpenter', cost: { gold: 170, wood: 25 }, needs: { wood: 3 }, makes: { furniture: 1 }, time: 9, build: 9, box: [1.25, 0.76], at: [-0.28, 0.6], text: 'Makes chairs and tables that Rome is proud of.' } });
  /* the shelf of houses is sorted like this */
  VR.GROUPS = { Food: ['well', 'farm', 'mill', 'bakery', 'fishery', 'piggery', 'smoke', 'vineyard', 'winery'], Materials: ['woodcutter', 'quarry', 'claypit', 'flax', 'pen'], Workshops: ['weaver', 'loom', 'potter', 'carpenter'] };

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
  VR.MISSIONS.push(
    { id: 'harbour', name: 'Nets and Sails', place: 'Tarentum', pin: [0.735, 0.80], land: 'coast', who: 'livia', story: 'A town by the sea! Let the boats go out, and sell the fish to Rome.', start: { gold: 800, wood: 110, stone: 0 }, people: { worker: 5, builder: 1, trader: 1 }, allow: ['well', 'fishery', 'farm', 'mill', 'bakery', 'woodcutter', 'quarry'], grow: { 2: { bread: 10, fish: 12, wood: 20 }, 3: { bread: 20, fish: 24, stone: 20 } }, goals: [{ made: 'fish', n: 40 }, { earned: 500 }, { level: 2 }], stars: [780, 1200],
      event: { when: 170, title: 'A storm is coming', text: 'The fishermen are afraid for their boats. With 25 wood they could build a shelter.', yes: { label: 'Give wood', cost: { wood: 25 }, gain: { gold: 260 }, later: 'All boats are safe! The thankful fishermen bring you 260 gold.' }, no: { label: 'They will manage' } } },
    { id: 'vines', name: 'The Purple Harvest', place: 'Massilia', who: 'quintus', story: 'Nowhere do grapes grow sweeter. Press them, and Rome will pay well.', start: { gold: 950, wood: 130, stone: 0 }, people: { worker: 5, builder: 2, trader: 1 }, allow: ['well', 'vineyard', 'winery', 'farm', 'piggery', 'smoke', 'mill', 'bakery', 'woodcutter', 'quarry'], grow: { 2: { bread: 12, wood: 20 }, 3: { bread: 16, sausage: 14, wine: 6, stone: 20 } }, goals: [{ made: 'wine', n: 14 }, { made: 'sausage', n: 16 }, { level: 2 }], stars: [1080, 1600],
      event: { when: 220, title: 'A singer at the well', text: 'A singer would love to stay for a feast. It would cost 120 gold, and people would talk about it for years.', yes: { label: 'Hold the feast', cost: { gold: 120 }, gain: { laurel: 1 }, later: 'What a feast! Rome sends you one more laurel.' }, no: { label: 'Another time' } } },
    { id: 'crafts', name: 'The Craftsmen’s Street', place: 'Aleria', pin: [0.354, 0.598], who: 'quintus', story: 'Hammers, looms and potter’s wheels! Build me a street of workshops that all of Rome will envy.', start: { gold: 1150, wood: 160, stone: 10 }, people: { worker: 6, builder: 2, trader: 1 }, allow: ['well', 'farm', 'mill', 'bakery', 'flax', 'loom', 'claypit', 'potter', 'carpenter', 'woodcutter', 'quarry'], grow: { 2: { bread: 12, wood: 20 }, 3: { bread: 20, pottery: 8, cloth: 8, stone: 20 } }, goals: [{ made: 'pottery', n: 14 }, { made: 'furniture', n: 10 }, { made: 'cloth', n: 10 }, { level: 2 }], stars: [1080, 1600],
      event: { when: 200, title: 'A sculptor asks for clay', text: 'A young sculptor would like 12 clay for the first big statue. Who knows what will become of it?', yes: { label: 'Give clay', cost: { clay: 12 }, gain: { gold: 300 }, later: 'The statue stands in Rome! The sculptor sends 300 gold and warm thanks.' }, no: { label: 'Not now' } } },
    { id: 'feast', name: 'The Emperor’s Table', place: 'Salona', land: 'coast', who: 'livia', story: 'Everything you have learned, in one town: fish, wine and sausages for the Emperor.', start: { gold: 1300, wood: 170, stone: 20 }, people: { worker: 6, builder: 2, trader: 2 }, allow: ['well', 'farm', 'mill', 'bakery', 'fishery', 'piggery', 'smoke', 'vineyard', 'winery', 'woodcutter', 'quarry'], grow: { 2: { bread: 12, fish: 10, wood: 20 }, 3: { bread: 20, sausage: 10, stone: 25 }, 4: { bread: 30, wine: 12, fish: 20, stone: 40 } }, goals: [{ level: 3 }, { caesar: { fish: 20, sausage: 16, wine: 10 } }], stars: [1500, 2250] });

  /* the villa: parts to be paid with laurels. after: what has to stand first */
  VR.VILLA = {
    floor: { name: 'Marble Terrace', cost: 1 }, walls: { name: 'Walls and Columns', cost: 2, after: 'floor' }, roof: { name: 'Roof', cost: 2, after: 'walls' },
    fountain: { name: 'Fountain', cost: 1 }, avenue: { name: 'Cypress Avenue', cost: 1 }, beds: { name: 'Rose Garden', cost: 1 }, pergola: { name: 'Vine Pergola', cost: 1 }, pool: { name: 'Bathing Pool', cost: 2 }, statue: { name: 'Golden Statue', cost: 2 }
  };
  VR.LANDS = {}; /* the land of a mission: `land`, or the first one */
  /* the land by Ostia: 26 x 14 tiles; forest along the top, rocks in the lower right corner, the road to Rome through the middle */
  VR.LAND = { w: 26, h: 14, view: [-2, -2, 28, 14], village: [13, 6.2], room: [2.75, 2.15], forest: 1.55, rocks: [22.6, 12.4], reach: 3.6, road: [[-3, 8.9], [3, 8.7], [8, 9.0], [13, 8.75], [18, 9.0], [23, 8.7], [29, 8.9]] };
  VR.LANDS.plain = Object.assign(VR.LAND, { img: 'land' });
  /* the same meadow by the sea: coast is the line of the water, from north to south */
  VR.LANDS.coast = Object.assign({}, VR.LAND, { img: 'coast', coast: [[2.9, -3], [2.2, 1], [3.3, 3.6], [2.5, 6.2], [3.5, 8.8], [2.7, 11], [3.4, 13.4], [2.6, 16]], road: [[3.9, 8.95], [5.5, 8.8], [8, 9.0], [13, 8.75], [18, 9.0], [23, 8.7], [29, 8.9]] });
  VR.landOf = m => VR.LANDS[m.land || 'plain'];
  VR.shoreAt = (land, y) => { const c = land.coast; if (!c) return -9; for (let i = 1; i < c.length; i++) if (y <= c[i][1]) return c[i - 1][0] + (c[i][0] - c[i - 1][0]) * (y - c[i - 1][1]) / (c[i][1] - c[i - 1][1]) - 0.3; return c[c.length - 1][0] - 0.3; };
})();
