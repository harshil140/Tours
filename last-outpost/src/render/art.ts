import { DESIGN } from './design';

export const INK = '#2E2733';
export const PALETTE = {
  ink: INK, cream: '#F2E7CB', gold: '#E6B24A', goldDark: '#A67A28', blue: '#4E84C4', blueDark: '#2E507F',
  grass: '#8F9B64', grassDark: '#7C8A56', path: '#BCA577', stone: '#A8A191', bone: '#CBC3AE',
  wood: '#7A4E39', roof: '#D5734A', pine: '#4C5E47', plum: '#56405C', glow: '#FFD77A', eye: '#C6F24E', red: '#A8433F',
};
const P = PALETTE;

export interface Art { svg: string; box: [number, number, number, number]; anchor: [number, number] }
const art = (svg: string, x: number, y: number, w: number, h: number, ax: number, ay: number): Art => ({ svg, box: [x, y, w, h], anchor: [ax, ay] });
/** A unit drawn in a `w x h` design box, padded so outlines and weapons never clip. */
const unit = (svg: string, w = 32, h = 44, ax = w / 2, ay = h - 2) => art(svg, -6, -6, w + 12, h + 12, ax, ay);
const inked = (s: string, width = 1) => `<g stroke="${INK}" stroke-width="${width}" stroke-linejoin="round">${s}</g>`;
const pg = (fill: string, points: string, extra = '') => `<polygon points="${points}" fill="${fill}" ${extra}/>`;
const rc = (fill: string, x: number, y: number, w: number, h: number, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const ci = (fill: string, cx: number, cy: number, r: number, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const flat = 'stroke="none"';

const armoured = inked(
  rc(INK, 9, 35, 7, 9) + rc(INK, 21, 35, 7, 9) +
  pg(P.stone, '4,20 30,18 32,36 6,38') + pg(P.plum, '4,20 16,19 15,37 6,38', 'opacity=".75"') +
  ci(P.stone, 19, 13, 8.5) + pg(P.plum, '11,9 19,3 27,9 26,12 12,12') + rc(P.eye, 21, 13, 6, 3, flat) +
  pg(P.stone, '3,18 12,16 10,25 2,25') + pg(P.plum, '22,21 35,20 34,37 28,43 22,36') + pg(P.roof, '27,24 30,24 30,37 27,37', flat));

const warden = inked(
  rc(INK, 22, 70, 13, 18) + rc(INK, 48, 70, 13, 18) +
  pg(P.plum, '10,36 26,22 62,22 74,38 66,52 62,74 24,74 18,52') + pg(P.bone, '10,36 26,22 42,22 32,74 24,74 18,52', `opacity=".22" ${flat}`) +
  pg(P.stone, '6,28 24,18 30,36 14,42') + pg(P.stone, '56,18 76,28 68,42 52,36') +
  pg(P.stone, '30,10 42,4 56,12 55,30 42,36 29,28') + rc(INK, 36, 17, 20, 7, flat) + rc(P.eye, 46, 18.5, 8, 3.5, flat) +
  pg(P.gold, '36,4 42,-2 50,6') + rc(P.wood, 68, 12, 5, 72) + pg(P.stone, '72,10 90,16 88,36 72,34') + pg(P.stone, '68,12 58,18 60,30 68,32') +
  rc(P.gold, 24, 58, 38, 6), 1.6);

const matriarch = inked(
  [0, 1, 2, 3].map((i) => pg(P.bone, `34,${38 + i * 6} ${-2 + i * 3},${6 + i * 14} ${8 + i * 3},${20 + i * 13}`) + pg(P.bone, `46,${38 + i * 6} ${82 - i * 3},${6 + i * 14} ${72 - i * 3},${20 + i * 13}`)).join('') +
  pg(P.plum, '40,28 56,40 68,88 52,82 40,90 28,82 12,88 24,40') + pg(INK, '40,28 46,88 40,90 34,88', flat) +
  pg(P.bone, '30,16 40,8 50,16 49,30 40,38 31,30') + rc(P.eye, 33, 20, 5, 4, flat) + rc(P.eye, 43, 20, 5, 4, flat) +
  pg(P.gold, '28,14 29,2 35,9 40,-3 45,9 51,2 52,14') +
  ci(P.eye, 62, 50, 9, `opacity=".35" ${flat}`) + ci(P.eye, 62, 50, 5) + pg(P.bone, '48,46 60,50 58,55 46,52'), 1.5);

const king = inked(
  pg(P.red, '30,34 2,100 24,94 34,102 44,60') + pg(P.red, '64,34 94,100 72,94 62,102 52,60') +
  rc(INK, 30, 82, 13, 22) + rc(INK, 53, 82, 13, 22) +
  pg(P.plum, '22,44 36,32 60,32 74,44 66,62 68,86 28,86 30,62') + pg(P.gold, '30,66 66,66 66,72 30,72') +
  pg(P.gold, '18,40 34,30 38,48 24,52') + pg(P.gold, '78,40 62,30 58,48 72,52') +
  pg(P.bone, '36,18 48,12 60,19 59,34 48,42 37,34') + rc(P.eye, 41, 25, 6, 4, flat) + rc(P.eye, 51, 25, 6, 4, flat) +
  pg(P.gold, '32,18 26,-2 38,9 42,0 48,10 54,0 58,9 70,-2 64,18') +
  pg(P.roof, '76,70 80,72 96,6 90,2') + pg(P.glow, '80,62 82,63 93,12 91,11', flat) + pg(P.gold, '68,66 88,76 86,81 66,71'), 1.6);

const stoneTower = (band: string) =>
  pg(INK, '-16,4 18,2 70,24 52,38 4,18', 'opacity=".22"') + pg(P.stone, '-20,4 -13,-30 13,-30 20,4 11,13 -11,13') +
  pg(P.cream, '-20,4 -13,-30 -2,-30 -6,13 -11,13', 'opacity=".3"') + pg(INK, '5,-30 13,-30 20,4 11,13 3,13', 'opacity=".28"') +
  rc(band, -17, -18, 34, 5) + pg(P.wood, '-18,-30 18,-30 14,-37 -14,-37');

export const ART: Record<string, Art> = {
  troop_infantry: unit(DESIGN.troop_infantry), troop_archer: unit(DESIGN.troop_archer), troop_guardian: unit(DESIGN.troop_guardian),
  troop_mage: unit(DESIGN.troop_mage), troop_champion: unit(DESIGN.troop_champion),
  enemy_undead: unit(DESIGN.enemy_undead), enemy_runner: unit(DESIGN.enemy_runner), enemy_spitter: unit(DESIGN.enemy_spitter),
  enemy_swarm: unit(DESIGN.enemy_swarm, 24, 20, 12, 15), enemy_brute: unit(DESIGN.enemy_brute, 48, 56, 24, 53),
  enemy_armoured: unit(armoured, 36, 46, 18, 44),
  enemy_gravewarden: unit(warden, 90, 90, 42, 88), enemy_matriarch: unit(matriarch, 80, 92, 40, 90), enemy_hollowking: unit(king, 96, 106, 48, 104),

  hut: art(DESIGN.hut, -78, -100, 200, 156, 0, 6),
  tower_arrow: art(DESIGN.tower_arrow, -26, -72, 108, 112, 0, 6),
  tower_cannon: art(DESIGN.tower_cannon, -26, -46, 102, 88, 0, 6),
  tower_frost: art(stoneTower(P.blue) +
    inked(pg(P.cream, '0,-70 11,-52 0,-36 -11,-52') + pg(P.blue, '0,-70 11,-52 0,-36', flat) + pg(P.cream, '-13,-48 -8,-54 -6,-37 -13,-37') + pg(P.blue, '13,-48 8,-54 6,-37 13,-37')), -26, -76, 102, 118, 0, 6),
  tower_lightning: art(stoneTower(P.plum) +
    inked(rc(P.gold, -3, -56, 6, 20) + rc(P.gold, -9, -46, 18, 3) + rc(P.gold, -7, -53, 14, 3) + ci(P.eye, 0, -63, 12, `opacity=".3" ${flat}`) + ci(P.cream, 0, -63, 7)), -26, -78, 102, 120, 0, 6),
  turret_arrow: art(`<path d="M-9 -2 h20 l-3 -3 10 5 -10 5 3 -3 h-20z" fill="${P.gold}" stroke="${INK}" stroke-width=".8"/>`, -16, -8, 36, 16, 0, 0),
  turret_cannon: art(inked(ci(P.blue, 0, 0, 10) + pg(INK, '-3,-6 24,-7 24,4 -3,6') + rc(P.gold, 23, -8, 5, 13)), -14, -13, 46, 26, 0, 0),

  slot: art(DESIGN.slot, -24, -13, 48, 30, 0, 0),
  tree: art(DESIGN.tree, -26, -62, 90, 92, 0, 0),
  rock: art(DESIGN.rock, -19, -22, 62, 36, 0, 0),
  shadow: art(DESIGN.shadow, -16, -10, 50, 26, 0, 0),
  torch: art(rc(P.wood, -2, -18, 4, 18) + ci(P.glow, 0, -22, 11, 'opacity=".3"') + pg(P.glow, '-5,-19 0,-32 5,-19 0,-16'), -12, -34, 24, 36, 0, 0),
  banner_infantry: art(banner(P.blue, pg(P.cream, '15,4 18,7 17,18 13,18 12,7') + rc(P.cream, 10, 17, 10, 3)), 0, 0, 32, 50, 4, 48),
  banner_archer: art(banner(P.wood, `<path d="M12 5 q11 8 0 16" fill="none" stroke="${P.cream}" stroke-width="2.5"/>` + pg(P.cream, '8,12 19,12 19,9 24,13 19,17 19,14 8,14')), 0, 0, 32, 50, 4, 48),
  banner_guardian: art(banner(P.blueDark, pg(P.cream, '10,6 21,6 21,14 15.5,21 10,14')), 0, 0, 32, 50, 4, 48),
  banner_mage: art(banner(P.plum, pg(P.glow, '15,4 18,11 25,13 18,15 15,22 12,15 5,13 12,11')), 0, 0, 32, 50, 4, 48),
};

function banner(color: string, emblem: string) {
  return inked(rc(P.wood, 2, 1, 4, 47) + pg(color, '6,2 29,2 29,25 17.5,20 6,25') + ci(P.gold, 4, 2, 3)) + emblem;
}

const parsed = new Map<string, Element>();
function parse(svg: string): Element {
  let root = parsed.get(svg);
  if (!root) {
    root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`, 'image/svg+xml').documentElement;
    parsed.set(svg, root);
  }
  return root;
}

interface Paint { fill: string; stroke: string; width: number; alpha: number }

/** Paints the small SVG subset used by the art straight onto a canvas, so it is crisp at any size. */
export function drawSvg(g: CanvasRenderingContext2D, svg: string) {
  const walk = (el: Element, paint: Paint) => {
    const a = (n: string) => el.getAttribute(n);
    const num = (n: string) => Number(a(n) ?? 0);
    const p: Paint = {
      fill: a('fill') ?? paint.fill, stroke: a('stroke') ?? paint.stroke,
      width: a('stroke-width') !== null ? num('stroke-width') : paint.width,
      alpha: paint.alpha * Number(a('opacity') ?? 1),
    };
    g.save();
    for (const [, op, args] of (a('transform') ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
      const v = args.split(/[ ,]+/).map(Number);
      if (op === 'translate') g.translate(v[0], v[1] ?? 0);
      else if (op === 'scale') g.scale(v[0], v[1] ?? v[0]);
      else if (op === 'rotate') g.rotate((v[0] * Math.PI) / 180);
    }
    let path: Path2D | null = null;
    switch (el.localName) {
      case 'polygon': {
        const v = a('points')!.trim().split(/[ ,]+/).map(Number);
        path = new Path2D();
        path.moveTo(v[0], v[1]);
        for (let i = 2; i < v.length; i += 2) path.lineTo(v[i], v[i + 1]);
        path.closePath();
        break;
      }
      case 'rect': path = new Path2D(); path.rect(num('x'), num('y'), num('width'), num('height')); break;
      case 'circle': path = new Path2D(); path.arc(num('cx'), num('cy'), num('r'), 0, Math.PI * 2); break;
      case 'ellipse': path = new Path2D(); path.ellipse(num('cx'), num('cy'), num('rx'), num('ry'), 0, 0, Math.PI * 2); break;
      case 'path': path = new Path2D(a('d')!); break;
    }
    if (path) {
      g.globalAlpha = p.alpha;
      g.lineJoin = 'round';
      if (p.fill !== 'none') { g.fillStyle = p.fill; g.fill(path); }
      if (p.stroke !== 'none') { g.strokeStyle = p.stroke; g.lineWidth = p.width; g.stroke(path); }
    }
    for (const child of Array.from(el.children)) walk(child, p);
    g.restore();
  };
  walk(parse(svg), { fill: '#000', stroke: 'none', width: 1, alpha: 1 });
}
