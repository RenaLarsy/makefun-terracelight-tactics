// Rendering: sunlit salt terraces, readable overlays, panels and unit silhouettes.
import { COLS, ROWS, TERRAIN } from './data.js';
import { terrainAt, enemyIntent, forecast, attackRange } from './engine.js';
export const TILE = 64, BX = 24, BY = 138;
export const BUTTONS = [
  { id:'end', x:824, y:612, w:196, h:44, label:'▶ END TURN  (E)' },
  { id:'undo', x:1032, y:612, w:196, h:44, label:'↩ UNDO  (U)' },
  { id:'wait', x:824, y:664, w:126, h:36, label:'Wait (W)' },
  { id:'help', x:958, y:664, w:126, h:36, label:'Help (H)' },
  { id:'next', x:1092, y:664, w:136, h:36, label:'Next map ▸' },
];
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function text(c, s, x, y, size, color, weight = 'bold', align = 'left') {
  c.font = `${weight} ${size}px Verdana, sans-serif`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function drawTile(c, state, x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE, ch = state.map.rows[y][x], ter = TERRAIN[ch];
  c.fillStyle = ter.color; c.fillRect(px, py, TILE, TILE);
  c.strokeStyle = ter.edge; c.lineWidth = 1; c.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
  const seed = (x * 37 + y * 91) % 5;
  if (ch === '~') { c.strokeStyle = '#b8f4f6'; c.lineWidth = 3; c.beginPath();
    c.moveTo(px + 8, py + 22 + seed * 4); c.quadraticCurveTo(px + 32, py + 12 + seed * 4, px + 56, py + 22 + seed * 4); c.stroke(); }
  if (ch === 'R') { c.strokeStyle = '#2f7d32'; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(px + 12 + i * 10, py + 54); c.lineTo(px + 16 + i * 10, py + 22 + (i % 3) * 6); c.stroke(); } }
  if (ch === 'H' || ch === 'T') { c.fillStyle = '#ffffff55'; c.fillRect(px + 4, py + 4, TILE - 8, 7);
    text(c, '▲'.repeat(ter.elev), px + TILE - 6, py + 12, 11, '#8a5a00', 'bold', 'right'); }
  if (ch === '#') { c.fillStyle = '#cfc6b4'; c.fillRect(px + 6, py + 10, TILE - 12, TILE - 18);
    c.strokeStyle = '#9b8f78'; c.strokeRect(px + 6, py + 10, TILE - 12, TILE - 18); }
  if (ch === 'G') { c.fillStyle = '#0e7490'; rr(c, px + 10, py + 8, 44, 48, 8); c.fill();
    text(c, '⚙', px + 32, py + 30, 26, '#cffafe', 'bold', 'center'); }
  if (ch === 'C') { c.fillStyle = '#ff8fa3'; c.beginPath(); c.arc(px + 20, py + 44, 8, 0, 7); c.arc(px + 42, py + 38, 10, 0, 7); c.fill(); }
  if (state.map.rescue && state.map.rescue[0] === x && state.map.rescue[1] === y && !state.rescued) {
    c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(px + 32, py + 32, 24, 0, 7); c.fill();
    text(c, '★ NIA', px + 32, py + 32, 15, '#9a3412', 'bold', 'center');
  }
}
function drawSilhouette(c, u, cx, cy) {
  c.fillStyle = u.color; c.strokeStyle = u.dark; c.lineWidth = 3;
  const s = u.side === 'hero' ? 1 : 1.05;
  c.beginPath();
  if (u.id === 'tavo') { c.moveTo(cx, cy - 24*s); c.lineTo(cx + 18*s, cy + 2); c.lineTo(cx, cy + 22*s); c.lineTo(cx - 18*s, cy + 2); }
  else if (u.id === 'sella') { c.moveTo(cx, cy - 25*s); c.quadraticCurveTo(cx + 20*s, cy + 4, cx + 13*s, cy + 18*s); c.quadraticCurveTo(cx, cy + 27*s, cx - 13*s, cy + 18*s); c.quadraticCurveTo(cx - 20*s, cy + 4, cx, cy - 25*s); }
  else if (u.id === 'orin') { c.arc(cx, cy, 20*s, 0, 7); }
  else if (u.id === 'paz') { c.rect(cx - 20*s, cy - 15*s, 40*s, 32*s); }
  else if (u.side === 'enemy' && u.id === 'golem') { c.rect(cx - 22*s, cy - 24*s, 44*s, 46*s); }
  else if (u.side === 'enemy') { c.moveTo(cx, cy - 24*s); c.lineTo(cx + 22*s, cy + 18*s); c.lineTo(cx - 22*s, cy + 18*s); }
  else { c.moveTo(cx, cy - 25*s); c.lineTo(cx + 19*s, cy + 20*s); c.lineTo(cx - 19*s, cy + 20*s); }
  c.closePath(); c.fill(); c.stroke();
  if (u.id === 'mira') { c.strokeStyle = '#7c2d12'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + 8, cy + 18); c.lineTo(cx + 26, cy - 26); c.stroke(); }
  if (u.id === 'tavo') { c.strokeStyle = '#7c2d12'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy + 20); c.quadraticCurveTo(cx + 14, cy + 34, cx + 24, cy + 28); c.stroke(); }
  if (u.id === 'orin') { c.fillStyle = '#fff7cc'; c.beginPath(); c.arc(cx, cy, 10, 0, 7); c.fill(); }
  text(c, u.glyph.toUpperCase(), cx, cy + 1, 19, '#ffffff', 'bold', 'center');
}
function drawUnit(c, state, u, t) {
  const px = BX + u.x * TILE, py = BY + u.y * TILE, bob = Math.sin(t / 500 + u.x) * 2;
  c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(px + 32, py + 56, 22, 6, 0, 0, 7); c.fill();
  if (state.selected === u) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; rr(c, px + 3, py + 3, TILE - 6, TILE - 6, 10); c.stroke();
    c.strokeStyle = '#e63946'; c.lineWidth = 2; rr(c, px + 7, py + 7, TILE - 14, TILE - 14, 8); c.stroke(); }
  drawSilhouette(c, u, px + 32, py + 30 + bob);
  if (u.acted && u.side === 'hero') { c.fillStyle = '#ffffffaa'; rr(c, px + 4, py + 4, TILE - 8, TILE - 8, 10); c.fill(); text(c, '✓', px + 32, py + 32, 24, '#2a9d8f', 'bold', 'center'); }
  // HP bar + numbers
  c.fillStyle = '#17301f'; rr(c, px + 7, py + 53, 50, 9, 4); c.fill();
  c.fillStyle = u.hp / u.maxHp > .35 ? '#38b000' : '#e63946';
  rr(c, px + 8, py + 54, 48 * Math.max(0, u.hp / u.maxHp), 7, 3); c.fill();
  text(c, `${u.hp}`, px + 32, py + 48, 12, '#17301f', 'bold', 'center');
  if (u.shield > 0) text(c, '🛡' + u.shield, px + 8, py + 12, 12, '#0369a1');
  if (u.slow) text(c, 'SLOW', px + 56, py + 12, 10, '#6d28d9', 'bold', 'right');
  if (u.side === 'enemy') {
    const intent = enemyIntent(state, u);
    c.fillStyle = '#1d3557'; rr(c, px + 2, py - 2, 60, 17, 8); c.fill();
    text(c, intent.label, px + 32, py + 7, 11, '#ffe8a3', 'bold', 'center');
  } else text(c, u.name, px + 32, py + 10, 12, '#5b3413', 'bold', 'center');
}
function panel(c, x, y, w, h, fill = '#fffaf0') {
  c.fillStyle = fill; rr(c, x, y, w, h, 14); c.fill(); c.strokeStyle = '#d9a441'; c.lineWidth = 2; c.stroke();
}
export function drawGame(c, state, t = 0) {
  const sky = c.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(1, '#fff6dd');
  c.fillStyle = sky; c.fillRect(0, 0, 1280, 800);
  c.fillStyle = '#ffcf56'; c.beginPath(); c.arc(1215, 52, 34, 0, 7); c.fill();
  text(c, '☀ TERRACELIGHT', 24, 32, 28, '#7c2d12');
  text(c, 'TACTICS · Kite Wardens of the Salt Steps', 26, 62, 14, '#9a5b13', 'bold');
  text(c, state.map.name, 590, 30, 19, '#0e7490', 'bold', 'center');
  text(c, state.map.objective, 590, 58, 15, '#17301f', 'bold', 'center');
  text(c, `Round ${state.round}/${state.map.par} · ${state.phase === 'player' ? 'YOUR TURN' : 'ENEMY PHASE'} · ${state.difficulty} · seed ${state.seed}`, 590, 82, 14, '#6b4f1d', 'bold', 'center');
  // Turn-order ribbon (speed order, acted dimmed)
  const order = [...state.units].filter(u => u.hp > 0).sort((a, b) => b.speed - a.speed);
  text(c, 'TURN ORDER', 24, 112, 12, '#7c2d12');
  order.slice(0, 12).forEach((u, i) => {
    const x = 118 + i * 56;
    c.fillStyle = u.acted ? '#d8cfc0' : u.color; rr(c, x, 98, 50, 28, 14); c.fill();
    c.strokeStyle = state.selected === u ? '#e63946' : u.dark; c.lineWidth = state.selected === u ? 3 : 1; c.stroke();
    text(c, u.side === 'hero' ? u.name : u.glyph.toUpperCase() + ' ' + u.hp, x + 25, 113, 12, '#fff', 'bold', 'center');
  });
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, state, x, y, t);
  // Move overlay (teal dots) then attack overlay (coral rings) — board stays visible.
  if (state.reach) for (const k of state.reach.cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    c.fillStyle = '#00a8a855'; rr(c, BX + x * TILE + 4, BY + y * TILE + 4, TILE - 8, TILE - 8, 10); c.fill();
    c.fillStyle = '#006d77'; c.beginPath(); c.arc(BX + x * TILE + 32, BY + y * TILE + 32, 6, 0, 7); c.fill();
  }
  if (state.attackTiles) for (const p of state.attackTiles) {
    c.strokeStyle = '#e63946'; c.lineWidth = 4; rr(c, BX + p.x * TILE + 5, BY + p.y * TILE + 5, TILE - 10, TILE - 10, 10); c.stroke();
    text(c, '✕', BX + p.x * TILE + 54, BY + p.y * TILE + 14, 15, '#e63946', 'bold', 'center');
  }
  if (state.path && state.path.length > 1) {
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.setLineDash([2, 10]); c.beginPath();
    state.path.forEach((p, i) => { const px = BX + p.x * TILE + 32, py = BY + p.y * TILE + 32; i ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.stroke(); c.setLineDash([]);
  }
  // Cursor
  c.strokeStyle = '#17301f'; c.lineWidth = 3; rr(c, BX + state.cursor.x * TILE + 2, BY + state.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); c.stroke();
  [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y).forEach(u => drawUnit(c, state, u, t));
  for (const f of state.fx) text(c, f.text, BX + f.x * TILE + 32, BY + f.y * TILE - 8, 20, f.color, 'bold', 'center');
  // Legend under board
  text(c, '● move range   ✕ attack range   ▲ elevation   reeds/coral = cover   ~ channel = slow ground   badges = enemy intent', 24, 730, 14, '#5b4a2a', 'bold');
  text(c, state.log[state.log.length - 1] || '', 24, 758, 15, '#17301f', 'bold');
  text(c, state.log[state.log.length - 2] || '', 24, 782, 13, '#7a6a4a', 'normal');
  drawSidePanel(c, state);
  if (state.help) drawHelp(c);
  if (state.result) drawResult(c, state);
}
function drawSidePanel(c, state) {
  panel(c, 808, 98, 448, 500);
  const u = state.selected || state.units.find(v => v.side === 'hero' && v.hp > 0);
  if (u) {
    drawSilhouette(c, u, 852, 142);
    text(c, `${u.name} — ${u.role}`, 886, 128, 21, '#7c2d12');
    text(c, `HP ${u.hp}/${u.maxHp}${u.shield ? '  🛡' + u.shield : ''} · Move ${u.move} · ATK ${u.atk} · DEF ${u.def} · Range ${attackRange(u, state).join('-')}`, 886, 154, 14, '#17301f');
    const ter = terrainAt(state, u.x, u.y);
    text(c, `On ${ter.name} (elev ${ter.elev}, cover ${ter.cover})${u.slow ? ' · SLOWED' : ''}${u.acted ? ' · acted ✓' : ''}`, 824, 182, 14, '#0e7490', 'bold');
    c.fillStyle = '#fff0d6'; rr(c, 824, 196, 416, 58, 10); c.fill();
    text(c, '✦ ' + (u.ability || 'Brine instinct'), 836, 214, 16, '#a4133c');
    wrap(c, u.abilityText || 'Advances on its intent badge target; cover and elevation blunt its hits.', 836, 236, 392, 13, '#5b3413');
  }
  // Forecast / hover card
  const hov = state.hoverUnit, sel = state.selected;
  c.fillStyle = '#17301f'; rr(c, 824, 266, 416, 128, 12); c.fill();
  if (sel && hov && hov.side === 'enemy') {
    const f = forecast(state, sel, hov);
    text(c, `⚔ FORECAST  ${sel.name} → ${hov.name}`, 840, 288, 17, '#ffe8a3');
    text(c, `${f.hit}% hit · ${f.dmg} damage${f.lethal ? ' · ☠ LETHAL' : ''}`, 840, 318, 20, '#ffffff');
    text(c, f.counter ? `Counter: ${f.counterHit}% for ${f.counter} dmg` : 'No counter — safe shot', 840, 346, 15, '#a7f3d0');
    text(c, f.notes.join(' · ') || 'Open ground, no modifiers', 840, 372, 13, '#cbd5e1', 'normal');
  } else if (sel && hov && hov.side === 'hero' && sel.id === 'orin') {
    text(c, `✦ LANTERN MEND  Orin → ${hov.name}`, 840, 288, 17, '#ffe8a3');
    text(c, `Heal 12 HP · Shield +6 · 100%`, 840, 320, 20, '#ffffff');
    text(c, 'Click the ally to mend. Shield absorbs first.', 840, 350, 14, '#a7f3d0', 'normal');
  } else if (hov) {
    text(c, `${hov.name} — ${hov.role}`, 840, 288, 17, '#ffe8a3');
    text(c, `HP ${hov.hp}/${hov.maxHp} · ATK ${hov.atk} · DEF ${hov.def} · Move ${hov.move} · Range ${hov.range.join('-')}`, 840, 320, 15, '#ffffff');
    text(c, hov.side === 'enemy' ? 'Intent badge shows who it will chase.' : 'Click to select; teal = move, red ✕ = attack.', 840, 350, 14, '#a7f3d0', 'normal');
  } else {
    text(c, '⚔ FORECAST', 840, 288, 17, '#ffe8a3');
    text(c, 'Select a hero, hover a foe:', 840, 318, 16, '#ffffff');
    text(c, 'exact hit %, damage, counter and why.', 840, 344, 14, '#a7f3d0', 'normal');
  }
  // Roster mini-bars
  text(c, 'KITE WARDENS', 824, 414, 13, '#7c2d12');
  state.units.filter(v => v.side === 'hero').forEach((h, i) => {
    const y = 436 + i * 26;
    c.fillStyle = h.color; c.beginPath(); c.arc(836, y, 9, 0, 7); c.fill();
    text(c, h.name, 852, y, 14, '#17301f');
    c.fillStyle = '#e5dcc8'; rr(c, 920, y - 6, 150, 12, 6); c.fill();
    c.fillStyle = h.hp > 0 ? '#38b000' : '#999'; rr(c, 920, y - 6, 150 * Math.max(0, h.hp / h.maxHp), 12, 6); c.fill();
    text(c, h.hp > 0 ? `${h.hp}/${h.maxHp}${h.acted ? ' ✓' : ''}` : 'DOWN', 1082, y, 13, '#17301f');
  });
  const foes = state.units.filter(v => v.side === 'enemy' && v.hp > 0).length;
  text(c, state.map.kind === 'defend' ? `Enemies left ${foes} · Sluice Gate HP ${state.gateHp}/30` :
    state.map.kind === 'rescue' ? `Enemies left ${foes} · Nia ${state.rescued ? 'RESCUED ★' : 'waiting ★'}` :
    `Enemies left ${foes} · rout them all`, 824, 578, 15, '#1d3557', 'bold');
  for (const b of BUTTONS) {
    c.fillStyle = b.id === 'end' ? '#e63946' : '#fff0d6'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill();
    c.strokeStyle = '#b85e00'; c.lineWidth = 2; c.stroke();
    text(c, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 40 ? 17 : 14, b.id === 'end' ? '#fff' : '#7c2d12', 'bold', 'center');
  }
  text(c, 'Click hero → teal move → red foe strike', 1032, 722, 12, '#7a6a4a', 'bold', 'center');
  text(c, 'Arrows+Enter · Tab hero · 1/2/3 map · D difficulty · R restart', 1032, 744, 11, '#7a6a4a', 'normal', 'center');
}
function wrap(c, s, x, y, w, size, color) {
  c.font = `${size}px Verdana, sans-serif`; c.fillStyle = color; c.textAlign = 'left';
  const words = s.split(' '); let line = '', yy = y;
  for (const word of words) {
    if (c.measureText(line + word).width > w) { c.fillText(line, x, yy); line = ''; yy += size + 4; }
    line += word + ' ';
  }
  c.fillText(line, x, yy);
}
function drawHelp(c) {
  c.fillStyle = '#17301fdd'; rr(c, 240, 120, 800, 560, 20); c.fill();
  text(c, 'HOW TO PLAY — Kite Wardens', 640, 162, 28, '#ffe8a3', 'bold', 'center');
  const lines = [
    'Each round: move every hero once (teal tiles), then strike a foe in red ✕ range.',
    'Forecast is exact: cover, elevation and Slow change hit % — read it before you commit.',
    'Mira shoves foes into channels · Tavo shoots farther from high terraces.',
    'Sella surges water to push + Slow · Orin heals + shields · Paz drums an ally to act again.',
    'Enemy badges show intent. Bait crabs from the gate; keep Tavo high, Orin behind reeds.',
    'Undo (U) rewinds your last order. End Turn (E) starts the enemy phase.',
    'Maps: 1 Rout · 2 Defend the Sluice Gate 6 rounds · 3 Rescue Nia, then rout.',
    'Keyboard: arrows move cursor, Enter select/confirm, Tab next hero, W wait, H help.',
    'Seeded daily map order; D cycles difficulty (enemy ATK/HP). Sound starts after first click.',
  ];
  lines.forEach((l, i) => text(c, l, 640, 214 + i * 44, 17, '#ffffff', 'normal', 'center'));
  text(c, 'Press H or click Help to close', 640, 640, 15, '#a7f3d0', 'bold', 'center');
}
function drawResult(c, state) {
  c.fillStyle = state.result === 'win' ? '#14532dcc' : '#7f1d1dcc'; rr(c, 300, 250, 680, 280, 24); c.fill();
  text(c, state.result === 'win' ? '☀ VICTORY ON THE SALT STEPS' : '🌊 THE BRINE PREVAILS', 640, 330, 34, '#fff', 'bold', 'center');
  text(c, state.result === 'win' ? `Objective complete in ${state.round} rounds (par ${state.map.par}).` : 'The wardens retreat to the high terraces…', 640, 384, 18, '#ffe8a3', 'normal', 'center');
  text(c, 'Press N for the next map · R to retry this map', 640, 440, 17, '#fff', 'bold', 'center');
}
