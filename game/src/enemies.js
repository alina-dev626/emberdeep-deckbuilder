// The denizens of the Emberdeep: regular foes, elites and the Hollow King.
// Each enemy has a move set; the combat engine picks its next move and
// shows it as an intent before it happens, so every hit can be planned for.
//
// Move fields: dmg/hits (attack), block, strength, weak/vulnerable/poison
// (applied to the player), heal, thorns, summon (enemy id), charge (the
// following move is forced), weight (how likely the engine picks it).

const M = (name, icon, fields) => ({ name, icon, weight: 1, ...fields });

export const ENEMIES = {};
function define(enemy) { ENEMIES[enemy.id] = enemy; }

define({
  id: 'ashMoth', name: 'Ash Moth', hp: 22, tier: 'normal', hue: 32,
  blurb: 'It eats lamplight and excretes gloom.',
  moves: [
    M('Nibble', '⚔', { dmg: 6, weight: 3 }),
    M('Gloom Dust', '☁', { weak: 1, weight: 1 }),
    M('Flurry', '⚔', { dmg: 3, hits: 2, weight: 2 }),
  ],
});
define({
  id: 'cinderImp', name: 'Cinder Imp', hp: 27, tier: 'normal', hue: 14,
  blurb: 'A coal that learned to giggle.',
  moves: [
    M('Stab', '⚔', { dmg: 7, weight: 3 }),
    M('Stoke Self', '♨', { strength: 2, weight: 1 }),
    M('Double Jab', '⚔', { dmg: 4, hits: 2, weight: 2 }),
  ],
});
define({
  id: 'hollowBeetle', name: 'Hollow Beetle', hp: 36, tier: 'normal', hue: 150,
  blurb: 'Its shell is a cathedral of old armor.',
  moves: [
    M('Shell Up', '⛨', { block: 10, weight: 2 }),
    M('Ram', '⚔', { dmg: 9, weight: 3 }),
    M('Crush', '⚔', { dmg: 13, weight: 1 }),
  ],
});
define({
  id: 'drownedWraith', name: 'Drowned Wraith', hp: 29, tier: 'normal', hue: 205,
  blurb: 'It drowned in a well that had no bottom.',
  moves: [
    M('Chill Touch', '⚔', { dmg: 6, weak: 1, weight: 3 }),
    M('Shriek', '♪', { vulnerable: 2, weight: 1 }),
    M('Drown', '⚔', { dmg: 11, weight: 2 }),
  ],
});
define({
  id: 'thornCultist', name: 'Thorn Cultist', hp: 33, tier: 'normal', hue: 280,
  blurb: 'It prays to the King below, nightly, bleeding.',
  moves: [
    M('Dark Ritual', '♨', { strength: 3, firstOnly: true, weight: 99 }),
    M('Thorn Slash', '⚔', { dmg: 9, weight: 3 }),
    M('Blood Tithe', '⚔', { dmg: 6, heal: 6, weight: 1 }),
  ],
});
define({
  id: 'glassSerpent', name: 'Glass Serpent', hp: 31, tier: 'normal', hue: 120,
  blurb: 'Transparent, except for the venom.',
  moves: [
    M('Venom Bite', '⚔', { dmg: 5, poison: 2, weight: 3 }),
    M('Coil', '⛨', { block: 8, strength: 1, weight: 2 }),
    M('Constrict', '⚔', { dmg: 10, weight: 2 }),
  ],
});
define({
  id: 'rustKnight', name: 'Rust Knight', hp: 44, tier: 'normal', hue: 24,
  blurb: 'Sworn to a king who forgot his name.',
  moves: [
    M('Rusty Slash', '⚔', { dmg: 10, weight: 3 }),
    M('Raise Shield', '⛨', { block: 12, weight: 2 }),
    M('Overhead Chop', '⚔', { dmg: 15, weight: 1 }),
  ],
});
define({
  id: 'lanternEater', name: 'Lantern Eater', hp: 38, tier: 'normal', hue: 45,
  blurb: 'It has eaten a hundred lanterns. Yours smells sweet.',
  moves: [
    M('Drain Light', '⚔', { dmg: 8, heal: 5, weight: 3 }),
    M('Snuff', '☁', { weak: 2, weight: 1 }),
    M('Gnaw', '⚔', { dmg: 6, hits: 2, weight: 2 }),
  ],
});
define({
  id: 'gloomArcher', name: 'Gloom Archer', hp: 30, tier: 'normal', hue: 260,
  blurb: 'Its arrows are made of the dark between stars.',
  moves: [
    M('Gloom Arrow', '⚔', { dmg: 9, weight: 3 }),
    M('Pinning Shot', '⚔', { dmg: 5, vulnerable: 1, weight: 2 }),
    M('Fade', '⛨', { block: 9, weight: 1 }),
  ],
});

// ---- Elites -------------------------------------------------------------
define({
  id: 'magmaGolem', name: 'Magma Golem', hp: 76, tier: 'elite', hue: 8, thorns: 2,
  blurb: 'A walking forge with a grudge.',
  moves: [
    M('Slam', '⚔', { dmg: 13, weight: 3 }),
    M('Eruption', '⚔', { dmg: 9, vulnerable: 1, weight: 2 }),
    M('Fortify', '⛨', { block: 15, strength: 2, weight: 1 }),
  ],
});
define({
  id: 'paleMatriarch', name: 'Pale Matriarch', hp: 64, tier: 'elite', hue: 320,
  blurb: 'Mother of moths, widow of light.',
  moves: [
    M('Summon Brood', '✦', { summon: 'ashMoth', weight: 2 }),
    M('Venom Kiss', '⚔', { dmg: 7, poison: 3, weight: 3 }),
    M('Silk Veil', '⛨', { block: 12, weak: 1, weight: 1 }),
  ],
});
define({
  id: 'oathboundDuelist', name: 'Oathbound Duelist', hp: 60, tier: 'elite', hue: 190,
  blurb: 'It duels for a court that no longer exists.',
  moves: [
    M('Riposte Stance', '⛨', { block: 10, thorns: 3, weight: 2 }),
    M('Flourish', '⚔', { dmg: 5, hits: 3, weight: 3 }),
    M('Lunge', '⚔', { dmg: 15, weight: 2 }),
  ],
});

// ---- Boss ---------------------------------------------------------------
define({
  id: 'hollowKing', name: 'The Hollow King', hp: 138, tier: 'boss', hue: 265,
  blurb: 'He traded his heart for a lantern that never goes out. Then he lost the lantern.',
  moves: [
    M('Royal Decree', '♛', { vulnerable: 2, weak: 1, weight: 2 }),
    M('Crownfall', '⚔', { dmg: 15, weight: 3 }),
    M('Summon Guard', '✦', { summon: 'cinderImp', weight: 1 }),
    M('Royal Guard', '⛨', { block: 20, strength: 2, weight: 1 }),
    M('Raise the Axe', '⚠', { charge: true, next: 'execution', weight: 1 }),
    M('Execution', '⚔', { dmg: 23, forcedOnly: true }),
  ],
});

// Encounter tables by depth. Each entry is a list of enemy ids.
export const ENCOUNTERS = {
  early: [
    ['ashMoth'], ['cinderImp'], ['ashMoth', 'ashMoth'], ['hollowBeetle'],
    ['drownedWraith'], ['glassSerpent'], ['ashMoth', 'cinderImp'],
  ],
  mid: [
    ['rustKnight'], ['lanternEater'], ['gloomArcher', 'ashMoth'],
    ['thornCultist', 'cinderImp'], ['glassSerpent', 'drownedWraith'],
    ['hollowBeetle', 'gloomArcher'], ['lanternEater', 'ashMoth'],
  ],
  late: [
    ['rustKnight', 'gloomArcher'], ['lanternEater', 'thornCultist'],
    ['rustKnight', 'cinderImp'], ['drownedWraith', 'drownedWraith'],
    ['glassSerpent', 'glassSerpent'], ['rustKnight', 'lanternEater'],
  ],
  elite: [['magmaGolem'], ['paleMatriarch'], ['oathboundDuelist']],
  boss: [['hollowKing']],
};

export function encounterTableFor(floor, kind) {
  if (kind === 'boss') return ENCOUNTERS.boss;
  if (kind === 'elite') return ENCOUNTERS.elite;
  if (floor <= 2) return ENCOUNTERS.early;
  if (floor <= 5) return ENCOUNTERS.mid;
  return ENCOUNTERS.late;
}
