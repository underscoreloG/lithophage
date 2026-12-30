// ---------- SIM: rules only, no DOM, seeded ----------
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const CARRY = ['m', 'relics', 'b', 'cash', 'xp', 'draftCost', 'drafts', 'rerolls', 'revived', 'shield', 'over', 'earned', 'spent', 'eaten', 'kills', 'stat', 'lumen', 'before'];
function createRun(opt) {
  const P = PLANETS[opt.planet || 0], pIdx = opt.planet || 0, pressure = opt.pressure || 0, meta = opt.meta || {}, was = opt.carry;
  const hard = opt.hard || P.hard, foe = opt.foe || hard, tier = opt.tier ?? pIdx; // an expedition sets these per stop, whatever the planet
  const core = CORES[opt.core || 'pilgrim'], tr = core.tr, rnd = mulberry(opt.seed || 1);
  const R = P.R, N = 2 * (R + 26), C = N / 2, HR = 7, CH = 21; // heart radius, chamber radius
  const T = new Uint8Array(N * N), O = new Uint8Array(N * N), H = new Float32Array(N * N), HM = new Float32Array(N * N), F = new Uint8Array(N * N);
  const hardMul = BAL.rock * hard * (1 + .18 * pressure);
  const S = {
    P, pIdx, pressure, N, C, R, T, O, H, HM, F, core: opt.core || 'pilgrim', t: 0, phase: 'dig', cash: 0, xp: 0, b: {}, shield: 0, over: 0, earned: 0, spent: 0, lumen: 0, eaten: 0, total: 0, kills: 0, best: 0, pulses: 0, hits: 0, burns: 0, gasKills: 0, nests: 0, heartT: 0, streak: 0,
    p: { x: 0, y: 0, hp: 0, max: 0, aim: 0, inv: 0, still: 0, moving: false, vx: 0, vy: 0 },
    w: [], m: {}, relics: {}, foes: [], shots: [], orbs: [], bombs: [], pools: [], blasts: [], pois: [], fx: [],
    pulse: 0, beat: { t: 0, ago: 99, every: BAL.beat0, n: 0, surge: 0 }, draftCost: BAL.draft0, drafts: 0, free: meta.head || 0, rerolls: (meta.reroll || 0) * 2,
    draft: null, relicPick: null, stat: {}, open: 20, depth: 0, revived: false, heart: null, collapse: 0, before: 0, choices: meta.choice ? 4 : 3, bossOn: false, killer: '',
  };
  if (was) { for (const k of CARRY) S[k] = structuredClone(was[k]); S.w = was.w.map(w => ({ id: w.id, lv: w.lv, evo: w.evo, t: .3, a: 0 })); S.free = 0; }
  const p = S.p, fx = (...a) => { if (S.fx.length < 1500) S.fx.push(a); };
  const locked = new Set(Object.keys(GOALS).filter(g => !(opt.done || {})[g]).map(g => GOALS[g].gives)); // relics and shop items whose challenge is not done yet
  const has = id => S.relics[id], mod = id => S.m[id] || 0, boost = id => S.b[id] || 0;

  // ---- world ----
  const perm = new Float32Array(4096); for (let i = 0; i < 4096; i++) perm[i] = rnd();
  const vn = (x, y, o) => { const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), h = (i, j) => perm[(i * 73 + j * 179 + o * 401 + ((i * j) & 7) * 13) & 4095]; return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  const fbm = (x, y, o) => vn(x, y, o) * .6 + vn(x * 2.1, y * 2.1, o + 3) * .28 + vn(x * 4.3, y * 4.3, o + 7) * .12;
  const depthAt = i => { const x = i % N - C, y = (i / N | 0) - C; return clamp(1 - Math.sqrt(x * x + y * y) / R, 0, 1); };
  const hpFor = (t, d) => MAT[t].hp * hardMul * (1 + BAL.depthHp * d * d * .6 + BAL.depthHp * d * .4);
  const valMul = d => (1 + BAL.depthVal * d) * Math.pow(hard, .8) * (1 + .25 * pressure);
  const put = (i, t) => { T[i] = t; H[i] = HM[i] = hpFor(t, depthAt(i)); };
  const idx = (x, y) => (y | 0) * N + (x | 0);
  const inside = (x, y) => x > 1 && y > 1 && x < N - 2 && y < N - 2;

  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = x - C, dy = y - C, r = Math.hypot(dx, dy), i = y * N + x, a = Math.atan2(dy, dx);
    const edge = R - 5 + 8 * fbm(6 + Math.cos(a) * 5, 6 + Math.sin(a) * 5, 1);
    if (r > edge) continue;
    const d = clamp(1 - r / R, 0, 1);
    if (r < CH) { O[i] = r > CH - 8 ? 1 : 0; continue; }
    if (r < CH + 5) { O[i] = 1; put(i, M.SHELL); S.total++; continue; }
    const n = fbm(x / 17, y / 17, 2), c = fbm(x / 13, y / 13, 9);
    if (c > P.mix.caves && r < R - 14) continue; // natural caves never heal
    let t = n > .73 - d * .30 ? M.HARD : n > .53 - d * .28 ? M.ROCK : M.SOIL;
    if (P.mix.ice) { const q = fbm(x / 15, y / 15, 14); if (q > P.mix.ice + (pIdx === 1 ? -.1 : .25)) t = M.ICE; }
    if (P.mix.magma) { const q = fbm(x / 11, y / 11, 17); if (q > P.mix.magma) t = M.MAGMA; }
    O[i] = 1; put(i, t); S.total++;
  }
  const spot = (r0, r1) => { const a = rnd() * TAU, r = Math.sqrt(r0 * r0 + rnd() * (r1 * r1 - r0 * r0)); return [C + Math.cos(a) * r, C + Math.sin(a) * r]; };
  const vein = (t, x, y, n, w) => { let a = rnd() * TAU, c = 0; for (let k = 0; k < n; k++) { for (let j = -w; j <= w; j++) for (let i = -w; i <= w; i++) if (i * i + j * j <= w * w + .5 && rnd() < .86) { const q = idx(x + i, y + j); if (inside(x, y) && T[q] && T[q] !== M.SHELL) { put(q, t); c++; } } a += (rnd() - .5) * 1.1; x += Math.cos(a) * 1.4; y += Math.sin(a) * 1.4; } return c; };
  const poi = (kind, x, y) => S.pois.push({ kind, x, y, on: true });
  const scale = (R * R) / (240 * 240), rep = (n, f) => { for (let k = 0; k < Math.round(n * (n === P.mix.nest || n === P.mix.lumen ? 1 : scale)); k++) f(k); };
  rep(P.mix.gold, () => { const [x, y] = spot(40, R - 6); vein(M.GOLD, x, y, 7 + rnd() * 12, 1); });
  rep(P.mix.gem, () => { const [x, y] = spot(34, R * .72); vein(M.GEM, x, y, 4 + rnd() * 5, 1); });
  rep(P.mix.gas, () => { const [x, y] = spot(36, R - 10); vein(M.GAS, x, y, 3 + rnd() * 5, 2); });
  rep(P.mix.sap, () => { const [x, y] = spot(36, R - 10); vein(M.SAP, x, y, 3 + rnd() * 3, 1); });
  rep(P.mix.lumen, k => { const [x, y] = spot(34 + (R - 60) * (k / P.mix.lumen) * .8, 50 + (R - 62) * ((k + 1) / P.mix.lumen)); vein(M.LUMEN, x, y, 4 + rnd() * 4, 1); poi('lumen', x, y); });
  rep(P.mix.nest, () => { const [x, y] = spot(45, R - 25); vein(M.NEST, x, y, 3, 2); poi('nest', x, y); });
  const relicN = 4, ra = rnd() * TAU;
  for (let k = 0; k < relicN; k++) { const a = ra + k * TAU / relicN + (rnd() - .5), r = R * (.38 + .4 * ((k * 2 + 1) % 4) / 3), x = C + Math.cos(a) * r | 0, y = C + Math.sin(a) * r | 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = idx(x + i, y + j), rr = i * i + j * j; if (rr < 3) { T[q] = 0; O[q] = 0; } else if (rr < 18) { O[q] = 1; put(q, M.CASE); } } poi('relic', x + .5, y + .5); }

  const sa = opt.angle ?? rnd() * TAU; const sr = opt.at || R - 9; p.x = C + Math.cos(sa) * sr; p.y = C + Math.sin(sa) * sr; p.aim = sa + Math.PI;
  for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) if (i * i + j * j < 82) T[idx(p.x + i, p.y + j)] = 0;
  const heart = S.heart = { k: 'heart', x: C, y: C, r: HR, hp: 0, max: 0, sp: 0, dmg: 20, t: 0, a: 0, atk: 0, flash: 0, hit: 0 };
  heart.hp = heart.max = BAL.heartHp * Math.pow(hard, 1.15) * (1 + .3 * pressure);

  // ---- stats ----
  const recalcHull = () => { const full = (BAL.hull + (meta.hull || 0) * 12 + (tr.hp || 0) + mod('plating') * 20) * (has('glass') ? .5 : 1), k = p.max ? p.hp / p.max : 1; if (full > p.max && p.max) p.hp += full - p.max; else p.hp = full * k; p.max = full; };
  recalcHull(); if (was) p.hp = p.max * Math.max(.5, was.hp);
  let dmgMul = 1, rate = 1, area = 1, reach = 1, crit = 0, cashMul = 1;
  const stats = () => {
    dmgMul = (1 + mod('caliber') * .15) * (1 + (meta.drill || 0) * .08) * (has('glass') ? 1.7 : 1) * (has('motion') && p.moving ? 1.35 : 1) * (1 + boost('ammo') * .08) * (has('metronome') && S.beat.ago < 5 ? 1.6 : 1) * (has('hunter') ? 1 + Math.min(.6, S.streak * .03) : 1);
    if (has('claustro')) dmgMul *= 1 + .9 * clamp(1 - (S.open - 5) / 16, 0, 1);
    if (has('agora')) dmgMul *= 1 + .7 * clamp((S.open - 9) / 18, 0, 1);
    rate = (1 + mod('overclock') * .11) * (tr.rate || 1) * (has('rooted') && p.still > 1 ? 1.6 : 1) * (S.over > 0 ? 1.6 : 1) * (has('cornered') ? 1 + .9 * (1 - p.hp / p.max) : 1);
    area = 1 + mod('bore') * .12 + (tr.area || 0); reach = 1 + mod('reach') * .14 + (tr.reach || 0); crit = mod('fault') * .08;
    cashMul = (1 + mod('prospector') * .14) * (1 + (meta.greed || 0) * .07) * (tr.cash || 1);
  };
  const roll = d => d * dmgMul * (crit && rnd() < crit ? 3 : 1);

  // ---- cash (shop) and XP (levels): same source, but cash bonuses never speed up levels ----
  const acc = {};
  const earn = (v, x, y, src, xp = v) => { S.xp += xp; v *= cashMul; S.cash += v; S.earned += v; S.stat[src] = (S.stat[src] || 0) + v; const a = acc[src] || (acc[src] = { v: 0, x, y, t: .35 }); a.v += v; a.x = x; a.y = y; };

  // ---- rock ----
  const boom = (x, y, r, d, src, delay = 0) => { if (S.blasts.length < 160) S.blasts.push({ x, y, r, d, src, t: delay }); };
  function breakCell(i, src) {
    const t = T[i], x = i % N + .5, y = (i / N | 0) + .5, d = depthAt(i); T[i] = 0; S.eaten++;
    fx('dust', x, y, t);
    const v = MAT[t].val * valMul(d) * (src === 'pulse' ? .15 : 1); earn(v * (t === M.SCAR && has('scarpay') ? 6 : 1), x, y, src, v); // Pulse is for survival, not income
    if (t === M.LUMEN) { S.lumen++; fx('lumen', x, y); }
    else if (t === M.SAP) { if (p.hp < p.max) p.hp = Math.min(p.max, p.hp + .7); fx('sap', x, y); }
    else if (t === M.GAS) { if (rnd() < .3) boom(x, y, 4.6 * (has('gasmask') ? 1.6 : 1), 9 * hardMul * (1 + 5 * d), 'gas', .05 + rnd() * .12); }
    else if (t === M.ICE) { for (const q of [i - 1, i + 1, i - N, i + N]) if (T[q] === M.ICE && rnd() < .42) { H[q] = 0; S.blasts.push({ q, t: .03 + rnd() * .05, src }); } }
    else if (t === M.MAGMA) { if (rnd() < .14 && S.pools.length < 70) S.pools.push({ x, y, t: 2.6 }); }
    if (has('oreeater') && (t === M.GOLD || t === M.GEM)) p.hp = Math.min(p.max, p.hp + (t === M.GEM ? 1 : .5));
    if (has('ember') && S.pools.length < 70 && rnd() < .03) S.pools.push({ x, y, t: 2.6 });
    if (has('fuse') && src !== 'fuse' && rnd() < .015) boom(x, y, 4, 8 * dmgMul * hardMul, 'fuse', .08);
  }
  function hitCell(i, d, src) { const h = H[i]; F[i] = 255; if (d < h && !(has('fracture') && h - d < HM[i] * .25)) { H[i] = h - d; return d; } breakCell(i, src); return Math.min(d, h); }
  function dig(x, y, r, d, src, fall) {
    const x0 = Math.max(1, x - r | 0), x1 = Math.min(N - 2, x + r | 0), y0 = Math.max(1, y - r | 0), y1 = Math.min(N - 2, y + r | 0), rr = r * r;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const q = j * N + i; if (!T[q]) continue; const dx = i + .5 - x, dy = j + .5 - y, s = dx * dx + dy * dy; if (s <= rr) hitCell(q, fall ? d * (1.25 - .7 * s / rr) : d, src); }
  }
  const foeDmg = (e, d) => { e.hp -= d; e.flash = 1; if (has('fracture') && e.k !== 'heart' && e.hp < e.max * .25) e.hp = 0; };
  function blast(x, y, r, d, src) { dig(x, y, r, d, src, true); for (const e of S.foes) if (Math.hypot(e.x - x, e.y - y) < r + e.r) { const live = e.hp > 0; foeDmg(e, d); if (src === 'gas' && live && e.hp <= 0) S.gasKills++; } }
  const solid = (x, y) => inside(x, y) ? T[idx(x, y)] : 0;
  // Walk a ray and spend energy on everything it meets. Returns distance reached.
  function ray(x, y, a, len, e, src, w = 0) {
    const cx = Math.cos(a), cy = Math.sin(a); let s = 0;
    for (; s < len && e > 0; s += .7) { const px = x + cx * s, py = y + cy * s; if (!inside(px, py)) break; for (let k = -w; k <= w; k++) { const q = idx(px - cy * k, py + cx * k); if (T[q]) e -= hitCell(q, e, src); } }
    return s;
  }
  const lineFoes = (x, y, a, len, w, d) => { const cx = Math.cos(a), cy = Math.sin(a); for (const e of S.foes) { const dx = e.x - x, dy = e.y - y, s = dx * cx + dy * cy; if (s > 0 && s < len + e.r && Math.abs(dx * cy - dy * cx) < e.r + w) foeDmg(e, d); } };
  const wallDist = (a, max) => { const cx = Math.cos(a), cy = Math.sin(a); for (let s = 2; s < max; s++) if (solid(p.x + cx * s, p.y + cy * s)) return s; return max; };
  const nearFoe = (x, y, r) => { let b = null, bd = r; for (const e of S.foes) { const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d < bd) { bd = d; b = e; } } return b; };
  const oreNear = (x, y, r, tries) => { for (let k = 0; k < tries; k++) { const a = rnd() * TAU, s = Math.sqrt(rnd()) * r, i = x + Math.cos(a) * s, j = y + Math.sin(a) * s; if (!inside(i, j)) continue; const t = T[idx(i, j)]; if (t >= 4 && t <= 7 || t >= 12) return { x: i, y: j }; } return null; };
  const shoot = (x, y, a, v, e, life, src, o) => { if (S.shots.length < 700) S.shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, e: roll(e), life, src, w: 0, boom: 0, ...o }); };

  // ---- weapons ----
  const FIRE = {
    cannon(w, dt, k) { w.t -= dt * rate; if (w.t > 0) return; w.t += .46; const n = 4 + w.lv, cones = w.evo ? [0, TAU / 3, -TAU / 3] : [0]; for (const c of cones) for (let i = 0; i < n; i++) shoot(p.x, p.y, p.aim + c + (i / (n - 1) - .5) * .52 + (rnd() - .5) * .05, 58 + rnd() * 8, 15 * k, .62 * reach, 'cannon', { kind: 1, boom: w.evo ? 1.9 * area : 0 }); fx('fire', 'cannon', p.aim); },
    spiral(w, dt, k) { w.a = (w.a || 0) + dt * 1.5; w.t -= dt * rate; while (w.t <= 0) { w.t += .085; const n = w.evo ? 6 : 3; for (let i = 0; i < n; i++) { const s = w.evo && i % 2 ? -1 : 1; shoot(p.x, p.y, s * w.a + i * TAU / n, 40, 11 * k, .95 * reach, 'spiral', { kind: 2 }); } } },
    bomb(w, dt, k) { w.t -= dt * rate; if (w.t > 0) return; w.t += 2.9; const n = 1 + (w.lv > 1) + (w.lv > 3); for (let b = 0; b < n; b++) { let best = null, bs = -1; for (let c = 0; c < 9; c++) { const a = rnd() * TAU, s = wallDist(a, 34 * reach) + 2, x = p.x + Math.cos(a) * s, y = p.y + Math.sin(a) * s; let v = s < 34 ? 3 : 0; if (oreNear(x, y, 6, 6)) v += 5; if (nearFoe(x, y, 6)) v += 6; v += rnd() * 2; if (v > bs) { bs = v; best = { x, y }; } } S.bombs.push({ sx: p.x, sy: p.y, x: best.x, y: best.y, t: 0, T: .55, r: 7.2 * area, d: 11 * k, evo: w.evo }); } fx('fire', 'bomb'); },
    bolt(w, dt, k) { w.t -= dt * rate; if (w.t > 0) return; w.t += 2.1; const n = w.evo ? 3 : 1; let a0 = rnd() * TAU; const e = nearFoe(p.x, p.y, 26), o = oreNear(p.x, p.y, 28 * reach, 60); if (o) a0 = Math.atan2(o.y - p.y, o.x - p.x); else if (e) a0 = Math.atan2(e.y - p.y, e.x - p.x); const seg = [], seen = new Set(); for (let i = 0; i < n; i++) branch(w, p.x, p.y, a0 + i * TAU / n, 38 * reach, k, seg, seen, 0); fx('bolt', seg, w.evo); },
    saw(w, dt, k) { w.a = (w.a || 0) + dt * 2.7 * (1 + (rate - 1) * .6); const n = w.evo ? 8 : 2 + (w.lv > 1) + (w.lv > 3), rr = (w.evo ? 10 + 5.5 * Math.sin(S.t * 1.7) : 6.5 + w.lv * .7) * (1 + (reach - 1) * .6); w.r = rr; w.n = n; w.s = 1.7 * area; for (let i = 0; i < n; i++) { const a = w.a + i * TAU / n, x = p.x + Math.cos(a) * rr, y = p.y + Math.sin(a) * rr; dig(x, y, w.s, 105 * k * dt * dmgMul, 'saw'); for (const e of S.foes) if (Math.hypot(e.x - x, e.y - y) < e.r + w.s) foeDmg(e, 46 * k * dt * dmgMul); } },
    rail(w, dt, k) { w.t -= dt * rate; if (w.t > 0) return; w.t += 2.4; const L = 62 * reach; for (const a of w.evo ? [p.aim, p.aim + Math.PI] : [p.aim]) { const d = roll(620 * k), s = ray(p.x, p.y, a, L, d, 'rail', w.lv > 2 || w.evo ? 1 : 0); lineFoes(p.x, p.y, a, s, 1.2, d * .2); fx('rail', p.x, p.y, a, s); if (w.evo) for (let q = 8; q < s; q += 6) boom(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, 3 * area, 12 * k * dmgMul, 'rail', .1 + q * .004); } },
    swarm(w, dt, k) { w.t -= dt * rate; if (w.t > 0) return; w.t += 2.3; const n = 2 + w.lv; for (let i = 0; i < n; i++) shoot(p.x, p.y, p.aim + Math.PI + (i / n - .5) * 3, 24, 105 * k, 2.4 * reach, 'swarm', { kind: 3, seek: 1, boom: 2.9 * area, split: w.evo ? 3 : 0 }); fx('fire', 'swarm'); },
    beam(w, dt, k) { w.a = (w.a || 0) + dt * .95; w.len = []; const n = w.evo ? 2 : 1, d = 420 * k * dt * rate * dmgMul; for (let i = 0; i < n; i++) { const a = w.a + i * Math.PI, s = ray(p.x, p.y, a, (24 + w.lv * 2) * reach, d, 'beam', 1); w.len.push(s); lineFoes(p.x, p.y, a, s, .9, d * .3); if (w.evo && rnd() < dt * 7) S.pools.length < 90 && S.pools.push({ x: p.x + Math.cos(a) * s, y: p.y + Math.sin(a) * s, t: 2.2, mine: 1, k }); } },
  };
  function branch(w, x, y, a, len, k, seg, seen, lvl) {
    let e = 230 * k * dmgMul; const pts = [x, y];
    for (let s = 0; s < len && e > 0; s += 1.6) {
      a += (rnd() - .5) * .95; x += Math.cos(a) * 1.6; y += Math.sin(a) * 1.6; if (!inside(x, y)) break; pts.push(x, y);
      const q = idx(x, y), t = T[q]; if (t) { if (CONDUCTS[t]) flood(q, t, 12 + 7 * w.lv, roll(15 * k), seen); if (T[q]) e -= hitCell(q, e, 'bolt'); for (const z of [q + 1, q + N]) if (T[z] && !seen.has(z)) hitCell(z, 22 * k * dmgMul, 'bolt'); }
      for (const f of S.foes) if (!seen.has(f) && Math.hypot(f.x - x, f.y - y) < f.r + 2.4) { seen.add(f); foeDmg(f, roll(17 * k)); }
      if (lvl < 2 && rnd() < .13) { branch(w, x, y, a + (rnd() < .5 ? .8 : -.8), len * .45, k * .7, seg, seen, lvl + 1); if (w.evo) boom(x, y, 2.6 * area, 5 * k * dmgMul, 'bolt', .05); }
    }
    seg.push(pts);
  }
  function flood(q, t, n, d, seen) { const st = [q]; while (st.length && n > 0) { const c = st.pop(); if (seen.has(c) || T[c] !== t) continue; seen.add(c); n--; const cx = c % N + .5, cy = (c / N | 0) + .5; fx('arc', cx, cy); hitCell(c, d, 'bolt'); st.push(c + 1, c - 1, c + N, c - N, c + N + 1, c - N - 1); } }

  // ---- healing rock ----
  // the pocket around the ship always stays open: a wobbly circle, never smaller than BAL.room
  const tooClose = (x, y) => { const dx = x + .5 - p.x, dy = y + .5 - p.y, d = dx * dx + dy * dy; return d < 100 && Math.sqrt(d) < BAL.room * (has('breath') ? 1.5 : 1) + .7 * (1 + Math.sin(Math.atan2(dy, dx) * 5 + S.beat.n * 2)); };
  function regrow(cellRate, dt, rad, need) {
    const n = 4 * rad * rad * cellRate * dt, scarK = has('scarpay') ? .6 : 1; let c = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
    while (c-- > 0) { const x = p.x + (rnd() * 2 - 1) * rad | 0, y = p.y + (rnd() * 2 - 1) * rad | 0; if (!inside(x, y)) continue; const i = y * N + x; if (T[i] || !O[i] || tooClose(x, y)) continue; if ((T[i - 1] > 0) + (T[i + 1] > 0) + (T[i - N] > 0) + (T[i + N] > 0) >= need) { put(i, M.SCAR); H[i] *= scarK; HM[i] = H[i]; F[i] = 120; } }
  }

  // ---- antibodies ----
  const threat = () => 1 + BAL.threatDepth * S.depth + BAL.threatTime * S.t;
  const foeMul = () => (1 + BAL.foeHp * threat()) * Math.pow(foe, .9) * (1 + .22 * pressure);
  function spawn(k, x, y) { if (S.foes.length >= BAL.foeCap) return; const f = FOES[k], hp = f.hp * foeMul(); S.foes.push({ k, x, y, r: f.r, hp, max: hp, sp: f.sp * (.9 + rnd() * .25), dmg: f.dmg * BAL.foeDmg * (1 + .22 * tier + .1 * pressure), t: 1 + rnd() * 2, a: rnd() * TAU, born: .8, flash: 0, hit: 0 }); fx('hatch', x, y); }
  function wave(budget) {
    const ks = Object.keys(FOES).filter(k => threat() + tier * 2 >= FOES[k].from);
    while (budget > 0) { const k = ks[rnd() * rnd() * ks.length | 0]; budget -= FOES[k].cost; let x, y, tries = 0; do { const a = rnd() * TAU, d = 25 + rnd() * 14; x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; } while (++tries < 12 && !(solid(x, y))); if (inside(x, y)) spawn(k, x, y); }
  }
  function hurt(d, why) {
    if (S.phase !== 'dig' || opt.demo) return; d *= 1 - .06 * boost('armor'); p.hp -= d; S.killer = why; S.hits++; if (why === 'magma') S.burns++; fx('hurt', d);
    if (has('thorns') && d > 1) blast(p.x, p.y, 9, d * 8 * hard, 'thorns');
    if (p.hp <= 0) { if (meta.revive && !S.revived) { S.revived = true; p.hp = p.max * .6; p.inv = 2; blast(p.x, p.y, 24, 200 * hardMul, 'pulse'); fx('revive'); } else { p.hp = 0; S.phase = 'dead'; S.lumen += Math.floor(S.best * 15); fx('dead'); } }
  }
  const bite = (d, why) => { if (p.inv > 0) return; if (S.shield > 0) { S.shield--; p.inv = .7; fx('block', p.x, p.y); return; } p.inv = .45; hurt(d, why); };
  const orb = (x, y, a, v, d) => { if (S.orbs.length < 260) S.orbs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, d, life: 7 }); };
  function heartAI(e, dt) {
    const dist = Math.hypot(p.x - e.x, p.y - e.y); if (!S.bossOn && dist < CH + 7) { S.bossOn = true; S.beat.t = 3; fx('boss'); } if (!S.bossOn) return;
    const rage = e.hp < e.max * .5; if (P.hunts) { const a = Math.atan2(p.y - e.y, p.x - e.x), v = rage ? 3.4 : 2; if (dist > 6) { e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; dig(e.x, e.y, e.r, 60 * hardMul * dt, 'heart'); } }
    e.t -= dt; if (e.t <= 0) { e.atk = (e.atk + 1) % P.attacks.length; e.t = rage ? 2.3 : 3.4; const at = P.attacks[e.atk], to = Math.atan2(p.y - e.y, p.x - e.x), d = 8 * (1 + .22 * tier + .1 * pressure); e.sp = 0;
      if (at === 'ring') { const n = rage ? 30 : 22, gap = rnd() * TAU; for (let i = 0; i < n; i++) { const a = i * TAU / n; if (Math.abs(angDiff(a, gap)) > .42) orb(e.x, e.y, a, 12, d); } }
      if (at === 'fan') for (let i = -3; i <= 3; i++) orb(e.x, e.y, to + i * .17, 16 - Math.abs(i), d);
      if (at === 'spiral') e.sp = 1.6;
      if (at === 'brood') for (let i = 0; i < (rage ? 7 : 5); i++) spawn('mite', e.x + Math.cos(i) * 9, e.y + Math.sin(i) * 9);
      fx('heartfire'); }
    if (e.sp > 0) { e.sp -= dt; e.a += dt * 3.1; e.hit -= dt; if (e.hit <= 0) { e.hit = .11; for (let i = 0; i < 3; i++) orb(e.x, e.y, e.a + i * TAU / 3, 11, 7 * (1 + .2 * tier)); } }
  }
  function foesStep(dt) {
    for (let n = S.foes.length - 1; n >= 0; n--) {
      const e = S.foes[n]; e.flash = Math.max(0, e.flash - dt * 7);
      if (e.hp <= 0) { S.foes.splice(n, 1); if (e.k === 'heart') { win(); return; } const f = FOES[e.k]; S.kills++; S.streak++; earn(f.cash * Math.sqrt(valMul(S.depth)) * 1.4, e.x, e.y, 'antibodies'); fx('kill', e.x, e.y, e.k); if (has('vampire')) p.hp = Math.min(p.max, p.hp + 1); if (e.k === 'brute') p.hp = Math.min(p.max, p.hp + 12); if (has('volatile')) boom(e.x, e.y, 3.9, 5 * hardMul * (1 + 4 * S.depth), 'volatile', .06); if (has('midas')) for (let k = 0; k < 10; k++) { const q = idx(e.x + (rnd() - .5) * 8, e.y + (rnd() - .5) * 8); if (T[q] > 0 && T[q] < 4 || T[q] === M.SCAR) put(q, M.GOLD); } continue; }
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.k === 'heart') { heartAI(e, dt); if (d < e.r + BAL.coreR) bite(e.dmg, 'the heart'); continue; }
      if (e.born > 0) { e.born -= dt; continue; }
      if (d > 80) { S.foes.splice(n, 1); continue; }
      const inRock = solid(e.x, e.y) > 0; let v = e.sp * (inRock ? .34 : 1), a = Math.atan2(dy, dx); e.t -= dt;
      if (e.k === 'mite') a += Math.sin(S.t * 5 + e.a * 9) * .5;
      else if (e.k === 'borer') { if (e.hit > 0) { e.hit -= dt; a = e.a; v = e.hit > .55 ? 0 : 0; if (e.hit <= 0) e.t = 1.15; } else if (e.a2) { a = e.a; v = 30; dig(e.x, e.y, 1.9, 60 * hardMul * dt * 8, 'borer'); if (e.t <= 0) { e.a2 = 0; e.t = 2.2; } } else if (e.t <= 0 && d < 30) { e.a = a; e.hit = .75; e.a2 = 1; fx('tele', e.x, e.y, a); } else v = inRock ? 5 : e.sp; }
      else if (e.k === 'spitter') { if (d < 17) a += Math.PI; else if (d < 24) v = 0; if (e.t <= 0 && d < 34) { e.t = 2.1; if (!inRock) { for (const q of [-.12, .12]) orb(e.x, e.y, a + q + (d < 17 ? Math.PI : 0), 15, e.dmg); } } }
      else if (e.k === 'mender') { if (d < 15) a += Math.PI; else if (d < 20) a += Math.PI / 2; v = e.sp * (inRock ? .8 : 1); if (e.t <= 0) { e.t = 1.1; const r = 6; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j < r * r) { const x = e.x + i, y = e.y + j; if (inside(x, y) && O[idx(x, y)] && !tooClose(x, y)) { const q = idx(x, y); if (!T[q]) { put(q, M.SCAR); H[q] *= 1.8; HM[q] = H[q]; F[q] = 200; } } } fx('mend', e.x, e.y); } }
      else if (e.k === 'brute') dig(e.x, e.y, e.r, 5 * hardMul * dt, 'brute');
      e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; e.dir = a;
      for (let m = n - 1; m >= 0 && m > n - 8; m--) { const o = S.foes[m], ox = e.x - o.x, oy = e.y - o.y, od = Math.hypot(ox, oy); if (od > .01 && od < e.r + o.r && o.k !== 'heart') { e.x += ox / od * dt * 6; e.y += oy / od * dt * 6; } }
      if (d < e.r + BAL.coreR + .3) { bite(e.dmg, e.k === 'mite' ? 'a mite' : 'a ' + e.k); if (e.k === 'mite') e.hp = 0; else { e.x -= dx / d * 3; e.y -= dy / d * 3; } }
    }
  }
  function win() { S.heartT = S.t; S.phase = 'collapse'; S.collapse = 0; S.foes = [heart].filter(() => false); S.orbs = []; S.blasts = []; fx('win', heart.x, heart.y); S.hx = heart.x; S.hy = heart.y; S.lumen += Math.round((26 + 22 * tier) * (1 + .4 * pressure)); }

  // ---- level-ups: always free ----
  const slots = () => S.w.length, maxW = MAX_WEAPONS + (opt.slots || 0), maxM = MAX_MODS + (opt.slots || 0);
  function pool() {
    const out = [];
    for (const w of S.w) { const W = WEAPONS[w.id]; if (w.lv < EVO_LV) out.push({ kind: 'weapon', id: w.id, lv: w.lv + 1, wt: 1.8 }); else if (!w.evo && mod(W.mod)) out.push({ kind: 'evo', id: w.id, wt: 9 }); }
    if (slots() < maxW) for (const id in WEAPONS) if (!S.w.find(w => w.id === id)) out.push({ kind: 'weapon', id, lv: 1, wt: slots() < 3 ? .85 : .4 });
    const mc = Object.keys(S.m).length; for (const id in MODS) { const l = mod(id); if (l < 5 && (l || mc < maxM)) out.push({ kind: 'mod', id, lv: l + 1, wt: S.w.find(w => WEAPONS[w.id].mod === id) && !l ? 1.7 : .7 }); }
    if (!out.length) out.push({ kind: 'heal', id: 'heal', wt: 1 }); // everything is maxed
    return out;
  }
  function deal() { const src = pool(), cards = []; while (cards.length < S.choices && src.length) { let s = 0; for (const c of src) s += c.wt; let r = rnd() * s, i = 0; while (i < src.length - 1 && (r -= src[i].wt) > 0) i++; cards.push(src.splice(i, 1)[0]); } return cards; }
  S.openDraft = () => { S.draft = { cards: deal(), free: S.free > 0 }; fx('draft'); };
  const closeDraft = () => { if (S.free > 0) S.free--; else { S.drafts++; S.xp -= S.draftCost; S.draftCost = Math.round((S.draftCost * (was ? EXP.draftK : BAL.draftK) + BAL.draftAdd) / 5) * 5; } S.draft = null; };
  const addWeapon = id => { const w = S.w.find(w => w.id === id); if (w) w.lv++; else S.w.push({ id, lv: 1, evo: false, t: .3, a: 0 }); };
  S.pick = i => { const c = S.draft && S.draft.cards[i]; if (!c) return; if (c.kind === 'weapon') addWeapon(c.id); else if (c.kind === 'evo') { S.w.find(w => w.id === c.id).evo = true; fx('evo', c.id); } else if (c.kind === 'mod') { S.m[c.id] = mod(c.id) + 1; if (c.id === 'plating') recalcHull(); } else p.hp = Math.min(p.max, p.hp + p.max * .4); fx('pick', c.kind); closeDraft(); return c; };
  S.skip = () => { if (S.draft) { fx('pick', 'skip'); closeDraft(); } };
  S.rerollCost = () => S.rerolls > 0 ? 0 : Math.round(S.draftCost * .12 / 5) * 5;
  S.reroll = () => { if (!S.draft) return; const c = S.rerollCost(); if (S.cash < c) return; if (S.rerolls > 0) S.rerolls--; else S.cash -= c; S.draft.cards = deal(); fx('reroll'); };
  // ---- shop ----
  S.price = id => Math.round(SHOP[id].cost * BAL.shop * S.draftCost * Math.pow(SHOP[id].k, boost(id)) / 5) * 5;
  S.stocks = id => !locked.has(id);
  S.cap = id => SHOP[id].max && SHOP[id].max + EXP.boost * (opt.slots || 0); // lasting boosts: the most you can own on this planet
  S.canBuy = id => S.stocks(id) && S.phase === 'dig' && !S.draft && !S.relicPick && S.cash >= S.price(id) && !(S.cap(id) && boost(id) >= S.cap(id)) && !(id === 'patch' && p.hp >= p.max) && !(id === 'recharge' && S.pulse <= 0) && !(id === 'crate' && !unowned().length);
  S.buy = id => {
    if (!S.canBuy(id)) return false; const c = S.price(id); S.cash -= c; S.spent += c; S.b[id] = boost(id) + 1;
    if (id === 'patch') p.hp = Math.min(p.max, p.hp + p.max * .3); else if (id === 'shield') S.shield += 2; else if (id === 'overdrive') S.over += 20; else if (id === 'sedative') S.beat.t += S.beat.every; else if (id === 'recharge') S.pulse = 0; else if (id === 'crate') S.relicPick = relicCards(); return true;
  };
  const unowned = () => Object.keys(RELICS).filter(k => !has(k) && !locked.has(k));
  function relicCards() { const av = unowned(), out = []; while (out.length < 3 && av.length) out.push(av.splice(rnd() * av.length | 0, 1)[0]); return out.length ? out : null; }
  S.pickRelic = i => { const id = S.relicPick && S.relicPick[i]; if (!id) return; S.relics[id] = 1; S.relicPick = null; if (id === 'glass') recalcHull(); fx('relic', id); };
  S.addWeapon = addWeapon; S.spawn = spawn; S.blast = blast; S.recalcHull = recalcHull;
  S.beatIn = () => S.beat.t; S.solid = solid;

  const doPulse = big => { blast(p.x, p.y, BAL.pulseR * (.8 + .2 * area), BAL.pulseDmg * hardMul * (1 + 4 * S.depth) * (1 + .1 * S.drafts), 'pulse'); for (const e of S.foes) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < BAL.pulseR + 4 && e.k !== 'heart') { e.x += (e.x - p.x) / d * 7; e.y += (e.y - p.y) / d * 7; } } S.orbs = S.orbs.filter(o => Math.hypot(o.x - p.x, o.y - p.y) > BAL.pulseR + 5); fx('pulse', p.x, p.y, BAL.pulseR); };
  S.pulseCd = () => BAL.pulseCd * Math.pow(.91, meta.pulse || 0) / (1 + mod('thrusters') * .1);

  if (!was) addWeapon(core.w); S.foes.push(heart); stats();
  if (opt.gift === 'repair') p.hp = p.max; else if (opt.gift === 'upgrade') S.free = 1; else if (opt.gift === 'relic') S.relicPick = relicCards();
  // what the ship takes to the next planet: plain data, so it can be saved. Used-up boosts start at their first price again
  S.carry = () => { const c = { w: S.w.map(w => ({ id: w.id, lv: w.lv, evo: w.evo })), hp: p.hp / p.max }; for (const k of CARRY) c[k] = structuredClone(S[k]); for (const k in c.b) if (!SHOP[k].max) delete c.b[k]; c.before += S.t; c.xp = Math.min(c.xp, c.draftCost); return c; };
  S.beat.t = BAL.beat0; let openT = 0, echo = 0;

  // ---- step ----
  S.step = (dt, inp) => {
    if (S.draft || S.relicPick || S.phase === 'dead' || S.phase === 'won') return;
    S.t += dt;
    if (S.phase === 'collapse') { const r0 = S.collapse * 85, r1 = (S.collapse += dt) * 85; let c = 0; const rr = Math.min(r1, 2 * R); for (let a = 0, n = Math.ceil(TAU * rr); a < n; a++) { const ca = Math.cos(a / n * TAU), sa2 = Math.sin(a / n * TAU); for (let r = r0; r < r1 + 1; r += .6) { const x = S.hx + ca * r, y = S.hy + sa2 * r; if (!inside(x, y)) continue; const i = idx(x, y); if (T[i]) { const t = T[i]; T[i] = 0; c += MAT[t].val * valMul(.3) * .05; if (t === M.LUMEN && rnd() < .3) S.lumen++; if (rnd() < .1) fx('dust', x, y, t); } } } if (c) earn(c, S.hx + (rnd() - .5) * r1, S.hy + (rnd() - .5) * r1, 'collapse'); flushPops(dt); if (S.collapse > 2 * R / 85 + .6 || S.collapse > 5) S.phase = 'won'; return; }
    // move
    let mx = inp.mx || 0, my = inp.my || 0; const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
    const v = BAL.speed * (1 + mod('thrusters') * .1) * (1 + (meta.engine || 0) * .06) * (tr.sp || 1) * (S.over > 0 ? 1.3 : 1); S.over = Math.max(0, S.over - dt); p.moving = ml > .15;
    if (p.moving) { p.still = 0; const free = (x, y) => { for (let k = 0; k < 14; k++) { const a = k * TAU / 14; if (solid(x + Math.cos(a) * BAL.coreR, y + Math.sin(a) * BAL.coreR)) return false; } return true; }; const nx = p.x + mx * v * dt, ny = p.y + my * v * dt, here = free(p.x, p.y);
      if (free(nx, ny)) { p.x = nx; p.y = ny; } else { if (free(nx, p.y)) p.x = nx; else if (free(p.x, ny)) p.y = ny; else if (!here) { p.x += mx * v * dt * .15; p.y += my * v * dt * .15; } dig(p.x + mx * 1.4, p.y + my * 1.4, BAL.coreR + .4, (BAL.contact * dmgMul * (1 + S.drafts * .06) + boost('drill') * .9 * hardMul * (1 + 6 * S.depth)) * dt, 'core'); }
      const r = Math.hypot(p.x - C, p.y - C); if (r > R + 7) { p.x = C + (p.x - C) / r * (R + 7); p.y = C + (p.y - C) / r * (R + 7); } } else p.still += dt;
    if (inp.aim != null) p.aim += clamp(angDiff(p.aim, inp.aim), -dt * 14, dt * 14); else p.aim += dt * .7;
    S.depth = clamp(1 - Math.hypot(p.x - C, p.y - C) / R, 0, 1); S.best = Math.max(S.best, S.depth);
    p.inv -= dt; if (mod('plating')) p.hp = Math.min(p.max, p.hp + mod('plating') * .4 * dt);
    S.pulse = Math.max(0, S.pulse - dt); if (inp.pulse && S.pulse <= 0) { S.pulse = S.pulseCd(); S.pulses++; doPulse(); if (has('afterburn')) S.over = Math.max(S.over, 4); if (has('echo')) echo = .45; } if (echo > 0 && (echo -= dt) <= 0) doPulse();
    if ((openT -= dt) <= 0) { openT = .25; let s = 0; for (let k = 0; k < 20; k++) s += wallDist(k * TAU / 20, 40); S.open = s / 20; }
    stats();
    // heartbeat
    const B = S.beat; B.every = (S.bossOn ? BAL.heartBeat * (heart.hp < heart.max * .5 ? .75 : 1) : BAL.beat0 + (BAL.beat1 - BAL.beat0) * S.depth) * (has('arrhythm') ? 1.3 : 1) * (tr.beat || 1); B.t -= dt; B.ago += dt;
    if (B.t <= 0) { B.n++; B.t = B.every; B.ago = 0; B.surge = BAL.surgeTime; fx('beat', B.n); S.streak = 0; if (has('plates') && !S.shield) S.shield = 1; if (has('interest')) { const v = Math.min(S.cash * .12, S.draftCost * .25); S.cash += v; S.earned += v; } if (!S.bossOn) { const nests = S.pois.filter(q => q.kind === 'nest' && q.on && Math.hypot(q.x - p.x, q.y - p.y) < 70).length; wave((BAL.waveBase + BAL.waveGrow * threat()) * (1 + .3 * tier + .2 * pressure) * (1 + .35 * nests) * (opt.demo ? .4 : 1)); } else wave(5 + tier * 2.5); }
    if (B.surge > 0) { B.surge -= dt; regrow((P.grow + 6 * S.depth + pressure) * (S.bossOn ? .7 : 1) / BAL.surgeTime * .62, dt, 60, 1); }
    regrow(BAL.passiveGrow * P.grow, dt, 60, 2);
    // weapons
    for (const w of S.w) FIRE[w.id](w, dt, LV[w.lv - 1] * (w.evo ? EVO_MUL : 1));
    // shots
    for (let n = S.shots.length - 1; n >= 0; n--) {
      const s = S.shots[n]; s.life -= dt; let dead = s.life <= 0;
      if (s.seek && !dead) { if (!s.tg || s.tg.hp <= 0 || (s.re -= dt) <= 0) { s.re = .5; s.tg = nearFoe(s.x, s.y, 26) || oreNear(s.x, s.y, 24, 24) || s.tg; } const sp = Math.min(46, Math.hypot(s.vx, s.vy) + 60 * dt); let a = Math.atan2(s.vy, s.vx); if (s.tg) { a += clamp(angDiff(a, Math.atan2(s.tg.y - s.y, s.tg.x - s.x)), -7 * dt, 7 * dt); if (Math.hypot(s.tg.x - s.x, s.tg.y - s.y) < 1.4 + (s.tg.r || 0)) dead = true; } s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; }
      const L = Math.hypot(s.vx, s.vy) * dt, st = Math.ceil(L / .8), ux = s.vx * dt / st, uy = s.vy * dt / st;
      for (let k = 0; k < st && !dead; k++) { s.x += ux; s.y += uy; if (!inside(s.x, s.y)) { dead = true; s.boom = 0; break; } const q = idx(s.x, s.y); if (T[q]) { if (s.boom && !s.seek) dead = true; else s.e -= hitCell(q, s.e, s.src); } if (s.e <= 0) dead = true; }
      if (!dead || s.life > 0) for (const e of S.foes) if (Math.abs(e.x - s.x) < e.r + .6 && Math.abs(e.y - s.y) < e.r + .6) { const u = Math.min(s.e, Math.max(0, e.hp)); foeDmg(e, s.e * (s.boom ? .3 : 1)); s.e -= u; if (s.e <= .01 || s.boom || e.k === 'heart') dead = true; break; }
      if (dead) { if (s.boom) { blast(s.x, s.y, s.boom, (s.seek ? 1.5 : .24) * Math.max(s.e, 3), s.src); fx('boom', s.x, s.y, s.boom, s.src); if (s.split) for (let q = 0; q < s.split; q++) shoot(s.x, s.y, rnd() * TAU, 20, 38, 1.1, 'swarm', { kind: 3, seek: 1, boom: s.boom * .75 }); } S.shots[n] = S.shots[S.shots.length - 1]; S.shots.pop(); }
    }
    // bombs, blasts, burning pools
    for (let n = S.bombs.length - 1; n >= 0; n--) { const b = S.bombs[n]; b.t += dt; if (b.t >= b.T) { S.bombs.splice(n, 1); blast(b.x, b.y, b.r, roll(b.d), 'bomb'); fx('boom', b.x, b.y, b.r, 'bomb'); if (b.evo) for (let k = 0; k < 6; k++) { const a = k * TAU / 6; boom(b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, b.r * .55, b.d * .5 * dmgMul, 'bomb', .15 + k * .09); } } }
    for (let n = S.blasts.length - 1; n >= 0; n--) { const b = S.blasts[n]; b.t -= dt; if (b.t > 0) continue; S.blasts.splice(n, 1); if (b.q) { if (T[b.q]) breakCell(b.q, b.src); continue; } blast(b.x, b.y, b.r, b.d, b.src); fx('boom', b.x, b.y, b.r, b.src); if (b.src === 'gas' && !has('gasmask') && Math.hypot(b.x - p.x, b.y - p.y) < b.r + 1) bite(7, 'a gas blast'); }
    for (let n = S.pools.length - 1; n >= 0; n--) { const q = S.pools[n]; q.t -= dt; if (q.t <= 0) { S.pools.splice(n, 1); continue; } dig(q.x, q.y, 2.4, (q.mine ? 4 * q.k * dmgMul : 3 * hardMul) * dt, q.mine ? 'beam' : 'magma'); if (!q.mine && Math.hypot(q.x - p.x, q.y - p.y) < 3.2 && !has('ember')) bite(Math.min(6, 3 + tier), 'magma'); }
    // enemy orbs: rock is cover
    for (let n = S.orbs.length - 1; n >= 0; n--) { const o = S.orbs[n]; o.x += o.vx * dt; o.y += o.vy * dt; o.life -= dt; let dead = o.life <= 0; if (solid(o.x, o.y)) { dig(o.x, o.y, 1.2, 2 * hardMul, 'orb'); dead = true; } if (Math.hypot(o.x - p.x, o.y - p.y) < BAL.coreR + .5) { bite(o.d, S.bossOn ? 'the heart' : 'a spitter'); dead = true; } if (dead) { S.orbs[n] = S.orbs[S.orbs.length - 1]; S.orbs.pop(); } }
    foesStep(dt); if (S.phase !== 'dig') return;
    // points of interest
    for (const q of S.pois) if (q.on) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (q.kind === 'relic') { if (d < 6 && !solid(p.x + (q.x - p.x) * .5, p.y + (q.y - p.y) * .5)) { q.on = false; S.relicPick = relicCards(); fx('found'); return; } } else if (d < 60 && rnd() < dt * 2) { const want = q.kind === 'nest' ? M.NEST : M.LUMEN; let left = false; for (let j = -14; j <= 14 && !left; j++) for (let i = -14; i <= 14; i++) if (solid(q.x + i, q.y + j) === want) { left = true; break; } if (!left) { q.on = false; if (q.kind === 'nest') { S.nests++; fx('nest'); } } } }
    flushPops(dt);
    if (S.free > 0 || S.xp >= S.draftCost) S.openDraft();
  };
  function flushPops(dt) { for (const k in acc) { const a = acc[k]; if ((a.t -= dt) <= 0) { if (a.v >= 1) fx('pop', a.x, a.y, a.v, k); a.v = 0; a.t = .55; } } }
  return S;
}
