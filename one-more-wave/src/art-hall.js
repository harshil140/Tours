/* === the commander hall === a corner of the real battlefield, the banner and the first tower. No human faces; the mystical heroes (s_<id>) show themselves. */
(function () {
  const Art = OMW.Art, TAU = Math.PI * 2;
  /* map and the spot on it (0..1) that each commander stands on */
  const SPOT = { alchemist: ['citadel', .3, .3], engineer: ['citadel', .55, .68], merchant: ['citadel', .8, .26], marshal: ['citadel', .31, .68], sunpriest: ['citadel', .66, .3], tempest: ['gorge', .4, .24], necromancer: ['gorge', .26, .7], random: ['citadel', .47, .56] };
  function pennant(c, x, y, w, h, col, pic) {
    c.save(); c.translate(x, y);
    const cloth = () => { c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(w / 2, 0); c.lineTo(w / 2, h * .8); c.lineTo(0, h); c.lineTo(-w / 2, h * .8); c.closePath(); };
    c.shadowColor = '#000a'; c.shadowBlur = w * .16; c.shadowOffsetY = w * .08; cloth(); c.fillStyle = '#1c0d08'; c.fill(); c.shadowColor = 'transparent';
    cloth(); c.fillStyle = col; c.globalAlpha = .62; c.fill(); c.globalAlpha = 1; c.save(); cloth(); c.clip();
    /* folds, then light from above */
    for (let i = 0; i < 5; i++) { const g = c.createLinearGradient(-w / 2 + i * w / 5, 0, -w / 2 + (i + 1) * w / 5, 0); g.addColorStop(0, '#0000003a'); g.addColorStop(.45, '#ffffff1c'); g.addColorStop(1, '#0000003a'); c.fillStyle = g; c.fillRect(-w / 2 + i * w / 5, 0, w / 5 + 1, h); }
    const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#00000070'); v.addColorStop(.2, '#00000000'); v.addColorStop(1, '#00000060'); c.fillStyle = v; c.fillRect(-w / 2, 0, w, h); c.restore();
    c.save(); c.scale(.88, .93); c.translate(0, h * .012); cloth(); c.restore(); c.strokeStyle = '#e8bd5e'; c.lineWidth = w * .028; c.stroke();
    const r = w * .33, g = c.createRadialGradient(0, h * .4, 0, 0, h * .4, r); g.addColorStop(0, '#2a1a12e0'); g.addColorStop(1, '#0c0604e8'); c.fillStyle = g; c.beginPath(); c.arc(0, h * .4, r, 0, TAU); c.fill(); c.lineWidth = w * .035; c.strokeStyle = '#f0c869'; c.stroke();
    if (pic) { const z = r * 1.4 / Math.max(pic.naturalWidth, pic.naturalHeight); c.drawImage(pic, -pic.naturalWidth * z / 2, h * .4 - pic.naturalHeight * z / 2, pic.naturalWidth * z, pic.naturalHeight * z); }
    /* the pole */
    const p = c.createLinearGradient(0, -w * .05, 0, w * .05); p.addColorStop(0, '#f8dc8c'); p.addColorStop(1, '#7a4a18'); c.fillStyle = p; c.fillRect(-w * .6, -w * .045, w * 1.2, w * .09); for (const s of [-1, 1]) { c.beginPath(); c.arc(s * w * .61, 0, w * .075, 0, TAU); c.fill(); }
    c.restore();
  }
  Art.hall = function (cv, id, col, tower, crest) {
    const W = cv.width, H = cv.height, c = cv.getContext('2d'), [map, fx, fy] = SPOT[id] || SPOT.random, im = Art.img('world_' + map); c.imageSmoothingQuality = 'high';
    c.fillStyle = '#2a2030'; c.fillRect(0, 0, W, H);
    if (im) { const w = im.naturalWidth * .19, z = Math.max(W / w, H / w), a = W / z, b = H / z; c.filter = `blur(${Math.max(1, W / 420)}px)`; c.drawImage(im, Math.max(0, Math.min(im.naturalWidth - a, fx * im.naturalWidth - a / 2)), Math.max(0, Math.min(im.naturalHeight - b, fy * im.naturalHeight - b / 2)), a, b, -4, -4, W + 8, H + 8); c.filter = 'none'; }
    const X = W * (tower ? .6 : .5), foot = H * .87, z = Math.min(H * .84, W * .8);
    let g = c.createRadialGradient(X, H * .55, 0, X, H * .55, Math.max(W, H) * .75); g.addColorStop(0, '#0000'); g.addColorStop(.5, '#0a040820'); g.addColorStop(1, '#0a0408d0'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'lighter'; g = c.createRadialGradient(X, H * .5, 0, X, H * .5, z * .6); g.addColorStop(0, col + '58'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    /* shafts of light */
    for (const [a, w, o] of [[-.42, .13, '16'], [-.2, .08, '1c'], [.02, .16, '12']]) { c.save(); c.translate(W * .85, -H * .1); c.rotate(.5 + a); const q = c.createLinearGradient(-w * H, 0, w * H, 0); q.addColorStop(0, '#ffe9b000'); q.addColorStop(.5, '#ffe9b0' + o); q.addColorStop(1, '#ffe9b000'); c.fillStyle = q; c.fillRect(-w * H, 0, w * 2 * H, H * 1.8); c.restore(); }
    c.globalCompositeOperation = 'source-over';
    /* a mystical hero shows herself: her portrait melts into the land, her first tower stands small beside it */
    const face = Art.img('s_' + id);
    if (face) { const q = document.createElement('canvas'), n = q.width = q.height = Math.round(Math.max(H * 1.12, W * .62)), b = q.getContext('2d'); b.imageSmoothingQuality = 'high'; b.drawImage(face, 0, 0, n, n); b.globalCompositeOperation = 'destination-in'; let m = b.createRadialGradient(n * .54, n * .42, n * .26, n * .5, n * .46, n * .5); m.addColorStop(0, '#000'); m.addColorStop(.55, '#000c'); m.addColorStop(1, '#0000'); b.fillStyle = m; b.fillRect(0, 0, n, n); c.drawImage(q, W * .57 - n / 2, H * .5 - n * .46); }
    const z0 = z; if (face && tower) { const z = z0 * .5, X = W * .87, foot = H * .9, n = document.createElement('canvas'); n.width = n.height = Math.round(z); const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.translate(n.width / 2, n.height / 2); Art.towerIcon(q, tower, n.width * .9, { a: 0, b: 0, emp: 0 }); c.drawImage(n, X - z / 2, foot - z * .95); }
    else if (tower) { const n = document.createElement('canvas'); n.width = n.height = Math.round(z); const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.translate(n.width / 2, n.height / 2); Art.towerIcon(q, tower, n.width * .9, { a: 0, b: 0, emp: 0 }); g = c.createRadialGradient(0, 0, 0, 0, 0, z * .36); g.addColorStop(0, '#0009'); g.addColorStop(1, '#0000'); c.save(); c.translate(X + z * .05, foot - z * .04); c.scale(1, .3); c.fillStyle = g; c.fillRect(-z, -z, z * 2, z * 2); c.restore(); c.drawImage(n, X - z / 2, foot - z * .95); }
    const pw = Math.min(W * .3, H * .3), pic = crest && Art.img(crest); pennant(c, tower ? W * .2 : W * .5, H * .1, tower ? pw : pw * 1.5, (tower ? pw : pw * 1.5) * 1.55, col, pic);
    g = c.createLinearGradient(0, H * .8, 0, H); g.addColorStop(0, '#0a040800'); g.addColorStop(1, '#0a0408c0'); c.fillStyle = g; c.fillRect(0, H * .8, W, H * .2);
  };
})();
