// ---------- DATA: every balance number lives here ----------
const TAU = Math.PI * 2;

// Terrain ids
const M = { EMPTY: 0, SOIL: 1, ROCK: 2, HARD: 3, GOLD: 4, GEM: 5, LUMEN: 6, GAS: 7, ICE: 8, MAGMA: 9, SCAR: 10, SHELL: 11, CASE: 12, SAP: 13, NEST: 14 };
// hp = energy needed to break one cell at the surface, val = base cash
const MAT = [
  { hp: 0, val: 0 },
  { hp: 1, val: 2 },        // soil
  { hp: 2.4, val: 4 },      // rock
  { hp: 7, val: 9 },        // hard
  { hp: 3, val: 26 },       // gold (conducts)
  { hp: 6, val: 90 },       // gem (conducts)
  { hp: 5, val: 10 },       // lumen (conducts, permanent currency)
  { hp: 0.8, val: 3 },      // gas
  { hp: 1.6, val: 4 },      // ice
  { hp: 2, val: 7 },        // magma
  { hp: 1.1, val: 0.4 },    // scar (regrown rock)
  { hp: 26, val: 20 },      // heart shell
  { hp: 5, val: 5 },        // relic casing
  { hp: 0.7, val: 2 },      // sap (heals)
  { hp: 6, val: 30 },       // nest
];
const CONDUCTS = [0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1];

const PLANETS = [
  { id: 'amber', name: 'Amberfall', R: 280, hard: .9, grow: 4, mix: { gas: 26, ice: 0, magma: 0, gold: 34, gem: 7, lumen: 7, sap: 12, nest: 4, caves: .70 },
    rock: '#8a5a06', edge: '#ff9a2e', foe: '#38e0ff', trait: 'Gas pockets chain-explode. Light a fuse, stand back.', attacks: ['ring', 'fan'] },
  { id: 'glacine', name: 'Glacine', R: 295, hard: 1.8, grow: 7, mix: { gas: 10, ice: .55, magma: 0, gold: 36, gem: 14, lumen: 9, sap: 11, nest: 5, caves: .74 },
    rock: '#1b4a86', edge: '#8fd8ff', foe: '#ff8a3c', trait: 'Ice shatters in chains, but the walls heal faster.', attacks: ['ring', 'spiral'] },
  { id: 'mycora', name: 'Mycora', R: 305, hard: 2.2, grow: 8, mix: { gas: 22, ice: 0, magma: 0, gold: 40, gem: 14, lumen: 11, sap: 24, nest: 15, caves: .66 },
    rock: '#2c6424', edge: '#b4ff62', foe: '#ff4fc8', trait: 'Infested. Nests hatch more antibodies until you burn them out.', attacks: ['fan', 'spiral', 'brood'] },
  { id: 'cinder', name: 'Cindermaw', R: 320, hard: 3.2, grow: 8, mix: { gas: 30, ice: 0, magma: .60, gold: 44, gem: 20, lumen: 13, sap: 14, nest: 8, caves: .72 },
    rock: '#7c2114', edge: '#ff6a3a', foe: '#c8ff3d', trait: 'Broken magma leaves burning pools. They hurt you and eat rock.', attacks: ['ring', 'fan', 'spiral'] },
  { id: 'null', name: 'Nullheart', R: 335, hard: 4.6, grow: 10, mix: { gas: 20, ice: .30, magma: .72, gold: 50, gem: 30, lumen: 17, sap: 15, nest: 12, caves: .70 },
    rock: '#3c2275', edge: '#c994ff', foe: '#ffe04a', trait: 'Everything at once, and this heart comes for you.', attacks: ['ring', 'fan', 'spiral', 'brood'], hunts: true },
];

// Weapons: every one carves a different shape. evo needs level EVO_LV plus the listed mod.
const WEAPONS = {
  cannon:  { name: 'Shard Cannon', evo: 'Breaker Choir', mod: 'caliber', desc: 'Shotgun cone where you aim.', evoDesc: 'Three cones at once. Every shard bursts.' },
  spiral:  { name: 'Thorn Spiral', evo: 'Event Bloom', mod: 'overclock', desc: 'Three turning arms of needles, all around.', evoDesc: 'Six arms that cross in both directions.' },
  bomb:    { name: 'Storm Bomb', evo: 'Thunderhead', mod: 'bore', desc: 'Lobs a charge at the richest wall. Big round bite.', evoDesc: 'Each blast seeds a storm of smaller ones.' },
  bolt:    { name: 'Vein Lightning', evo: 'World Tree', mod: 'fault', desc: 'Forks through solid rock. Runs through whole ore veins.', evoDesc: 'Three trunks, and a detonation at every fork.' },
  saw:     { name: 'Orbit Saws', evo: 'Ringworld', mod: 'thrusters', desc: 'Blades circle you and grind a clean ring.', evoDesc: 'Eight blades that breathe in and out.' },
  rail:    { name: 'Railgun', evo: 'Meridian', mod: 'reach', desc: 'One very long, very deep slot where you aim.', evoDesc: 'Fires both ways. The slot detonates.' },
  swarm:   { name: 'Seeker Swarm', evo: 'Locust Protocol', mod: 'prospector', desc: 'Missiles tunnel to ore and antibodies.', evoDesc: 'Every missile splits into three.' },
  beam:    { name: 'Solar Lance', evo: 'Twin Suns', mod: 'plating', desc: 'A turning beam that melts what it touches.', evoDesc: 'Two beams. Rock they touch catches fire.' },
};
const LV = [1, 1.45, 2.05, 2.8], EVO_LV = LV.length, EVO_MUL = 1.7;

const MODS = {
  caliber:    { name: 'Caliber', desc: '+15% damage', per: .15 },
  overclock:  { name: 'Overclock', desc: '+11% fire rate', per: .11 },
  bore:       { name: 'Wide Bore', desc: '+12% blast and blade size', per: .12 },
  fault:      { name: 'Fault Finder', desc: '+8% chance of a triple hit', per: .08 },
  thrusters:  { name: 'Thrusters', desc: '+10% speed, faster Pulse', per: .10 },
  reach:      { name: 'Reach', desc: '+14% range', per: .14 },
  prospector: { name: 'Prospector', desc: '+14% cash from rock', per: .14 },
  plating:    { name: 'Plating', desc: '+20 hull, +0.4 repair/s', per: 1 },
};
const MAX_WEAPONS = 4, MAX_MODS = 4;

const RELICS = {
  rooted:   { name: 'Taproot', desc: 'Hold still for 1 s: +60% fire rate until you move.' },
  motion:   { name: 'Flywheel', desc: 'While moving: +35% damage.' },
  claustro: { name: 'Claustrophile', desc: 'The tighter the walls around you, the more damage. Up to +90%.' },
  agora:    { name: 'Open Sky', desc: 'The bigger your cavity, the more damage. Up to +70%.' },
  gasmask:  { name: 'Canary', desc: 'Gas blasts are twice as big and never hurt you.' },
  scarpay:  { name: 'Scar Tissue', desc: 'Regrown rock pays 6x and breaks 40% easier.' },
  vampire:  { name: 'Marrow Tap', desc: 'Each antibody killed repairs 1 hull.' },
  midas:    { name: 'Midas Rot', desc: 'Dead antibodies turn nearby rock into gold.' },
  interest: { name: 'Compound', desc: 'Every heartbeat pays 12% of your wallet, up to a cap that grows with your level.' },
  echo:     { name: 'Second Wind', desc: 'Pulse fires twice.' },
  thorns:   { name: 'Bristle', desc: 'When you take a hit, everything near you takes it back x8.' },
  glass:    { name: 'Glass Core', desc: '+70% damage, but max hull is halved.' },
  fuse:     { name: 'Long Fuse', desc: 'Any broken rock has a 1.5% chance to explode.' },
  arrhythm: { name: 'Arrhythmia', desc: 'Heartbeats come 30% slower.' },
  // from challenges (GOALS below)
  oreeater: { name: 'Ore Eater', desc: 'Gold and gems you break repair your hull.' },
  afterburn:{ name: 'Afterburner', desc: 'Pulse also gives you 4 s of Overdrive.' },
  fracture: { name: 'Fracture Point', desc: 'Rock and antibodies break as soon as they drop below 25% health.' },
  metronome:{ name: 'Metronome', desc: 'For 5 s after every heartbeat: +60% damage.' },
  cornered: { name: 'Cornered', desc: 'The lower your hull, the faster you fire. Up to +90%.' },
  volatile: { name: 'Volatile', desc: 'Antibodies explode when they die.' },
  ember:    { name: 'Ember Skin', desc: 'Burning pools never hurt you, and 3% of the rock you break leaves one.' },
  plates:   { name: 'Reactive Plates', desc: 'Every heartbeat gives you a shield that blocks one hit.' },
  breath:   { name: 'Deep Breath', desc: 'The pocket that heartbeats leave you is 50% bigger.' },
  hunter:   { name: 'Bloodhound', desc: '+3% damage per antibody killed since the last heartbeat. Up to +60%.' },
};

// The shop: the only thing cash buys. Everything here ends with the run. max = lasts all run and shows on the hull; cost = share of what your current level takes to earn, so prices follow income; k = price growth per purchase
const SHOP = {
  patch:     { name: 'Patch Kit', desc: 'Repairs 30% of your hull.', cost: 1.2, k: 1.35 },
  shield:    { name: 'Shield', desc: 'Blocks the next 2 hits.', cost: 1, k: 1.35 },
  overdrive: { name: 'Overdrive', desc: '20 s of +60% fire rate, +30% speed.', cost: .9, k: 1.2 },
  sedative:  { name: 'Sedative', desc: 'The planet skips its next heartbeat.', cost: 1.5, k: 1.4 },
  ammo:      { name: 'Hot Ammo', desc: '+8% damage.', cost: 1.2, k: 1.35, max: 5 },
  drill:     { name: 'Diamond Bit', desc: 'Your nose drill cuts rock when you push into it.', cost: 1, k: 1.3, max: 5 },
  armor:     { name: 'Bulkhead', desc: 'Hits do 6% less damage.', cost: 1.2, k: 1.35, max: 5 },
  recharge:  { name: 'Recharge', desc: 'Your Pulse is ready again at once.', cost: 1, k: 2 },
  crate:     { name: 'Relic Crate', desc: 'Pick one of three relics.', cost: 3.5, k: 2 },
};

// Expeditions: three hearts in one run, same ship. Difficulty comes from the first planet and the stop number, never from which planet you pick next.
const EXP = { stops: 3, hard: [1, 5, 14], foe: [1, 1.6, 2.7], tier: [0, .5, 1], ease: .18, draftK: 1.08, boost: 2 }; // hard = rock and hearts (how long it takes), foe = antibody toughness, tier = damage and numbers, ease = gentler curve from later planets, where ships start stronger, draftK = growth per level after the first planet. Each new planet also opens one more weapon and one more module slot, and boost = how much it raises the max of lasting shop boosts
const expStop = (start, k) => { const e = 1 - EXP.ease * start, h = PLANETS[start].hard; return { hard: h * Math.pow(EXP.hard[k], e), foe: h * Math.pow(EXP.foe[k], e), tier: start + EXP.tier[k], slots: k }; };
const GIFTS = {
  repair:  { name: 'Full repair', desc: 'Your hull is fully repaired.' },
  upgrade: { name: 'Free upgrade', desc: 'Pick an upgrade on arrival.' },
  relic:   { name: 'Relic', desc: 'Pick a relic on arrival.' },
};

// Antibodies. hp uses the same energy unit as rock.
const FOES = {
  mite:   { hp: 5, sp: 10, dmg: 6, r: 1.1, cash: 14, cost: 1, from: 1 },
  borer:  { hp: 24, sp: 6, dmg: 14, r: 1.7, cash: 60, cost: 3, from: 3 },
  spitter:{ hp: 16, sp: 5.5, dmg: 8, r: 1.5, cash: 55, cost: 3, from: 4 },
  mender: { hp: 30, sp: 7, dmg: 4, r: 1.6, cash: 90, cost: 4, from: 5 },
  brute:  { hp: 130, sp: 4.6, dmg: 22, r: 3, cash: 260, cost: 9, from: 7 },
};

// Cores: starting weapon plus a trait
const CORES = {
  pilgrim: { name: 'Pilgrim', w: 'cannon', cost: 0, desc: 'Balanced. Starts with the Shard Cannon.', tr: {} },
  weaver:  { name: 'Weaver', w: 'bolt', cost: 60, desc: 'Vein Lightning. Ore pays 20% more.', tr: { cash: 1.2 } },
  grinder: { name: 'Grinder', w: 'saw', cost: 90, desc: 'Orbit Saws. +50 hull, 12% slower.', tr: { hp: 50, sp: .88 } },
  prism:   { name: 'Prism', w: 'beam', cost: 130, desc: 'Solar Lance. +20% range, 20 less hull.', tr: { hp: -20, reach: .2 } },
  brood:   { name: 'Broodling', w: 'swarm', cost: 180, desc: 'Seeker Swarm. +30% fire rate, heartbeats 10% faster.', tr: { rate: 1.3, beat: .9 } },
  // no cost: these come from challenges
  mortar:  { name: 'Mortar', w: 'bomb', desc: 'Storm Bomb. Blasts are 25% bigger. The ship is 10% slower.', tr: { area: .25, sp: .9 } },
  thorn:   { name: 'Thornback', w: 'spiral', desc: 'Thorn Spiral. 15% faster, 15 less hull.', tr: { sp: 1.15, hp: -15 } },
  lancer:  { name: 'Lancer', w: 'rail', desc: 'Railgun. +40% fire rate, heartbeats 15% slower.', tr: { rate: 1.4, beat: 1.15 } },
};

// Challenges: checked once, when a heart dies. S = the run, sv = the save. ok = a condition, n and of = a count.
// They count in a single run or on the first planet of an expedition. trip = only when a whole expedition is won. gives = the relic, shop item or ship it unlocks.
const GOALS = {
  thrift: { name: 'Closed Wallet', desc: 'Kill a heart without buying anything in the shop.', gives: 'breath', ok: S => !S.spent },
  quiet:  { name: 'Quiet Hands', desc: 'Kill a heart without using Pulse.', gives: 'recharge', ok: S => !S.pulses },
  graves: { name: 'Grave Robber', desc: 'Dig up all 4 relics of a planet, then kill its heart.', gives: 'crate', n: S => S.pois.filter(q => q.kind === 'relic' && !q.on).length, of: 4 },
  solo:   { name: 'One Trick', desc: 'Kill a heart with only one weapon on your ship. You can skip upgrades.', gives: 'mortar', ok: S => S.w.length === 1 },
  bare:   { name: 'Bare Hull', desc: 'Kill a heart without any modules.', gives: 'fracture', ok: S => !Object.keys(S.m).length },
  gas:    { name: 'Fire in the Hole', desc: 'Kill 4 antibodies with gas blasts, then kill the heart.', gives: 'afterburn', n: S => S.gasKills, of: 4 },
  fast:   { name: 'Express', desc: 'Kill a heart in less than 2:15.', gives: 'metronome', ok: S => (S.heartT || S.t) < 135 },
  close:  { name: 'By a Thread', desc: 'Kill a heart with less than 20% of your hull left.', gives: 'oreeater', ok: S => S.p.hp < S.p.max * .2 },
  nests:  { name: 'Exterminator', desc: 'Burn out 6 nests on one planet, then kill its heart. Mycora has the most.', gives: 'volatile', n: S => S.nests, of: 6 },
  clean:  { name: 'Untouchable', desc: 'Kill a heart on Glacine or deeper planets, taking 3 hits or fewer.', gives: 'plates', ok: S => S.pIdx > 0 && S.hits <= 3 },
  ships:  { name: 'Test Pilot', desc: 'Kill hearts with 4 different ships.', gives: 'thorn', n: (S, sv) => Object.keys(sv.ships).length, of: 4, saved: true },
  burn:   { name: 'Cold Feet', desc: 'Kill the heart of Cindermaw without being burned by magma.', gives: 'ember', ok: S => S.P.id === 'cinder' && !S.burns },
  press:  { name: 'Under Pressure', desc: 'Kill the heart of Nullheart at Pressure 1 or higher.', gives: 'cornered', ok: S => S.P.id === 'null' && S.pressure > 0 },
  haul:   { name: 'Long Haul', desc: 'Win an expedition.', gives: 'lancer', trip: true, ok: () => true },
  bloom:  { name: 'Full Bloom', desc: 'Win an expedition with 5 evolved weapons.', gives: 'hunter', trip: true, n: S => S.w.filter(w => w.evo).length, of: 5 },
};
const goalMet = (g, S, sv) => g.of ? g.n(S, sv) >= g.of : g.ok(S, sv);

const META = {
  hull:   { name: 'Dense Hull', desc: '+12 max hull', max: 6, cost: 10, k: 1.6 },
  drill:  { name: 'Sharper Teeth', desc: '+8% damage', max: 6, cost: 14, k: 1.65 },
  greed:  { name: 'Assay Kit', desc: '+7% cash', max: 5, cost: 12, k: 1.6 },
  engine: { name: 'Tuned Engine', desc: '+6% speed', max: 4, cost: 12, k: 1.7 },
  pulse:  { name: 'Capacitor', desc: 'Pulse recharges 9% faster', max: 4, cost: 12, k: 1.7 },
  head:   { name: 'Head Start', desc: 'Start with one more free upgrade', max: 3, cost: 30, k: 2.2 },
  reroll: { name: 'Loaded Dice', desc: '+2 free rerolls per run', max: 3, cost: 18, k: 2 },
  sonar:  { name: 'Deep Sonar', desc: 'Finds ore and relics from further away', max: 3, cost: 15, k: 1.8 },
  choice: { name: 'Wide Net', desc: 'Level-ups show 4 cards', max: 1, cost: 90, k: 1 },
  revive: { name: 'Spare Core', desc: 'Survive death once per run', max: 1, cost: 140, k: 1 },
};
const metaCost = (id, lv) => Math.round(META[id].cost * Math.pow(META[id].k, lv));

const BAL = {
  rock: 8,                              // global rock toughness versus weapon energy
  depthHp: 18, depthVal: 3.2,          // rock at the heart is (1 + depthHp) times tougher
  hull: 100, speed: 9.5, coreR: 2.8, contact: 2,
  pulseCd: 13, pulseR: 14, pulseDmg: 14,
  draft0: 160, draftK: 1.22, draftAdd: 105,  // XP for the first level, then need * draftK + draftAdd
  beat0: 26, beat1: 10, surgeTime: 1.5, passiveGrow: .012, room: 5.6, // rock never regrows closer to the ship than room (the ship itself is coreR)
  threatDepth: 7, threatTime: .03,     // antibody strength: mostly how close you are to the heart, a little time (per second) so waiting never pays
  foeHp: .5, foeDmg: 1.8, waveBase: 4, waveGrow: 1.5, foeCap: 85,
  shop: 1.25,                              // all shop prices
  heartHp: 12000, heartBeat: 7,
};
