// Energy each weapon puts into rock and foes per second, standing still mid-planet: sh test/weapons.sh (parallel) or node test/weapons.mjs [id]
import fs from 'node:fs';
const r = f => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const { createRun, WEAPONS, FOES } = new Function(r('data.js') + r('sim.js') + ';return {createRun,WEAPONS,FOES}')();
const row = (id, lv, evo) => { let cells = 0, open = 0, kills = 0, n = 6; for (let s = 1; s <= n; s++) { const S = createRun({ planet: 0, seed: s, demo: true, at: 170 }); S.draftCost = Infinity; S.w = [{ id, lv, evo, t: .3, a: 0 }]; for (let i = 0; i < 2700; i++) { S.fx.length = 0; if (i % 150 === 0) for (let k = 0; k < 5; k++) S.spawn('mite', S.p.x + Math.cos(k + i) * 20, S.p.y + Math.sin(k + i) * 20); S.step(1 / 60, { aim: i / 60 * .9 }); } cells += S.eaten; open += S.open; kills += S.kills; } return `${(cells / n / 45).toFixed(1).padStart(6)} cells/s ${(open / n).toFixed(1).padStart(5)} open ${(kills / n).toFixed(0).padStart(4)} kills`; };
for (const id of process.argv[2] ? [process.argv[2]] : Object.keys(WEAPONS)) console.log(id.padEnd(8), 'lv1', row(id, 1), '| lv4', row(id, 4), '| evo', row(id, 4, true));
