// The pocket rule: regrown rock may never appear closer to the ship than BAL.room, and the ship can always move.
import fs from 'node:fs';
const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const { createRun, BAL } = new Function(r('data.js') + r('sim.js') + ';return {createRun,BAL}')();
let grown = 0, closest = 99, beats = 0, stuck = 0, bad = 0;
for (let planet = 0; planet < 5; planet++) for (let seed = 1; seed <= 8; seed++) {
  const S = createRun({ seed: seed * 31, planet, pressure: seed % 3, meta: {} }), p = S.p; S.draftCost = Infinity; if (process.env.RELIC) S.relics[process.env.RELIC] = 1; let prev = S.T.slice(), n = 0;
  while (S.t < 90) {
    p.hp = p.max; const a = Math.atan2(S.C - p.y, S.C - p.x) + Math.sin(S.t * .4), go = S.beat.n % 2 === 0; if (S.relicPick) S.pickRelic(0);
    const x0 = p.x, y0 = p.y; S.fx.length = 0; S.step(1 / 60, go ? { mx: Math.cos(a), my: Math.sin(a), aim: a } : { aim: S.t * 3 }); for (const e of S.fx) if (e[0] === 'beat') beats++;
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++) { const gx = (p.x | 0) + x, gy = (p.y | 0) + y, i = gy * S.N + gx; if (S.T[i] === 10 && !prev[i]) { grown++; const d = Math.hypot(gx + .5 - x0, gy + .5 - y0); closest = Math.min(closest, d); if (d < BAL.room - .2) bad++; } prev[i] = S.T[i]; }
    if (n++ % 30 === 0) prev.set(S.T);
  }
  // after all that, weapons off: drive 8 ways for a second. The ship must get somewhere.
  const x = p.x, y = p.y; let best = 0; S.w.length = 0; for (let k = 0; k < 8; k++) { p.x = x; p.y = y; for (let i = 0; i < 60; i++) { p.hp = p.max; S.step(1 / 60, { mx: Math.cos(k * .785), my: Math.sin(k * .785), aim: 0 }); } best = Math.max(best, Math.hypot(p.x - x, p.y - y)); } if (best < 1.5) stuck++;
}
console.log(`beats ${beats}, rock regrown near the ship ${grown} cells, closest ${closest.toFixed(2)} (limit ${BAL.room}, ship ${BAL.coreR}), violations ${bad}, stuck ships ${stuck}/40`);
if (bad || stuck) process.exit(1);
