'use strict';
/* Fetches the pictures, then opens the game. FILES, ART and PLACES are written in by build.js */
(async function () {
  const VR = globalThis.VR; VR.URL = {}; VR.IMG = {}; const bar = document.querySelector('.bar i'); let n = 0, all = FILES.alone.length + 3; const step = () => { bar.style.width = Math.min(100, ++n / all * 100) + '%'; };
  const get = async u => { for (let i = 0; ; i++) try { const r = await fetch(u); if (!r.ok) throw r.status; return r; } catch (e) { if (i > 3) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1))); } };
  const load = (name, src) => new Promise(f => { VR.URL[name] = src; const im = new Image(); im.onload = () => { VR.IMG[name] = im; f(); }; im.onerror = () => f(); im.src = src; });
  try { const pack = await (await get('art/pack.json')).json(); step(); await Promise.all(Object.entries(pack).map(([k, v]) => load(k, v))); step(); await Promise.all(FILES.alone.map(async k => { const b = await (await get('art/' + k + '.webp')).blob(); await load(k, URL.createObjectURL(b)); step(); })); VR.SND = await (await get('art/sound.json')).json(); step(); await document.fonts.ready.catch(() => { }); VR.App.start(); }
  catch (e) { document.querySelector('#load h1').textContent = 'No connection. Please try again.'; }
})();
