// Terracelight Tactics data: heroes, brine creatures, maps and terrain rules.
export const COLS = 12, ROWS = 9;
export const TERRAIN = {
  '.': { name:'Salt Pan', cost:1, cover:0, elev:0, color:'#f6e7bd', edge:'#e3c98d' },
  'T': { name:'High Terrace', cost:1, cover:10, elev:1, color:'#f9d976', edge:'#d9a441' },
  'H': { name:'Kite Perch', cost:2, cover:15, elev:2, color:'#ffc46b', edge:'#c47f2a' },
  '~': { name:'Turquoise Channel', cost:2, cover:0, elev:0, color:'#35c4c7', edge:'#1597a5' },
  'R': { name:'Reed Cover', cost:2, cover:25, elev:0, color:'#8fd07a', edge:'#4e9a4e' },
  'C': { name:'Coral Shelf', cost:1, cover:20, elev:1, color:'#ffb09a', edge:'#e0715a' },
  '#': { name:'Salt Wall', cost:99, cover:0, elev:3, color:'#e8e2d4', edge:'#9b8f78' },
  'G': { name:'Sluice Gate', cost:1, cover:10, elev:1, color:'#7dd3d8', edge:'#247f8c' },
  'L': { name:'Sluice Lever', cost:1, cover:10, elev:1, color:'#a7e8e4', edge:'#0e7490' },
  // Salt crystal: impassable while whole, but a warden in range can shatter
  // it — the crack resonates to nearby crystals and shards rake every foe
  // standing around them. Shattered crystal leaves cracked-salt cover.
  'K': { name:'Salt Crystal ◆', cost:99, cover:0, elev:1, color:'#c9f2f7', edge:'#7c3aed' },
};
export const CRACKED = { name:'Cracked Salt', cost:1, cover:15, elev:0, color:'#efe3c2', edge:'#a78bfa' };
// Crystal resonance: a shatter jumps to whole crystals within 3 tiles;
// first crystal deals 7 shard damage, chained ones 5. Wardens caught in
// the shards take 3 — position before you pull the trigger.
export const CRYSTAL_CHAIN_RANGE = 3, CRYSTAL_DMG = 7, CRYSTAL_CHAIN_DMG = 5, CRYSTAL_FRIENDLY_DMG = 3;
// Flooded salt: what a sluice lever turns dry pans beside a channel into.
export const FLOODED = { name:'Flooded Salt', cost:2, cover:0, elev:0, color:'#22b8cf', edge:'#0e7490' };
// Campaign: wardens keep XP and levels across all four maps. 30 XP a level,
// cap Lv3; each level is +4 HP and +1 ATK, shown on the roster and name tags.
export const XP_PER_LEVEL = 30, MAX_LEVEL = 3;
export function campaignLevel(xp) { return Math.min(MAX_LEVEL, 1 + Math.floor((xp || 0) / XP_PER_LEVEL)); }
export const HERO_DEFS = [
  { id:'mira', name:'Mira', role:'Spear Warden', glyph:'M', color:'#ff6b4a', dark:'#b83a22', hp:34, move:5, atk:11, def:4, range:[1,1], speed:7,
    ability:'Shove Spear', abilityText:'Push target 1 tile; +3 dmg if it hits a wall or channel.' },
  { id:'tavo', name:'Tavo', role:'Kite Archer', glyph:'T', color:'#ff9f1c', dark:'#b85e00', hp:26, move:5, atk:10, def:2, range:[2,3], speed:9,
    ability:'High Kite Shot', abilityText:'+1 range and +20 hit from elevation 1+.' },
  { id:'sella', name:'Sella', role:'Sluice Keeper', glyph:'S', color:'#00a8a8', dark:'#006d77', hp:28, move:4, atk:9, def:3, range:[1,2], speed:6,
    ability:'Channel Surge', abilityText:'Water push: shove 1 tile and Slow (-2 move).' },
  { id:'orin', name:'Orin', role:'Lantern Medic', glyph:'O', color:'#ffd23f', dark:'#a67c00', hp:27, move:5, atk:7, def:3, range:[1,2], speed:8,
    ability:'Lantern Mend', abilityText:'Heal ally 12 and grant Shield 6 (click ally).' },
  { id:'paz', name:'Paz', role:'Step Drummer', glyph:'P', color:'#ef476f', dark:'#a4133c', hp:29, move:6, atk:8, def:3, range:[1,1], speed:10,
    ability:'Haste Beat', abilityText:'Adjacent ally acts again; Paz ends turn.' },
];
export const ENEMY_DEFS = {
  crab:{ role:'Brine Crab', glyph:'c', color:'#3d5a80', dark:'#1d3557', hp:24, move:4, atk:9, def:4, range:[1,1], speed:4 },
  eel:{ role:'Glass Eel', glyph:'e', color:'#5e60ce', dark:'#2b2d7b', hp:20, move:6, atk:8, def:2, range:[1,2], speed:8 },
  golem:{ role:'Salt Golem', glyph:'g', color:'#6c757d', dark:'#343a40', hp:40, move:3, atk:13, def:6, range:[1,1], speed:2 },
  spitter:{ role:'Brine Spitter', glyph:'s', color:'#4361ee', dark:'#1b2a6b', hp:22, move:4, atk:10, def:2, range:[2,3], speed:5 },
  heron:{ role:'Slate Heron', glyph:'h', color:'#577590', dark:'#243b53', hp:23, move:7, atk:9, def:2, range:[1,1], speed:9 },
  // Boss of map 4: telegraphs a salt-geyser cross a round ahead, then it erupts.
  matriarch:{ role:'Brine Matriarch', glyph:'♛', color:'#2b4c7e', dark:'#0b1d33', hp:64, move:2, atk:14, def:5, range:[1,2], speed:6, boss:true },
};
export const MAPS = [
  { name:'1 · Dawn on the Salt Steps', objective:'ROUT — defeat all 6 brine creatures', kind:'rout', par:7,
    rows:['....TT..RR..','.~..TT..R...','.~..##..~~..','..C.##KC~~..','....TT.K....','..~~..TT.K..','.~~~.C..TT..','....C...##..','..RR....TT..'],
    heroes:[[1,7],[2,8],[0,6],[3,8],[1,5]],
    enemies:[['crab',9,1],['eel',10,3],['spitter',8,2],['heron',10,6],['crab',8,7],['golem',10,4]] },
  { name:'2 · Hold the Sluice Gate', objective:'DEFEND — keep the Sluice Gate alive 6 rounds', kind:'defend', par:6,
    rows:['..TT....TT..','.KT.~~~~.TK.','....~GG~....','RR..~~~~..RR','...LC..CL...','..TT.##.TT..','..T..##..T..','.K..~~~~..K.','..RR....RR..'],
    heroes:[[4,4],[7,4],[5,3],[6,5],[3,5]],
    enemies:[['crab',0,0],['heron',11,0],['eel',0,8],['spitter',11,8],['golem',11,4],['eel',0,4],['crab',6,0]] },
  { name:'3 · Rescue at Coral Shelf', objective:'RESCUE — reach Nia (★) then rout the pack', kind:'rescue', par:8,
    rows:['TT...~~...HH','T....~~K.R.H','..C..##..R..','.....##K~~..','RR...TT.~~..','R....TTK..C.','....~~....C.','..C.~~..RR..','....~~...TT.'],
    heroes:[[0,7],[1,8],[0,5],[2,8],[1,6]],
    enemies:[['heron',9,1],['spitter',10,3],['crab',8,5],['eel',10,7],['golem',9,4],['crab',7,2]],
    rescue:[10,0] },
  { name:'4 · The Brine Matriarch', objective:'BOSS — defeat the ♛ Brine Matriarch!', kind:'boss', par:8,
    rows:['TT...~~...TT','T.R..~~..R.T','..C..##..C..','....L~~LK...','RR..~~~~..RR','....C..K....','..TT.##.TK..','.~~......~~.','..RR.TT.RR..'],
    heroes:[[1,7],[2,8],[0,6],[3,8],[1,5]],
    enemies:[['matriarch',9,3],['crab',8,5],['spitter',10,1],['eel',10,6],['heron',7,1]] },
];
export function seededRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export function dailySeed(date = new Date()) {
  return date.getUTCFullYear() * 372 + (date.getUTCMonth() + 1) * 31 + date.getUTCDate();
}
