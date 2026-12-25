'use strict';
/* How a map really plays: node tools/metrics.js <map> <seed> [strategies] [diff]
   first: seconds until the first hit; idle: share of the wave with no enemy in any tower's reach; died: where enemies fall (0 rift, 1 gate);
   top: share of all tower damage by the strongest type; built: towers after waves 10 and 20 */
const { OMW, STRATEGIES, play } = require('./bot');
const [map = 'citadel', seed = 1, names, diff = 'normal'] = process.argv.slice(2), { Sim, MAP } = OMW;
const med = a => (a.sort((x, y) => x - y), a.length ? a[a.length >> 1] : 0);
for (const name of names ? names.split(',') : Object.keys(STRATEGIES).slice(0, 10)) {
  const first = [], early = [], late = [], died = [], plots = new Set(), share = {}, step = Sim.prototype.step; let w, hit, idle, n;
  Sim.prototype.step = function (dt) {
    if (this !== w) { w = this; hit = 0; idle = n = 0; this._end = () => { first.push(hit || this.time); (this.wave < 8 ? early : late).push(idle / n); }; }
    const fx = this.enemies.filter(e => !e.dead).map(e => [e, e.d]); step.call(this, dt); n++;
    if (!hit && Object.keys(this.stats.dmgByTower).length) hit = this.time;
    if (n % 6 === 0) { const on = this.run.towers.some(t => { const s = this.stats4(t); return s.damage && this.enemies.some(e => !e.dead && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= s.range ** 2); }); if (!on) idle += 6; }
    for (const [e, d] of fx) if (e.dead && e.hp <= 0) died.push(Math.max(0, d) / MAP.length);
    if (!this.active && this._end) { this._end(); this._end = null; for (const r of Object.values(this.stats.dmgByTower)) share[r.type] = (share[r.type] || 0) + r.dmg / Object.values(this.stats.dmgByTower).reduce((a, b) => a + b.dmg, 0); for (const t of this.run.towers) plots.add(t.x + ',' + t.y); }
  };
  const r = play(name, seed * 7919, { map, diff }); Sim.prototype.step = step;
  const all = Object.values(share).reduce((a, b) => a + b, 0), top = Object.entries(share).sort((a, b) => b[1] - a[1])[0], pc = v => Math.round(v * 100) + '%', at = i => (r.log[i] || r.log[r.log.length - 1]).towers;
  console.log(name.padEnd(12), (r.win ? 'WIN ' : 'lost') + String(r.wave).padStart(3), 'hp', String(Math.max(0, r.run.hp)).padStart(2), 'leaks', String(r.log.reduce((a, l) => a + l.leaks, 0)).padStart(3), 'first', med(first).toFixed(1).padStart(4) + 's', 'idle', pc(med(early)), pc(med(late)), 'died', med(died).toFixed(2), 'top', top[0], pc(top[1] / all), 'built', at(9), at(19), 'spots', plots.size);
}
