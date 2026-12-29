'use strict';
/* A tiny static server for the game folder: node tools/serve.js [port]. The page fetches its pictures, so it cannot run from file:// */
const http = require('http'), fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..', 'dist');
const TYPE = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp' };
module.exports = (port = 0) => new Promise(done => {
  const s = http.createServer((q, r) => {
    const f = path.join(ROOT, path.normalize(decodeURIComponent(q.url.split('?')[0])).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(ROOT + path.sep) || !TYPE[path.extname(f)] || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] }); fs.createReadStream(f).pipe(r);
  }).listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
});
if (require.main === module) module.exports(+process.argv[2] || 8080).then(s => console.log(s.url));
