'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILES = ['relief.js', 'core.js', 'towers.js', 'mutations.js', 'content.js', 'perks.js', 'sim.js', 'hero.js', 'items.js', 'run.js'];
module.exports = function load() {
  const ctx = vm.createContext({ console, Math, JSON });
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8'), ctx, { filename: f });
  return ctx.OMW;
};
