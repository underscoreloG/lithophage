// The bot player, shared by bot.mjs, expedition.mjs and goals.mjs: plays one planet to the end.
// o = self-imposed limits: solo (one weapon), bare (no modules), quiet (no Pulse), thrift (no shop), seek (kind of place to visit, any distance, before the heart), max (how many), cold (keep away from burning pools), nova (save cash, then spend it on Recharge and Pulse at the heart), crate (buy Relic Crates first)
let WEAPONS;
const pickCard = (S, smart) => { const c = S.draft.cards; if (!smart) return Math.random() * c.length | 0; let b = 0, bs = -9; c.forEach((k, i) => { let v = k.kind === 'evo' ? 20 : k.kind === 'heal' ? (S.p.hp < S.p.max * .4 ? 8 : -5) : k.kind === 'weapon' ? (k.lv > 1 ? 5 + k.lv * .5 : S.w.length < 3 ? 6 : 3) : (S.w.some(w => WEAPONS[w.id].mod === k.id) ? (S.m[k.id] ? 4 : 7) : 3); if (v > bs) { bs = v; b = i; } }); return b; };
// shop: random buys anything, the others repair when hurt, then shield, then the cheapest lasting boost. NOSHOP=1 never buys, ONLY=ammo,drill limits it.
const only1 = process.env.ONLY && process.env.ONLY.split(','), SH = ['ammo', 'armor', 'drill'], shop = (S0, pol) => { if (process.env.NOSHOP) return; const S = only1 ? { p: S0.p, b: S0.b, shield: S0.shield, price: S0.price, cap: S0.cap, buy: id => only1.includes(id) && S0.buy(id) } : S0; const all = ['patch', 'shield', 'overdrive', 'sedative', ...SH]; if (pol === 'random') return void (Math.random() < .15 && S.buy(all[Math.random() * all.length | 0])); if (S.p.hp < S.p.max * .5 && S.buy('patch')) return; if (S.p.hp < S.p.max * .6) return; if (!S.shield && S.b.ammo && S.buy('shield')) return; const c = SH.filter(id => (S.b[id] || 0) < S.cap(id) && (!only1 || only1.includes(id))).sort((a, b) => S.price(a) - S.price(b))[0]; if (c) S.buy(c); else S.buy('overdrive'); };
export function drive(S, pol, W, o = {}) {
  WEAPONS = W;
  const p = S.p, dt = 1 / 60; let inp = {}, n = 0; const trace = [], opens = []; let bossAt = 0; const dt13 = []; let minHp = 1, worst = 0;
  while (S.phase !== 'dead' && S.phase !== 'won' && S.t < 1500) {
    if (S.draft) { dt13.push(S.t); if (o.solo || o.bare) { const c = S.draft.cards; let i = c.findIndex(k => k.kind === 'evo'); if (i < 0) i = c.findIndex(k => k.kind === 'weapon' && (k.lv > 1 || !o.solo)); if (i < 0 && !o.bare) i = c.findIndex(k => k.kind === 'mod'); if (i < 0) S.skip(); else S.pick(i); continue; } S.pick(pickCard(S, pol !== 'random')); continue; } if (S.relicPick) { S.pickRelic(0); continue; }
    if (n++ % 6 === 0 && pol !== 'idle') {
      let tx = S.C, ty = S.C;
      if (pol === 'greedy' || pol === 'random') { let bd = pol === 'greedy' ? 62 : 45; for (const q of S.pois) if (q.on && q.kind !== 'nest') { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; tx = q.x; ty = q.y; } } }
      if (o.seek && S.pois.filter(q => q.kind === o.seek && !q.on).length < o.max) { let bd = 1e9; for (const q of S.pois) if (q.on && q.kind === o.seek) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; tx = q.x; ty = q.y; } } }
      let a = Math.atan2(ty - p.y, tx - p.x), mx = Math.cos(a), my = Math.sin(a), aim = a, near = null, nd = 17;
      for (const e of S.foes) if (e.k !== 'heart') { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } }
      if (near && nd < 14) { aim = Math.atan2(near.y - p.y, near.x - p.x); if (nd < 9) { mx = mx * .3 - Math.cos(aim); my = my * .3 - Math.sin(aim); } }
      if (S.bossOn) { const h = S.heart, d = Math.hypot(h.x - p.x, h.y - p.y), b = Math.atan2(h.y - p.y, h.x - p.x), k = d < 14 ? -1 : d > 19 ? 1 : 0; aim = near && nd < 8 ? aim : b; mx = Math.cos(b) * k - Math.sin(b) * .8; my = Math.sin(b) * k + Math.cos(b) * .8; for (const o of S.orbs) { const ox = p.x - o.x, oy = p.y - o.y, od = Math.hypot(ox, oy); if (od < 7) { mx += ox / od * 1.2; my += oy / od * 1.2; } } }
      if (o.cold) for (const q of S.pools) { const ox = p.x - q.x, oy = p.y - q.y, od = Math.hypot(ox, oy) || 1; if (od < 8) { mx += ox / od * (8 - od); my += oy / od * (8 - od); } }
      if (!S.bossOn && !(o.cold && S.pools.some(q => Math.hypot(p.x - q.x, p.y - q.y) < 8)) && pol !== 'dive' && (S.beat.t < 6 || S.beat.surge > 0) && !(near && nd < 14)) { mx = my = 0; aim = S.t * 3.5; } // brace: widen the cavity before the beat
      inp = { mx, my, aim, pulse: !o.quiet && (S.beat.surge > 0 && S.beat.surge < .7 && S.open < 7 || nd < 5) };
    }
    if (o.nova && S.bossOn && Math.hypot(S.heart.x - p.x, S.heart.y - p.y) < 20) { if (S.pulse > 0) S.buy('recharge'); if (S.pulse <= 0) inp = { ...inp, pulse: true }; }
    if (n % 60 === 0 && !o.thrift && !(o.nova && S.depth > .55) && !(o.crate && S.buy('crate'))) shop(S, pol);
    S.fx.length = 0; const t0 = process.hrtime.bigint(); S.step(dt, inp); worst = Math.max(worst, Number(process.hrtime.bigint() - t0) / 1e6);
    if (S.bossOn && !bossAt) bossAt = S.t; if (n % 3600 === 0) trace.push(`${S.depth.toFixed(2)}/${S.open.toFixed(0)}/${Math.round(p.hp)}`); if (n % 60 === 0) opens.push(S.open);
  }
  return { d1: dt13[0] || 999, d3: dt13[2] || 999, bossAt, S, trace, worst, open: opens.reduce((a, b) => a + b, 0) / opens.length };
}
