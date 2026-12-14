// Rendering: sunlit salt terraces, readable overlays, panels and unit silhouettes.
import { COLS, ROWS, TERRAIN } from './data.js';
import { terrainAt, enemyIntent, forecast, attackRange, dangerTiles, victoryGrade, mostValuableWarden, crystalAt, crystalForecast, tilesInRange } from './engine.js';
export const TILE = 64, BX = 24, BY = 138;
export const BUTTONS = [
  { id:'end', x:824, y:612, w:196, h:44, label:'▶ END TURN  (E)' },
  { id:'undo', x:1032, y:612, w:196, h:44, label:'↩ UNDO  (U)' },
  { id:'flood', x:824, y:664, w:140, h:36, label:'🌊 Flood sluice (F)' },
  { id:'overwatch', x:970, y:664, w:142, h:36, label:'👁 Overwatch (G)' },
  { id:'wait', x:1118, y:664, w:58, h:36, label:'Wait' },
  { id:'help', x:1182, y:664, w:58, h:36, label:'Help' },
];
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function text(c, s, x, y, size, color, weight = 'bold', align = 'left') {
  c.font = `${weight} ${size}px Verdana, sans-serif`; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function drawTile(c, state, x, y, t) {
  const px = BX + x * TILE, py = BY + y * TILE, ch = state.map.rows[y][x];
  const flooded = state.flooded && state.flooded.has(x + ',' + y);
  const ter = flooded ? { color:'#22b8cf', edge:'#0e7490', elev:0 } : TERRAIN[ch];
  c.fillStyle = ter.color; c.fillRect(px, py, TILE, TILE);
  if (flooded) { c.strokeStyle = '#e0fbff'; c.lineWidth = 3; c.beginPath();
    c.moveTo(px + 6, py + 26); c.quadraticCurveTo(px + 32, py + 14, px + 58, py + 26); c.stroke();
    c.strokeStyle = '#ffffff88'; c.lineWidth = 2; c.beginPath();
    c.moveTo(px + 10, py + 46); c.quadraticCurveTo(px + 32, py + 36, px + 54, py + 46); c.stroke(); }
  c.strokeStyle = ter.edge; c.lineWidth = 1; c.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
  const seed = (x * 37 + y * 91) % 5, seed2 = (x * 53 + y * 29) % 7;
  if (ch === '.') { // salt pan: crystal glints, hairline cracks, a kite shadow now and then
    c.fillStyle = '#ffffff90';
    for (let i = 0; i < 3; i++) { const gx = px + 10 + ((seed * 13 + i * 19) % 44), gy = py + 12 + ((seed2 * 11 + i * 17) % 40);
      c.beginPath(); c.moveTo(gx, gy - 4); c.lineTo(gx + 3, gy); c.lineTo(gx, gy + 4); c.lineTo(gx - 3, gy); c.closePath(); c.fill(); }
    c.strokeStyle = '#d9bd7f'; c.lineWidth = 1; c.beginPath();
    c.moveTo(px + 6 + seed * 4, py + 50); c.lineTo(px + 26 + seed2 * 3, py + 40); c.lineTo(px + 44, py + 52); c.stroke();
    if (seed2 === 3) { c.fillStyle = '#b98a3e33'; c.beginPath(); // drifting kite shadow
      c.moveTo(px + 32, py + 14); c.lineTo(px + 44, py + 30); c.lineTo(px + 32, py + 46); c.lineTo(px + 20, py + 30); c.closePath(); c.fill(); }
  }
  if (ch === '~') { c.strokeStyle = '#b8f4f6'; c.lineWidth = 3; c.beginPath();
    c.moveTo(px + 8, py + 22 + seed * 4); c.quadraticCurveTo(px + 32, py + 12 + seed * 4, px + 56, py + 22 + seed * 4); c.stroke();
    c.strokeStyle = '#ffffff77'; c.lineWidth = 2; c.beginPath();
    c.moveTo(px + 12, py + 44 - seed * 3); c.quadraticCurveTo(px + 32, py + 36 - seed * 3, px + 52, py + 44 - seed * 3); c.stroke(); }
  if (ch === 'R') { c.strokeStyle = '#2f7d32'; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(px + 12 + i * 10, py + 54); c.lineTo(px + 16 + i * 10, py + 22 + (i % 3) * 6); c.stroke(); }
    c.fillStyle = '#7c4a21'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(px + 17 + i * 20, py + 24 + (i % 2) * 7, 3, 0, 7); c.fill(); } }
  if (ch === 'H' || ch === 'T') { // stepped terrace: two sunlit ledges + drop shadow
    c.fillStyle = '#ffffff66'; c.fillRect(px + 3, py + 3, TILE - 6, 8);
    c.fillStyle = '#c47f2a55'; c.fillRect(px + 3, py + TILE - 9, TILE - 6, 6);
    c.strokeStyle = '#d9a44188'; c.lineWidth = 2; c.beginPath(); c.moveTo(px + 4, py + 24); c.lineTo(px + TILE - 4, py + 24); c.stroke();
    text(c, '▲'.repeat(ter.elev), px + TILE - 6, py + 13, 11, '#8a5a00', 'bold', 'right'); }
  if (ch === '#') { c.fillStyle = '#cfc6b4'; c.fillRect(px + 5, py + 8, TILE - 10, TILE - 14);
    c.strokeStyle = '#9b8f78'; c.lineWidth = 2; c.strokeRect(px + 5, py + 8, TILE - 10, TILE - 14);
    c.strokeStyle = '#b3a888'; c.lineWidth = 1; c.beginPath();
    c.moveTo(px + 5, py + 26); c.lineTo(px + TILE - 5, py + 26); c.moveTo(px + 32, py + 8); c.lineTo(px + 32, py + 26);
    c.moveTo(px + 20, py + 26); c.lineTo(px + 20, py + TILE - 6); c.moveTo(px + 44, py + 26); c.lineTo(px + 44, py + TILE - 6); c.stroke();
    c.fillStyle = '#ffffff88'; c.fillRect(px + 5, py + 8, TILE - 10, 5); }
  if (ch === 'K') drawCrystalTile(c, px, py, state, x, y);
  if (ch === 'G') drawGateTile(c, px, py, state, x, y);
  if (ch === 'L') drawSluiceLever(c, px, py);
  if (ch === 'C') { c.fillStyle = '#ff8fa3'; c.beginPath(); c.arc(px + 20, py + 44, 8, 0, 7); c.arc(px + 42, py + 38, 10, 0, 7); c.fill();
    c.strokeStyle = '#e0715a'; c.lineWidth = 3; c.beginPath();
    c.moveTo(px + 46, py + 52); c.lineTo(px + 46, py + 34); c.moveTo(px + 46, py + 42); c.lineTo(px + 54, py + 34); c.stroke(); }
  if (state.map.rescue && state.map.rescue[0] === x && state.map.rescue[1] === y && !state.rescued) drawNia(c, px, py, y);
}
// Salt crystal: a violet-cyan gem cluster begging to be shattered. Whole =
// tall faceted shards with a ◆ SHATTER tag; shattered = low cracked salt
// (cover 15) with shard stubs. Hovering one previews the resonance chain.
function drawCrystalTile(c, px, py, state, x, y) {
  if (state.shattered && state.shattered.has(x + ',' + y)) {
    c.strokeStyle = '#a78bfa'; c.lineWidth = 2; c.beginPath();
    c.moveTo(px + 8, py + 46); c.lineTo(px + 26, py + 34); c.lineTo(px + 40, py + 48); c.lineTo(px + 56, py + 36);
    c.moveTo(px + 26, py + 34); c.lineTo(px + 32, py + 52); c.stroke();
    c.fillStyle = '#c4b5fd'; c.beginPath();
    c.moveTo(px + 20, py + 50); c.lineTo(px + 26, py + 38); c.lineTo(px + 32, py + 50); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(px + 40, py + 52); c.lineTo(px + 46, py + 42); c.lineTo(px + 52, py + 52); c.closePath(); c.fill();
    text(c, '◆ cracked · cover', px + 32, py + 13, 10, '#6d28d9', 'bold', 'center');
    return;
  }
  c.fillStyle = '#7c3aed33'; c.beginPath(); c.ellipse(px + 32, py + 54, 24, 7, 0, 0, 7); c.fill();
  const shard = (cx, top, w, fill) => { c.fillStyle = fill; c.beginPath();
    c.moveTo(cx, top); c.lineTo(cx + w, py + 54); c.lineTo(cx - w, py + 54); c.closePath(); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke(); };
  shard(px + 18, py + 26, 10, '#67e8f9');
  shard(px + 46, py + 30, 9, '#a78bfa');
  shard(px + 32, py + 12, 13, '#22d3ee');
  c.fillStyle = '#ecfeff'; c.beginPath(); // facet glint on the tall shard
  c.moveTo(px + 32, py + 12); c.lineTo(px + 39, py + 40); c.lineTo(px + 32, py + 46); c.closePath(); c.fill();
  c.fillStyle = '#4c1d95'; rr(c, px + 2, py + 1, 60, 16, 8); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
  text(c, '◆ SHATTER', px + 32, py + 10, 10.5, '#e9d5ff', 'bold', 'center');
}
// The Sluice Gate is the objective, so it reads as one: stone piers, a teal
// sluice door with its wheel, water spilling under it, banner overhead.
function drawGateTile(c, px, py, state, x, y) {
  c.fillStyle = '#35c4c7'; c.fillRect(px, py + 44, TILE, 20); // spilling water
  c.strokeStyle = '#e0fbff'; c.lineWidth = 2; c.beginPath();
  c.moveTo(px + 6, py + 52); c.quadraticCurveTo(px + 32, py + 45, px + 58, py + 52); c.stroke();
  c.fillStyle = '#8d99ae'; c.fillRect(px + 2, py + 6, 12, 50); c.fillRect(px + 50, py + 6, 12, 50); // piers
  c.fillStyle = '#6b7a90'; c.fillRect(px + 2, py + 6, 12, 6); c.fillRect(px + 50, py + 6, 12, 6);
  c.fillStyle = '#0e7490'; rr(c, px + 15, py + 10, 34, 42, 6); c.fill(); // sluice door
  c.strokeStyle = '#cffafe'; c.lineWidth = 2; rr(c, px + 15, py + 10, 34, 42, 6); c.stroke();
  c.strokeStyle = '#67e8f9'; c.lineWidth = 2; c.beginPath(); // door slats
  for (let i = 1; i < 4; i++) { c.moveTo(px + 17, py + 10 + i * 10); c.lineTo(px + 47, py + 10 + i * 10); } c.stroke();
  c.strokeStyle = '#ffe8a3'; c.lineWidth = 3; c.beginPath(); c.arc(px + 32, py + 28, 9, 0, 7); c.stroke(); // wheel
  c.beginPath(); c.moveTo(px + 23, py + 28); c.lineTo(px + 41, py + 28); c.moveTo(px + 32, py + 19); c.lineTo(px + 32, py + 37); c.stroke();
  // One banner spanning the whole gate, drawn from its leftmost tile.
  if (state.map.rows[y][x - 1] !== 'G') {
    let span = 1; while (state.map.rows[y][x + span] === 'G') span++;
    const w = span * TILE;
    c.fillStyle = '#17301f'; rr(c, px + 6, py - 15, w - 12, 17, 8); c.fill();
    c.strokeStyle = '#7dd3d8'; c.lineWidth = 1.5; c.stroke();
    text(c, '⚙ SLUICE GATE · ' + state.gateHp + '♥', px + w / 2, py - 6, 11.5, '#7dd3d8', 'bold', 'center');
  }
}
// Sluice lever: a brass wheel on a teal housing — stand beside it, press F,
// and the dry pans by the channels flood for a round.
function drawSluiceLever(c, px, py) {
  c.fillStyle = '#0e7490'; rr(c, px + 14, py + 22, 36, 34, 7); c.fill();
  c.strokeStyle = '#cffafe'; c.lineWidth = 2; rr(c, px + 14, py + 22, 36, 34, 7); c.stroke();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 4; c.beginPath(); c.arc(px + 32, py + 30, 13, 0, 7); c.stroke();
  c.beginPath(); c.moveTo(px + 19, py + 30); c.lineTo(px + 45, py + 30);
  c.moveTo(px + 32, py + 17); c.lineTo(px + 32, py + 43); c.stroke();
  c.fillStyle = '#17301f'; rr(c, px + 4, py + 2, 56, 16, 8); c.fill();
  text(c, '⚙ LEVER · F', px + 32, py + 11, 10.5, '#7dd3d8', 'bold', 'center');
}
// Boss telegraph: striped ⚠ cross that erupts next enemy phase.
function drawTelegraph(c, state) {
  for (const p of state.telegraph || []) {
    const px = BX + p.x * TILE, py = BY + p.y * TILE;
    c.fillStyle = '#e6394655'; c.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    c.strokeStyle = '#9d0208'; c.lineWidth = 3; c.setLineDash([8, 5]);
    c.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6); c.setLineDash([]);
    text(c, '⚠', px + 32, py + 14, 17, '#9d0208', 'bold', 'center');
  }
}
// Nia, the rescue target: a small warden with a star kite, ringed and tagged.
function drawNia(c, px, py, tileY) {
  c.strokeStyle = '#e63946'; c.lineWidth = 3; c.setLineDash([6, 5]);
  c.beginPath(); c.arc(px + 32, py + 34, 25, 0, 7); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(px + 32, py + 34, 21, 0, 7); c.fill();
  c.fillStyle = '#f4a261'; c.beginPath(); c.arc(px + 32, py + 30, 9, 0, 7); c.fill(); // head
  c.fillStyle = '#2a9d8f'; c.beginPath(); // cloak
  c.moveTo(px + 32, py + 36); c.lineTo(px + 43, py + 52); c.lineTo(px + 21, py + 52); c.closePath(); c.fill();
  text(c, '★', px + 48, py + 16, 18, '#e63946', 'bold', 'center'); // her star kite
  c.strokeStyle = '#9a3412'; c.lineWidth = 1; c.beginPath(); c.moveTo(px + 46, py + 22); c.lineTo(px + 36, py + 36); c.stroke();
}
// Drawn after the tile pass so the row below cannot paint over it.
function drawNiaBanner(c, state) {
  if (!state.map.rescue || state.rescued) return;
  const [x, y] = state.map.rescue, px = BX + x * TILE, py = BY + y * TILE;
  const by = y === 0 ? py + TILE + 2 : py - 15; // top-row banner hangs below
  c.fillStyle = '#e63946'; rr(c, px - 6, by, 76, 17, 8); c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
  text(c, '★ RESCUE NIA', px + 32, by + 9, 10.5, '#ffffff', 'bold', 'center');
}
// Every class has its own silhouette and role icon, white-outlined so friend
// (warm, upright) and foe (slate, spiky/low) read at thumbnail size.
function bodyPath(c, u, cx, cy) {
  const s = u.side === 'hero' ? 1 : 1.08;
  c.beginPath();
  if (u.id === 'mira') { c.moveTo(cx, cy - 22*s); c.lineTo(cx + 15*s, cy + 6); c.lineTo(cx + 19*s, cy + 21*s); c.lineTo(cx - 19*s, cy + 21*s); c.lineTo(cx - 15*s, cy + 6); }
  else if (u.id === 'tavo') { c.moveTo(cx, cy - 26*s); c.lineTo(cx + 19*s, cy); c.lineTo(cx, cy + 24*s); c.lineTo(cx - 19*s, cy); }
  else if (u.id === 'sella') { c.moveTo(cx, cy - 26*s); c.quadraticCurveTo(cx + 21*s, cy + 4, cx + 13*s, cy + 19*s); c.quadraticCurveTo(cx, cy + 28*s, cx - 13*s, cy + 19*s); c.quadraticCurveTo(cx - 21*s, cy + 4, cx, cy - 26*s); }
  else if (u.id === 'orin') { c.arc(cx, cy, 21*s, 0, 7); }
  else if (u.id === 'paz') { c.moveTo(cx - 20*s, cy - 14*s); c.lineTo(cx + 20*s, cy - 14*s); c.lineTo(cx + 16*s, cy + 20*s); c.lineTo(cx - 16*s, cy + 20*s); }
  else if (u.id === 'crab') { c.ellipse(cx, cy + 6, 24*s, 15*s, 0, 0, 7); }
  else if (u.id === 'eel') { c.moveTo(cx - 20*s, cy + 16*s); c.quadraticCurveTo(cx - 22*s, cy - 14*s, cx, cy - 8*s); c.quadraticCurveTo(cx + 22*s, cy - 2*s, cx + 18*s, cy - 22*s); c.quadraticCurveTo(cx + 26*s, cy + 8*s, cx + 6*s, cy + 14*s); c.quadraticCurveTo(cx - 8*s, cy + 22*s, cx - 20*s, cy + 16*s); }
  else if (u.id === 'golem') { c.moveTo(cx - 23*s, cy - 20*s); c.lineTo(cx + 23*s, cy - 20*s); c.lineTo(cx + 19*s, cy + 22*s); c.lineTo(cx - 19*s, cy + 22*s); }
  else if (u.id === 'spitter') { c.moveTo(cx - 8*s, cy - 24*s); c.quadraticCurveTo(cx + 22*s, cy - 16*s, cx + 18*s, cy + 8*s); c.quadraticCurveTo(cx + 14*s, cy + 22*s, cx - 10*s, cy + 20*s); c.quadraticCurveTo(cx - 24*s, cy, cx - 8*s, cy - 24*s); }
  else if (u.id === 'heron') { c.moveTo(cx - 16*s, cy + 20*s); c.quadraticCurveTo(cx - 14*s, cy - 2*s, cx - 2*s, cy - 6*s); c.quadraticCurveTo(cx + 2*s, cy - 24*s, cx + 12*s, cy - 26*s); c.lineTo(cx + 26*s, cy - 20*s); c.lineTo(cx + 11*s, cy - 14*s); c.quadraticCurveTo(cx + 16*s, cy + 6*s, cx + 14*s, cy + 20*s); }
  else if (u.id === 'matriarch') { const b = 1.18; // boss: broad crowned mantle, fills her tile
    c.moveTo(cx - 24*b, cy + 22*b); c.quadraticCurveTo(cx - 28*b, cy - 8*b, cx - 12*b, cy - 16*b);
    c.lineTo(cx - 14*b, cy - 28*b); c.lineTo(cx - 5*b, cy - 19*b); c.lineTo(cx, cy - 30*b);
    c.lineTo(cx + 5*b, cy - 19*b); c.lineTo(cx + 14*b, cy - 28*b); c.lineTo(cx + 12*b, cy - 16*b);
    c.quadraticCurveTo(cx + 28*b, cy - 8*b, cx + 24*b, cy + 22*b); c.quadraticCurveTo(cx, cy + 14*b, cx - 24*b, cy + 22*b); }
  else { c.moveTo(cx, cy - 25*s); c.lineTo(cx + 19*s, cy + 20*s); c.lineTo(cx - 19*s, cy + 20*s); }
  c.closePath();
}
function drawSilhouette(c, u, cx, cy) {
  bodyPath(c, u, cx, cy);
  c.fillStyle = u.color; c.fill();
  c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.stroke(); // white halo lifts unit off overlays
  c.strokeStyle = u.dark; c.lineWidth = 2.5; c.stroke();
  c.lineCap = 'round';
  if (u.id === 'mira') { // spear + pennant
    c.strokeStyle = '#7c2d12'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + 6, cy + 20); c.lineTo(cx + 24, cy - 24); c.stroke();
    c.fillStyle = '#e8e2d4'; c.beginPath(); c.moveTo(cx + 24, cy - 30); c.lineTo(cx + 29, cy - 19); c.lineTo(cx + 20, cy - 20); c.closePath(); c.fill();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(cx + 21, cy - 18); c.lineTo(cx + 9, cy - 13); c.lineTo(cx + 19, cy - 9); c.closePath(); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - 2, cy - 4, 6, 0, 7); c.fill();
  } else if (u.id === 'tavo') { // kite spars + tail bows
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.beginPath();
    c.moveTo(cx, cy - 24); c.lineTo(cx, cy + 22); c.moveTo(cx - 17, cy); c.lineTo(cx + 17, cy); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill();
    c.strokeStyle = '#7c2d12'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy + 22); c.quadraticCurveTo(cx + 12, cy + 34, cx + 24, cy + 28); c.stroke();
    c.fillStyle = '#ef476f'; c.beginPath(); c.arc(cx + 12, cy + 31, 3.5, 0, 7); c.arc(cx + 22, cy + 29, 3.5, 0, 7); c.fill();
  } else if (u.id === 'sella') { // wave crest inside the droplet
    c.strokeStyle = '#e0fbff'; c.lineWidth = 4; c.beginPath();
    c.moveTo(cx - 12, cy + 8); c.quadraticCurveTo(cx - 4, cy - 2, cx + 3, cy + 8); c.quadraticCurveTo(cx + 9, cy + 16, cx + 13, cy + 8); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy - 8, 4.5, 0, 7); c.fill();
  } else if (u.id === 'orin') { // lantern: sun core + rays
    c.strokeStyle = '#a67c00'; c.lineWidth = 3; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4;
      c.moveTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); c.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); } c.stroke();
    c.fillStyle = '#fff7cc'; c.beginPath(); c.arc(cx, cy, 10, 0, 7); c.fill();
    c.fillStyle = '#e07a1f'; c.beginPath(); c.arc(cx, cy, 4.5, 0, 7); c.fill();
  } else if (u.id === 'paz') { // drum head + sticks
    c.fillStyle = '#fff3e0'; c.beginPath(); c.ellipse(cx, cy + 2, 14, 11, 0, 0, 7); c.fill();
    c.strokeStyle = '#7c2d12'; c.lineWidth = 3.5; c.beginPath();
    c.moveTo(cx - 18, cy - 20); c.lineTo(cx - 5, cy - 4); c.moveTo(cx + 18, cy - 20); c.lineTo(cx + 6, cy - 5); c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(cx - 18, cy - 20, 4, 0, 7); c.arc(cx + 18, cy - 20, 4, 0, 7); c.fill();
  } else if (u.id === 'crab') { // claws + eye stalks
    c.fillStyle = u.color; c.strokeStyle = u.dark; c.lineWidth = 2.5;
    for (const sgn of [-1, 1]) { c.beginPath(); c.arc(cx + sgn * 24, cy - 8, 9, 0, 7); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(cx + sgn * 24, cy - 8); c.lineTo(cx + sgn * 31, cy - 15); c.stroke(); }
    c.strokeStyle = u.dark; c.lineWidth = 2.5; c.beginPath();
    c.moveTo(cx - 7, cy - 6); c.lineTo(cx - 9, cy - 16); c.moveTo(cx + 7, cy - 6); c.lineTo(cx + 9, cy - 16); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - 9, cy - 17, 4, 0, 7); c.arc(cx + 9, cy - 17, 4, 0, 7); c.fill();
    c.fillStyle = '#14213d'; c.beginPath(); c.arc(cx - 9, cy - 17, 2, 0, 7); c.arc(cx + 9, cy - 17, 2, 0, 7); c.fill();
  } else if (u.id === 'eel') { // glass fins + eye
    c.strokeStyle = '#c7d2fe'; c.lineWidth = 3; c.beginPath();
    c.moveTo(cx - 12, cy + 12); c.quadraticCurveTo(cx - 4, cy, cx + 6, cy + 8); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + 15, cy - 16, 4.5, 0, 7); c.fill();
    c.fillStyle = '#14213d'; c.beginPath(); c.arc(cx + 16, cy - 16, 2.2, 0, 7); c.fill();
  } else if (u.id === 'golem') { // salt crust cracks + glowing core
    c.strokeStyle = '#e8e2d4'; c.lineWidth = 2; c.beginPath();
    c.moveTo(cx - 16, cy - 14); c.lineTo(cx - 6, cy - 2); c.lineTo(cx - 14, cy + 10);
    c.moveTo(cx + 15, cy - 12); c.lineTo(cx + 7, cy + 2); c.lineTo(cx + 14, cy + 14); c.stroke();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(cx, cy + 2, 7, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx - 8, cy - 12, 3, 0, 7); c.arc(cx + 8, cy - 12, 3, 0, 7); c.fill();
  } else if (u.id === 'spitter') { // brine bulb + snout
    c.fillStyle = '#93c5fd'; c.beginPath(); c.arc(cx - 2, cy + 8, 11, 0, 7); c.fill();
    c.strokeStyle = u.dark; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + 8, cy - 14); c.lineTo(cx + 22, cy - 20); c.stroke();
    c.fillStyle = '#b8f4f6'; c.beginPath(); c.arc(cx + 25, cy - 21, 4, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + 2, cy - 14, 4, 0, 7); c.fill();
    c.fillStyle = '#14213d'; c.beginPath(); c.arc(cx + 3, cy - 14, 2, 0, 7); c.fill();
  } else if (u.id === 'heron') { // wing sweep + eye
    c.strokeStyle = '#dbeafe'; c.lineWidth = 3.5; c.beginPath();
    c.moveTo(cx - 10, cy + 14); c.quadraticCurveTo(cx + 2, cy, cx + 10, cy + 12); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + 10, cy - 20, 3.5, 0, 7); c.fill();
    c.fillStyle = '#14213d'; c.beginPath(); c.arc(cx + 11, cy - 20, 1.8, 0, 7); c.fill();
  } else if (u.id === 'matriarch') { // salt crown, geyser core, stern eyes
    c.fillStyle = '#ffd23f'; c.beginPath();
    c.moveTo(cx - 15, cy - 24); c.lineTo(cx - 8, cy - 34); c.lineTo(cx - 2, cy - 25);
    c.lineTo(cx + 3, cy - 36); c.lineTo(cx + 8, cy - 25); c.lineTo(cx + 15, cy - 33); c.lineTo(cx + 14, cy - 20);
    c.lineTo(cx - 14, cy - 20); c.closePath(); c.fill();
    c.fillStyle = '#35c4c7'; c.beginPath(); c.arc(cx, cy + 8, 10, 0, 7); c.fill();
    c.strokeStyle = '#e0fbff'; c.lineWidth = 3; c.beginPath();
    c.moveTo(cx - 8, cy + 10); c.quadraticCurveTo(cx, cy, cx + 8, cy + 10); c.stroke();
    c.fillStyle = '#ffe8a3'; c.beginPath(); c.arc(cx - 9, cy - 10, 3.5, 0, 7); c.arc(cx + 9, cy - 10, 3.5, 0, 7); c.fill();
    text(c, '♛', cx + 24, cy - 24, 18, '#ffd23f', 'bold', 'center');
  }
  c.lineCap = 'butt';
}
function drawUnit(c, state, u, t, dim = false, badge = true) {
  if (dim) c.globalAlpha = .5;
  const px = BX + u.x * TILE, py = BY + u.y * TILE, bob = Math.sin(t / 500 + u.x) * 2;
  c.fillStyle = '#00000022'; c.beginPath(); c.ellipse(px + 32, py + 56, 22, 6, 0, 0, 7); c.fill();
  if (state.selected === u) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; rr(c, px + 3, py + 3, TILE - 6, TILE - 6, 10); c.stroke();
    c.strokeStyle = '#e63946'; c.lineWidth = 2; rr(c, px + 7, py + 7, TILE - 14, TILE - 14, 8); c.stroke(); }
  drawSilhouette(c, u, px + 32, py + 30 + bob);
  if (u.acted && u.side === 'hero') { c.fillStyle = '#ffffffaa'; rr(c, px + 4, py + 4, TILE - 8, TILE - 8, 10); c.fill(); text(c, '✓', px + 32, py + 32, 24, '#2a9d8f', 'bold', 'center'); }
  // HP bar with the number inside it, clear of the silhouette.
  c.fillStyle = '#17301f'; rr(c, px + 6, py + 51, 52, 12, 6); c.fill();
  c.fillStyle = u.hp / u.maxHp > .35 ? '#38b000' : '#e63946';
  rr(c, px + 7, py + 52, 50 * Math.max(0, u.hp / u.maxHp), 10, 5); c.fill();
  text(c, `${u.hp}`, px + 32, py + 57.5, 10.5, '#ffffff', 'bold', 'center');
  if (u.shield > 0) { c.fillStyle = '#0369a1'; rr(c, px + 2, py + 14, 34, 16, 8); c.fill();
    text(c, '🛡' + u.shield, px + 19, py + 23, 11, '#e0f2fe', 'bold', 'center'); }
  if (u.slow) { c.fillStyle = '#6d28d9'; rr(c, px + 26, py + 14, 36, 16, 8); c.fill();
    text(c, '❄SLOW', px + 44, py + 23, 10, '#ede9fe', 'bold', 'center'); }
  if (u.overwatch) { c.fillStyle = '#b45309'; rr(c, px + 1, py + 31, 62, 17, 8); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    text(c, '👁 GUARD', px + 32, py + 40, 10.5, '#fff7ed', 'bold', 'center'); }
  if (!badge) { c.globalAlpha = 1; return; }
  if (u.side === 'enemy') {
    const intent = enemyIntent(state, u);
    c.font = 'bold 11px Verdana, sans-serif';
    const w = Math.max(62, c.measureText(intent.label).width + 14);
    const cx = Math.max(BX + w / 2, Math.min(BX + COLS * TILE - w / 2, px + 32)); // never clip off-board
    c.fillStyle = intent.kind === 'boss' ? '#9d0208' : intent.kind === 'strike' ? '#9d0208' : intent.kind === 'gate' ? '#7c2d12' : '#1d3557';
    rr(c, cx - w / 2, py - 4, w, 17, 8); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    text(c, intent.label, cx, py + 5, 11, '#ffe8a3', 'bold', 'center');
  } else { // hero name tag in their own colour
    const tag = u.name + (u.level > 1 ? ' Lv' + u.level : '');
    c.font = 'bold 12px Verdana, sans-serif';
    const w = c.measureText(tag).width + 16;
    c.fillStyle = u.dark; rr(c, px + 32 - w / 2, py - 4, w, 17, 8); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.stroke();
    text(c, tag, px + 32, py + 5, 12, '#ffffff', 'bold', 'center');
  }
  c.globalAlpha = 1;
}
// The moment an ability lands: kite-shot arc, spear shove chevrons, sluice
// surge wave, lantern mend beam. state.actionFx = {kind, from, to} in tiles.
function drawActionFx(c, fx) {
  const ax = BX + fx.from.x * TILE + 32, ay = BY + fx.from.y * TILE + 26;
  const bx = BX + fx.to.x * TILE + 32, by = BY + fx.to.y * TILE + 26;
  c.lineCap = 'round';
  if (fx.kind === 'shot') { // arcing kite-arrow with fletching, impact star
    c.strokeStyle = '#7c2d12'; c.lineWidth = 3.5; c.setLineDash([9, 6]); c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 90, bx, by); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#ef476f'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax - 14, ay - 10); c.lineTo(ax - 4, ay + 4); c.closePath(); c.fill();
    burst(c, bx, by, '#ffd23f');
  } else if (fx.kind === 'shove') { // spear thrust + push chevrons + dust
    c.strokeStyle = '#7c2d12'; c.lineWidth = 6; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.fillStyle = '#e8e2d4'; c.beginPath(); c.moveTo(bx + 16, by); c.lineTo(bx - 2, by - 9); c.lineTo(bx - 2, by + 9); c.closePath(); c.fill();
    c.strokeStyle = '#e63946'; c.lineWidth = 5;
    for (let i = 0; i < 2; i++) { const cx = bx + 24 + i * 20; c.beginPath();
      c.moveTo(cx, by - 16); c.lineTo(cx + 14, by); c.lineTo(cx, by + 16); c.stroke(); }
    burst(c, bx + 8, by + 22, '#d9bd7f');
  } else if (fx.kind === 'surge') { // rolling wave that carries the foe away
    c.fillStyle = '#35c4c7a8'; c.beginPath();
    c.moveTo(ax, ay + 24); c.quadraticCurveTo((ax + bx) / 2, ay - 28, bx + 26, by + 6);
    c.quadraticCurveTo(bx + 30, by + 30, bx - 6, by + 26); c.lineTo(ax, ay + 24); c.closePath(); c.fill();
    c.strokeStyle = '#e0fbff'; c.lineWidth = 4; c.beginPath();
    c.moveTo(ax + 4, ay + 10); c.quadraticCurveTo((ax + bx) / 2, ay - 26, bx + 22, by); c.stroke();
    c.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { c.beginPath();
      c.arc(bx + 6 + i * 11, by - 12 - (i % 3) * 9, 4.5, 0, 7); c.fill(); }
    burst(c, bx + 34, by + 24, '#7dd3d8');
  } else if (fx.kind === 'combo') { // flanker chain-strike: pink slash + lightning
    c.strokeStyle = '#ef476f'; c.lineWidth = 6; c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2 + 18, (ay + by) / 2 - 14, bx, by); c.stroke();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2.5; c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2 + 18, (ay + by) / 2 - 14, bx, by); c.stroke();
    text(c, '⚡', bx + 24, by - 26, 26, '#ffd23f', 'bold', 'center');
    burst(c, bx, by, '#ef476f');
  } else if (fx.kind === 'flood') { // sluice wave rolling across the pans
    c.fillStyle = '#22b8cf99'; c.beginPath();
    c.moveTo(ax - 30, ay + 30); c.quadraticCurveTo((ax + bx) / 2, ay - 44, bx + 40, by + 10);
    c.quadraticCurveTo(bx + 44, by + 38, bx, by + 34); c.lineTo(ax - 30, ay + 30); c.closePath(); c.fill();
    c.strokeStyle = '#e0fbff'; c.lineWidth = 5; c.beginPath();
    c.moveTo(ax - 24, ay + 12); c.quadraticCurveTo((ax + bx) / 2, ay - 40, bx + 36, by); c.stroke();
    c.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { c.beginPath();
      c.arc(ax + 20 + i * 34, ay - 8 - (i % 3) * 12, 5, 0, 7); c.fill(); }
  } else if (fx.kind === 'shatter') { // resonance arcs crystal→crystal, shard bursts
    c.strokeStyle = '#7c2d12'; c.lineWidth = 3.5; c.setLineDash([9, 6]); c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 80, bx, by); c.stroke(); c.setLineDash([]);
    const pts = (fx.chain || [{ x: fx.to.x, y: fx.to.y }]).map(p => [BX + p.x * TILE + 32, BY + p.y * TILE + 28]);
    for (let i = 1; i < pts.length; i++) {
      c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.quadraticCurveTo((pts[i - 1][0] + pts[i][0]) / 2, Math.min(pts[i - 1][1], pts[i][1]) - 56, pts[i][0], pts[i][1]); c.stroke();
      c.strokeStyle = '#7c3aed'; c.lineWidth = 4.5; c.setLineDash([10, 6]); c.beginPath();
      c.moveTo(pts[i - 1][0], pts[i - 1][1]);
      c.quadraticCurveTo((pts[i - 1][0] + pts[i][0]) / 2, Math.min(pts[i - 1][1], pts[i][1]) - 56, pts[i][0], pts[i][1]); c.stroke(); c.setLineDash([]);
    }
    for (const [x2, y2] of pts) { burst(c, x2, y2, '#a78bfa'); burst(c, x2, y2 - 14, '#22d3ee'); }
    text(c, '◆', bx + 26, by - 34, 28, '#7c3aed', 'bold', 'center');
  } else if (fx.kind === 'mend') { // lantern beam, rising motes, shield ring
    c.strokeStyle = '#ffd23f'; c.lineWidth = 7; c.globalAlpha = .55; c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 56, bx, by); c.stroke(); c.globalAlpha = 1;
    c.strokeStyle = '#fff7cc'; c.lineWidth = 3; c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 56, bx, by); c.stroke();
    c.strokeStyle = '#38b000'; c.lineWidth = 3.5; c.setLineDash([7, 5]);
    c.beginPath(); c.arc(bx, by + 4, 30, 0, 7); c.stroke(); c.setLineDash([]);
    text(c, '✚', bx, by - 34, 24, '#15803d', 'bold', 'center');
    c.fillStyle = '#ffd23f'; for (let i = 0; i < 4; i++) { c.beginPath();
      c.arc(bx - 18 + i * 12, by - 18 - (i % 2) * 14, 3.5, 0, 7); c.fill(); }
  }
  c.lineCap = 'butt';
}
function burst(c, x, y, color) {
  c.strokeStyle = color; c.lineWidth = 4; c.beginPath();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4;
    c.moveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
    c.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 22); }
  c.stroke();
}
// Campaign strip: four map pips (cleared ✓, current ringed) — the roster
// and its levels carry from map to map, finale is the Matriarch.
function drawCampaignStrip(c, state) {
  const labels = ['1 Rout', '2 Defend', '3 Rescue', '4 ♛ Boss'];
  text(c, 'CAMPAIGN', 824, 26, 12, '#7c2d12');
  labels.forEach((label, i) => {
    const x = 824 + i * 104, cleared = state.campaign?.cleared.includes(i), current = i === state.mapIdx;
    c.fillStyle = cleared ? '#2a9d8f' : current ? '#e63946' : '#e5dcc8';
    rr(c, x, 38, 96, 26, 13); c.fill();
    c.strokeStyle = current ? '#7c2d12' : '#ffffff'; c.lineWidth = current ? 3 : 1.5; c.stroke();
    text(c, (cleared ? '✓ ' : '') + label, x + 48, 52, 12.5, cleared || current ? '#fff' : '#6b5d45', 'bold', 'center');
  });
  text(c, 'XP + levels carry between maps', 824, 80, 11.5, '#7a6a4a', 'normal');
}
function panel(c, x, y, w, h, fill = '#fffaf0') {
  c.fillStyle = fill; rr(c, x, y, w, h, 14); c.fill(); c.strokeStyle = '#d9a441'; c.lineWidth = 2; c.stroke();
}

// Spotlight forecast: hovering a foe dims everyone except attacker, target
// and the flanking partner, so one clear linked-attack moment reads first.
function spotlightOf(state) {
  const sel = state.selected, hov = state.hoverUnit;
  if (!sel || sel.side !== 'hero' || state.result) return null;
  // Crystal spotlight: hovering a ◆ in range dims the board to the shooter,
  // the resonance chain and everyone the shards will rake.
  if (state.hoverCrystal && state.attackTiles?.some(p => p.x === state.hoverCrystal.x && p.y === state.hoverCrystal.y)) {
    const cf = crystalForecast(state, state.hoverCrystal);
    return { sel, crystal: state.hoverCrystal, cf,
      cast: new Set([sel, ...cf.victims.map(v => v.unit)]) };
  }
  if (!hov || hov.side !== 'enemy') return null;
  const f = forecast(state, sel, hov);
  return { sel, hov, f, cast: new Set([sel, hov, f.flank].filter(Boolean)) };
}
function drawSpotlightLinks(c, spot) {
  const at = u => [BX + u.x * TILE + 32, BY + u.y * TILE + 28];
  if (spot.crystal) { // resonance preview: ① shot, then ◆→◆ chain, victim tags
    const [ax, ay] = at(spot.sel);
    const pts = spot.cf.chain.map(p => [BX + p.x * TILE + 32, BY + p.y * TILE + 28]);
    const arc = (x1, y1, x2, y2, color, lift) => {
      c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath();
      c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - lift, x2, y2); c.stroke();
      c.strokeStyle = color; c.lineWidth = 4; c.setLineDash([10, 6]); c.beginPath();
      c.moveTo(x1, y1); c.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - lift, x2, y2); c.stroke(); c.setLineDash([]);
    };
    arc(ax, ay, pts[0][0], pts[0][1], '#c1121f', 74);
    for (let i = 1; i < pts.length; i++) arc(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#7c3aed', 56);
    const label = `① ${spot.sel.name} shatters ◆ → chain x${spot.cf.chain.length}`;
    c.font = 'bold 14px Verdana, sans-serif';
    const w = c.measureText(label).width + 22, mx = (ax + pts[0][0]) / 2, my = Math.min(ay, pts[0][1]) - 52;
    c.fillStyle = '#4c1d95'; rr(c, mx - w / 2, my - 14, w, 28, 14); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
    text(c, label, mx, my + 1, 14, '#ffffff', 'bold', 'center');
    for (const [x2, y2] of pts) { c.strokeStyle = '#7c3aed'; c.lineWidth = 4;
      c.beginPath(); c.arc(x2, y2, 30, 0, 7); c.stroke(); }
    for (const v of spot.cf.victims) {
      const [vx, vy] = at(v.unit);
      const tag = `◆ -${v.dmg}${v.unit.hp - v.dmg <= 0 ? ' ☠' : ''}`;
      c.font = 'bold 13px Verdana, sans-serif';
      const tw = c.measureText(tag).width + 16;
      c.fillStyle = v.unit.side === 'enemy' ? '#7c3aed' : '#b45309';
      rr(c, vx - tw / 2, vy + 30, tw, 22, 11); c.fill();
      c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
      text(c, tag, vx, vy + 42, 13, '#ffffff', 'bold', 'center');
    }
    c.lineCap = 'butt';
    return;
  }
  const [tx, ty] = at(spot.hov);
  const link = (u, label, color, lift, dx = 0, dy = 0) => {
    const [ax, ay] = at(u);
    c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + tx) / 2, Math.min(ay, ty) - lift, tx, ty); c.stroke();
    c.strokeStyle = color; c.lineWidth = 4; c.setLineDash([10, 6]); c.beginPath();
    c.moveTo(ax, ay); c.quadraticCurveTo((ax + tx) / 2, Math.min(ay, ty) - lift, tx, ty); c.stroke(); c.setLineDash([]);
    const mx = (ax + tx) / 2 + dx, my = Math.min(ay, ty) - lift / 2 - 6 + dy;
    c.font = 'bold 13px Verdana, sans-serif';
    const w = c.measureText(label).width + 20;
    c.fillStyle = color; rr(c, mx - w / 2, my - 13, w, 26, 13); c.fill();
    c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
    text(c, label, mx, my + 1, 13, '#ffffff', 'bold', 'center');
  };
  link(spot.sel, `① ${spot.sel.name} ${spot.f.dmg}`, '#c1121f', 74);
  if (spot.f.flank) link(spot.f.flank, `② ${spot.f.flank.name} chain ${Math.max(1, Math.ceil(spot.f.dmg / 2))}`, '#a4133c', 34, 86, 30);
  c.strokeStyle = '#c1121f'; c.lineWidth = 4; c.beginPath(); c.arc(tx, ty + 2, 30, 0, 7); c.stroke();
  c.lineCap = 'butt';
}
export function drawGame(c, state, t = 0) {
  const sky = c.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(1, '#fff6dd');
  c.fillStyle = sky; c.fillRect(0, 0, 1280, 800);
  c.fillStyle = '#ffcf56'; c.beginPath(); c.arc(1215, 52, 34, 0, 7); c.fill();
  text(c, '☀ TERRACELIGHT', 24, 32, 28, '#7c2d12');
  text(c, 'TACTICS · Kite Wardens of the Salt Steps', 26, 62, 14, '#9a5b13', 'bold');
  text(c, state.map.name, 590, 26, 19, '#0e7490', 'bold', 'center');
  // Objective banner: the win condition, impossible to miss.
  c.font = 'bold 16px Verdana, sans-serif';
  const ow = c.measureText(state.map.objective).width + 44;
  c.fillStyle = '#17301f'; rr(c, 590 - ow / 2, 42, ow, 30, 15); c.fill();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.stroke();
  text(c, '🎯 ' + state.map.objective, 590, 58, 16, '#ffe8a3', 'bold', 'center');
  text(c, `Round ${state.round}/${state.map.par} · ${state.phase === 'player' ? 'YOUR TURN' : 'ENEMY PHASE'} · ${state.difficulty} · seed ${state.seed}`, 590, 88, 14, '#6b4f1d', 'bold', 'center');
  drawCampaignStrip(c, state);
  // Turn-order ribbon: heroes by name, foes by class, acted dimmed with a tick.
  const order = [...state.units].filter(u => u.hp > 0).sort((a, b) => b.speed - a.speed);
  text(c, 'TURN ORDER →', 24, 112, 12, '#7c2d12');
  order.slice(0, 12).forEach((u, i) => {
    const x = 128 + i * 55;
    c.fillStyle = u.acted ? '#d8cfc0' : u.color; rr(c, x, 98, 51, 28, 14); c.fill();
    c.strokeStyle = state.selected === u ? '#e63946' : '#ffffff'; c.lineWidth = state.selected === u ? 3.5 : 1.5; c.stroke();
    const label = u.side === 'hero' ? u.name : u.role.split(' ').pop();
    text(c, (u.acted ? '✓ ' : '') + label, x + 25, 113, label.length > 6 ? 10.5 : 12, u.acted ? '#6b5d45' : '#fff', 'bold', 'center');
  });
  // Board frame with a soft drop shadow.
  c.fillStyle = '#8a6a2f44'; rr(c, BX - 7, BY - 5, COLS * TILE + 14, ROWS * TILE + 16, 14); c.fill();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(c, state, x, y, t);
  c.strokeStyle = '#b85e00'; c.lineWidth = 3; rr(c, BX - 2, BY - 2, COLS * TILE + 4, ROWS * TILE + 4, 8); c.stroke();
  const spot = spotlightOf(state);
  // Danger zone: faint violet diamonds where foes can strike next phase.
  if (!spot && state.phase === 'player' && !state.result) for (const k of dangerTiles(state)) {
    const [x, y] = k.split(',').map(Number), px = BX + x * TILE, py = BY + y * TILE;
    c.fillStyle = '#7b2cbf3d'; c.beginPath();
    c.moveTo(px + 11, py + 4); c.lineTo(px + 18, py + 11); c.lineTo(px + 11, py + 18); c.lineTo(px + 4, py + 11); c.closePath(); c.fill();
  }
  drawTelegraph(c, state); // boss geyser cross, under units but over terrain
  // Overwatch zones: amber wash = first foe ending its move here gets shot.
  for (const h of state.units) if (h.side === 'hero' && h.hp > 0 && h.overwatch) {
    const zone = tilesInRange(state, h), inZ = new Set(zone.map(p => p.x + ',' + p.y));
    c.fillStyle = '#f59e0b30';
    for (const p of zone) c.fillRect(BX + p.x * TILE, BY + p.y * TILE, TILE, TILE);
    c.strokeStyle = '#b45309'; c.lineWidth = 3; c.setLineDash([7, 5]); c.beginPath();
    for (const p of zone) { const px = BX + p.x * TILE, py = BY + p.y * TILE;
      if (!inZ.has(p.x + ',' + (p.y - 1))) { c.moveTo(px, py + 1); c.lineTo(px + TILE, py + 1); }
      if (!inZ.has(p.x + ',' + (p.y + 1))) { c.moveTo(px, py + TILE - 1); c.lineTo(px + TILE, py + TILE - 1); }
      if (!inZ.has((p.x - 1) + ',' + p.y)) { c.moveTo(px + 1, py); c.lineTo(px + 1, py + TILE); }
      if (!inZ.has((p.x + 1) + ',' + p.y)) { c.moveTo(px + TILE - 1, py); c.lineTo(px + TILE - 1, py + TILE); } }
    c.stroke(); c.setLineDash([]);
  }
  // Move range: a calm teal wash with a centre dot — terrain stays readable.
  if (!spot && state.reach) for (const k of state.reach.cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    c.fillStyle = '#00a8a82e'; rr(c, BX + x * TILE + 3, BY + y * TILE + 3, TILE - 6, TILE - 6, 10); c.fill();
    c.fillStyle = '#006d77cc'; c.beginPath(); c.arc(BX + x * TILE + 32, BY + y * TILE + 32, 5, 0, 7); c.fill();
  }
  // Attack range: ONE perimeter around the whole zone, never a frame per tile.
  // Only tiles holding a foe get the ✕ target mark.
  if (!spot && state.attackTiles && state.attackTiles.length) {
    const inZone = new Set(state.attackTiles.map(p => p.x + ',' + p.y));
    c.fillStyle = '#e6394614';
    for (const p of state.attackTiles) c.fillRect(BX + p.x * TILE, BY + p.y * TILE, TILE, TILE);
    c.strokeStyle = '#e63946'; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath();
    for (const p of state.attackTiles) {
      const px = BX + p.x * TILE, py = BY + p.y * TILE;
      if (!inZone.has(p.x + ',' + (p.y - 1))) { c.moveTo(px, py + 1); c.lineTo(px + TILE, py + 1); }
      if (!inZone.has(p.x + ',' + (p.y + 1))) { c.moveTo(px, py + TILE - 1); c.lineTo(px + TILE, py + TILE - 1); }
      if (!inZone.has((p.x - 1) + ',' + p.y)) { c.moveTo(px + 1, py); c.lineTo(px + 1, py + TILE); }
      if (!inZone.has((p.x + 1) + ',' + p.y)) { c.moveTo(px + TILE - 1, py); c.lineTo(px + TILE - 1, py + TILE); }
    }
    c.stroke(); c.lineCap = 'butt';
    for (const p of state.attackTiles) {
      const foe = state.units.find(u => u.hp > 0 && u.side === 'enemy' && u.x === p.x && u.y === p.y);
      if (crystalAt(state, p.x, p.y)) { c.strokeStyle = '#7c3aed'; c.lineWidth = 3.5; c.beginPath();
        c.arc(BX + p.x * TILE + 32, BY + p.y * TILE + 32, 28, 0, 7); c.stroke();
        text(c, '◆', BX + p.x * TILE + 55, BY + p.y * TILE + 44, 17, '#7c3aed', 'bold', 'center'); }
      if (foe) { c.strokeStyle = '#e63946'; c.lineWidth = 3; c.beginPath();
        c.arc(BX + p.x * TILE + 32, BY + p.y * TILE + 32, 27, 0, 7); c.stroke();
        text(c, '✕', BX + p.x * TILE + 55, BY + p.y * TILE + 13, 16, '#e63946', 'bold', 'center'); }
    }
  }
  if (state.path && state.path.length > 1) {
    c.strokeStyle = '#ffffff'; c.lineWidth = 6; c.setLineDash([2, 10]); c.beginPath();
    state.path.forEach((p, i) => { const px = BX + p.x * TILE + 32, py = BY + p.y * TILE + 32; i ? c.lineTo(px, py) : c.moveTo(px, py); });
    c.stroke(); c.setLineDash([]);
  }
  // Cursor
  c.strokeStyle = '#17301f'; c.lineWidth = 3; rr(c, BX + state.cursor.x * TILE + 2, BY + state.cursor.y * TILE + 2, TILE - 4, TILE - 4, 10); c.stroke();
  if (state.actionFx) drawActionFx(c, state.actionFx); // behind units: never hides them
  [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y)
    .forEach(u => drawUnit(c, state, u, t, !!spot && !spot.cast.has(u), !spot || spot.cast.has(u)));
  if (spot) drawSpotlightLinks(c, spot);
  drawNiaBanner(c, state); // objective tag stays on top
  for (const f of state.fx) { // floating combat text with a white halo
    c.font = 'bold 21px Verdana, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.strokeText(f.text, BX + f.x * TILE + 32, BY + f.y * TILE - 10);
    text(c, f.text, BX + f.x * TILE + 32, BY + f.y * TILE - 10, 21, f.color, 'bold', 'center');
  }
  // Legend under board
  text(c, '● move   red = attack   👁 amber = overwatch zone   ◆ shatter chain   ⚠ geyser   ⚙ lever+F flood   ▲ high   🌿 cover', 24, 730, 13, '#5b4a2a', 'bold');
  text(c, state.log[state.log.length - 1] || '', 24, 758, 15, '#17301f', 'bold');
  text(c, state.log[state.log.length - 2] || '', 24, 782, 13, '#7a6a4a', 'normal');
  drawSidePanel(c, state);
  if (state.help) drawHelp(c);
  if (state.result) drawDebrief(c, state);
}
function drawSidePanel(c, state) {
  panel(c, 808, 98, 448, 500);
  const u = state.selected || state.units.find(v => v.side === 'hero' && v.hp > 0);
  if (u) {
    drawSilhouette(c, u, 852, 142);
    text(c, `${u.name}${u.level ? ' Lv' + u.level : ''} — ${u.role}`, 886, 128, 21, '#7c2d12');
    text(c, `HP ${u.hp}/${u.maxHp}${u.shield ? '  🛡' + u.shield : ''} · Move ${u.move} · ATK ${u.atk} · DEF ${u.def} · Range ${attackRange(u, state).join('-')}${u.xp !== undefined ? ' · XP ' + u.xp : ''}`, 886, 154, 13.5, '#17301f');
    const ter = terrainAt(state, u.x, u.y);
    text(c, `On ${ter.name} (elev ${ter.elev}, cover ${ter.cover})${u.slow ? ' · SLOWED' : ''}${u.acted ? ' · acted ✓' : ''}`, 824, 182, 14, '#0e7490', 'bold');
    c.fillStyle = '#fff0d6'; rr(c, 824, 196, 416, 58, 10); c.fill();
    text(c, '✦ ' + (u.ability || 'Brine instinct'), 836, 214, 16, '#a4133c');
    wrap(c, u.abilityText || 'Advances on its intent badge target; cover and elevation blunt its hits.', 836, 236, 392, 13, '#5b3413');
  }
  // Forecast / hover card
  const hov = state.hoverUnit, sel = state.selected;
  c.fillStyle = '#17301f'; rr(c, 824, 266, 416, 140, 12); c.fill();
  if (sel && state.hoverCrystal && state.attackTiles?.some(p => p.x === state.hoverCrystal.x && p.y === state.hoverCrystal.y)) {
    const cf = crystalForecast(state, state.hoverCrystal);
    text(c, `◆ RESONANCE  ${sel.name} → Salt Crystal`, 840, 288, 17, '#e9d5ff');
    text(c, `Chain x${cf.chain.length} crystals · 100% shatter`, 840, 314, 20, '#ffffff');
    const foeHits = cf.victims.filter(v => v.unit.side === 'enemy')
      .map(v => `${v.unit.name.split(' ').filter(w=>!/^[0-9♛]$/.test(w)).pop()} -${v.dmg}${v.unit.hp - v.dmg <= 0 ? ' ☠' : ''}`).join(' · ');
    text(c, foeHits ? 'Shards rake: ' + foeHits : 'No foe beside the chain — shards fly free', 840, 340, 14, '#e9d5ff');
    const friendHits = cf.victims.filter(v => v.unit.side === 'hero')
      .map(v => `${v.unit.name} -${v.dmg}`).join(' · ');
    text(c, friendHits ? '⚠ Wardens caught: ' + friendHits : 'No warden in the shards — clean shot. Cracked salt = cover.',
      840, 362, 13.5, friendHits ? '#fca5a5' : '#a7f3d0');
    let chipX = 840;
    for (const tag of ['◆ CHAIN x' + cf.chain.length, '7 / 5 SHARD DMG', 'IGNORES DEF']) {
      c.font = 'bold 11px Verdana, sans-serif';
      const w = c.measureText(tag).width + 16;
      c.fillStyle = '#7c3aed'; rr(c, chipX, 370, w, 20, 10); c.fill();
      text(c, tag, chipX + w / 2, 381, 11, '#ffffff', 'bold', 'center');
      chipX += w + 8;
    }
  } else if (sel && hov && hov.side === 'enemy') {
    const f = forecast(state, sel, hov);
    text(c, `⚔ FORECAST  ${sel.name} → ${hov.name}`, 840, 288, 17, '#ffe8a3');
    text(c, `${f.hit}% hit · ${f.dmg} damage${f.lethal ? ' · ☠ LETHAL' : ''}`, 840, 314, 20, '#ffffff');
    // Turn forecast: the whole exchange in order, HP before → after.
    const chain = f.flank ? Math.max(1, Math.ceil(f.dmg / 2)) : 0;
    const left = Math.max(0, hov.hp + (hov.shield || 0) - f.dmg - chain);
    text(c, `① ${sel.name} -${f.dmg}` + (f.flank ? `  →  ② ${f.flank.name} chain -${chain}` : '') +
      `  →  ${hov.name.split(' ')[0]} ${hov.hp}→${left} HP`, 840, 338, 14.5, '#ffe8a3');
    text(c, f.counter ? `③ Counter: ${f.counterHit}% for ${f.counter} dmg` : '③ No counter — safe shot', 840, 356, 13.5, '#a7f3d0');
    text(c, 'Why ' + f.hit + '%: ' + f.why.join(' ') + ' = ' + f.hit + '%', 840, 374, 12, '#fcd34d');
    // Modifier chips: why the numbers are what they are, at a glance.
    let chipX = 840;
    for (const tag of (f.tags.length ? f.tags : ['OPEN GROUND'])) {
      c.font = 'bold 11px Verdana, sans-serif';
      const w = c.measureText(tag).width + 16;
      if (chipX + w > 1232) break;
      c.fillStyle = tag.includes('FLANK') ? '#a4133c' : tag.includes('COVER') ? '#2f7d32' : '#0e7490';
      rr(c, chipX, 384, w, 20, 10); c.fill();
      text(c, tag, chipX + w / 2, 395, 11, '#ffffff', 'bold', 'center');
      chipX += w + 8;
    }
  } else if (sel && hov && hov.side === 'hero' && sel.id === 'orin') {
    text(c, `✦ LANTERN MEND  Orin → ${hov.name}`, 840, 288, 17, '#ffe8a3');
    text(c, `Heal 12 HP · Shield +6 · 100%`, 840, 320, 20, '#ffffff');
    text(c, 'Click the ally to mend. Shield absorbs first.', 840, 350, 14, '#a7f3d0', 'normal');
  } else if (sel && sel.side === 'hero' && sel.overwatch) {
    text(c, `👁 OVERWATCH  ${sel.name} on guard`, 840, 288, 17, '#fcd34d');
    text(c, 'First foe ending its move in the amber zone gets shot', 840, 316, 15, '#ffffff');
    text(c, 'before it can attack — exact hit % from the forecast.', 840, 338, 14, '#a7f3d0', 'normal');
    text(c, 'High ground + flank still count. Press G to guard.', 840, 362, 13.5, '#fcd34d');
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
  text(c, 'KITE WARDENS · campaign roster (Lv/XP kept)', 824, 414, 13, '#7c2d12');
  state.units.filter(v => v.side === 'hero').forEach((h, i) => {
    const y = 436 + i * 26;
    c.save(); c.translate(838, y); c.scale(.42, .42); drawSilhouette(c, h, 0, 0); c.restore();
    text(c, h.name + ' Lv' + (h.level || 1), 858, y, 13, '#17301f');
    c.fillStyle = '#e5dcc8'; rr(c, 920, y - 6, 150, 12, 6); c.fill();
    c.fillStyle = h.hp > 0 ? '#38b000' : '#999'; rr(c, 920, y - 6, 150 * Math.max(0, h.hp / h.maxHp), 12, 6); c.fill();
    text(c, h.hp > 0 ? `${h.hp}/${h.maxHp}${h.acted ? ' ✓' : ''} · ${h.xp || 0}xp` : 'DOWN', 1082, y, 12.5, '#17301f');
  });
  const foes = state.units.filter(v => v.side === 'enemy' && v.hp > 0).length;
  text(c, state.map.kind === 'defend' ? `Enemies left ${foes} · Sluice Gate HP ${state.gateHp}/30` :
    state.map.kind === 'rescue' ? `Enemies left ${foes} · Nia ${state.rescued ? 'RESCUED ★' : 'waiting ★'}` :
    state.map.kind === 'boss' ? `♛ Matriarch + ${foes - 1} minions · dodge the ⚠ cross` :
    `Enemies left ${foes} · rout them all`, 824, 578, 15, '#1d3557', 'bold');
  for (const b of BUTTONS) {
    c.fillStyle = b.id === 'end' ? '#e63946' : '#fff0d6'; rr(c, b.x, b.y, b.w, b.h, 12); c.fill();
    c.strokeStyle = '#b85e00'; c.lineWidth = 2; c.stroke();
    text(c, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 40 ? 17 : 14, b.id === 'end' ? '#fff' : '#7c2d12', 'bold', 'center');
  }
  text(c, 'Click hero → teal move → red foe strike · G overwatch · F flood', 1032, 722, 12, '#7a6a4a', 'bold', 'center');
  text(c, 'Arrows+Enter · Tab hero · 1-4 map · D difficulty · R restart', 1032, 744, 11, '#7a6a4a', 'normal', 'center');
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
    'Hover a foe: spotlight dims the board to attacker, target and flanker — ① shot, ② chain, ③ counter.',
    'Pin a foe between two wardens: flank (+10 hit, +2 dmg), then the flanker chain-strikes (⚡ COMBO x2).',
    'Mira shoves foes into channels · Tavo shoots farther from high terraces.',
    'Sella surges water to push + Slow · Orin heals + shields · Paz drums an ally to act again.',
    'Stand beside a sluice lever ⚙ and press F: pans by channels flood, foes there take 4 + Slow.',
    '◆ Salt crystals: strike one in red range — the crack resonates to crystals within 3, shards rake',
    'foes beside them (7, then 5; wardens -3, ignores DEF). Shove a foe into a crystal to burst it.',
    'Campaign: XP and levels carry across 4 maps. The ♛ Matriarch telegraphs a ⚠ geyser cross — step off it!',
    '👁 Overwatch (G): guard instead of attacking — first foe ending its move in your amber zone is shot before it strikes.',
    'Undo (U) rewinds your last order. End Turn (E) starts the enemy phase.',
    'Maps: 1 Rout · 2 Defend the Gate · 3 Rescue Nia · 4 Boss. Debrief grades you S/A/B/C with an MVP.',
    'Keyboard: arrows move cursor, Enter select/confirm, Tab next hero, W wait, H help.',
    'Seeded daily map order; D cycles difficulty (enemy ATK/HP). Sound starts after first click.',
  ];
  lines.forEach((l, i) => text(c, l, 640, 202 + i * 36, 16, '#ffffff', 'normal', 'center'));
  text(c, 'Press H or click Help to close', 640, 640, 15, '#a7f3d0', 'bold', 'center');
}
// Victory/defeat debrief: letter grade, MVP, per-warden damage/kills/heals,
// level-ups earned, and where the campaign goes next.
function drawDebrief(c, state) {
  const win = state.result === 'win', grade = victoryGrade(state), mvp = mostValuableWarden(state);
  c.fillStyle = '#17301f55'; c.fillRect(0, 0, 1280, 800);
  c.fillStyle = win ? '#14532df2' : '#7f1d1df2'; rr(c, 290, 168, 700, 470, 24); c.fill();
  c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.stroke();
  text(c, win ? '☀ VICTORY ON THE SALT STEPS' : '🌊 THE BRINE PREVAILS', 640, 212, 32, '#fff', 'bold', 'center');
  text(c, win ? `${state.map.name} cleared in ${state.round} rounds (par ${state.map.par})`
              : 'The wardens retreat to the high terraces…', 640, 248, 16, '#ffe8a3', 'normal', 'center');
  if (win) { // big grade medallion
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(410, 330, 52, 0, 7); c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 4; c.stroke();
    text(c, grade, 410, 322, 56, '#7c2d12', 'bold', 'center');
    text(c, 'GRADE', 410, 362, 13, '#7c2d12', 'bold', 'center');
  }
  text(c, `★ MVP — ${mvp.name} Lv${mvp.level || 1} (${mvp.role})`, win ? 700 : 640, 306, 21, '#ffe8a3', 'bold', 'center');
  text(c, `${mvp.stats.dmg} damage · ${mvp.stats.kills} kills · ${mvp.stats.heals} healed · ${mvp.stats.chains} combos · ◆ ${mvp.stats.crystals || 0} crystals`,
    win ? 700 : 640, 336, 14.5, '#ffffff', 'normal', 'center');
  state.units.filter(u => u.side === 'hero').forEach((h, i) => {
    const y = 386 + i * 34;
    c.save(); c.translate(392, y); c.scale(.5, .5); drawSilhouette(c, h, 0, 0); c.restore();
    text(c, `${h.name} Lv${h.level || 1}`, 424, y, 15, '#ffffff');
    text(c, `⚔ ${h.stats.dmg} · ☠ ${h.stats.kills} · ✚ ${h.stats.heals} · ⚡ ${h.stats.chains} · ◆ ${h.stats.crystals || 0} · ${h.xp || 0} XP`,
      560, y, 14, '#d9f99d');
  });
  const ups = state.levelUps?.length ? '⬆ Level-ups: ' + [...new Set(state.levelUps)].join(', ') + ' — kept next map'
                                     : 'Standing wardens +10 XP, kept for the next map';
  text(c, ups, 640, 572, 15, '#a7f3d0', 'bold', 'center');
  text(c, win && state.mapIdx < 3 ? 'Press N for the next campaign map · R to replay for a better grade'
                                  : 'Press N for the next map · R to retry', 640, 604, 15, '#fff', 'bold', 'center');
}
