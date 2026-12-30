// Renders the 3D hero (tools/hero3d.js) into src/art/reaper.webp + reaper-rim.webp
// and his entry in sprites.json. Usage: node tools/render-hero.mjs [preview.png]
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright'); // may be installed globally
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const code = (await build({ entryPoints: [path.join(root, 'tools/hero3d.js')], bundle: true, write: false, format: 'iife', globalName: 'H', nodePaths: [path.join(root, 'node_modules')] })).outputFiles[0].text;

// name: [pose, frames, loops, extra argument]
const ANIMS = {
  idle: ['idle', 4, true], walk: ['walk', 12, true], run: ['run', 12, true], creep: ['creep', 10, true], crouch: ['crouch', 2, true],
  slashA: ['slash', 8, false, 1], slashB: ['slash', 8, false, 0], roll: ['roll', 8, false], fall: ['fall', 6, false],
};

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
await page.addScriptTag({ content: code });
const out = await page.evaluate((ANIMS) => {
  const { studio, CELL } = window.H;
  const s = studio();
  // left-facing views are mirrored from right-facing ones at run time
  const VIEWS = [0, 1, 2, 6, 7], DIRS = VIEWS.length;
  const per = Object.values(ANIMS).reduce((n, a) => n + a[1], 0);
  const total = per * DIRS, cols = Math.floor(4096 / CELL.w), rows = Math.ceil(total / cols);
  const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const atlas = make(cols * CELL.w, rows * CELL.h), rim = make(atlas.width / 2, atlas.height / 2); // the rim is soft: half size saves memory
  const a = atlas.getContext('2d'), r = rim.getContext('2d');
  a.imageSmoothingQuality = 'high';
  const info = { w: CELL.w, h: CELL.h, cols, ax: CELL.ax, ay: CELL.ay, tall: CELL.tall, views: VIEWS, per };
  let at = 0;
  for (const [key, [, n]] of Object.entries(ANIMS)) { info[key] = [at, n]; at += n; }
  for (let d = 0; d < DIRS; d++) {
    for (const [key, [pose, n, loops, extra]] of Object.entries(ANIMS)) {
      for (let f = 0; f < n; f++) {
        s.draw((VIEWS[d] / 8) * Math.PI * 2, pose, loops ? f / n : f / (n - 1), extra);
        const i = d * per + info[key][0] + f;
        a.drawImage(s.canvas, (i % cols) * CELL.w, Math.floor(i / cols) * CELL.h, CELL.w, CELL.h);
      }
    }
  }
  // warn if any frame runs into its cell border
  const px = a.getImageData(0, 0, atlas.width, atlas.height).data;
  let clipped = 0;
  for (let i = 0; i < total; i++) {
    const x0 = (i % cols) * CELL.w, y0 = Math.floor(i / cols) * CELL.h;
    const on = (x, y) => px[((y0 + y) * atlas.width + x0 + x) * 4 + 3] > 60;
    let hit = false;
    for (let x = 0; x < CELL.w; x++) hit ||= on(x, 0) || on(x, CELL.h - 1);
    for (let y = 0; y < CELL.h; y++) hit ||= on(0, y) || on(CELL.w - 1, y);
    if (hit) clipped++;
  }
  info.clipped = clipped;
  // a white silhouette one pixel fatter than the figure, tinted as its outline
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]]) r.drawImage(atlas, dx / 2, dy / 2, rim.width, rim.height);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = '#fff';
  r.fillRect(0, 0, rim.width, rim.height);
  return { info, body: atlas.toDataURL('image/webp', 0.86), rim: rim.toDataURL('image/webp', 0.5), size: [atlas.width, atlas.height] };
}, ANIMS);

const art = path.join(root, 'src/art');
for (const [file, url] of [['reaper.webp', out.body], ['reaper-rim.webp', out.rim]]) {
  fs.writeFileSync(path.join(art, file), Buffer.from(url.split(',')[1], 'base64'));
}
const meta = JSON.parse(fs.readFileSync(path.join(art, 'sprites.json')));
console.log('frames touching their border:', out.info.clipped);
delete out.info.clipped;
meta.reaper = out.info;
fs.writeFileSync(path.join(art, 'sprites.json'), JSON.stringify(meta));
console.log(out.size, out.info.per, 'frames x', out.info.views.length, (fs.statSync(path.join(art, 'reaper.webp')).size + fs.statSync(path.join(art, 'reaper-rim.webp')).size) >> 10, 'KB');

if (process.argv[2]) {
  // a sheet of eight directions for a few poses, enlarged, for checking
  const url = await page.evaluate(() => {
    const { studio, CELL } = window.H;
    const s = studio();
    const shots = [['idle', 0], ['walk', 0], ['run', 0], ['run', 0.25], ['creep', 0], ['slash', 0.45]];
    const c = Object.assign(document.createElement('canvas'), { width: CELL.w * 8 * 2, height: CELL.h * shots.length * 2 });
    const g = c.getContext('2d');
    g.fillStyle = '#a98a62'; g.fillRect(0, 0, c.width, c.height);
    shots.forEach(([p, t], y) => {
      for (let d = 0; d < 8; d++) { s.draw((d / 8) * Math.PI * 2, p, t, 1); g.drawImage(s.canvas, d * CELL.w * 2, y * CELL.h * 2, CELL.w * 2, CELL.h * 2); }
    });
    return c.toDataURL();
  });
  fs.writeFileSync(process.argv[2], Buffer.from(url.split(',')[1], 'base64'));
}
await browser.close();
