// Expedition bots: node test/expedition.mjs <runs> <start planet> [metaLevel] [second planet] [third planet]. Planets left out are random. SEEK=4 digs up every relic first, like a player who explores.
import fs from 'node:fs';
const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const { createRun, META, WEAPONS, PLANETS, EXP, GIFTS, GOALS, goalMet, expStop } = new Function(r('data.js') + r('sim.js') + ';Object.assign(BAL,' + (process.env.BAL || '{}') + ');Object.assign(EXP,' + (process.env.EXP || '{}') + ');return {createRun,META,WEAPONS,PLANETS,EXP,GIFTS,GOALS,goalMet,expStop}')();
const { drive } = await import('./drive.mjs');
const [runs = 8, start = 0, ml = 0, p2 = -1, p3 = -1] = process.argv.slice(2).map(Number), meta = {}; for (const k in META) meta[k] = Math.min(META[k].max, Math.round(ml * META[k].max));
const at = [0, 1, 2].map(() => ({ n: 0, win: 0, t: 0, lv: 0, evo: 0, xp: 0, cash: 0, cards: 0, draws: 0, dry: 0, boosts: 0, first: [], pl: {} })); let total = 0, lum = 0, bloom = 0; const kill = {}, full = [];
for (let s = 1; s <= runs; s++) {
  let carry = null, planet = start, seen = [], m = mul(s * 31), T = 0, S, dry = 0;
  for (let k = 0; k < EXP.stops; k++) {
    S = createRun({ seed: s * 97 + k * 7919, planet, meta, done: process.env.DONE ? GOALS : {}, core: 'pilgrim', carry, gift: k ? Object.keys(GIFTS)[m() * 3 | 0] : null, ...expStop(start, k) });
    const lv0 = S.drafts; seen.push(planet); const od = S.openDraft; S.openDraft = () => { od(); at[k].draws++; if (S.draft.cards[0].kind === 'heal') { at[k].dry++; if (!dry) { dry = 1; at[k].first.push(Math.round(S.t)); } } }; drive(S, 'greedy', WEAPONS, { ...(process.env.BUY ? { [process.env.BUY]: 1 } : {}), ...(process.env.SEEK ? { seek: 'relic', max: +process.env.SEEK } : {}) }); at[k].boosts += ['ammo', 'drill', 'armor'].reduce((n, b) => n + (S.b[b] || 0), 0); const a = at[k], q = a.pl[planet] = a.pl[planet] || [0, 0]; a.n++; q[1]++; a.t += S.t; a.lv += S.drafts - lv0; a.evo += S.w.filter(w => w.evo).length; a.cards += S.w.reduce((n, w) => n + w.lv + w.evo, 0) + Object.values(S.m).reduce((x, y) => x + y, 0); T += S.t;
    if (S.phase !== 'won') { kill[S.phase === 'dead' ? S.killer : 'timeout'] = (kill[S.killer] || 0) + 1; break; }
    a.win++; q[0]++; a.xp += S.xp / S.draftCost; a.cash += S.cash / S.draftCost; carry = JSON.parse(JSON.stringify(S.carry())); if (k === EXP.stops - 1) { full.push(T); if (goalMet(GOALS.bloom, S)) bloom++; }
    const left = PLANETS.map((_, i) => i).filter(i => !seen.includes(i)), want = k ? p3 : p2; planet = left.includes(want) ? want : left[m() * left.length | 0];
  }
  total += T; lum += S.lumen;
}
function mul(a) { return () => { a = Math.imul(a ^ a >>> 15, 2246822519) + 0x6D2B79F5 | 0; return ((a ^ a >>> 13) >>> 0) / 4294967296; }; }
console.log(`start ${start} meta ${ml} | expeditions won ${full.length}/${runs} | average ${(total / runs / 60).toFixed(1)} min, full ones ${full.length ? (full.reduce((a, b) => a + b) / full.length / 60).toFixed(1) : '-'} min | with ${GOALS.bloom.of}+ evolutions ${bloom} | lumen ${(lum / runs).toFixed(0)} | ${JSON.stringify(kill)}`);
at.forEach((a, k) => a.n && console.log(`  stop ${k + 1}: win ${a.win}/${a.n}  ${(a.t / a.n / 60).toFixed(1)} min  +${(a.lv / a.n).toFixed(1)} levels  ${(a.cards / a.n).toFixed(0)}/${40 + 10 * (expStop(0, k).slots || 0)} cards  repair-only ${a.dry}/${a.draws} levels, ran out in ${a.first.length} runs  lasting boosts ${(a.boosts / a.n).toFixed(0)}/${15 + 3 * EXP.boost * k}  evo ${(a.evo / a.n).toFixed(1)}  leaves with xp ${(a.xp / (a.win || 1)).toFixed(1)} and cash ${(a.cash / (a.win || 1)).toFixed(1)} levels' worth  by planet ${JSON.stringify(a.pl)}`));
