'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
module.exports = () => { const ctx = vm.createContext({ console, Math, JSON }); for (const f of ['content.js', 'sim.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f }); return ctx.VR; };
