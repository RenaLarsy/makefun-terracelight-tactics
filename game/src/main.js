// Terracelight Tactics — game state, input, audio and turn flow.
import { MAPS, HERO_DEFS, ENEMY_DEFS, seededRng, dailySeed } from './data.js';
import { reachableTiles, tilesInRange, forecast, applyDamage, pushUnit, runEnemyActivation, checkEnd, unitAt, dist, pathTo } from './engine.js';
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
    atk: def.atk + bonus, acted: false, moved: false, shield: 0, slow: false, haste: false };
}
function newGame(mapIdx, seed, diffIdx) {
  const map = MAPS[mapIdx];
  const units = [
    ...HERO_DEFS.map((d, i) => makeUnit(d, 'hero', map.heroes[i][0], map.heroes[i][1], diffIdx)),
    ...map.enemies.map(([kind, x, y], i) => ({ ...makeUnit(ENEMY_DEFS[kind], 'enemy', x, y, diffIdx),
      id: kind, name: ENEMY_DEFS[kind].role + ' ' + (i + 1) })),
  ];
  return { mapIdx, map, units, seed, rng: seededRng(seed), difficulty: DIFFS[diffIdx], diffIdx,
    round: 1, phase: 'player', selected: null, reach: null, attackTiles: null, path: null,
    cursor: { x: map.heroes[0][0], y: map.heroes[0][1] }, hoverUnit: null, fx: [], actionFx: null,
    log: [`${map.name}: ${map.objective}. Select a hero.`], help: false, result: null,
    gateHp: 30, rescued: false, undoStack: [] };
}
let state = newGame(0, dailySeed(), 1);
function snapshot() {
  state.undoStack.push(JSON.stringify({ units: state.units, round: state.round, gateHp: state.gateHp,
    rescued: state.rescued, log: state.log, result: state.result }));
  if (state.undoStack.length > 40) state.undoStack.shift();
}
function undo() {
  const raw = state.undoStack.pop(); if (!raw) return;
  const s = JSON.parse(raw);
  Object.assign(state, s); state.selected = null; state.reach = null; state.attackTiles = null; state.fx = [];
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
function finishHero(unit) {
  unit.acted = true; state.reach = null; state.attackTiles = null; state.path = null;
  const next = state.units.find(u => u.side === 'hero' && u.hp > 0 && !u.acted);
  if (next) select(next); else state.selected = unit;
  const end = checkEnd(state); if (end) state.result = end;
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
      else if (pushed === 'moved') extra += ' Shoved!';
    }
    state.log.push(`${hero.name} hits ${foe.name} for ${f.dmg}${foe.hp <= 0 ? ' — down!' : ''}${extra}`);
    if (foe.hp > 0 && f.counter && state.rng() * 100 < f.counterHit) {
      applyDamage(state, hero, f.counter, state.rng);
      logFx(hero.x, hero.y, '-' + f.counter, '#7c2d12');
      state.log.push(`${foe.name} counters ${hero.name} for ${f.counter}.`);
    }
  } else {
    logFx(foe.x, foe.y, 'MISS', '#555'); beep(240, .1, 'triangle');
    state.log.push(`${hero.name} misses ${foe.name} (${f.hit}% — ${f.notes.join(', ') || 'open ground'}).`);
  }
  finishHero(hero);
}
function heroAbilityOnAlly(hero, ally) {
  snapshot();
  if (hero.id === 'orin') {
    showAction('mend', hero, ally);
    ally.hp = Math.min(ally.maxHp, ally.hp + 12); ally.shield += 6;
    logFx(ally.x, ally.y, '+12 🛡6', '#15803d'); beep(880, .16);
    state.log.push(`Orin's lantern mends ${ally.name}: +12 HP, Shield 6.`);
    finishHero(hero);
  } else if (hero.id === 'paz' && ally !== hero && dist(hero, ally) === 1) {
    ally.acted = false; ally.moved = false; ally.haste = true;
    logFx(ally.x, ally.y, 'HASTE!', '#a4133c'); beep(523, .1); beep(784, .14);
    state.log.push(`Paz drums ${ally.name} back into action (+2 move)!`);
    hero.acted = true; select(ally);
  }
}
function moveHero(hero, x, y) {
  snapshot();
  hero.x = x; hero.y = y; hero.moved = true; state.reach = null; state.path = null;
  state.attackTiles = tilesInRange(state, hero);
  beep(440, .06);
  if (state.map.rescue && x === state.map.rescue[0] && y === state.map.rescue[1] && !state.rescued) {
    state.rescued = true; logFx(x, y, '★ RESCUED', '#9a3412');
    state.log.push(`${hero.name} reaches Nia — rescued! Now rout the pack.`);
  } else state.log.push(`${hero.name} moves to the ${'salt steps'}. Strike a red foe or Wait.`);
  const end = checkEnd(state); if (end) state.result = end;
}
function endTurn() {
  if (state.phase !== 'player' || state.result) return;
  snapshot();
  state.phase = 'enemy'; state.reach = null; state.attackTiles = null;
  state.log.push('— Enemy phase: brine creatures follow their intent badges. —');
  beep(196, .2, 'sawtooth', .04);
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0).sort((a, b) => b.speed - a.speed);
  foes.forEach((foe, i) => setTimeout(() => {
    if (foe.hp > 0) state.log.push(...runEnemyActivation(state, foe, state.rng, state.fx));
    beep(150 + i * 30, .08, 'square', .03);
    const end = checkEnd(state); if (end) state.result = end;
  }, 350 * (i + 1)));
  setTimeout(() => {
    state.round++; state.phase = 'player';
    for (const u of state.units) { u.acted = false; u.moved = false; if (u.side === 'hero') u.slow = false; }
    for (const u of state.units) if (u.side === 'enemy') u.slow = false;
    const end = checkEnd(state); if (end) state.result = end;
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
    state.path = state.reach?.cost.has(x + ',' + y) ? pathTo(state.reach, x, y) : null; }
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k.startsWith('arrow')) {
    ev.preventDefault();
    state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + (k === 'arrowright') - (k === 'arrowleft')));
    state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + (k === 'arrowdown') - (k === 'arrowup')));
    state.hoverUnit = unitAt(state, state.cursor.x, state.cursor.y) || null;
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
  else if (k === 'r') { state = newGame(state.mapIdx, state.seed, state.diffIdx); select(state.units[0]); }
  else if (k === 'd') { state = newGame(state.mapIdx, state.seed, (state.diffIdx + 1) % 3); select(state.units[0]); }
  else if (['1','2','3'].includes(k)) { state = newGame(Number(k) - 1, state.seed, state.diffIdx); select(state.units[0]); }
});
// Screenshot staging: ?shot=1..4 poses real mid-game states for the dossier.
function stageShot(n) {
  const seed = Number(params.get('seed') || 20261213);
  if (n === 1) { // Cover: Tavo's kite-shot mid-flight, Mira flanking the spitter
    state = newGame(0, seed, 1);
    const tavo = state.units[1]; tavo.x = 5; tavo.y = 4;
    const spitter = state.units.find(u => u.id === 'spitter'); spitter.x = 8; spitter.y = 4; spitter.hp = 17;
    state.units[0].x = 8; state.units[0].y = 5; // Mira pins the spitter: FLANK
    state.units[2].x = 3; state.units[2].y = 6;
    state.round = 3; select(tavo); state.hoverUnit = spitter; state.cursor = { x: 8, y: 4 };
    state.actionFx = { kind: 'shot', from: { x: 5, y: 4 }, to: { x: 8, y: 4 } };
    state.fx.push({ x: 8, y: 3.5, text: '-12', color: '#c1121f' });
    state.log.push('High ground + Mira flanking: Tavo\'s kite-shot lands for 12!');
  } else if (n === 2) { // Defend: Mira shoves the golem off the gate approach
    state = newGame(1, seed, 1); state.round = 4; state.gateHp = 21;
    const mira = state.units[0]; mira.x = 6; mira.y = 4;
    const golem = state.units.find(u => u.id === 'golem'); golem.x = 7; golem.y = 4; golem.hp = 31;
    state.units[4].x = 7; state.units[4].y = 5; // Paz flanks the golem
    state.units[1].x = 9; state.units[1].y = 5; // Tavo covers from the terrace
    state.units[3].x = 4; state.units[3].y = 6; state.units[3].hp = 19; state.units[3].shield = 6;
    select(mira); state.hoverUnit = golem; state.cursor = { x: 7, y: 4 };
    state.actionFx = { kind: 'shove', from: { x: 6, y: 4 }, to: { x: 7, y: 4 } };
    state.fx.push({ x: 7.6, y: 3.5, text: 'SHOVED!', color: '#c1121f' });
    state.log.push('Gate at 21 HP, round 4/6 — Mira shoves the golem back, Paz flanking!');
  } else if (n === 3) { // Rescue: Orin's lantern mend lands on Tavo, Nia waiting
    state = newGame(2, seed, 1); state.round = 5;
    const orin = state.units[3]; orin.x = 5; orin.y = 4;
    const tavo = state.units[1]; tavo.x = 7; tavo.y = 4; tavo.hp = 11; tavo.shield = 6;
    state.units[0].x = 8; state.units[0].y = 2; state.units[4].x = 5; state.units[4].y = 5;
    select(orin); state.hoverUnit = tavo; state.cursor = { x: 7, y: 4 };
    state.actionFx = { kind: 'mend', from: { x: 5, y: 4 }, to: { x: 7, y: 4 } };
    state.fx.push({ x: 7, y: 3.5, text: '+12 🛡6', color: '#15803d' });
    state.log.push('Nia waits ★ at Coral Shelf. Mend Tavo, then Paz drums Mira onward.');
  } else if (n === 4) { // Late rout: Sella's surge wave carries the slowed eel
    state = newGame(0, seed, 1); state.round = 6;
    const sella = state.units[2]; sella.x = 6; sella.y = 5;
    const eel = state.units.find(u => u.id === 'eel'); eel.x = 7; eel.y = 5; eel.hp = 9; eel.slow = true;
    for (const u of state.units) if (u.side === 'enemy' && u !== eel && u.id !== 'golem') u.hp = 0;
    const golem = state.units.find(u => u.id === 'golem'); golem.x = 9; golem.y = 5; golem.hp = 14;
    state.units[0].x = 7; state.units[0].y = 6; state.units[1].x = 5; state.units[1].y = 4; // Mira flanks the eel
    select(sella); state.hoverUnit = eel; state.cursor = { x: 7, y: 5 };
    state.actionFx = { kind: 'surge', from: { x: 6, y: 5 }, to: { x: 7, y: 5 } };
    state.fx.push({ x: 7, y: 4.5, text: '-9 SLOWED', color: '#6d28d9' });
    state.log.push('Two foes left! Surge the slowed eel into the channel (+3 splash).');
  }
}
if (params.get('shot')) stageShot(Number(params.get('shot')));
else select(state.units[0]);
function frame(t) { drawGame(ctx, state, params.get('shot') ? 0 : t); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
