// Terracelight Tactics — game state, input, audio and turn flow.
import { MAPS, HERO_DEFS, ENEMY_DEFS, seededRng, dailySeed, campaignLevel, XP_PER_LEVEL } from './data.js';
import { reachableTiles, tilesInRange, forecast, applyDamage, pushUnit, runEnemyActivation, checkEnd, unitAt, dist, pathTo, floodTiles, besideSluice, geyserCross, densestHeroTile, crystalAt, crystalForecast, resolveOverwatch } from './engine.js';
import { drawGame, TILE, BX, BY, BUTTONS } from './render.js';

const canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const DIFFS = ['Breeze', 'Standard', 'Brine Storm'];
let audio = null;
function beep(freq, dur = .09, type = 'sine', gain = .05) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = gain;
  o.connect(g).connect(audio.destination); o.start(); g.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + dur); o.stop(audio.currentTime + dur);
}
function makeUnit(def, side, x, y, diffIdx) {
  const bonus = side === 'enemy' ? diffIdx : 0;
  return { ...def, side, x, y, maxHp: def.hp + bonus * 4, hp: def.hp + bonus * 4,
    atk: def.atk + bonus, acted: false, moved: false, shield: 0, slow: false, haste: false,
    overwatch: false, stats: { dmg: 0, kills: 0, heals: 0, chains: 0, crystals: 0, overwatch: 0 } };
}
// Campaign roster: XP, levels and cleared maps persist between maps, so a
// warden who shines on the Salt Steps arrives stronger at the Matriarch.
let campaign = { xp: {}, cleared: [] };
function newGame(mapIdx, seed, diffIdx) {
  const map = MAPS[mapIdx];
  const units = [
    ...HERO_DEFS.map((d, i) => {
      const u = makeUnit(d, 'hero', map.heroes[i][0], map.heroes[i][1], diffIdx);
      u.xp = campaign.xp[d.id] || 0; u.level = campaignLevel(u.xp);
      u.maxHp += (u.level - 1) * 4; u.hp = u.maxHp; u.atk += u.level - 1;
      return u;
    }),
    ...map.enemies.map(([kind, x, y], i) => ({ ...makeUnit(ENEMY_DEFS[kind], 'enemy', x, y, diffIdx),
      id: kind, name: ENEMY_DEFS[kind].role + (ENEMY_DEFS[kind].boss ? ' ♛' : ' ' + (i + 1)) })),
  ];
  const st = { mapIdx, map, units, seed, rng: seededRng(seed), difficulty: DIFFS[diffIdx], diffIdx,
    round: 1, phase: 'player', selected: null, reach: null, attackTiles: null, path: null,
    cursor: { x: map.heroes[0][0], y: map.heroes[0][1] }, hoverUnit: null, hoverCrystal: null, fx: [], actionFx: null,
    log: [`${map.name}: ${map.objective}. Select a hero — ◆ crystals shatter in chains!`], help: false, result: null,
    gateHp: 30, rescued: false, undoStack: [], flooded: new Set(), floodRound: 0,
    shattered: new Set(), crystalsShattered: 0,
    telegraph: [], campaign, campaignStart: JSON.stringify(campaign), levelUps: [] };
  if (map.kind === 'boss') telegraphBossGeyser(st);
  return st;
}
function awardExperience(hero, amount) {
  const before = campaignLevel(campaign.xp[hero.id] || 0);
  campaign.xp[hero.id] = (campaign.xp[hero.id] || 0) + amount;
  hero.xp = campaign.xp[hero.id]; hero.level = campaignLevel(hero.xp);
  if (hero.level > before) {
    hero.maxHp += 4; hero.hp += 4; hero.atk += 1;
    state.levelUps.push(`${hero.name} Lv${hero.level}`);
    logFx(hero.x, hero.y - .6, `⬆ Lv${hero.level}!`, '#a4133c'); beep(1046, .18);
    state.log.push(`${hero.name} levels up to Lv${hero.level} (+4 HP, +1 ATK) — kept for the next map!`);
  }
}
// Boss geyser: mark the cross now, erupt it at the next enemy phase.
function telegraphBossGeyser(st) {
  const boss = st.units.find(u => u.boss && u.hp > 0), centre = densestHeroTile(st);
  st.telegraph = boss && centre ? geyserCross(centre.x, centre.y) : [];
  if (st.telegraph.length) st.log.push('♛ The Matriarch marks a geyser cross — move off the ⚠ tiles before the enemy phase!');
}
function resolveBossGeyser() {
  if (!state.telegraph.length) return;
  for (const p of state.telegraph) {
    const u = unitAt(state, p.x, p.y);
    if (u && u.side === 'hero') { applyDamage(state, u, 8, state.rng); logFx(p.x, p.y, '-8 GEYSER', '#9d0208'); }
  }
  state.log.push('🌋 The geyser cross erupts for 8 on every warden still standing in it!');
  beep(90, .3, 'sawtooth', .07); state.telegraph = [];
}
// Sluice flood: a warden beside a lever/gate throws it once a round and the
// dry pans by the channels go under water, battering foes caught there.
function openSluiceFlood(hero) {
  if (!hero || hero.side !== 'hero' || hero.acted) return;
  if (!besideSluice(state, hero)) { state.log.push(`${hero.name} must stand beside a sluice lever ⚙ to flood the pans.`); return; }
  if (state.floodRound === state.round) { state.log.push('The sluice is still surging — once a round.'); return; }
  snapshot(); state.floodRound = state.round;
  state.flooded = floodTiles(state);
  let caught = 0;
  for (const u of state.units) if (u.side === 'enemy' && u.hp > 0 && state.flooded.has(u.x + ',' + u.y)) {
    applyDamage(state, u, 4, state.rng); u.slow = true; caught++;
    logFx(u.x, u.y, '-4 FLOOD', '#0e7490');
  }
  state.actionFx = { kind: 'flood', from: { x: hero.x, y: hero.y }, to: { x: hero.x, y: hero.y } };
  setTimeout(() => { state.actionFx = null; }, 1500);
  beep(392, .2, 'triangle', .06);
  state.log.push(`🌊 ${hero.name} throws the sluice lever — ${state.flooded.size} pans flood${caught ? `, ${caught} foe(s) battered + Slowed` : ''}!`);
  hero.stats.dmg += caught * 4; awardExperience(hero, 4 + caught * 4);
  finishHero(hero);
}
// Salt crystal shatter: strike a ◆ crystal in range and the crack resonates
// through every crystal near it, raking foes beside them. The forecast you
// hovered is exactly what happens — chain order, victims, friendly shards.
function resolveCrystalShatter(hero, tile) {
  const { chain, victims } = crystalForecast(state, tile);
  for (const c of chain) state.shattered.add(c.x + ',' + c.y);
  state.crystalsShattered += chain.length;
  hero.stats.crystals = (hero.stats.crystals || 0) + chain.length;
  let foeDmg = 0, kills = 0;
  for (const v of victims) {
    applyDamage(state, v.unit, v.dmg, state.rng);
    logFx(v.unit.x, v.unit.y, `◆ -${v.dmg}`, v.unit.side === 'enemy' ? '#7c3aed' : '#b45309');
    if (v.unit.side === 'enemy') { foeDmg += v.dmg; if (v.unit.hp <= 0) kills++; }
  }
  hero.stats.dmg += foeDmg; hero.stats.kills += kills;
  state.actionFx = { kind: 'shatter', from: { x: hero.x, y: hero.y }, to: { x: tile.x, y: tile.y }, chain };
  setTimeout(() => { state.actionFx = null; }, 1600);
  beep(1568, .16, 'triangle', .06); beep(2093, .22, 'sine', .05);
  const names = victims.filter(v => v.unit.side === 'enemy')
    .map(v => `${v.unit.name.split(' ').filter(w=>!/^[0-9♛]$/.test(w)).pop()} -${v.dmg}${v.unit.hp <= 0 ? ' ☠' : ''}`).join(', ');
  state.log.push(`◆ ${hero.name} shatters ${chain.length} crystal${chain.length > 1 ? 's in a resonance chain' : ''}! ${names || 'Shards fly — no foe beside them.'} Cracked salt = cover now.`);
  awardExperience(hero, 4 + chain.length * 3 + kills * 8);
  return chain.length;
}
function heroShatter(hero, tile) {
  snapshot();
  resolveCrystalShatter(hero, tile);
  finishHero(hero);
}
let state = newGame(0, dailySeed(), 1);
function snapshot() {
  state.undoStack.push(JSON.stringify({ units: state.units, round: state.round, gateHp: state.gateHp,
    rescued: state.rescued, log: state.log, result: state.result,
    flooded: [...state.flooded], floodRound: state.floodRound, telegraph: state.telegraph,
    shattered: [...state.shattered], crystalsShattered: state.crystalsShattered,
    levelUps: state.levelUps, campaign }));
  if (state.undoStack.length > 40) state.undoStack.shift();
}
function undo() {
  const raw = state.undoStack.pop(); if (!raw) return;
  const s = JSON.parse(raw);
  campaign = s.campaign; state.campaign = campaign;
  Object.assign(state, s); state.flooded = new Set(s.flooded || []); state.shattered = new Set(s.shattered || []);
  state.selected = null; state.reach = null; state.attackTiles = null; state.fx = [];
  state.log.push('Undone — order rewound.'); beep(330);
}
function select(unit) {
  state.selected = unit; state.cursor = { x: unit.x, y: unit.y };
  if (unit.side === 'hero' && !unit.acted && state.phase === 'player') {
    state.reach = unit.moved ? null : reachableTiles(state, unit);
    state.attackTiles = tilesInRange(state, unit);
  } else { state.reach = null; state.attackTiles = tilesInRange(state, unit); }
  beep(660, .05);
}
function refreshOverlays() { if (state.selected) select(state.selected); }
function logFx(x, y, text, color) { state.fx.push({ x, y, text, color }); setTimeout(() => { state.fx = state.fx.filter(f => f.text !== text); }, 1600); }
// Show the ability landing on the board, then clear it.
function showAction(kind, from, to) {
  state.actionFx = { kind, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y } };
  setTimeout(() => { state.actionFx = null; }, 1500);
}
function settleResult() {
  const end = checkEnd(state); if (!end || state.result) return;
  state.result = end;
  if (end === 'win') {
    if (!campaign.cleared.includes(state.mapIdx)) campaign.cleared.push(state.mapIdx);
    for (const h of state.units) if (h.side === 'hero' && h.hp > 0) awardExperience(h, 10);
    state.log.push('☀ Map cleared — every standing warden gains 10 XP for the campaign.');
  }
}
function finishHero(unit) {
  unit.acted = true; state.reach = null; state.attackTiles = null; state.path = null;
  const next = state.units.find(u => u.side === 'hero' && u.hp > 0 && !u.acted);
  if (next) select(next); else state.selected = unit;
  settleResult();
}
function heroAttack(hero, foe) {
  snapshot();
  const f = forecast(state, hero, foe);
  showAction(hero.id === 'mira' ? 'shove' : hero.id === 'sella' ? 'surge' : 'shot', hero, foe);
  if (state.rng() * 100 < f.hit) {
    applyDamage(state, foe, f.dmg, state.rng);
    logFx(foe.x, foe.y, '-' + f.dmg, '#c1121f'); beep(180, .14, 'square', .06);
    let extra = '';
    if (foe.hp > 0 && (hero.id === 'mira' || hero.id === 'sella')) {
      const pushed = pushUnit(state, foe, hero);
      if (hero.id === 'sella') { foe.slow = true; extra = ' Slowed!'; }
      if (pushed === 'channel') { applyDamage(state, foe, 3, state.rng); extra += ' Channel splash +3!'; }
      else if (pushed.startsWith('crystal:')) {
        const [cx, cy] = pushed.slice(8).split(',').map(Number);
        extra += ' Slammed into a ◆ crystal — it shatters!';
        resolveCrystalShatter(hero, { x: cx, y: cy });
      }
      else if (pushed === 'moved') extra += ' Shoved!';
    }
    state.log.push(`${hero.name} hits ${foe.name} for ${f.dmg}${foe.hp <= 0 ? ' — down!' : ''}${extra}`);
    hero.stats.dmg += f.dmg; if (foe.hp <= 0) hero.stats.kills++;
    awardExperience(hero, foe.hp <= 0 ? 14 : 6);
    // Combo chain: the flanking warden follows through at half damage.
    if (foe.hp > 0 && f.flank) {
      const chain = Math.max(1, Math.ceil(f.dmg / 2));
      applyDamage(state, foe, chain, state.rng);
      f.flank.stats.dmg += chain; f.flank.stats.chains++;
      if (foe.hp <= 0) f.flank.stats.kills++;
      showAction('combo', f.flank, foe);
      logFx(foe.x, foe.y - .7, `⚡ COMBO x2 -${chain}`, '#a4133c'); beep(880, .12, 'square', .05);
      state.log.push(`⚡ Combo! ${f.flank.name} chain-strikes ${foe.name} for ${chain}${foe.hp <= 0 ? ' — down!' : ''}.`);
      awardExperience(f.flank, foe.hp <= 0 ? 12 : 6);
    }
    if (foe.hp > 0 && f.counter && state.rng() * 100 < f.counterHit) {
      applyDamage(state, hero, f.counter, state.rng);
      logFx(hero.x, hero.y, '-' + f.counter, '#7c2d12');
      state.log.push(`${foe.name} counters ${hero.name} for ${f.counter}.`);
    }
  } else {
    logFx(foe.x, foe.y, 'MISS', '#555'); beep(240, .1, 'triangle');
    state.log.push(`${hero.name} misses ${foe.name} — why: ${f.why.join(', ')} = ${f.hit}%.`);
  }
  finishHero(hero);
}
function heroAbilityOnAlly(hero, ally) {
  snapshot();
  if (hero.id === 'orin') {
    showAction('mend', hero, ally);
    ally.hp = Math.min(ally.maxHp, ally.hp + 12); ally.shield += 6;
    hero.stats.heals += 12; awardExperience(hero, 8);
    logFx(ally.x, ally.y, '+12 🛡6', '#15803d'); beep(880, .16);
    state.log.push(`Orin's lantern mends ${ally.name}: +12 HP, Shield 6.`);
    finishHero(hero);
  } else if (hero.id === 'paz' && ally !== hero && dist(hero, ally) === 1) {
    ally.acted = false; ally.moved = false; ally.haste = true; ally.overwatch = false;
    logFx(ally.x, ally.y, 'HASTE!', '#a4133c'); beep(523, .1); beep(784, .14);
    state.log.push(`Paz drums ${ally.name} back into action (+2 move)!`);
    hero.acted = true; select(ally);
  }
}
function moveHero(hero, x, y) {
  snapshot();
  hero.x = x; hero.y = y; hero.moved = true; hero.overwatch = false; state.reach = null; state.path = null;
  state.attackTiles = tilesInRange(state, hero);
  beep(440, .06);
  if (state.map.rescue && x === state.map.rescue[0] && y === state.map.rescue[1] && !state.rescued) {
    state.rescued = true; logFx(x, y, '★ RESCUED', '#9a3412');
    state.log.push(`${hero.name} reaches Nia — rescued! Now rout the pack.`);
  } else state.log.push(`${hero.name} moves to the ${'salt steps'}. Strike a red foe or Wait.`);
  settleResult();
}
// Overwatch: guard instead of attacking. The amber zone is this warden's
// range; the first foe ending its move inside it is shot before it strikes.
function toggleOverwatch(hero) {
  if (!hero || hero.side !== 'hero' || hero.acted || state.phase !== 'player' || state.result) return;
  snapshot(); hero.overwatch = true;
  logFx(hero.x, hero.y - .6, '👁 OVERWATCH', '#b45309'); beep(740, .12, 'triangle', .05);
  state.log.push(`👁 ${hero.name} on overwatch — first foe ending its move in the amber zone gets shot before it attacks.`);
  finishHero(hero);
}
function endTurn() {
  if (state.phase !== 'player' || state.result) return;
  snapshot();
  state.phase = 'enemy'; state.reach = null; state.attackTiles = null;
  resolveBossGeyser();
  state.log.push('— Enemy phase: brine creatures follow their intent badges. —');
  beep(196, .2, 'sawtooth', .04);
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0).sort((a, b) => b.speed - a.speed);
  foes.forEach((foe, i) => setTimeout(() => {
    if (foe.hp > 0) state.log.push(...runEnemyActivation(state, foe, state.rng, state.fx, f => resolveOverwatch(state, f, state.rng, state.fx)));
    beep(150 + i * 30, .08, 'square', .03);
    settleResult();
  }, 350 * (i + 1)));
  setTimeout(() => {
    state.round++; state.phase = 'player';
    for (const u of state.units) { u.acted = false; u.moved = false; u.overwatch = false; if (u.side === 'hero') u.slow = false; }
    for (const u of state.units) if (u.side === 'enemy') u.slow = false;
    settleResult();
    if (state.flooded.size) { state.flooded = new Set(); state.log.push('The floodwater recedes from the salt pans.'); }
    if (!state.result && state.map.kind === 'boss') telegraphBossGeyser(state);
    state.log.push(`Round ${state.round}: your turn, Wardens.`);
    const first = state.units.find(u => u.side === 'hero' && u.hp > 0);
    if (first) select(first);
  }, 350 * (foes.length + 1));
}
function handleTile(x, y) {
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y), sel = state.selected;
  if (state.phase !== 'player' || state.result) { if (clicked) select(clicked); return; }
  if (sel && sel.side === 'hero' && !sel.acted && clicked && clicked.side === 'enemy' &&
      state.attackTiles?.some(p => p.x === x && p.y === y)) return heroAttack(sel, clicked);
  const crystal = crystalAt(state, x, y);
  if (sel && sel.side === 'hero' && !sel.acted && crystal &&
      state.attackTiles?.some(p => p.x === x && p.y === y)) return heroShatter(sel, crystal);
  if (crystal) { state.hoverCrystal = crystal; state.log.push('◆ Salt Crystal: strike it in red range — the crack resonates to crystals within 3, shards rake foes beside them (wardens -3).'); return; }
  if (sel && sel.side === 'hero' && !sel.acted && clicked && clicked.side === 'hero' &&
      (sel.id === 'orin' || sel.id === 'paz')) return heroAbilityOnAlly(sel, clicked);
  if (clicked) return select(clicked);
  if (sel && sel.side === 'hero' && !sel.acted && !sel.moved && state.reach?.cost.has(x + ',' + y)) return moveHero(sel, x, y);
}
function doButton(id) {
  if (id === 'end') endTurn();
  else if (id === 'undo') undo();
  else if (id === 'wait' && state.selected?.side === 'hero') { snapshot(); state.log.push(`${state.selected.name} waits, kite high.`); finishHero(state.selected); }
  else if (id === 'help') state.help = !state.help;
  else if (id === 'flood') openSluiceFlood(state.selected);
  else if (id === 'overwatch') toggleOverwatch(state.selected);
  else if (id === 'next') { state = newGame((state.mapIdx + 1) % MAPS.length, state.seed, state.diffIdx); select(state.units[0]); }
}
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 800 / r.height };
}
canvas.addEventListener('pointerdown', ev => {
  canvas.focus();
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  const p = canvasPos(ev);
  const btn = BUTTONS.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) return doButton(btn.id);
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  if (x >= 0 && x < 12 && y >= 0 && y < 9) handleTile(x, y);
});
canvas.addEventListener('pointermove', ev => {
  const p = canvasPos(ev);
  const x = Math.floor((p.x - BX) / TILE), y = Math.floor((p.y - BY) / TILE);
  if (x >= 0 && x < 12 && y >= 0 && y < 9) { state.cursor = { x, y }; state.hoverUnit = unitAt(state, x, y) || null;
    state.hoverCrystal = crystalAt(state, x, y);
    state.path = state.reach?.cost.has(x + ',' + y) ? pathTo(state.reach, x, y) : null; }
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k.startsWith('arrow')) {
    ev.preventDefault();
    state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + (k === 'arrowright') - (k === 'arrowleft')));
    state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + (k === 'arrowdown') - (k === 'arrowup')));
    state.hoverUnit = unitAt(state, state.cursor.x, state.cursor.y) || null;
    state.hoverCrystal = crystalAt(state, state.cursor.x, state.cursor.y);
  }
  else if (k === 'enter' || k === ' ') { ev.preventDefault(); handleTile(state.cursor.x, state.cursor.y); }
  else if (k === 'tab') { ev.preventDefault();
    const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0 && !u.acted);
    const i = heroes.indexOf(state.selected); if (heroes.length) select(heroes[(i + 1) % heroes.length]); }
  else if (k === 'e') endTurn();
  else if (k === 'u') undo();
  else if (k === 'w') doButton('wait');
  else if (k === 'h') state.help = !state.help;
  else if (k === 'n') doButton('next');
  else if (k === 'f') openSluiceFlood(state.selected);
  else if (k === 'g') toggleOverwatch(state.selected);
  else if (k === 'r') { campaign = JSON.parse(state.campaignStart); state = newGame(state.mapIdx, state.seed, state.diffIdx); select(state.units[0]); }
  else if (k === 'd') { campaign = JSON.parse(state.campaignStart); state = newGame(state.mapIdx, state.seed, (state.diffIdx + 1) % 3); select(state.units[0]); }
  else if (['1','2','3','4'].includes(k)) { state = newGame(Number(k) - 1, state.seed, state.diffIdx); select(state.units[0]); }
});
// Screenshot staging: ?shot=1..4 poses real mid-game states for the dossier.
function stageCampaign(xp, cleared) { campaign = { xp, cleared }; }
function stageShot(n) {
  const seed = Number(params.get('seed') || 20261213);
  if (n === 1) { // Cover: boss finale — Tavo lines up a 3-crystal resonance chain
    stageCampaign({ mira: 64, tavo: 66, sella: 34, orin: 31, paz: 37 }, [0, 1, 2]);
    state = newGame(3, seed, 1); state.round = 4;
    const tavo = state.units[1]; tavo.x = 6; tavo.y = 3;
    const boss = state.units.find(u => u.boss); boss.x = 9; boss.y = 3; boss.hp = 41;
    state.units[0].x = 10; state.units[0].y = 4; state.units[0].overwatch = true; state.units[0].acted = true; // Mira pins + guards
    state.units[2].x = 4; state.units[2].y = 3; state.units[3].x = 5; state.units[3].y = 6;
    state.units[4].x = 6; state.units[4].y = 7;
    state.telegraph = geyserCross(4, 6); // cross erupts next phase — step off it
    select(tavo); state.hoverUnit = null; state.hoverCrystal = { x: 8, y: 3 }; state.cursor = { x: 8, y: 3 };
    state.log.push('◆ Resonance chain x3 + 👁 Mira on overwatch: first foe into her amber zone is shot before it strikes!');
  } else if (n === 2) { // Defend: sluice flood just thrown, pans under water
    stageCampaign({ mira: 36, tavo: 33, sella: 28, orin: 12, paz: 18 }, [0]);
    state = newGame(1, seed, 1); state.round = 4; state.gateHp = 21;
    const sella = state.units[2]; sella.x = 3; sella.y = 4; // beside the lever at 3,4 row
    state.flooded = floodTiles(state); state.floodRound = state.round;
    const golem = state.units.find(u => u.id === 'golem'); golem.x = 7; golem.y = 4; golem.hp = 27; golem.slow = true;
    const mira = state.units[0]; mira.x = 6; mira.y = 4;
    state.units[4].x = 7; state.units[4].y = 5; state.units[4].overwatch = true; state.units[4].acted = true; state.units[1].x = 9; state.units[1].y = 5;
    state.units[3].x = 4; state.units[3].y = 6; state.units[3].hp = 19; state.units[3].shield = 6;
    select(mira); state.hoverUnit = golem; state.cursor = { x: 7, y: 4 };
    state.actionFx = { kind: 'flood', from: { x: 3, y: 4 }, to: { x: 7, y: 4 } };
    state.fx.push({ x: 7.6, y: 3.4, text: '-4 FLOOD ❄', color: '#0e7490' });
    state.log.push('Flood + 👁 Paz overwatch guard the gate. Forecast shows why: 88 base, cover, flank.');
  } else if (n === 3) { // Rescue: Orin's lantern mend lands on Tavo, Nia waiting
    stageCampaign({ mira: 38, tavo: 35, sella: 30, orin: 33, paz: 21 }, [0, 1]);
    state = newGame(2, seed, 1); state.round = 5;
    const orin = state.units[3]; orin.x = 5; orin.y = 4;
    const tavo = state.units[1]; tavo.x = 7; tavo.y = 4; tavo.hp = 11; tavo.shield = 6;
    state.units[0].x = 8; state.units[0].y = 2; state.units[4].x = 5; state.units[4].y = 5; state.units[2].overwatch = true; state.units[2].acted = true;
    select(orin); state.hoverUnit = tavo; state.cursor = { x: 7, y: 4 };
    state.actionFx = { kind: 'mend', from: { x: 5, y: 4 }, to: { x: 7, y: 4 } };
    state.fx.push({ x: 7, y: 3.5, text: '+12 🛡6', color: '#15803d' });
    state.log.push('Nia waits ★ at Coral Shelf. Mend Tavo, then Paz drums Mira onward.');
  } else if (n === 4) { // Victory debrief over the boss board: grade, MVP, XP
    stageCampaign({ mira: 64, tavo: 66, sella: 34, orin: 31, paz: 37 }, [0, 1, 2, 3]);
    state = newGame(3, seed, 1); state.round = 5; state.result = 'win';
    const boss = state.units.find(u => u.boss); boss.hp = 0;
    const stats = [[38, 2, 0, 2, 1], [44, 3, 0, 1, 3], [21, 1, 0, 0, 0], [6, 0, 36, 0, 0], [18, 1, 0, 1, 0]];
    state.crystalsShattered = 4;
    state.units.filter(u => u.side === 'hero').forEach((h, i) => {
      h.stats = { dmg: stats[i][0], kills: stats[i][1], heals: stats[i][2], chains: stats[i][3], crystals: stats[i][4] };
      h.x = 4 + i; h.y = 7;
    });
    state.levelUps = ['Mira Lv3', 'Sella Lv2'];
    select(state.units[1]); state.hoverUnit = null;
    state.log.push('The Matriarch sinks beneath the terraces. Campaign complete!');
  }
}
if (params.get('shot')) stageShot(Number(params.get('shot')));
else select(state.units[0]);
function frame(t) { drawGame(ctx, state, params.get('shot') ? 0 : t); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
