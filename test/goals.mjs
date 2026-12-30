// Can each challenge be done, and how hard is it? node test/goals.mjs <runs> <goal> <planet> <metaLevel> [pressure]. sh test/goals.sh runs them all.
import fs from 'node:fs';
import { drive } from './drive.mjs';
const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const { createRun, META, WEAPONS, PLANETS, GOALS, goalMet } = new Function(r('data.js') + r('sim.js') + ';return {createRun,META,WEAPONS,PLANETS,GOALS,goalMet}')();
const [runs, id, planet, ml, pressure = 0] = process.argv.slice(2).map((v, i) => i === 1 ? v : +v), meta = {}; for (const k in META) meta[k] = Math.min(META[k].max, Math.round(ml * META[k].max));
const LIMIT = { solo: { solo: 1 }, bare: { bare: 1 }, quiet: { quiet: 1 }, thrift: { thrift: 1 }, graves: { seek: 'relic', max: 4 }, nests: { seek: 'nest', max: 6 }, burn: { cold: 1 } };
let win = 0, met = 0, plain = 0; const seen = [], sv = { ships: {} };
for (let s = 1; s <= runs; s++) {
  const go = o => { const S = createRun({ seed: s * 97, planet, meta, pressure }); drive(S, id === 'fast' ? 'dive' : 'greedy', WEAPONS, o); return S; }, S = go(LIMIT[id]), ok = S.phase === 'won' && goalMet(GOALS[id], S, sv);
  if (S.phase === 'won') { win++; seen.push(GOALS[id].of ? GOALS[id].n(S, sv) : { fast: Math.round(S.heartT), close: Math.round(S.p.hp / S.p.max * 100), clean: S.hits, burn: S.burns }[id] ?? ''); } if (ok) met++;
  if (LIMIT[id]) { const Q = go({}); if (Q.phase === 'won' && goalMet(GOALS[id], Q, sv)) plain++; }
}
console.log(`${id.padEnd(7)} ${PLANETS[planet].name.padEnd(9)} workshop ${ml} pressure ${pressure} | done ${met}/${runs}, wins ${win}/${runs}${LIMIT[id] ? `, by accident ${plain}/${runs}` : ''} | ${seen.sort((a, b) => a - b).join(' ')}`);
