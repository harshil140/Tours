/* === loader === fetches the pictures that travel beside the page (list written by build.js), shows how far it is, then starts the game.
   Every picture becomes a blob: address, so the canvas may read it back. */
(function () {
  const box = document.getElementById('loading'), bar = box.querySelector('i'), text = box.querySelector('p'), { files, packs, base } = OMW_FILES, art = globalThis.OMW_PAINT = {};
  const total = files.reduce((a, f) => a + f[1], 0) + packs.reduce((a, p) => a + p[1], 0); let got = 0;
  const show = () => { const q = Math.min(1, got / total); bar.style.width = q * 100 + '%'; text.textContent = 'Preparing the citadel… ' + Math.round(q * 100) + '%'; };
  async function get(url, as) {
    for (let n = 0; ; n++) {
      let had = 0;
      try { const r = await fetch(base + url); if (!r.ok) throw new Error(r.status); const bits = [], from = r.body.getReader();
        for (;;) { const { done, value } = await from.read(); if (done) break; bits.push(value); had += value.length; got += value.length; show(); }
        const b = new Blob(bits, { type: as }); return as === 'application/json' ? JSON.parse(await b.text()) : b; }
      catch (e) { got -= had; if (n >= 4) throw e; await new Promise(q => setTimeout(q, 400 * (n + 1) * (n + 1))); }
    }
  }
  const jobs = [...packs.map(([url]) => async () => { const got = await get(url, 'application/json'); if (url === 'art/sound.json') globalThis.OMW_SOUND = got; else Object.assign(art, got); }), ...files.map(([name]) => async () => { art[name] = URL.createObjectURL(await get('src/painted/' + name + '.webp', 'image/webp')); })];
  async function run() {
    let i = 0; const lane = async () => { while (i < jobs.length) { const n = i++; await jobs[n](); jobs[n] = async () => {}; } };
    try { show(); await Promise.all(Array.from({ length: 5 }, lane)); } catch (e) {
      text.innerHTML = 'The pictures could not be loaded. Check your connection. <button class="btn primary">Try again</button>'; text.querySelector('button').onclick = () => run(); return;
    }
    OMW_START(); await OMW.Art.painted(); OMW.App.init(); box.remove();
  }
  run();
})();
