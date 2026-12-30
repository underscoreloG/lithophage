// ---------- PIXELS: every texture and sprite is drawn here by code, ----------
// Rock has 4 art pixels per cell. Sprites are written in the same units but rasterized SK times finer, with a height for each pixel.
// Sprite texel: R tone, G color slot, B glow, A solid. Slots: 0 metal, 1 tint, 2 glass, 3 gold, 4 red, 5 hazard paint.
const SK = 4, SPR = 64 * SK, SP = { ship: 0, mite: 3, borer: 4, spitter: 5, mender: 6, brute: 7, heart: 8, bomb: 9, missile: 10 }, SPN = 11;
function pixGrid() {
  const a = new Uint8Array(SPR * SPR * 4), H = new Float32Array(SPR * SPR), M = SPR / 2, f0 = v => Math.ceil(v * SK - .5 - 1e-6), f1 = v => Math.floor(v * SK - .5 - 1e-6);
  const raw = (i, j, t, c = 0, e = 0, h = 1) => { if (i < 1 - M || j < 1 - M || i > M - 2 || j > M - 2) return; const k = (j + M) * SPR + i + M, n = k * 4; a[n] = clamp(t, 0, 1) * 255; a[n + 1] = c * 32; a[n + 2] = clamp(e, 0, 1) * 255; a[n + 3] = 255; H[k] = h; };
  const g = {
    a, H, has: (i, j) => a[((j + M) * SPR + i + M) * 4 + 3] > 0,
    // f gets the pixel center and returns [tone, slot, glow, height] or nothing
    fill(x0, y0, x1, y1, f) { for (let j = f0(y0); j <= f1(y1); j++) for (let i = f0(x0); i <= f1(x1); i++) { const q = f((i + .5) / SK, (j + .5) / SK); if (q) raw(i, j, ...q); } },
    set(x, y, t, c, e, h = 1.6) { g.fill(x - .5, y - .5, x + .5, y + .5, () => [t, c, e, h]); },
    both(x, y, t, c, e, h) { g.set(x, y, t, c, e, h); g.set(x, -y, t, c, e, h); },
    // rounded bar with soft edges, mirrored on the other side of the ship
    box(x0, y0, x1, y1, t, c = 0, e = 0, z = 1.2) { x0 -= .5; y0 -= .5; x1 += .5; y1 += .5; const hy = (y1 - y0) / 2, cy = (y0 + y1) / 2, cr = hy > .9 ? .45 : 0; for (const s of [1, -1]) g.fill(x0, s > 0 ? y0 : -y1, x1, s > 0 ? y1 : -y0, (x, y) => { const v = Math.abs(y * s - cy) / hy, ex = Math.min(x - x0, x1 - x); if (ex < cr && v > 1 - cr / hy) return; return [t + (ex < .5 ? -.08 : 0) + (v < .35 ? .05 : 0), c, e, z + Math.sqrt(Math.max(0, 1 - v * v * .9)) * Math.min(1.6, hy)]; }); },
    disc(cx, cy, r, f, z = 1.4) { g.fill(cx - r - .5, cy - r - .5, cx + r + .5, cy + r + .5, (x, y) => { const d = Math.hypot(x - cx, y - cy); if (d > r + .2) return; const q = f(x, y, d); return q && [q[0], q[1] || 0, q[2] || 0, q[3] ?? z + Math.sqrt(Math.max(0, 1 - (d / (r + .4)) ** 2)) * r * .45]; }); },
    // dark outline, then surface normals from the height map: that is what lets the light move over the hull
    done(dome) {
      if (dome) { dome *= SK / 2; let cur = new Uint8Array(SPR * SPR); for (let k = 0; k < cur.length; k++) cur[k] = a[k * 4 + 3] ? 1 : 0; for (let p = 0; p < dome; p++) { const nx = cur.slice(); for (let k = SPR; k < cur.length - SPR; k++) if (cur[k]) { if (cur[k - 1] && cur[k + 1] && cur[k - SPR] && cur[k + SPR]) H[k] += Math.sqrt(1 - p / dome) * 1.6 / SK; else nx[k] = 0; } cur = nx; } }
      const o = [], n = new Uint8Array(SPR * SPR * 4).fill(128); const T = SK / 2; for (let j = 4 - M; j < M - 4; j++) for (let i = 4 - M; i < M - 4; i++) if (!g.has(i, j) && (g.has(i - T, j) || g.has(i + T, j) || g.has(i, j - T) || g.has(i, j + T) || g.has(i - 1, j - 1) || g.has(i + 1, j + 1) || g.has(i - 1, j + 1) || g.has(i + 1, j - 1))) o.push([i, j]);
      for (let k = SPR + 1; k < H.length - SPR - 1; k++) if (a[k * 4 + 3]) { n[k * 4] = clamp(.5 + (H[k - 1] - H[k + 1]) * .21 * SK, 0, 1) * 255; n[k * 4 + 1] = clamp(.5 + (H[k - SPR] - H[k + SPR]) * .21 * SK, 0, 1) * 255; }
      for (const [i, j] of o) raw(i, j, .03, 0, 0, 0); return { a, n };
    },
  };
  return g;
}

// ---- the mining ship. Nose is +x. w = weapons in the order you got them, m = module levels. ----
const SHIP = { // half width, length behind the cockpit, paint slot, glass slot
  pilgrim: { h: 6, l: 9, p: 5, g: 2 }, weaver: { h: 5, l: 10, p: 2, g: 1 }, grinder: { h: 8, l: 9, p: 3, g: 2 }, prism: { h: 5, l: 8, p: 1, g: 4 }, brood: { h: 7, l: 8, p: 4, g: 3 }, mortar: { h: 8, l: 8, p: 4, g: 3 }, thorn: { h: 6, l: 11, p: 3, g: 4 }, lancer: { h: 5, l: 11, p: 3, g: 1 },
};
// Weapon mounts: each one is drawn at (x, y) and mirrored. l = level 1 to 4, e = evolved.
const GUN = {
  cannon(g, x, y, l, e) { g.box(x - 3, y - 1, x + 1, y + 1, .5); g.box(x + 2, y, x + 3 + l, y, .85); if (l > 1) g.box(x + 2, y + 1, x + 2 + l, y + 1, .6); if (l > 2) g.box(x + 2, y - 1, x + 2 + l, y - 1, .6); g.both(x + 4 + l, y, e ? 1 : .3, e ? 1 : 0, e ? 1 : 0); g.both(x - 1, y, .9, 5); },
  spiral(g, x, y, l, e) { const r = 1.3 + l * .28; for (const s of [y, -y]) { g.disc(x, s, r, (i, j, d) => d < 1.1 ? [1, 1, .9] : [d < 1.6 ? .3 : .6]); for (let k = 0; k < 3 + l; k++) { const a = k * TAU / (3 + l) + .3; g.set(x + Math.cos(a) * (r + 1.4), s + Math.sin(a) * (r + 1.4), .95, e ? 1 : 0, e ? 1 : 0); } } },
  bomb(g, x, y, l, e) { const r = 1.8 + l * .4; for (const s of [y, -y]) g.disc(x, s, r, (i, j, d) => { const q = d - (r - 1.3); return q < 0 ? [e ? 1 : .05 + .1 * (d < r - 2), e ? 1 : 0, e ? 1 : 0, .4] : [q < .4 ? .4 : .8, 0, 0, 3 - Math.abs(q - .8)]; }); if (l > 2) g.box(x - 4, y, x - 3, y, .7, 5); },
  bolt(g, x, y, l, e) { const n = 1 + (l >> 1); y -= n; for (let k = 0; k <= n; k++) g.both(x, y + k, k % 2 ? .35 : .9, k % 2 ? 0 : 3); const t = y + n + 1; g.box(x - 1, t, x + 1, t, 1, 2, 1); g.both(x, t + 1, 1, 2, 1); if (e) { g.both(x - 2, t + 1, 1, 1, 1); g.both(x + 2, t + 1, 1, 1, 1); } g.box(x - 2, y - 1, x + 2, y - 1, .5); },
  saw(g, x, y, l, e) { const r = 1.7 + l * .33; for (const s of [y, -y]) { g.disc(x, s, r, (i, j, d) => [d < .8 ? .12 : d < 1.4 ? .95 : Math.abs(d - r * .72) < .3 ? .5 : .78, 0, 0, d < 1.4 ? 2.6 : 1.8 - d * .15]); for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + .4; g.set(x + Math.cos(a) * (r + 1), s + Math.sin(a) * (r + 1), 1, e ? 1 : 0, e ? 1 : 0); } } },
  rail(g, x, y, l, e) { g.box(x - 5, y - 1, x + 4 + l * 2, y - 1, .8); g.box(x - 5, y + 1, x + 4 + l * 2, y + 1, .6); g.box(x - 4, y, x + 3 + l * 2, y, 1, 1, e ? 1 : .55); g.box(x - 6, y - 1, x - 5, y + 1, .4); },
  swarm(g, x, y, l, e) { const n = l > 2 ? 3 : 2; g.box(x - 3, y - 1, x + n, y + (l > 1 ? 2 : 1), .45); for (let k = 0; k < n; k++) { g.both(x - 1 + k * 2 - (n > 2 ? 1 : 0), y, 1, e ? 1 : 4, e ? 1 : .5); if (l > 1) g.both(x - 1 + k * 2 - (n > 2 ? 1 : 0), y + 2, 1, e ? 1 : 4, e ? 1 : .5); } },
  beam(g, x, y, l, e) { const r = 1.6 + l * .35; for (const s of [y, -y]) g.disc(x, s, r, (i, j, d) => d < r - .9 ? [d < r * .4 ? 1 : .8, 1, 1] : [.8, 3, 0, 2.6]); g.box(x + 2, y, x + 2 + l, y, .9, 3); if (e) g.box(x + 3 + l, y, x + 4 + l, y, 1, 1, 1); },
};
function shipSprite(core, w, m, frame, b = {}, rel = 0) { // b = shop boosts, rel = number of relics
  const g = pixGrid(), B = SHIP[core], h = B.h, n = id => m[id] || 0;
  // engines, longer and doubled with Thrusters
  const en = 11 + Math.min(3, n('thrusters')); g.box(-B.l - en + 9, 2, -B.l + 1, 4, .38); g.box(-B.l - en + 8, 2, -B.l - en + 9, 4, .75); if (n('thrusters')) { g.box(-B.l - 1, h, -B.l + 3, h + 1, .5); g.box(-B.l - 3, h, -B.l - 2, h + 1, .8); }
  // cargo pods bulge with Prospector
  for (let k = 0; k < Math.min(3, n('prospector')); k++) g.box(-B.l + 1 + k * 4, h, -B.l + 3 + k * 4, h + 2, .75, 3);
  // stub wings and weapon mounts, front pair first
  const half = q => ({ cannon: 1, spiral: 2.6 + q.lv * .28, bomb: 1.8 + q.lv * .4, bolt: 2 + (q.lv >> 1), saw: 2.6 + q.lv * .33, rail: 1, swarm: 1.5, beam: 1.6 + q.lv * .35 })[q.id], col = [h - 1, h - 1, h - 3];
  // 1st and 2nd weapon sit against the hull, 3rd and 4th on struts outside them, 5th and 6th (expeditions only) on a tail boom: outside the others they would stick out of the pocket that regrown rock leaves
  const slots = w.map((q, i) => { const c = i > 3 ? 2 : i & 1, r = half(q), y = Math.round(col[c] + r + (i > 1 ? 0 : 1)); col[c] = y + r; return [[3, -6, -15][c], y]; }); if (w.length > 4) g.box(-15, h - 3, -B.l + 2, h - 2, .5); w.forEach((q, i) => g.box(slots[i][0] - 1, h - 2, slots[i][0], Math.max(h, slots[i][1]), .36));
  // hull: one rounded armored shell with plates, seams, rivets and scratches
  const nose = x => h - Math.max(0, x - 4) * .8 - Math.max(0, -B.l + 2 - x), wear = (x, y) => { const v = Math.sin(x * 91.7 + y * 47.3) * 9301.7; return v - Math.floor(v); };
  g.fill(-B.l - .5, -h - .5, 8.5, h + .5, (x, y) => { const b = Math.abs(y), lim = nose(x) + .4; if (b > lim) return; const v = b / (h + .4), z = 2.2 + 3.2 * Math.sqrt(1 - v * v * .94), w = wear(x * 2, y * 2);
    if (x > -2.5 && x < 1.5 && b > 1.6 && b < h - .8) { const s = ((x + b) % 4 + 4) % 4 < 2; return [s ? .92 - w * .1 : .12, s ? 5 : 0, 0, z + .25]; } // hazard stripes
    const seam = Math.abs(x + 3) < .3 || Math.abs(x + B.l - 2.2) < .3 || Math.abs(b - h * .52) < .28 && x < -3 || Math.abs(x - 1.75) < .28; if (seam) return [.22, 0, 0, z - .7];
    if (x < -3.4 && x > -B.l + 2.6 && b > h * .52 + .4 && b < h - .9) return [.85 - w * .12, B.p, 0, z + .2]; // painted panel
    return [(b > lim - .9 ? .9 : .64) + (w > .93 ? .16 : w < .06 ? -.12 : 0), 0, 0, z]; });
  for (const [x, y] of [[-B.l + 3.4, 1], [-4.2, 1], [-B.l + 1, h - 1.6], [2.6, h - 1.2], [4, h - 1.2]]) for (const s of [1, -1]) g.fill(x - .25, y * s - .25, x + .3, y * s + .3, () => [1, 0, 0, 7]);
  // Plating bolts armor along the sides
  for (let k = 0; k < Math.min(4, n('plating')); k++) { g.box(-7 + k * 3, h, -6 + k * 3, h + 1, .98); }
  // Overclock opens glowing vents
  for (let k = 0; k < Math.min(4, n('overclock')); k++) g.box(-B.l + 3 + (k >> 1) * 2, k & 1 ? 3 : 1, -B.l + 3 + (k >> 1) * 2, k & 1 ? 4 : 1, 1, 1, .9);
  // cockpit: framed canopy with a glint
  g.fill(1, -3, 8, 3, (x, y) => { const d = (x - 4.4) ** 2 / 9 + y * y / 6.4; if (d > 1.12) return; if (d > .8) return [.3, 0, 0, 5.6]; const gl = Math.abs(x - y * .8 - 4.9) < .45 && y < .6; return [gl ? 1 : .86 - (x < 3.4 ? .25 : 0) - Math.max(0, y) * .12, gl ? 0 : B.g, gl ? .8 : .45, 5.4 + 2 * Math.sqrt(1 - d)]; });
  // drill nose: wider with Wide Bore, the thread turns with the frame
  const bw = 4.2 + Math.min(3, n('bore')) * .8, dia = b.drill || 0, bl = 8.6 + Math.min(2, n('bore')) + Math.min(dia, 5) * .4 + Math.max(0, dia - 5) * .2; g.fill(7.5, -Math.min(h - 1.5, 4.6), 9, Math.min(h - 1.5, 4.6), (x, y) => [Math.abs(y * 2 % 2) < .6 ? .2 : .42, 0, 0, 4 - Math.abs(y) * .3]);
  g.fill(8.5, -bw - .5, 9 + bl, bw + .5, (x, y) => { const r = bw * (1 - (x - 8.5) / bl) + .2, v = y / r; if (Math.abs(v) > 1) return; const s = (((x + y * .9 + Math.sqrt(1 - v * v) * 1.2 + frame * 1.34) % 4) + 4) % 4, z = 2 + Math.sqrt(1 - v * v) * r * .9; return s < 1.1 ? [.2, 0, 0, z - .9] : s < 1.6 ? [1, 0, 0, z + .4] : s < 3 ? [dia ? .95 : .78, dia ? 2 : 3, dia * .07, z] : [.6, dia ? 2 : 3, 0, z - .3]; });
  // shop boosts: Hot Ammo is a row of glowing red cells on the spine, Bulkhead clamps gold ribs over the edges, Diamond Bit is the blue drill above
  const cell = Math.min(1.35, (B.l - 1.5) / Math.max(1, (b.ammo || 0) - 1)); // more than 5 (expeditions) sit closer together, clear of the cockpit
  for (let k = 0; k < (b.ammo || 0); k++) { const x = -B.l + 1.2 + k * cell; g.fill(x, -.75, x + cell / 1.5, .75, () => [1, 4, .9, 7]); }
  for (let k = 0; k < (b.armor || 0); k++) { const x = k < 5 ? -4.6 + k * 2.2 : -3.5 + (k - 5) * 2.2; g.fill(x, -h - 1, x + 1.1, h + 1, (X, y) => { const q = Math.abs(y); if (q > nose(X) + 1 || q < nose(X) - 1.6) return; return [q > nose(X) + .5 ? 1 : k < 5 ? .8 : .6, 3, 0, 6.5]; }); } // ribs 6 to 9 close the gaps
  // relics: one lit crystal each, in two rows along the back
  for (let k = 0; k < Math.min(rel, 16); k++) { const x = -B.l + 2.4 + (k >> 1) * 1.75, y = (k & 1 ? -1 : 1) * (h * .52 + .1); g.fill(x - .75, y - .75, x + .75, y + .75, (X, Y) => { const d = Math.abs(X - x) + Math.abs(Y - y); return d > 1.15 ? null : d > .7 ? [.05, 0, 0, 6.6] : [1, 2, .95, 7]; }); }
  // sensors: Reach is a mast, Fault Finder a crystal, Caliber ammo drums
  if (n('reach')) { const l = 2 + Math.min(4, n('reach')); for (let k = 0; k < l; k++) g.both(-B.l - k * .7, h - 2 + k, .7); g.both(-B.l - l * .7, h - 2 + l, 1, 4, 1); }
  for (let k = 0; k < Math.min(3, n('fault')); k++) { g.both(8 - k, 5 + k * .5, 1, 2, .9); }
  if (n('caliber')) for (let k = 0; k < Math.min(3, n('caliber')); k++) g.box(-1 + k * 2, h, -1 + k * 2, h, 1, 3);
  for (const rails of [true, false]) w.forEach((q, i) => (q.id === 'rail') === rails && GUN[q.id](g, slots[i][0], slots[i][1], q.lv, q.evo));
  return g.done();
}

// a still picture of a ship with its starting weapon, for the menus. Same light and colors as the sprite shader. Crop: 42x30 units
function shipPic(core, tint, cv) {
  const q = shipSprite(core, [{ id: CORES[core].w, lv: 1, evo: false }], {}, 0), a = q.a, w = cv.width = 42 * SK, h = cv.height = 30 * SK, x0 = SPR / 2 - 22 * SK, y0 = SPR / 2 - h / 2, g = cv.getContext('2d'), im = g.createImageData(w, h), C = [[.8, .8, .84], tint, [.45, .9, 1], [1, .7, .18], [1, .24, .26], [1, .76, .1]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const s = ((y + y0) * SPR + x + x0) * 4, o = (y * w + x) * 4; if (!a[s + 3]) continue; const b = C[Math.round(a[s + 1] / 32)], t = a[s] / 255, e = a[s + 2] / 255, nx = (q.n[s] / 255 - .502) * 2.4, ny = (q.n[s + 1] / 255 - .502) * 2.4, l = (-.5 * nx - .75 * ny + .64) / Math.hypot(nx, ny, .8) / 1.204, li = .42 + .86 * Math.max(0, l); for (let i = 0; i < 3; i++) { const d = b[i] * [.14, .14, .22][i]; im.data[o + i] = 255 * ((d + (b[i] * 1.05 - d) * t) * (li + (1 - li) * e) + b[i] * e * .6); } im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0);
}

// ---- antibodies: top half only, mirrored. d m h = dark, mid, light tint. w glow, k black, L metal ----
const BUG = {
  mite: ['..m...m....', '...d.d..d..', '..mmmmdmm..', '.mhhmhhmmh.', 'dmhwmmhhmkw'],
  borer: ['....dd..dd.......', '...dmmddmmd......', '..dmmmmmmmmdd....', '.dmhhmdhhmdhhL...', 'dmhhhmdhhhmdLkLL.', 'dmhwwmdhwhmdLLkLL'],
  spitter: ['....d...d....', '.d..mm.mm..d.', '.dm.mmmmm.md.', '..mmhhhhmmm..', '.mmhhkkkhmm..', 'mmhhkwwwkhmmd', 'mmhhkwwwkkhww'],
  mender: ['.....mmm.....', '.....mhm.....', '..d..mhm..d..', '...dmmhmmd...', '...mmhhhmm...', 'mmmmhhwhhmmmm', 'mhhhhwwwhhhhm'],
};
// Scale2x rule: doubles a drawing and rounds its diagonals. Used twice, so one letter becomes 4x4 sprite pixels.
const epx = G => { const at = (x, y) => (G[y] || '')[x] || '.', o = []; for (let y = 0; y < G.length; y++) { const r = ['', '']; for (let x = 0; x < G[y].length; x++) { const P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1); r[0] += (C === A && C !== D && A !== B ? A : P) + (A === B && A !== C && B !== D ? B : P); r[1] += (D === C && D !== B && C !== A ? C : P) + (B === D && B !== A && D !== C ? D : P); } o.push(...r); } return o; };
function bugSprite(rows) {
  const g = pixGrid(), G = epx(epx([...rows, ...rows.slice(0, -1).reverse()])), K = { d: [.34, 1, 0], m: [.60, 1, 0], h: [.92, 1, .1], w: [1, 0, 1], k: [.05, 0, 0], L: [.85, 0, 0] }, w = G[0].length, h = G.length;
  G.forEach((r, y) => [...r].forEach((c, x) => { const t = K[c]; if (!t) return; const X = (x + .5 - w / 2) / 4, Y = (y + .5 - h / 2) / 4; g.fill(X - .125, Y - .125, X + .125, Y + .125, () => [t[0] + (Math.sin(X * 9 + Math.abs(Y) * 13) > .75 && t[1] ? .1 : 0), t[1], t[2], c === 'w' ? 2.4 : c === 'L' ? 1.6 : 1]); })); return g.done(6);
}
function bruteSprite() {
  const g = pixGrid(), v = voro(8, 5); for (let k = 0; k < 6; k++) { const a = .5 + k * .5; for (let j = 0; j < 5; j += .5) g.both(Math.cos(a) * (11 + j), Math.sin(a) * (11 + j), .95 - j * .12, 1, 0, 2 - j * .3); }
  g.disc(0, 0, 11, (x, y, d) => { const q = v(x + 64, Math.abs(y) + 64), c = q.b - q.a, z = 2 + 7 * Math.sqrt(Math.max(0, 1 - (d / 11.4) ** 2)); return c < .9 ? [1, 1, .8, z - 1.2] : [c < 1.7 ? .62 : .3 + q.id * .3, 0, 0, z + Math.min(1, c / 3)]; });
  for (const s of [1, -1]) g.fill(4.5, s > 0 ? 3.2 : -5.4, 9, s > 0 ? 5.4 : -3.2, (x, y) => { const b = Math.abs(y); if (b > 5.6 - (x - 4.5) * .35) return; return [1, 1, 1, 7]; }); return g.done();
}
function heartSprite() {
  const g = pixGrid(), v = voro(8, 9); for (const [a, r] of [[-2.2, 24], [-1.2, 25], [.4, 25], [2, 24]]) for (let k = 0; k < 6; k += .5) for (let j = -2; j <= 2; j += .5) g.set(Math.cos(a) * (r + k) - Math.sin(a) * j, Math.sin(a) * (r + k) + Math.cos(a) * j, k > 5 && Math.abs(j) < 1.4 ? .06 : .85 - Math.abs(j) * .2, 4, 0, 3 - Math.abs(j));
  g.fill(-31, -31, 31, 31, (x, y) => { const a = Math.atan2(y, x), d = Math.hypot(x, y), r = 24 + 2.6 * Math.sin(3 * a + 1) + 1.8 * Math.sin(5 * a + 2) + 1.2 * Math.sin(9 * a); if (d > r) return; const q = v(x + 64, y + 64), c = q.b - q.a, z = 12 * Math.sqrt(1 - (d / (r + .5)) ** 2);
    if (d < 11) return d > 9.4 ? [.05, 0, 0, z - 3] : d > 8.6 ? [1, 4, .5, z] : d > 3.6 ? [.55 + .3 * Math.abs(Math.sin(a * 7 + d * .5)), 4, .6, z - 2 + d * .2] : [1, d < 2.6 ? 0 : 4, 1, z];
    return c < .8 ? [1, d > 12 ? 1 : 4, .75, z - .8] : [.34 + q.id * .26 + (c < 1.8 ? .22 : 0) + (Math.sin(x * 9 + y * 5) > .93 ? .12 : 0), 4, 0, z + Math.min(1.6, c / 2.5)]; }); return g.done();
}
function bombSprite() { const g = pixGrid(); g.disc(0, 0, 4, (x, y, d) => d < 1.6 ? [1, 1, 1, 4] : [Math.abs(d - 2.2) < .35 ? .15 : .5, 0, 0]); g.box(-1, 5, 1, 5, .9, 5); return g.done(); }
function missileSprite() { const g = pixGrid(); g.box(-3, 0, 1, 0, .9); g.fill(1.5, -1, 4, 1, (x, y) => Math.abs(y) < (4.2 - x) * .4 ? [1, 4, .5, 2] : null); g.box(-3, 1.5, -2.5, 2, .8, 4); return g.done(); }
const spriteSheet = () => [[3, bugSprite(BUG.mite)], [4, bugSprite(BUG.borer)], [5, bugSprite(BUG.spitter)], [6, bugSprite(BUG.mender)], [7, bruteSprite()], [8, heartSprite()], [9, bombSprite()], [10, missileSprite()]];

// ---- rock: 128x128 seamless tiles, one per material. R tone, G B surface normal, A mask of the special bits ----
const TS = 128;
function voro(s, seed) { // wrapped Voronoi: a, b = two nearest distances, id, dx dy to the nearest point
  const n = TS / s, r = mulberry(seed * 7919), P = [...Array(n * n)].map(() => [.15 + r() * .7, .15 + r() * .7, r()]);
  return (x, y) => { const cx = Math.floor(x / s), cy = Math.floor(y / s); let a = 99, b = 99, id = 0, dx = 0, dy = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((cy + j + n) % n) * n + (cx + i + n) % n], u = x - (cx + i + p[0]) * s, v = y - (cy + j + p[1]) * s, d = Math.hypot(u, v); if (d < a) { b = a; a = d; id = p[2]; dx = u; dy = v; } else if (d < b) b = d; } return { a, b, id, dx, dy }; };
}
function rockTiles() {
  const out = new Uint8Array(TS * TS * 4 * 15), r = mulberry(77), pn = [...Array(1024)].map(() => r());
  const nz = (x, y, s, o) => { const n = TS / s, X = Math.floor(x / s), Y = Math.floor(y / s), a = x / s - X, b = y / s - Y, h = (i, j) => pn[((i + n) % n * 57 + (j + n) % n * 131 + o * 211) & 1023]; return (h(X, Y) * (1 - a) + h(X + 1, Y) * a) * (1 - b) + (h(X, Y + 1) * (1 - a) + h(X + 1, Y + 1) * a) * b; };
  const mid = f => (x, y) => f(x + .5, y + .5), v8 = mid(voro(8, 1)), v8b = mid(voro(8, 2)), v16 = mid(voro(16, 3)), v16b = mid(voro(16, 4)), grit = (x, y) => pn[(x * 37 + y * 71) & 1023];
  const soil = (x, y) => { const q = v8(x, y), c = q.b - q.a; return [c < 1.1 ? .28 : .46 + q.id * .24 + (grit(x, y) > .88 ? .16 : 0), Math.min(1, c / 4), 0]; };
  const F = [
    (x, y) => { const q = v16(x, y); return [.35 + .35 * nz(x, y, 16, 1) + (q.a < 2.4 ? .28 : 0) + (grit(x, y) > .93 ? .18 : 0), q.a < 2.4 ? 1 - q.a / 3 : 0, 0]; },
    soil,
    (x, y) => { const q = v16(x, y), c = q.b - q.a; return [c < 1.3 ? .16 : .42 + q.id * .3 + .14 * nz(x, y, 4, 2), Math.min(1, c / 3), 0]; },
    (x, y) => { const q = v16b(x, y), c = q.b - q.a; return [c < 1.1 ? .1 : .34 + q.id * .4 + (c < 2.2 ? .2 : 0), Math.min(1.6, c / 2.5), 0]; },
    (x, y) => { const q = v8b(x, y), z = 2.7 + q.id * 1.3; if (q.a > z) return soil(x, y).map((k, i) => i ? k : k * .75); return [q.a > z - .9 ? .42 : q.dx + q.dy < -1.4 ? 1 : .72, 1 - q.a / z * .6, 1]; },
    (x, y) => { const q = v8b(x, y), z = Math.abs(q.dx) + Math.abs(q.dy); if (z > 4.4) return soil(x, y).map((k, i) => i ? k : k * .6); return [q.dy < 0 ? q.dx < 0 ? 1 : .78 : q.dx < 0 ? .55 : .36, 1 - z / 6, 1]; },
    (x, y) => { const q = v8b(x, y), z = Math.max(Math.abs(q.dx) * 1.7, Math.abs(q.dy) + Math.abs(q.dx) * .6); if (z > 4) return soil(x, y).map((k, i) => i ? k : k * .55); return [q.dx < -.4 ? 1 : q.dx < .8 ? .8 : .5, 1 - z / 6, 1]; },
    (x, y) => { const q = v8b(x, y), z = 2.3 + q.id * 1.3; if (q.a > z) return [soil(x, y)[0] * .7, .5, 0]; return [q.a > z - 1.1 ? .6 : q.dx + q.dy < -1.3 ? 1 : .3, .2, 1]; },
    (x, y) => { const q = v16(x, y), c = q.b - q.a; return [c < 1 ? 1 : .42 + q.id * .4 + ((x + y & 31) < 3 ? .22 : 0), Math.min(1, c / 5), 0]; },
    (x, y) => { const q = v16(x, y), c = q.b - q.a; return c < 2.6 ? [1 - c * .18, 0, 1] : [.2 + q.id * .3, Math.min(1, c / 5), 0]; },
    (x, y) => { const s = Math.sin((x + y * .5 + nz(x, y, 16, 5) * 14) * TAU / 8); return [.48 + s * .2 + (grit(x, y) > .9 ? .14 : 0), .5 + s * .5, s > .86 ? .3 : 0]; },
    (x, y) => { const q = v16b(x, y), c = q.b - q.a; return c < 1.4 ? [.9, 0, 1] : [.24 + q.id * .26 + (c < 2.8 ? .22 : 0), Math.min(1.5, c / 3), 0]; },
    (x, y) => { const o = (y >> 3) & 1 ? 8 : 0, i = (x + o) & 15, j = y & 7; return [!i || !j ? .1 : i === 1 || j === 1 ? .95 : (i === 3 || i === 13) && j === 4 ? 1 : .6 + .12 * nz(x, y, 4, 7), !i || !j ? 0 : 1, 0]; },
    (x, y) => { const q = v8b(x, y), z = 2.9 + q.id; if (q.a > z) return soil(x, y); return [q.dx + q.dy < -1.6 ? 1 : q.a > z - .9 ? .4 : .7, 1 - q.a / z * .7, 1]; },
    (x, y) => { const q = v8b(x, y), z = 3 + q.id; if (q.a > z) return [.2 + .15 * grit(x, y), .3, 0]; return [q.a < 1.2 ? 1 : q.a > z - .9 ? .35 : .65, 1 - q.a / z * .6, 1]; },
  ];
  F.forEach((f, l) => { const h = new Float32Array(TS * TS), b = l * TS * TS * 4; for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x, q = f(x, y); h[i] = q[1]; out[b + i * 4] = clamp(q[0], 0, 1) * 255; out[b + i * 4 + 3] = q[2] * 255; } for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const i = y * TS + x, H = (u, v) => h[((v + TS) % TS) * TS + (u + TS) % TS]; out[b + i * 4 + 1] = clamp(.5 + (H(x - 1, y) - H(x + 1, y)) * .5, 0, 1) * 255; out[b + i * 4 + 2] = clamp(.5 + (H(x, y - 1) - H(x, y + 1)) * .5, 0, 1) * 255; } });
  return out;
}
