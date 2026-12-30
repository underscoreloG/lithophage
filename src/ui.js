// ---------- UI: input, audio, screens, main loop ----------
(() => {
  const $ = q => document.querySelector(q), KEY = 'lithophage.v1', ui = $('#ui'), hud = $('#hud');
  // ---- save ----
  const fresh = () => ({ v: 1, lumen: 0, meta: {}, cores: ['pilgrim'], core: 'pilgrim', planet: 0, open: 1, best: {}, wins: {}, pmax: {}, press: 0, exp: null, trips: {}, goals: {}, ships: {}, mute: false, hints: {}, runs: 0 });
  let sv = fresh(); try { sv = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage blocked: play without saving */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch (e) { /* same */ } };

  // ---- audio ----
  let ac = null, master, bufs = {}, last = {}, grindG = null, dug = 0;
  function audioOn() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = sv.mute ? 0 : .8; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 8; master.connect(lim); lim.connect(ac.destination);
    for (const k in SFX) { const b = atob(SFX[k]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); ac.decodeAudioData(a.buffer, d => { bufs[k] = d; if (k === 'grind') { const s = ac.createBufferSource(); s.buffer = d; s.loop = true; s.playbackRate.value = .33; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; grindG = ac.createGain(); grindG.gain.value = 0; s.connect(f); f.connect(grindG); grindG.connect(master); s.start(); } }, () => {}); }
  }
  function snd(k, v = .5, rate = 1, gap = .06, when = 0) { if (!ac || sv.mute || !bufs[k]) return; const t = ac.currentTime; if (t - (last[k] || -9) < gap) return; last[k] = t; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bufs[k]; s.playbackRate.value = rate * (.94 + Math.random() * .12); g.gain.value = v; s.connect(g); g.connect(master); s.start(t + when); }
  const setMute = m => { sv.mute = m; save(); if (master) master.gain.value = m ? 0 : .8; $('#bmute').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/>${m ? '<path d="m16 9 6 6M22 9l-6 6"/>' : '<path d="M16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12"/>'}</svg>`; $('#bmute').setAttribute('aria-label', m ? 'Sound is off. Turn on' : 'Sound is on. Turn off'); };
  const SOUND = {
    dust: e => { dug++; const t = e[3]; if (t === 4) snd('ore', .22, 1.1, .07); else if (t === 5) snd('gem', .42, 1, .07); else if (t === 6) snd('lumen', .5, 1.3, .16); else if (t === 13) snd('foe', .16, 1.4, .12); else snd(Math.random() < .5 ? 'rock' : 'rock2', .11, .8 + Math.random() * .5, .085); },
    boom: e => { const r = e[3]; if (r > 4) { snd('crash', .34, .8, .09); snd('thump', .6, 1, .09); } else snd('thump', .3, 1.5, .08); },
    bolt: () => snd('zap', .3, 1.5, .1), rail: () => { snd('rail', .5, .7); snd('thump', .6, 1.3); }, fire: e => e[1] === 'cannon' ? snd('shot', .3, 1.5, .1) : snd('whoosh', .16, 1.1, .15),
    pulse: () => { snd('thump', 1, .7); snd('whoosh', .6, .6); snd('crash', .35, .6); }, hurt: e => e[1] > 2 ? snd('hurt', .55, .8, .15) : snd('rock2', .4, .6, .2), kill: e => snd('foe', e[3] === 'mite' ? .18 : .42, e[3] === 'mite' ? 1.3 : .8, .06),
    beat: () => { snd('thump', 1.3, .55, 0); snd('thump', .9, .5, 0, .24); snd('crash', .22, .35, 0, .24); }, boss: () => snd('bell', .8, .45), heartfire: () => snd('whoosh', .35, .6, .2), tele: () => snd('whoosh', .25, 1.6, .1), hatch: () => snd('foe', .12, .6, .15),
    draft: () => snd('draft', .6, 1), pick: () => snd('pick', .5, 1), evo: () => snd('evo', .8, .9), relic: () => snd('relic', .7, 1), found: () => snd('evo', .6, 1.2), reroll: () => snd('whoosh', .5, 1.2), win: () => { snd('crash', 1, .4); snd('win', .7, 1, 0, 1.2); }, dead: () => { snd('bell', .8, .5); snd('crash', .7, .4); }, revive: () => snd('evo', .8, .7), nest: () => snd('relic', .5, .8),
  };

  // ---- state ----
  const R = createRenderer($('#gl'), $('#ov'));
  if (!R) { ui.innerHTML = '<div class="panel"><div class="box"><h1>WebGL2 is not available</h1><p>Lithophage draws its terrain on the GPU. Turn on hardware acceleration in your browser settings, then reload.</p></div></div>'; return; }
  let mode = 'menu', run = null, banked = 0, acc = 0, prev = 0, slow = 1, hintT = 0, shown = null, armed = 0, arrive = 0, warnTxt = '', crate = false, got = [], trip = null; // trip: the expedition being flown, null in a single run
  const keys = {}, mouse = { x: innerWidth / 2, y: innerHeight / 2, seen: false, down: false }; let stick = null, wantPulse = false, touch = matchMedia('(pointer:coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const theme = P => { const s = document.documentElement.style; s.setProperty('--edge', P.edge); s.setProperty('--rock', P.rock); s.setProperty('--foe', P.foe); };
  const el = (html, cls) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d; };
  const bank = () => { if (run && mode !== 'menu' && mode !== 'route') { sv.lumen += run.lumen - banked; banked = run.lumen; save(); } };

  // ---- input ----
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; audioOn(); keys[e.code] = true; const c = e.code;
    if (e.key.toLowerCase() === 'm' && !e.repeat) setMute(!sv.mute);
    if (mode === 'play' && run && (run.draft || run.relicPick) && !e.repeat) { const n = +(c.match(/^(?:Digit|Numpad)([1-4])$/) || [])[1]; if (n) choose(n - 1); else if (run.draft && c === 'KeyR') reroll(); else if (run.draft && c === 'KeyX') skip(); }
    else if (mode === 'shop' && !e.repeat) { const n = +(c.match(/^(?:Digit|Numpad)([1-9])$/) || [])[1], id = Object.keys(SHOP).filter(run.stocks)[n - 1]; if (id) buy(id); else if (c === 'KeyE' || c === 'Escape') closeShop(); return; }
    else if (mode === 'route' && !e.repeat) { const n = +(c.match(/^(?:Digit|Numpad)([12])$/) || [])[1]; if (n) flyTo(n - 1); else if (c === 'Escape') menu(); return; }
    else if (mode === 'play' && c === 'KeyE' && !e.repeat) openShop();
    else if (mode === 'play' && c === 'Space') { wantPulse = true; e.preventDefault(); }
    if ((c === 'Escape' || c === 'KeyP') && !e.repeat) { if (mode === 'play') pause(); else if (mode === 'pause') resume(); else if (mode === 'menu' && $('.panel')) menu(); }
    if (/^Arrow|Space/.test(c) && mode === 'play') e.preventDefault();
  });
  addEventListener('keyup', e => keys[e.code] = false);
  const cv = $('#gl');
  cv.addEventListener('pointerdown', e => { audioOn(); if (e.pointerType === 'touch') { touch = true; document.body.classList.add('touch'); if (!stick) stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }; } else { mouse.seen = true; mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 2) wantPulse = true; else mouse.down = true; } });
  addEventListener('pointermove', e => { if (stick && e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy); if (d > 46) { stick.x0 = stick.x - dx / d * 46; stick.y0 = stick.y - dy / d * 46; } } else if (e.pointerType !== 'touch') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = true; } });
  const up = e => { if (stick && e.pointerId === stick.id) stick = null; if (e.pointerType !== 'touch') mouse.down = false; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('contextmenu', e => e.preventDefault());
  $('#bpulse').addEventListener('pointerdown', e => { e.preventDefault(); wantPulse = true; });
  $('#bshop').onclick = e => { e.currentTarget.blur(); audioOn(); openShop(); }; $('#bpause').onclick = () => { if (mode === 'play') pause(); }; $('#bmute').onclick = () => { audioOn(); setMute(!sv.mute); };
  const autoPause = () => { for (const k in keys) keys[k] = false; mouse.down = false; stick = null; if (mode === 'play') pause(); }; addEventListener('blur', autoPause); document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); }); addEventListener('pagehide', bank);
  addEventListener('resize', R.resize);
  function input() {
    let mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0), aim = null; const m = Math.hypot(mx, my);
    if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy); if (d > 8) { mx = dx / d * Math.min(1, d / 34); my = dy / d * Math.min(1, d / 34); aim = Math.atan2(dy, dx); } }
    else if (mouse.seen && !touch) { const s = R.scale, dx = mouse.x - innerWidth / 2 - (run.p.x - R.cam.x) * s, dy = mouse.y - innerHeight / 2 - (run.p.y - R.cam.y) * s, d = Math.hypot(dx, dy); aim = Math.atan2(dy, dx); if (mouse.down && !m && d > 3 * s) { mx = dx / d; my = dy / d; } }
    else if (m) aim = Math.atan2(my, mx); else aim = run.p.aim;
    const pulse = wantPulse; wantPulse = false; return { mx, my, aim, pulse };
  }

  // ---- hints: one line, once each, when it matters ----
  const hint = (id, txt, t = 5) => { if (hintT > 0 || sv.hints[id]) return; sv.hints[id] = 1; const h = $('#hint'); h.textContent = txt; h.classList.add('on'); hintT = t; };
  function hints() {
    const r = run; if (hintT > 0 || r.phase !== 'dig') return; const mob = touch;
    if (r.t > .6) hint('move', mob ? 'Drag to move and aim. Your guns fire on their own.' : 'WASD (ZQSD) or hold the mouse to move. The mouse aims. Your guns fire on their own.', 6);
    if (r.t > 7.5) hint('goal', 'Follow the red marker down. Kill the planet\'s heart.', 5);
    if (r.beat.t < 7.5 && r.beat.n === 0) hint('beat', 'The heart is about to beat. The walls will close in to a small pocket. Clear space now, so you have room to dodge.', 7);
    if (canShop()) hint('shop', mob ? 'You can afford a boost. Tap the cash button to open the shop. The game pauses.' : 'You can afford a boost. Press E to open the shop. The game pauses.', 6);
    if (r.beat.n >= 1 && r.pulse <= 0 && r.beat.t < 12) hint('pulse', mob ? 'Boxed in? PULSE blasts everything around you.' : 'Boxed in? Space or right click: Pulse blasts everything around you.', 5);
    if (r.beat.n >= 2 && r.p.hp < r.p.max * .6) hint('sap', 'Pink sap in the rock repairs your hull.', 5);
    if (r.lumen > 0) hint('lumen', 'Pale blue is lumen. You keep it when you die, for upgrades.', 5);
    if (r.bossOn) hint('heart', 'The heart. Circle it, use the walls as cover, and keep firing.', 5);
  }

  // ---- hud ----
  const cashEl = $('#cash'), barEl = $('#bar'), ecg = $('#ecg').getContext('2d'), mapC = $('#map'), mg = mapC.getContext('2d'); let mapT = 0, loadKey = '', mapImg = null;
  // hull: a bar, one notch per 20 hull, with a pale trail showing what the last hit took
  const hullEl = $('#hull'), hullI = hullEl.querySelectorAll('i'); let trail = 1, hullN = 0;
  function hullStep(p, dt) { const f = clamp(p.hp / p.max, 0, 1); trail = f > trail ? f : Math.max(f, trail - dt * .45); hullI[0].style.width = trail * 100 + '%'; hullI[1].style.width = f * 100 + '%'; hullEl.classList.toggle('low', f < .35); if (hullN !== p.max) { hullN = p.max; hullEl.style.setProperty('--n', 2000 / p.max + '%'); } hullEl.setAttribute('aria-valuenow', Math.round(f * 100)); }
  const hullHit = () => { hullEl.classList.remove('hit'); void hullEl.offsetWidth; hullEl.classList.add('hit'); };
  function hudStep(dt) {
    const r = run, B = r.beat; cashEl.textContent = '$' + money(r.cash); $('#lvl').textContent = `Level ${r.drafts + 1}`; $('#bshop').classList.toggle('can', canShop()); const f = clamp(r.xp / r.draftCost, 0, 1); barEl.firstElementChild.style.width = f * 100 + '%'; barEl.classList.toggle('hot', f > .8);
    hullStep(r.p, dt); $('#lum').textContent = r.lumen ? `Lumen ${r.lumen}` : ''; $('#stopn').textContent = trip ? `Planet ${trip.stop + 1} of ${EXP.stops}` : '';
    $('#ecg').hidden = r.phase !== 'dig'; const w = r.phase !== 'dig' ? '' : B.surge > 0 ? 'HOLD' : B.t < 3 ? 'BRACE' : ''; if (w !== warnTxt) { warnTxt = w; $('#warn').textContent = w; if (w === 'BRACE') { snd('thump', .5, .8, 0); } }
    $('#bpulse').classList.toggle('cd', r.pulse > 0); $('#bpulse').textContent = r.pulse > 0 ? Math.ceil(r.pulse) : 'PULSE';
    // The heart trace scrolls toward the marker. When the spike reaches it, the planet beats.
    const W = 640, H = 88, mx = 110, sp = 52; ecg.clearRect(0, 0, W, H); ecg.lineWidth = 4; ecg.lineJoin = 'round'; const near = B.t < 3 || B.surge > 0; ecg.strokeStyle = near ? '#ff5c68' : '#fff5dc'; ecg.shadowColor = '#000'; ecg.shadowBlur = 6; ecg.beginPath();
    const q = [[-26, 0], [-20, -8], [-14, 0], [-8, 10], [0, -36], [8, 26], [14, 0], [24, -10], [34, 0]]; const spikes = [-B.ago, B.t, B.t + B.every], at = x => { for (const s of spikes) { const d = x - mx - s * sp; if (d > -26 && d < 34) for (let i = 1; i < q.length; i++) if (d <= q[i][0]) { const u = (d - q[i - 1][0]) / (q[i][0] - q[i - 1][0]); return q[i - 1][1] + (q[i][1] - q[i - 1][1]) * u; } } return B.surge > 0 ? Math.sin(x * .5 + r.t * 40) * 6 * B.surge : 0; };
    for (let x = 0; x <= W; x += 4) { const y = H / 2 + at(x); x ? ecg.lineTo(x, y) : ecg.moveTo(x, y); } ecg.stroke(); ecg.fillStyle = near ? '#ff5c68' : '#fff5dc'; ecg.beginPath(); ecg.arc(mx, H / 2 + at(mx), 8, 0, TAU); ecg.fill();
    const k = r.w.map(w => w.id + w.lv + w.evo).join() + JSON.stringify(r.m) + Object.keys(r.relics) + JSON.stringify(r.b) + r.shield + Math.ceil(r.over); if (k !== loadKey) { loadKey = k; $('#load').innerHTML = [Object.keys(r.relics).map(id => chip(id, 0, 'sm', RELICS[id].name)), Object.keys(SHOP).map(id => [id, SHOP[id].max ? (r.b[id] || 0) / r.cap(id) * 5 : id === 'shield' ? Math.min(5, r.shield / 2 * 5) : id === 'overdrive' ? Math.min(5, r.over / 4) : 0]).filter(q => q[1]).map(q => chip(q[0], q[1], 'sm boost', SHOP[q[0]].name)), Object.keys(r.m).map(id => chip(id, r.m[id], 'sm', MODS[id].name)), r.w.map(w => chip(w.id, w.lv / EVO_LV * 5, w.evo ? 'evo' : '', w.evo ? WEAPONS[w.id].evo : WEAPONS[w.id].name))].map(a => a.length ? `<div>${a.join('')}</div>` : '').join(''); }
    if ((mapT -= dt) <= 0) { mapT = .4; drawMap(r); }
  }
  const chip = (id, lv, cls, name) => `<span class="chip stair ${cls}" title="${name}">${icon(id)}${lv ? `<b style="--l:${lv * 20}%"></b>` : ''}</span>`;
  function drawMap(r) {
    const n = 164, s = r.N / n; mapImg = mapImg || mg.createImageData(n, n); const d = mapImg.data, a = hex(r.P.rock).map(v => v * 235), e = hex(r.P.edge).map(v => v * 255);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, gx = x * s | 0, gy = y * s | 0, t = r.T[gy * r.N + gx], c = t === 11 ? [120, 16, 30] : t === 10 ? e.map(v => v * .42) : a, dc = Math.hypot(gx - r.C, gy - r.C); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = t ? 235 : 0; if (!t && dc < r.R) { d[i] = d[i + 1] = d[i + 2] = 4; d[i + 3] = 235; } }
    mg.putImageData(mapImg, 0, 0); mg.fillStyle = '#ff4452'; mg.beginPath(); mg.arc(r.heart.x / s, r.heart.y / s, 5, 0, TAU); mg.fill(); mg.fillStyle = '#fff'; mg.strokeStyle = '#000'; mg.lineWidth = 2; mg.beginPath(); mg.arc(r.p.x / s, r.p.y / s, 4.5, 0, TAU); mg.stroke(); mg.fill();
  }

  // ---- level-ups ----
  const LVUP = { cannon: '+1 shard', spiral: 'Sharper needles', bomb: l => l === 2 || l === 4 ? '+1 bomb' : 'Stronger blast', bolt: 'Runs further through ore', saw: l => l === 2 || l === 4 ? '+1 blade' : 'Wider orbit', rail: l => l === 3 ? 'Slot is 3x wider' : 'Deeper slot', swarm: '+1 missile', beam: 'Longer beam' };
  function cardHTML(c, i) {
    let name, lv, desc, ev = '', cls = c.kind;
    if (c.kind === 'weapon') { const W = WEAPONS[c.id]; name = W.name; lv = c.lv === 1 ? 'New weapon' : `Level ${c.lv}`; const u = LVUP[c.id]; desc = c.lv === 1 ? W.desc : `${typeof u === 'function' ? u(c.lv) : u}, +${Math.round((LV[c.lv - 1] / LV[c.lv - 2] - 1) * 100)}% power`; ev = `Evolves at ${EVO_LV} with ${MODS[W.mod].name}`; }
    else if (c.kind === 'evo') { const W = WEAPONS[c.id]; name = W.evo; lv = `${W.name} evolves`; desc = W.evoDesc; }
    else if (c.kind === 'mod') { const m = MODS[c.id], w = Object.keys(WEAPONS).find(k => WEAPONS[k].mod === c.id); name = m.name; lv = c.lv === 1 ? 'New module' : `Module level ${c.lv}`; desc = m.desc; if (run.w.some(q => q.id === w)) ev = `Evolves ${WEAPONS[w].name}`; }
    else { name = 'Patch Kit'; lv = 'Repair'; desc = 'Restores 40% of your hull.'; }
    return `<button class="card stair ${cls}" data-i="${i}">${icon(c.id)}<h3>${name}</h3><span class="lv">${lv}</span><p>${desc}</p><span class="ev">${ev}</span></button>`;
  }
  function showDraft() {
    $('#hint').classList.remove('on'); const D = run.draft, re = run.rerollCost(); shown = D.cards; armed = performance.now() + 320; bank();
    ui.replaceChildren(el(`<h1>${D.free ? run.before ? 'Arrival upgrade' : 'Head start' : `Level ${run.drafts + 2}`}</h1><p class="sub">Pick a free upgrade.</p><div class="cards">${D.cards.map(cardHTML).join('')}</div><div class="row"><button class="alt stair" id="rr" ${run.cash < re ? 'disabled' : ''}>Reroll ${re ? '$' + money(re) : `free (${run.rerolls})`}${touch ? '' : ' [R]'}</button><button class="alt stair" id="sk">Skip${touch ? '' : ' [X]'}</button></div>`, 'draft'));
    ui.querySelectorAll('.card').forEach(b => b.onclick = () => choose(+b.dataset.i)); $('#rr').onclick = reroll; $('#sk').onclick = skip;
  }
  function showRelics() {
    shown = run.relicPick; $('#hint').classList.remove('on'); armed = performance.now() + 320; ui.replaceChildren(el(`<h1>${crate ? 'Relic crate' : run.t ? 'Buried relic' : 'Arrival relic'}</h1><p class="sub">Take one. It bends a rule for the rest of this run.</p><div class="cards">${run.relicPick.map((id, i) => `<button class="card stair relic" data-i="${i}">${icon(id)}<h3>${RELICS[id].name}</h3><p>${RELICS[id].desc}</p></button>`).join('')}</div>`, 'draft'));
    ui.querySelectorAll('.card').forEach(b => b.onclick = () => choose(+b.dataset.i));
  }
  const after = () => { ui.replaceChildren(); shown = null; mouse.down = false; if (hintT > 0) $('#hint').classList.add('on'); };
  function choose(i) { if (performance.now() < armed) return; if (run.relicPick) { if (!run.relicPick[i]) return; run.pickRelic(i); crate = false; } else { if (!run.draft || !run.draft.cards[i]) return; run.pick(i); } after(); }
  function reroll() { if (performance.now() < armed) return; run.reroll(); if (run.draft.cards !== shown) showDraft(); }
  function skip() { if (performance.now() < armed) return; run.skip(); after(); }

  // ---- shop: cash buys boosts for this run ----
  const canShop = () => Object.keys(SHOP).some(run.canBuy);
  function openShop() { if (mode !== 'play' || run.phase !== 'dig' || run.draft || run.relicPick) return; mode = 'shop'; $('#hint').classList.remove('on'); if (grindG) grindG.gain.value = 0; snd('draft', .5, 1.2); showShop(); }
  function closeShop() { ui.replaceChildren(); mode = 'play'; mouse.down = false; prev = performance.now(); acc = 0; if (hintT > 0) $('#hint').classList.add('on'); }
  function buy(id) { if (!run.buy(id)) return; snd('pick', .6, 1); hudStep(0); if (id === 'crate') { closeShop(); crate = true; } else showShop(); }
  function showShop() {
    const old = $('.shop .box'), y = old ? old.scrollTop : 0, ids = Object.keys(SHOP).filter(run.stocks), row = id => { const q = SHOP[id], n = run.b[id] || 0, cap = run.cap(id), full = cap && n >= cap; return `<button class="it stair" data-id="${id}" ${run.canBuy(id) ? '' : 'disabled'}>${icon(id)}<b>${q.name}${touch ? '' : `<kbd>[${ids.indexOf(id) + 1}]</kbd>`}</b><span>${q.desc}</span><em>${full ? 'Max' : id === 'patch' && run.p.hp >= run.p.max ? 'Hull full' : id === 'recharge' && run.pulse <= 0 ? 'Pulse is ready' : '$' + money(run.price(id))}</em>${q.max ? `<i class="pips" style="background:linear-gradient(90deg,var(--edge) ${n / cap * 100}%,#fff5dc24 0)"></i>` : ''}</button>`; };
    const p = el(`<div class="box stair"><div class="head"><div><h1>Shop</h1><p class="sub">You have <b>$${money(run.cash)}</b>. Everything here ends with this run. Prices go up as you level, and each time you buy the same thing.</p></div><button class="alt stair" id="cs">Close${touch ? '' : ' [E]'}</button></div><h2>Use now</h2><div class="list two">${ids.filter(id => !SHOP[id].max).map(row).join('')}</div><h2>Lasts all run</h2><div class="list">${ids.filter(id => SHOP[id].max).map(row).join('')}</div></div>`, 'panel shop');
    ui.replaceChildren(p); p.firstElementChild.scrollTop = y; $('#cs').onclick = closeShop; p.querySelectorAll('.it').forEach(b => b.onclick = () => buy(b.dataset.id));
  }

  // ---- screens ----
  const discs = {}; function disc(P) { if (discs[P.id]) return discs[P.id]; const n = 26, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), rock = hex(P.rock), ed = hex(P.edge), rn = mulberry(P.name.length * 77 + P.R), bl = [...Array(5)].map(() => [rn() * n, rn() * n, 1.4 + rn() * 1.7]); const inn = (x, y) => Math.hypot(x - 12.5, y - 12.5) < 12 + .8 * Math.sin(Math.atan2(y - 12.5, x - 12.5) * 5 + P.R) && !bl.some(b => Math.hypot(x - b[0], y - b[1]) < b[2]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (inn(x, y)) { const e = !inn(x - 1, y) || !inn(x + 1, y) || !inn(x, y - 1) || !inn(x, y + 1), c2 = e ? ed : rock, s = e ? 255 : 215 + 50 * ((x * 7 + y * 13) % 5) / 5; g.fillStyle = `rgb(${c2.map(v => Math.min(255, v * s) | 0)})`; g.fillRect(x, y, 1, 1); } return discs[P.id] = c; }
  function demo() { run = createRun({ planet: sv.planet, seed: 5 + sv.planet, demo: true, at: PLANETS[sv.planet].R * .62, core: sv.core }); run.free = 0; run.draftCost = Infinity; run.pois.length = 0; for (const [id, n] of [['spiral', 2], ['bomb', 3], ['cannon', 3], ['bolt', 2], ['saw', 1]]) { while ((run.w.find(w => w.id === id) || { lv: 0 }).lv < n) run.addWeapon(id); } run.m.caliber = 5; run.m.overclock = 2; R.reset(run); for (let i = 0; i < 260; i++) { run.fx.length = 0; run.step(1 / 60, {}); } }
  function menu(keep) {
    mode = 'menu'; trip = null; got = []; hud.hidden = true; document.body.classList.remove('playing'); const P = PLANETS[sv.planet]; theme(P); if (!keep || !run) demo();
    const b = sv.best[P.id], locked = sv.planet >= sv.open, pm = sv.pmax[P.id] || 0; sv.press = Math.min(sv.press, pm);
    const m = el(`<canvas class="t"></canvas><p class="tag">The planet heals. Eat faster.</p><div class="pl">${PLANETS.map((q, i) => `<button data-i="${i}" class="${i >= sv.open ? 'lock' : ''}" aria-pressed="${i === sv.planet}" aria-label="${q.name}${i >= sv.open ? ', locked' : ''}"></button>`).join('')}</div>
      <div class="pinfo"><h2>${P.name}</h2><p>${locked ? `Locked. Kill the heart of ${PLANETS[sv.planet - 1].name} first.` : P.trait}</p><p>${sv.wins[P.id] ? `Heart killed ${sv.wins[P.id]}x` : b ? `Deepest so far: ${Math.round(b * 100)}% of the way down` : ''}${sv.trips[P.id] ? `. Expeditions won from here: ${sv.trips[P.id]}` : ''}</p></div>
      ${pm ? `<div class="step"><button id="pm" aria-label="Less pressure">-</button><span>Pressure ${sv.press}</span><button id="pp" aria-label="More pressure">+</button><p>${sv.press ? `Rock ${18 * sv.press}% tougher, heart +${30 * sv.press}% health, stronger antibodies. Rock pays ${25 * sv.press}% more, the heart ${40 * sv.press}% more lumen.` : 'Optional. Raise it for a tougher planet that pays more.'}</p></div>` : ''}
      <div class="row"><button class="go stair" id="go" ${locked ? 'disabled' : ''}>${icon('drill')}Dig in</button><button class="alt stair" id="ex" ${locked && !sv.exp ? 'disabled' : ''}>${icon('route')}${sv.exp ? `Continue expedition (${sv.exp.stop + 1} of ${EXP.stops})` : 'Expedition: 3 planets'}</button><button class="alt stair" id="co">${icon('ship')}Ship: ${CORES[sv.core].name}<canvas></canvas></button><button class="alt stair" id="ws">${icon('wrench')}Workshop <span class="lumen">${sv.lumen}</span></button><button class="alt stair" id="ch">${icon('cup')}Challenges ${Object.keys(sv.goals).length} of ${Object.keys(GOALS).length}</button><button class="alt stair" id="hp">${icon('help')}How to play</button></div>`, 'menu');
    ui.replaceChildren(m); pixelText(m.querySelector('.t'), 'LITHOPHAGE', Math.min(7, (Math.min(innerWidth, 520) - 62) / 74), P.edge, P.rock);
    m.querySelectorAll('.pl button').forEach(q => { const i = +q.dataset.i, c = document.createElement('canvas'); c.width = c.height = 26; c.getContext('2d').drawImage(disc(PLANETS[i]), 0, 0); q.append(c); q.onclick = () => { audioOn(); snd('click', .5); if (i !== sv.planet) { sv.planet = i; sv.press = 0; save(); menu(); } }; });
    shipPic(sv.core, hex(P.edge), $('#co canvas'));
    if (pm) { $('#pm').onclick = () => { sv.press = Math.max(0, sv.press - 1); save(); menu(true); }; $('#pp').onclick = () => { sv.press = Math.min(pm, sv.press + 1); save(); menu(true); }; }
    $('#go').onclick = () => { audioOn(); start(); }; $('#ex').onclick = () => { audioOn(); if (sv.exp) route(''); else startTrip(); }; $('#ws').onclick = () => { audioOn(); workshop(); }; $('#co').onclick = () => { audioOn(); cores(); }; $('#ch').onclick = () => { audioOn(); goals(); }; $('#hp').onclick = () => { audioOn(); help(); };
  }
  const panel = html => { const p = el(`<div class="box stair">${html}</div>`, 'panel'); ui.querySelectorAll('.panel').forEach(q => q.remove()); ui.append(p); const c = p.querySelector('.cl'); if (c) c.onclick = () => menu(true); return p; };
  const METAIC = { hull: 'plating', drill: 'drill', greed: 'prospector', engine: 'thrusters', pulse: 'echo', head: 'overdrive', reroll: 'dice', sonar: 'radar', choice: 'cards', revive: 'heal' };
  function workshop() {
    const p = panel(`<div class="head"><div><h1>Workshop</h1><p class="sub">Permanent. You have <span class="lumen">${sv.lumen} lumen</span>.</p></div><button class="alt stair cl">Back</button></div><div class="list pic">${Object.keys(META).map(id => { const M = META[id], l = sv.meta[id] || 0, full = l >= M.max, c = metaCost(id, l); return `<button class="it stair ${!full && c > sv.lumen ? 'poor' : ''}" data-id="${id}" ${full || c > sv.lumen ? 'disabled' : ''}>${icon(METAIC[id])}<b>${M.name}</b><span>${M.desc}</span><em>${full ? 'Max' : c}</em><i class="pips" style="background:linear-gradient(90deg,#c4fcff ${l / M.max * 100}%,#fff5dc24 0)"></i></button>`; }).join('')}</div>`);
    p.querySelectorAll('.it').forEach(b => b.onclick = () => { const id = b.dataset.id, l = sv.meta[id] || 0, c = metaCost(id, l); if (sv.lumen < c || l >= META[id].max) return; sv.lumen -= c; sv.meta[id] = l + 1; save(); snd('evo', .6); const y = p.querySelector('.box').scrollTop; workshop(); $('.box').scrollTop = y; });
  }
  // ---- challenges ----
  const prize = id => RELICS[id] ? ['relic', RELICS[id]] : SHOP[id] ? ['shop item', SHOP[id]] : ['ship', CORES[id]], prizeIcon = id => CORES[id] ? `<canvas data-ship="${id}"></canvas>` : icon(id), paintShips = () => ui.querySelectorAll('[data-ship]').forEach(c => shipPic(c.dataset.ship, hex(PLANETS[sv.planet].edge), c));
  const GOALIC = { thrift: 'wallet', quiet: 'quiet', graves: 'shovel', solo: 'one', bare: 'bare', gas: 'fuse', fast: 'overclock', close: 'thread', nests: 'nest', clean: 'shield', ships: 'ship', burn: 'cold', press: 'gauge', haul: 'route', bloom: 'star' };
  const goalRow = (k, news) => { const g = GOALS[k], [kind, q] = prize(g.gives), done = sv.goals[k]; return `<div class="it stair ${done ? 'sel' : ''}">${icon(GOALIC[k])}<b>${news ? 'Challenge done: ' : ''}${g.name}</b>${news ? '' : `<span>${g.desc}</span><em>${done ? 'Done' : g.saved ? `${g.n(null, sv)} of ${g.of}` : ''}</em>`}<small>${prizeIcon(g.gives)}${done ? 'Unlocked' : 'Unlocks'} ${kind}: <b>${q.name}.</b> ${q.desc}</small></div>`; };
  function goals() { panel(`<div class="head"><div><h1>Challenges</h1><p class="sub">Each one unlocks something new, from your next run on. They are checked when a heart dies. In an expedition, only the first planet counts, except where it says to win the expedition.</p></div><button class="alt stair cl">Back</button></div><div class="list goals">${Object.keys(GOALS).map(k => goalRow(k)).join('')}</div>`); paintShips(); }
  // what this run would complete if the heart died now, plus counts under way
  const onTrack = () => { const l = Object.keys(GOALS).filter(k => { const g = GOALS[k]; return !sv.goals[k] && !g.saved && (g.trip ? trip : !trip || !trip.stop) && (g.of ? g.n(run, sv) > 0 : goalMet(g, run, sv)); }).map(k => GOALS[k].of ? `${GOALS[k].name} (${Math.min(GOALS[k].of, GOALS[k].n(run, sv))} of ${GOALS[k].of})` : GOALS[k].name); return l.length ? `<p class="sub">Challenges on track: ${l.join(', ')}.</p>` : ''; };
  function award(won) { got = []; if (!won) return; if (!trip || !trip.stop) sv.ships[run.core] = 1; for (const k in GOALS) { const g = GOALS[k]; if (!sv.goals[k] && (g.trip ? trip && trip.stop + 1 === EXP.stops : !trip || !trip.stop) && goalMet(g, run, sv)) { sv.goals[k] = 1; got.push(k); if (CORES[g.gives]) sv.cores.push(g.gives); } } save(); }
  const gotHTML = () => got.length ? `<div class="list goals got">${got.map(k => goalRow(k, true)).join('')}</div>` : '';
  function cores() {
    const p = panel(`<div class="head"><div><h1>Ships</h1><p class="sub">Your hull and starting weapon. You have <span class="lumen">${sv.lumen} lumen</span>.</p></div><button class="alt stair cl">Back</button></div><div class="list pic ships">${Object.keys(CORES).map(id => { const C = CORES[id], own = sv.cores.includes(id), by = Object.keys(GOALS).find(k => GOALS[k].gives === id), no = !own && (by || C.cost > sv.lumen); return `<button class="it stair ${sv.core === id ? 'sel' : ''} ${no ? 'poor' : ''}" data-id="${id}" ${no ? 'disabled' : ''}><canvas></canvas><b>${C.name}</b><span>${C.desc}${!own && by ? ` Unlock it with the challenge ${GOALS[by].name}.` : ''}</span><em>${sv.core === id ? 'In use' : own ? 'Use' : by ? 'Locked' : C.cost}</em></button>`; }).join('')}</div>`);
    p.querySelectorAll('.it').forEach(b => shipPic(b.dataset.id, hex(PLANETS[sv.planet].edge), b.querySelector('canvas')));
    p.querySelectorAll('.it').forEach(b => b.onclick = () => { const id = b.dataset.id; if (!sv.cores.includes(id)) { if (!(sv.lumen >= CORES[id].cost)) return; sv.lumen -= CORES[id].cost; sv.cores.push(id); snd('evo', .6); } else snd('click', .5); sv.core = id; save(); cores(); });
  }
  const HELPIC = { Move: 'agora', Aim: 'hunter', Pulse: 'echo', Heartbeat: 'arrhythm', Levels: 'up', Cash: 'interest', Rock: 'prospector', Expedition: 'route', Pressure: 'gauge', Challenges: 'cup', Evolve: 'star' };
  const HELP = () => `<div class="keys"><b>Move</b><span>${touch ? 'Drag anywhere' : 'WASD (ZQSD on AZERTY), arrows, or hold the left mouse button'}</span><b>Aim</b><span>${touch ? 'The way you drag' : 'Mouse. Only the Shard Cannon and Railgun need aiming.'}</span><b>Pulse</b><span>${touch ? 'Round button' : 'Space or right click'}. Blasts rock, shots and antibodies around you.</span><b>Heartbeat</b><span>The closer you are to the core, the faster it beats and the stronger the antibodies. The trace at the top shows the next beat. When the spike reaches the dot, broken rock grows back around you and antibodies hatch. It always leaves you a small pocket, so clear more space before the beat or you fight in a closet.</span><b>Levels</b><span>Breaking rock and killing antibodies fills the bar at the top. Every level is a free upgrade.</span><b>Cash</b><span>${touch ? 'Tap the cash button' : 'Press E'} to open the shop and buy boosts for this run. Leftover cash is lost when the run ends.</span><b>Rock</b><span>Yellow gold and purple gems pay well. Green pockets explode. Pink sap repairs you. Pale blue lumen is permanent currency. White boxes hold relics.</span><b>Expedition</b><span>Three planets with one ship. After each heart you choose where to fly next, and what you get on arrival. Everything on your ship comes along, and each new planet gives you room for one more weapon, one more module and more levels of the lasting shop boosts. Each one is also tougher than the last. You can stop between planets and continue later, but leaving during a planet ends the expedition.</span><b>Pressure</b><span>Optional difficulty, set per planet in the menu. Killing a planet's heart unlocks Pressure 1 there, and each win at your highest level unlocks the next. Every level makes rock, antibodies and the heart tougher, and pays more cash, XP and lumen. In an expedition it applies to all three planets.</span><b>Challenges</b><span>Goals that unlock new relics, ships and shop items. See the list in the menu, and pause to see which ones this run is on track for.</span><b>Evolve</b><span>Get a weapon to level ${EVO_LV} and own its matching module. The card names it.</span></div>`.replace(/<b>(\w+)<\/b>/g, (m, k) => HELPIC[k] ? `<b>${icon(HELPIC[k])}${k}</b>` : m);
  function help() { panel(`<div class="head"><h1>How to play</h1><button class="alt stair cl">Back</button></div><br>${HELP()}`); }
  const seed = () => Math.random() * 1e9 | 0, first = () => ({ planet: sv.planet, seed: seed(), meta: sv.meta, done: sv.goals, core: sv.core, pressure: sv.press });
  function start() { trip = null; launch(first()); }
  function startTrip() { trip = { start: sv.planet, press: sv.press, stop: 0, seen: [sv.planet] }; launch(first()); }
  function flyTo(i) { const e = sv.exp, o = e && e.options[i]; if (!o || performance.now() < armed) return; snd('pick', .6, 1); trip = { start: e.start, press: e.press, stop: e.stop, seen: [...e.seen, o.planet] }; sv.exp = null; launch({ planet: o.planet, seed: o.seed, gift: o.gift, meta: sv.meta, done: sv.goals, core: e.core, pressure: e.press, carry: e.carry, ...expStop(e.start, e.stop) }); }
  function launch(opt) { run = createRun(opt); banked = run.lumen; shown = null; crate = false; sv.runs++; save(); mode = 'play'; acc = 0; slow = 1; loadKey = ''; mapT = 0; hintT = 0; $('#hint').classList.remove('on'); theme(run.P); R.reset(run); ui.replaceChildren(); hud.hidden = false; document.body.classList.toggle('touch', touch); wantPulse = false; }
  function pause() { mode = 'pause'; if (grindG) grindG.gain.value = 0; const p = el(`<div class="box stair"><h1>Paused</h1><p class="sub">${run.P.name}, ${Math.round(run.depth * 100)}% down${trip ? `, planet ${trip.stop + 1} of ${EXP.stops}` : ''}</p>${onTrack()}${HELP()}<br><div class="row"><button class="go stair" id="rs">${icon('drill')}Resume</button><button class="alt stair" id="ab">End ${trip ? 'expedition' : 'run'}, keep ${run.lumen} lumen</button></div></div>`, 'panel'); p.id = 'pz'; ui.append(p); $('#rs').onclick = resume; $('#ab').onclick = () => { if (run.phase === 'collapse' || run.phase === 'won') return finish(true); bank(); tally(false); run = null; menu(); }; }
  function resume() { const p = $('#pz'); if (p) p.remove(); mode = 'play'; prev = performance.now(); acc = 0; }
  // records and unlocks: only a run at the planet's own difficulty counts, so not the later stops of an expedition
  function tally(won) {
    const P = run.P, i = run.pIdx; let note = ''; award(won); if (trip && trip.stop) return note; sv.best[P.id] = Math.max(sv.best[P.id] || 0, won ? 1 : run.best);
    if (won) { sv.wins[P.id] = (sv.wins[P.id] || 0) + 1; if (i + 1 < PLANETS.length && sv.open < i + 2) { sv.open = i + 2; note = `${PLANETS[i + 1].name} is open.`; } const pm = sv.pmax[P.id] || 0; if (run.pressure >= pm) { sv.pmax[P.id] = run.pressure + 1; note += ` Pressure ${run.pressure + 1} unlocked here: tougher, and it pays more.`; } if (i === 4 && !run.pressure) note = 'Every heart is quiet. ' + note; } save(); return note;
  }
  const finish = won => won && trip && trip.stop + 1 < EXP.stops ? land() : results(won);
  function land() {
    bank(); const note = tally(true), left = PLANETS.map((_, i) => i).filter(i => !trip.seen.includes(i)), gifts = Object.keys(GIFTS).filter(g => g !== 'repair' || run.p.hp < run.p.max * .9), take = a => a.splice(Math.random() * a.length | 0, 1)[0];
    sv.exp = { start: trip.start, press: trip.press, core: run.core, stop: trip.stop + 1, seen: trip.seen, carry: run.carry(), options: [0, 1].map(() => ({ planet: take(left), gift: take(gifts), seed: seed() })) }; save(); route(note);
  }
  const TRAITIC = { amber: 'fuse', glacine: 'cold', mycora: 'nest', cinder: 'ember', null: 'arrhythm' }, GIFTIC = { repair: 'heal', upgrade: 'up', relic: 'crate' };
  function route(note) {
    mode = 'route'; hud.hidden = true; if (grindG) grindG.gain.value = 0; armed = performance.now() + 500; const e = sv.exp, c = e.carry;
    const p = el(`<h1>${e.stop} of ${EXP.stops} hearts killed</h1><p class="sub">${note ? note + '<br>' : ''}Choose the next planet. It will be tougher, but your ship gets room for one more weapon and one more module, and the shop sells more levels of its lasting boosts. Everything on board and $${money(c.cash)} come with you. Hull on arrival: ${Math.round(Math.max(.5, c.hp) * 100)}%.</p>${got.length ? `<p class="sub got">Challenge done: ${got.map(k => `<b>${GOALS[k].name}</b> (unlocked ${prize(GOALS[k].gives)[0]}: ${prize(GOALS[k].gives)[1].name})`).join(', ')}.</p>` : ''}<div class="cards">${e.options.map((o, i) => { const P = PLANETS[o.planet], g = GIFTS[o.gift]; return `<button class="card stair trip" data-i="${i}" style="--c:${P.edge}"><canvas width="26" height="26"></canvas><h3>${P.name}${touch ? '' : ` <kbd>[${i + 1}]</kbd>`}</h3><p>${icon(TRAITIC[P.id])}${P.trait}</p><span class="ev">${icon(GIFTIC[o.gift])}<b>${g.name}.</b> ${g.desc}</span></button>`; }).join('')}</div><div class="row"><button class="alt stair" id="sv">${icon('save')}Save and stop${touch ? '' : ' [Esc]'}</button><button class="alt stair" id="en">${icon('flag')}End expedition</button></div>`, 'draft');
    ui.replaceChildren(p); p.querySelectorAll('.card').forEach((b, i) => { b.querySelector('canvas').getContext('2d').drawImage(disc(PLANETS[e.options[i].planet]), 0, 0); b.onclick = () => flyTo(i); });
    $('#sv').onclick = () => menu(); $('#en').onclick = q => { const b = q.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.lastChild.data = 'Really end it?'; return; } sv.exp = null; save(); menu(); };
  }
  function results(won) {
    bank(); const note = tally(won), P = run.P, i = run.pIdx, T0 = run.before + run.t, names = trip && trip.seen.map(q => PLANETS[q].name); mode = 'over'; hud.hidden = true; if (won && trip) { const k = PLANETS[trip.start].id; sv.trips[k] = (sv.trips[k] || 0) + 1; save(); }
    const st = Object.entries(run.stat).filter(q => q[0] !== 'collapse').sort((a, b) => b[1] - a[1]).slice(0, 6), top = st[0] ? st[0][1] : 1, nm = { core: 'Core contact', gas: 'Gas pockets', pulse: 'Pulse', antibodies: 'Antibodies', collapse: 'Collapse', magma: 'Magma', borer: 'Borers', fuse: 'Long Fuse', heart: 'The heart', brute: 'Brutes', orb: 'Stray shots', thorns: 'Bristle', volatile: 'Volatile' };
    const T = `${T0 / 60 | 0}:${String(T0 % 60 | 0).padStart(2, '0')}`, mins = sv.lumen, next = Object.keys(META).filter(k => (sv.meta[k] || 0) < META[k].max && metaCost(k, sv.meta[k] || 0) <= mins).length;
    const p = el(`<div class="box stair"><canvas class="t"></canvas><p class="sub">${won ? trip ? `Expedition complete. ${names[0]}, ${names[1]} and ${names[2]} are dead.` : `${P.name} is dead. ${note}` : `Killed by ${run.killer}, ${Math.round(run.best * 100)}% of the way to the heart${trip ? ` of ${P.name}. ${trip.stop} of ${EXP.stops} hearts killed` : ''}.`}</p><div class="facts"><div><b>$${money(run.earned)}</b><span>earned</span></div><div><b>${T}</b><span>time</span></div><div><b>${(run.eaten).toLocaleString('en-US')}</b><span>cells eaten</span></div><div><b>${run.kills}</b><span>antibodies</span></div><div><b class="lumen">+${run.lumen}</b><span>lumen</span></div></div>${gotHTML()}
      <div class="res">${st.map(([k, v]) => { const w = run.w.find(q => q.id === k); return `<div><span>${w ? (w.evo ? WEAPONS[k].evo : WEAPONS[k].name) : nm[k] || k}</span><i style="width:${Math.max(1, v / top * 100)}%"></i><span>$${money(v)}</span></div>`; }).join('')}</div><div class="row"><button class="go stair" id="ag">${icon(trip ? 'route' : 'drill')}${trip ? 'New expedition' : won && i + 1 < PLANETS.length ? 'Next planet' : 'Dig again'}</button><button class="alt stair" id="wk">${icon('wrench')}Workshop <span class="lumen">${sv.lumen}</span>${next ? ` (${next} affordable)` : ''}</button><button class="alt stair" id="mn">${icon('home')}Menu</button></div></div>`, 'panel');
    ui.replaceChildren(p); pixelText(p.querySelector('.t'), won ? 'DEVOURED' : 'DIGESTED', Math.min(7, (Math.min(innerWidth, 700) - 90) / 60), won ? P.edge : '#ff4452', won ? P.rock : '#5a141c'); paintShips();
    if (trip) { sv.planet = trip.start; sv.press = trip.press; save(); } else if (won && i + 1 < PLANETS.length) { sv.planet = i + 1; sv.press = 0; save(); } armed = performance.now() + 500;
    $('#ag').onclick = () => { if (performance.now() > armed) (trip ? startTrip : start)(); }; $('#mn').onclick = () => menu(); $('#wk').onclick = () => { menu(); workshop(); };
  }

  // ---- loop ----
  const SHIFT = () => innerWidth > 760 ? { ox: -Math.min(260, innerWidth * .2), oy: 0 } : { ox: 0, oy: innerHeight * .24 };
  function frame(now) {
    const dt = clamp((now - prev) / 1000, 0, .05); prev = now; if (!run) return;
    if (mode === 'play' || mode === 'menu' || mode === 'over') {
      const menuMode = mode === 'menu', stop = run.draft || run.relicPick; slow += (1 - slow) * Math.min(1, dt * 1.6); acc += stop ? 0 : dt * slow; let n = 0;
      while (acc >= 1 / 60 && n++ < 4) { acc -= 1 / 60; if (mode === 'over') break; const inp = menuMode ? { aim: run.p.aim + .02 } : input(); if (menuMode && run.foes.length > 14) run.foes.length = 14; run.step(1 / 60, inp); if (run.draft || run.relicPick || run.phase === 'dead') break; } if (n > 4) acc = 0;
      for (const e of run.fx) { R.event(e, run); if (!menuMode && SOUND[e[0]]) SOUND[e[0]](e); if (e[0] === 'hurt') hullHit(); if (e[0] === 'dead') { slow = .15; arrive = 1.3; } if (e[0] === 'win') { slow = .25; arrive = .4; } if (e[0] === 'evo') slow = .3; if (e[0] === 'boss') { slow = .4; } } run.fx.length = 0;
      if (grindG) { const g = Math.min(.5, dug * .06) * (mode === 'play' && !stop ? 1 : 0); grindG.gain.value += (g - grindG.gain.value) * Math.min(1, dt * 5); dug *= Math.pow(.02, dt); }
      if (mode === 'play') { hudStep(dt); if (!stop) hints(); if (hintT > 0 && !stop && (hintT -= dt) <= 0) { $('#hint').classList.remove('on'); hintT = -.4; } if (run.draft && shown !== run.draft.cards) showDraft(); else if (run.relicPick && shown !== run.relicPick) showRelics(); if (run.phase === 'dead' || run.phase === 'won') { if ((arrive -= dt) <= 0) finish(run.phase === 'won'); } }
    }
    const m = mode === 'menu', s = m ? SHIFT() : {}; R.draw(run, mode === 'pause' || mode === 'shop' ? 0 : dt, { menu: m, calm, sonar: sv.meta.sonar || 0, stick: mode === 'play' && !run.draft && !run.relicPick ? stick : null, dim: mode === 'pause' || mode === 'over' || mode === 'shop' || mode === 'route' ? .3 : run.draft || run.relicPick ? .34 : $('.panel') ? .4 : 1, ...s });
  }
  const loop = t => { frame(t); requestAnimationFrame(loop); };
  setMute(sv.mute); R.resize(); menu(); requestAnimationFrame(t => { prev = t; loop(t); });
  window.__game = { get run() { return run; }, get mode() { return mode; }, get sv() { return sv; }, frame, start, startTrip, flyTo, menu, results, R, keys, save, step: (n, inp) => { for (let i = 0; i < n; i++) run.step(1 / 60, inp || {}); } };
})();
