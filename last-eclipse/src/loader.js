'use strict';
/* Fetches the pictures and sounds, then opens the game */
(async function () {
  const LE = globalThis.LE, bar = document.querySelector('#load .bar i'), URLS = LE.URL = {}, IMG = LE.IMG = {}, FILES = LE.FILES; let n = 0; const step = () => { bar.style.width = ++n / (FILES.length + 2) * 100 + '%'; };
  const get = async u => { for (let i = 0; ; i++) try { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r; } catch (e) { if (i > 3) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1))); } };
  LE.fetchPic = async k => { const u = URLS[k] = URL.createObjectURL(await (await get('art/' + k + '.webp')).blob()), im = new Image(); im.src = u; await im.decode(); return IMG[k] = im; };
  try {
    await Promise.all([...FILES.map(async k => { await LE.fetchPic(k); step(); }), (async () => { Object.assign(LE.ICONS, await (await get('art/icons.json')).json()); step(); })(), (async () => { globalThis.OMW_SOUND = await (await get('art/sound.json')).json(); step(); })()]); await Promise.all(["40px 'LE Head'", "500 16px 'LE Body'", "800 16px 'LE Body'"].map(f => document.fonts.load(f))).catch(() => { }); LE.App.start();
  } catch (e) { console.error(e); document.querySelector('#load h1').textContent = /webgl/.test(e.message) ? 'This browser cannot show the game' : 'The pictures could not be loaded'; const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Try again'; b.onclick = () => location.reload(); document.querySelector('#load').append(b); }
})();
