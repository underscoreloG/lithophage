// Balance bots: node test/bot.mjs <runs> <planet> [metaLevel] [policy]
import fs from 'node:fs';
import { drive } from './drive.mjs';
const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const R0 = +process.env.R || 0; const { createRun, META, WEAPONS, PLANETS, GOALS } = new Function(r('data.js') + r('sim.js') + ';Object.assign(BAL,'+(process.env.BAL||'{}')+');return {createRun,META,WEAPONS,PLANETS,GOALS}')();
if (R0) PLANETS[0].R = R0; if (process.env.HARD) PLANETS[+process.argv[3]].hard = +process.env.HARD;
const [runs = 6, planet = 0, ml = 0, only, core = 'pilgrim', pressure = 0] = process.argv.slice(2).map((v, i) => i === 3 || i === 4 ? v : +v);
const meta = {}; for (const k in META) meta[k] = Math.min(META[k].max, Math.round(ml * META[k].max));
// BUY=nova or BUY=crate with DONE=1: spend on that unlocked shop item. DONE=1: every challenge reward is unlocked. RELIC=id: start with that relic.
const done = process.env.DONE ? GOALS : {}, play = (seed, pol) => { const S = createRun({ seed, planet, meta, core, pressure, done }); if (process.env.RELIC) S.relics[process.env.RELIC] = 1; return drive(S, pol, WEAPONS, process.env.BUY ? { [process.env.BUY]: 1 } : {}); };
for (const pol of only && only !== '-' ? [only] : ['idle', 'dive', 'greedy', 'random']) {
  const zone = [0, 0, 0]; let earned = 0, left = 0, buys = 0, win = 0, T = 0, dep = 0, lum = 0, dr = 0, op = 0; const kill = {}; let ev = 0, d1 = 0, d3 = 0, l5 = 0, last, wt = [], worst = 0;
  for (let s = 1; s <= runs; s++) { const o = play(s * 97, pol), S = o.S; last = o; worst = Math.max(worst, o.worst); if (S.phase === 'won') { win++; wt.push(Math.round(o.bossAt)+'+'+Math.round(S.t-o.bossAt)); } else { zone[Math.min(2, S.depth * 3 | 0)]++; kill[S.phase === 'dead' ? S.killer : 'timeout'] = (kill[S.phase === 'dead' ? S.killer : 'timeout'] || 0) + 1; } T += S.t; earned += S.earned; left += S.cash; buys += Object.values(S.b).reduce((a, b) => a + b, 0); dep += S.best; lum += S.lumen; dr += S.drafts; op += o.open; d1 += o.d1; d3 += o.d3; ev += S.w.filter(w => w.evo).length; l5 += S.w.filter(w => w.lv > 3).length; }
  console.log(pol.padEnd(7), `win ${win}/${runs}`, `time ${(T / runs).toFixed(0)}s`, `wins at ${wt}`, `depth ${(dep / runs).toFixed(2)}`, `lumen ${(lum / runs).toFixed(0)}`, `died top/mid/deep ${zone.join('/')}`, `earned ${Math.round(earned / runs)} left ${Math.round(left / runs)} buys ${(buys / runs).toFixed(1)} ${JSON.stringify(last.S.b)}`, `drafts ${(dr / runs).toFixed(1)}`, `draft1 ${(d1 / runs).toFixed(0)}s draft3 ${(d3 / runs).toFixed(0)}s`, `lv5 ${(l5 / runs).toFixed(1)} evo ${(ev / runs).toFixed(1)}`, `open ${(op / runs).toFixed(1)}`, `eaten ${(last.S.eaten / last.S.total * 100).toFixed(0)}%`, `worst ${worst.toFixed(1)}ms`, JSON.stringify(kill));
  console.log('        per min depth/open/hp:', last.trace.slice(0, 14).join(' '), '|', last.S.w.map(w => w.id + w.lv + (w.evo ? '*' : '')).join(' '), Object.keys(last.S.relics).join(','));
}
