// Tactics engine: movement flood-fill, combat forecast, status and enemy AI.
import { COLS, ROWS, TERRAIN, FLOODED, CRACKED, CRYSTAL_CHAIN_RANGE, CRYSTAL_DMG, CRYSTAL_CHAIN_DMG, CRYSTAL_FRIENDLY_DMG } from './data.js';
export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export function terrainAt(state, x, y) {
  if (state.shattered && state.shattered.has(key(x, y))) return CRACKED;
  if (state.flooded && state.flooded.has(key(x, y))) return FLOODED;
  return TERRAIN[state.map.rows[y][x]];
}
// Salt crystals: whole crystals still standing on this map.
export function crystalTiles(state) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (state.map.rows[y][x] === 'K' && !(state.shattered && state.shattered.has(key(x, y)))) out.push({ x, y });
  return out;
}
export function crystalAt(state, x, y) {
  return state.map.rows[y]?.[x] === 'K' && !(state.shattered && state.shattered.has(key(x, y))) ? { x, y } : null;
}
// Resonance forecast: shattering one crystal cracks every whole crystal
// within chain range of an already-cracking one (breadth-first, so the
// order shown is the order they burst). Shards rake units standing beside
// a bursting crystal — foes hard, wardens lightly. Exact, like forecast().
export function crystalForecast(state, start) {
  const whole = crystalTiles(state), chain = [], seen = new Set([key(start.x, start.y)]);
  const queue = [{ x: start.x, y: start.y, depth: 0 }];
  while (queue.length) {
    const cur = queue.shift(); chain.push(cur);
    for (const k of whole) {
      if (seen.has(key(k.x, k.y))) continue;
      if (Math.abs(k.x - cur.x) + Math.abs(k.y - cur.y) <= CRYSTAL_CHAIN_RANGE) {
        seen.add(key(k.x, k.y)); queue.push({ x: k.x, y: k.y, depth: cur.depth + 1 });
      }
    }
  }
  const victims = new Map();
  for (const c of chain) {
    const dmg = c.depth === 0 ? CRYSTAL_DMG : CRYSTAL_CHAIN_DMG;
    for (const u of state.units) {
      if (u.hp <= 0) continue;
      if (Math.max(Math.abs(u.x - c.x), Math.abs(u.y - c.y)) <= 1) {
        const hit = u.side === 'enemy' ? dmg : CRYSTAL_FRIENDLY_DMG;
        const prev = victims.get(u);
        if (!prev || hit > prev.dmg) victims.set(u, { unit: u, dmg: hit, from: c });
      }
    }
  }
  return { chain, victims: [...victims.values()] };
}
// Sluice flood: dry salt pans touching a channel (or the lever/gate itself)
// go under turquoise water — costlier to cross, and foes caught in it are
// battered and Slowed. The board itself changes under the fight.
export function floodTiles(state) {
  const out = new Set();
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (state.map.rows[y][x] !== '.') continue;
    const wet = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) =>
      inBounds(x + dx, y + dy) && '~GL'.includes(state.map.rows[y + dy][x + dx]));
    if (wet) out.add(key(x, y));
  }
  return out;
}
export function besideSluice(state, unit) {
  return [[1,0],[-1,0],[0,1],[0,-1],[0,0]].some(([dx, dy]) =>
    inBounds(unit.x + dx, unit.y + dy) && 'GL'.includes(state.map.rows[unit.y + dy][unit.x + dx]));
}
// Boss telegraph: the Matriarch marks a geyser cross (centre + arms to 2)
// on the densest warden cluster. It erupts at the next enemy phase, so the
// cross is a positioning puzzle you can read a full round ahead.
export function geyserCross(cx, cy) {
  const tiles = [];
  for (let i = -2; i <= 2; i++) { tiles.push({ x: cx + i, y: cy }); if (i) tiles.push({ x: cx, y: cy + i }); }
  return tiles.filter(p => inBounds(p.x, p.y));
}
export function densestHeroTile(state) {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  let best = heroes[0], bestScore = -1;
  for (const h of heroes) {
    const score = geyserCross(h.x, h.y)
      .filter(p => heroes.some(o => o.x === p.x && o.y === p.y)).length;
    if (score > bestScore) { bestScore = score; best = h; }
  }
  return best ? { x: best.x, y: best.y } : null;
}
export function unitAt(state, x, y) { return state.units.find(u => u.hp > 0 && u.x === x && u.y === y); }

// Dijkstra over terrain costs; occupied tiles block, allies may be passed.
export function reachableTiles(state, unit) {
  const budget = Math.max(0, unit.move + (unit.slow ? -2 : 0) + (unit.haste ? 2 : 0));
  const cost = new Map([[key(unit.x, unit.y), 0]]), prev = new Map(), open = [[0, unit.x, unit.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [c, x, y] = open.shift();
    if (c > cost.get(key(x, y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (t.cost >= 99) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = c + t.cost;
      if (nc <= budget && nc < (cost.get(key(nx, ny)) ?? 99)) {
        cost.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y)); open.push([nc, nx, ny]);
      }
    }
  }
  for (const k of [...cost.keys()]) {
    const [x, y] = k.split(',').map(Number), occ = unitAt(state, x, y);
    if (occ && occ !== unit) cost.delete(k);
  }
  return { cost, prev };
}
export function pathTo(reach, x, y) {
  const path = []; let k = key(x, y);
  while (k) { const [px, py] = k.split(',').map(Number); path.unshift({ x: px, y: py }); k = reach.prev.get(k); }
  return path;
}
export function attackRange(unit, state) {
  let [lo, hi] = unit.range;
  if (unit.id === 'tavo' && terrainAt(state, unit.x, unit.y).elev >= 1) hi += 1;
  return [lo, hi];
}
export function tilesInRange(state, unit, from = unit) {
  const [lo, hi] = attackRange(unit, state), out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - from.x) + Math.abs(y - from.y);
    if (d >= lo && d <= hi && (terrainAt(state, x, y).cost < 99 || crystalAt(state, x, y))) out.push({ x, y });
  }
  return out;
}
// Flanking: another living ally of the attacker stands beside the defender,
// pinning it between two wardens. Worth +10 hit and +2 damage.
export function flanker(state, attacker, defender) {
  return state.units.find(u => u.hp > 0 && u !== attacker && u.side === attacker.side &&
    Math.abs(u.x - defender.x) + Math.abs(u.y - defender.y) === 1) || null;
}
// Danger zone: every tile some enemy could strike next phase, after moving.
// The board marks these so positioning is a choice, not a surprise.
export function dangerTiles(state) {
  const out = new Set();
  for (const foe of state.units) {
    if (foe.side !== 'enemy' || foe.hp <= 0) continue;
    for (const k of reachableTiles(state, foe).cost.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const p of tilesInRange(state, foe, { x, y })) out.add(key(p.x, p.y));
    }
  }
  return out;
}
// Exact forecast: hit% from cover/elevation/flank, damage, counter, kill and push notes.
export function forecast(state, attacker, defender) {
  const at = terrainAt(state, attacker.x, attacker.y), dt = terrainAt(state, defender.x, defender.y);
  const flank = flanker(state, attacker, defender);
  const why = ['88 base'];
  let hit = 88 - dt.cover + (at.elev > dt.elev ? 12 : at.elev < dt.elev ? -8 : 0);
  if (dt.cover) why.push(`-${dt.cover} cover`);
  if (at.elev > dt.elev) why.push('+12 high'); else if (at.elev < dt.elev) why.push('-8 low');
  if (attacker.id === 'tavo' && at.elev >= 1) { hit += 8; why.push('+8 perch'); }
  if (defender.slow) { hit += 10; why.push('+10 slow'); }
  if (flank) { hit += 10; why.push('+10 flank'); }
  hit = Math.max(35, Math.min(100, hit));
  let dmg = Math.max(1, attacker.atk - defender.def + (at.elev > dt.elev ? 2 : 0) + (flank ? 2 : 0));
  const notes = [], tags = [];
  if (at.elev > dt.elev) { notes.push('High ground +12 hit, +2 dmg'); tags.push('▲ HIGH GROUND'); }
  if (flank) { notes.push(`Flanked by ${flank.name} +10 hit, +2 dmg`); tags.push('⤨ FLANK +' + flank.name.toUpperCase());
    notes.push(`${flank.name} chain-strikes after the hit`); tags.push('⚡ COMBO x2'); }
  if (dt.cover) { notes.push(`${dt.name} cover -${dt.cover} hit`); tags.push('🌿 COVER -' + dt.cover); }
  if (defender.slow) tags.push('❄ SLOWED');
  if (attacker.id === 'mira') { notes.push('Shove: pushes 1 tile'); tags.push('➤ SHOVE'); }
  if (attacker.id === 'sella') { notes.push('Surge: push + Slow'); tags.push('🌊 SURGE + SLOW'); }
  const d = dist(attacker, defender), [lo, hi] = attackRange(defender, state);
  const canCounter = defender.hp - dmg > 0 && d >= lo && d <= hi;
  const counter = canCounter ? Math.max(1, Math.ceil((defender.atk - attacker.def) / 2)) : 0;
  const counterHit = canCounter ? Math.max(35, Math.min(100, 80 - at.cover)) : 0;
  return { hit, dmg, counter, counterHit, lethal: dmg >= defender.hp + (defender.shield || 0), notes, tags, flank, why };
}
export function applyDamage(state, target, dmg, rng) {
  let left = dmg;
  if (target.shield > 0) { const absorbed = Math.min(target.shield, left); target.shield -= absorbed; left -= absorbed; }
  target.hp = Math.max(0, target.hp - left);
  return left;
}
export function pushUnit(state, target, from) {
  const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y);
  const nx = target.x + dx, ny = target.y + dy;
  if (inBounds(nx, ny) && crystalAt(state, nx, ny)) return 'crystal:' + nx + ',' + ny;
  if (!inBounds(nx, ny) || terrainAt(state, nx, ny).cost >= 99 || unitAt(state, nx, ny)) return 'blocked';
  target.x = nx; target.y = ny;
  return state.map.rows[ny][nx] === '~' ? 'channel' : 'moved';
}
// Enemy intent: nearest hero (or the gate on defend maps), shown as badges.
// The badge says what will actually happen: strike now, batter the gate, or
// hunt a named warden with the tiles still to close.
export function enemyIntent(state, enemy) {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  if (enemy.boss) return { label: '♛ GEYSER CROSS!', target: heroes[0] || null, kind: 'boss' };
  if (state.map.kind === 'defend' && (enemy.id === 'golem' || enemy.id === 'crab')) {
    const gate = { x: 5, y: 2, name: 'Sluice Gate' };
    const close = Math.abs(enemy.x - 5) + Math.abs(enemy.y - 2) <= 2;
    return { label: close ? '⚙ BATTERS GATE!' : '⚙ → GATE', target: gate, kind: 'gate' };
  }
  const [lo, hi] = enemy.range;
  const inRange = heroes.filter(h => { const d = dist(enemy, h); return d >= lo && d <= hi; })
    .sort((a, b) => a.hp - b.hp)[0];
  if (inRange) return { label: '⚔ strikes ' + inRange.name + '!', target: inRange, kind: 'strike' };
  heroes.sort((a, b) => dist(enemy, a) - dist(enemy, b));
  const prey = heroes[0];
  if (!prey) return { label: '…', target: null, kind: 'idle' };
  const steps = Math.max(0, dist(enemy, prey) - hi);
  return { label: '▸ hunts ' + prey.name + (steps ? ' · ' + steps : ''), target: prey, kind: 'hunt' };
}
// Overwatch: a warden who waits on guard fires once at the first foe that
// ends its move inside their range — before that foe can attack. Exact
// forecast numbers, so the amber zone on the board is a promise, not a guess.
export function overwatchForecast(state, hero, foe) {
  if (!hero.overwatch || hero.hp <= 0 || foe.hp <= 0) return null;
  const [lo, hi] = attackRange(hero, state), d = dist(hero, foe);
  return d >= lo && d <= hi ? forecast(state, hero, foe) : null;
}
export function resolveOverwatch(state, foe, rng, fx) {
  const log = [];
  for (const hero of state.units) {
    if (hero.side !== 'hero') continue;
    const f = overwatchForecast(state, hero, foe);
    if (!f) continue;
    hero.overwatch = false; hero.stats.overwatch = (hero.stats.overwatch || 0) + 1;
    if (rng() * 100 < f.hit) {
      applyDamage(state, foe, f.dmg, rng); hero.stats.dmg += f.dmg;
      if (foe.hp <= 0) hero.stats.kills++;
      fx.push({ x: foe.x, y: foe.y, text: `👁 -${f.dmg}`, color: '#b45309' });
      log.push(`👁 Overwatch! ${hero.name} shoots ${foe.name} for ${f.dmg}${foe.hp <= 0 ? ' — down before it strikes!' : ''}`);
    } else {
      fx.push({ x: foe.x, y: foe.y, text: '👁 MISS', color: '#555' });
      log.push(`👁 ${hero.name}'s overwatch shot misses ${foe.name} (${f.hit}% — ${f.why.join(', ')}).`);
    }
    if (foe.hp <= 0) break;
  }
  return log;
}
// One enemy activation: advance to best tile, attack if in range. Returns log lines.
// onMoved (overwatch) runs after the move, before the attack.
export function runEnemyActivation(state, enemy, rng, fx, onMoved) {
  const log = [], intent = enemyIntent(state, enemy);
  const target = intent.target;
  if (!target) return log;
  const reach = reachableTiles(state, enemy);
  let best = { x: enemy.x, y: enemy.y }, bestScore = 1e9;
  for (const k of reach.cost.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.abs(x - target.x) + Math.abs(y - target.y);
    const [lo, hi] = enemy.range;
    const inRange = d >= lo && d <= hi;
    const score = (inRange ? -100 : 0) + d * 4 - terrainAt(state, x, y).elev * 2 - terrainAt(state, x, y).cover / 10;
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  enemy.x = best.x; enemy.y = best.y;
  if (onMoved) { log.push(...onMoved(enemy)); if (enemy.hp <= 0) { enemy.acted = true; return log; } }
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  const inRange = heroes.filter(h => { const d = dist(enemy, h); return d >= enemy.range[0] && d <= enemy.range[1]; })
    .sort((a, b) => a.hp - b.hp);
  if (state.map.kind === 'defend' && Math.abs(enemy.x - 5) + Math.abs(enemy.y - 2) <= 1 && rng() < 0.7) {
    state.gateHp = Math.max(0, state.gateHp - Math.max(1, enemy.atk - 3));
    fx.push({ x: 5, y: 2, text: '-' + Math.max(1, enemy.atk - 3) + ' GATE', color: '#c1121f' });
    log.push(`${enemy.name} batters the Sluice Gate (${state.gateHp} HP left).`);
  } else if (inRange[0]) {
    const hero = inRange[0], f = forecast(state, enemy, hero);
    if (rng() * 100 < f.hit) {
      applyDamage(state, hero, f.dmg, rng);
      fx.push({ x: hero.x, y: hero.y, text: '-' + f.dmg, color: '#c1121f' });
      log.push(`${enemy.name} hits ${hero.name} for ${f.dmg}.`);
    } else {
      fx.push({ x: hero.x, y: hero.y, text: 'MISS', color: '#555' });
      log.push(`${enemy.name} misses ${hero.name} (${f.hit}% — cover/elevation).`);
    }
  } else log.push(`${enemy.name} advances toward ${target.name}.`);
  enemy.acted = true;
  return log;
}
export function checkEnd(state) {
  const heroes = state.units.filter(u => u.side === 'hero' && u.hp > 0);
  const foes = state.units.filter(u => u.side === 'enemy' && u.hp > 0);
  if (!heroes.length) return 'lose';
  if (state.map.kind === 'defend') {
    if (state.gateHp <= 0) return 'lose';
    if (state.round > state.map.par) return 'win';
    if (!foes.length) return 'win';
  }
  if (state.map.kind === 'rescue' && !state.rescued) return foes.length ? null : 'lose';
  if (state.map.kind === 'boss') return foes.some(u => u.boss) ? null : 'win';
  if (!foes.length) return 'win';
  return null;
}
// Debrief maths: a letter grade from rounds vs par and wardens standing,
// and the MVP from damage + kills + healing + combo chains this map.
export function victoryGrade(state) {
  if (state.result !== 'win') return '—';
  const standing = state.units.filter(u => u.side === 'hero' && u.hp > 0).length;
  const score = (state.map.par - state.round) + standing;
  return score >= 6 ? 'S' : score >= 4 ? 'A' : score >= 2 ? 'B' : 'C';
}
export function mostValuableWarden(state) {
  const heroes = state.units.filter(u => u.side === 'hero');
  const worth = h => (h.stats?.dmg || 0) + (h.stats?.kills || 0) * 12 +
    (h.stats?.heals || 0) + (h.stats?.chains || 0) * 6 + (h.stats?.crystals || 0) * 5;
  return [...heroes].sort((a, b) => worth(b) - worth(a))[0];
}
