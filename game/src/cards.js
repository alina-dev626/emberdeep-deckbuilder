// The Emberdeep card library: every card the lantern-bearer can draft.
// A card is pure data. Its effects are a list of small operations that the
// combat engine interprets, and its rules text is generated from those same
// operations, so what a card says is always what a card does.
//
// Operation kinds: damage, damageAll, damagePerBlock, damagePerPoison,
// block, draw, energy, heal, selfDamage, vulnerable, weak, poison,
// strength, dexterity, thorns, power (a lasting effect, see POWERS below).

export const CARD_TYPES = {
  attack: { label: 'Attack', color: '#e4572e' },
  skill: { label: 'Skill', color: '#2a9d8f' },
  power: { label: 'Power', color: '#7b5ea7' },
};

export const RARITIES = {
  starter: { label: 'Starter', price: 0 },
  common: { label: 'Common', price: 45 },
  uncommon: { label: 'Uncommon', price: 75 },
  rare: { label: 'Rare', price: 135 },
};

// Lasting effects granted by Power cards. The combat engine reads these
// fields at the start of the player's turn and when attacks land.
export const POWERS = {
  emberHeart: { name: 'Ember Heart', icon: '♥', text: 'Gain 2 Strength.' },
  stoneMantle: { name: 'Stone Mantle', icon: '⬢', text: 'Gain 2 Dexterity.' },
  thornCoat: { name: 'Thorn Coat', icon: '✦', text: 'Gain 3 Thorns.' },
  venomGlands: { name: 'Venom Glands', icon: '☠', text: 'Your attacks apply 1 Poison.' },
  kindledWrath: { name: 'Kindled Wrath', icon: '♨', text: 'At the start of your turn, gain 1 Strength.' },
  deepLantern: { name: 'Deep Lantern', icon: '✺', text: 'At the start of your turn, gain 1 Energy.' },
  barricade: { name: 'Barricade', icon: '▦', text: 'Your Block no longer expires.' },
  mirrorWard: { name: 'Mirror Ward', icon: '◈', text: 'At the start of your turn, gain 4 Block and 1 Thorns.' },
};

const C = (id, name, cost, type, rarity, target, icon, flavor, ops, extra = {}) =>
  ({ id, name, cost, type, rarity, target, icon, flavor, ops, ...extra });

export const CARDS = {};
function define(card) { CARDS[card.id] = card; }

// ---- Starter deck -------------------------------------------------------
define(C('emberStrike', 'Ember Strike', 1, 'attack', 'starter', 'enemy', '⚔',
  'The lantern swings; the dark recoils.', [{ op: 'damage', n: 6 }],
  { up: { ops: [{ op: 'damage', n: 9 }] } }));
define(C('guard', 'Guard', 1, 'skill', 'starter', 'none', '⛨',
  'Raise the shutter. Hold the light.', [{ op: 'block', n: 5 }],
  { up: { ops: [{ op: 'block', n: 8 }] } }));
define(C('lanternFlare', 'Lantern Flare', 1, 'attack', 'starter', 'enemy', '✺',
  'A blinding bloom of trapped dawn.', [{ op: 'damage', n: 4 }, { op: 'vulnerable', n: 1 }],
  { up: { ops: [{ op: 'damage', n: 6 }, { op: 'vulnerable', n: 2 }] } }));

// ---- Common -------------------------------------------------------------
define(C('cleave', 'Cleave', 1, 'attack', 'common', 'all', '🪓',
  'One arc, every shadow.', [{ op: 'damageAll', n: 5 }],
  { up: { ops: [{ op: 'damageAll', n: 8 }] } }));
define(C('heavyMaul', 'Heavy Maul', 2, 'attack', 'common', 'enemy', '🔨',
  'Gravity does the talking.', [{ op: 'damage', n: 14 }],
  { up: { ops: [{ op: 'damage', n: 19 }] } }));
define(C('twinFangs', 'Twin Fangs', 1, 'attack', 'common', 'enemy', '🦷',
  'Bite, then bite again.', [{ op: 'damage', n: 4, hits: 2 }],
  { up: { ops: [{ op: 'damage', n: 5, hits: 2 }] } }));
define(C('venomDart', 'Venom Dart', 1, 'attack', 'common', 'enemy', '🎯',
  'A whisper that keeps hurting.', [{ op: 'damage', n: 3 }, { op: 'poison', n: 3 }],
  { up: { ops: [{ op: 'damage', n: 4 }, { op: 'poison', n: 5 }] } }));
define(C('recklessCharge', 'Reckless Charge', 0, 'attack', 'common', 'enemy', '💨',
  'Faster than fear, barely.', [{ op: 'damage', n: 6 }, { op: 'selfDamage', n: 2 }],
  { up: { ops: [{ op: 'damage', n: 9 }, { op: 'selfDamage', n: 2 }] } }));
define(C('sweepingAsh', 'Sweeping Ash', 1, 'attack', 'common', 'all', '🌫',
  'Ash in every eye but yours.', [{ op: 'damageAll', n: 4 }, { op: 'weakAll', n: 1 }],
  { up: { ops: [{ op: 'damageAll', n: 6 }, { op: 'weakAll', n: 1 }] } }));
define(C('brace', 'Brace', 1, 'skill', 'common', 'none', '🧱',
  'Feet planted. Lantern steady.', [{ op: 'block', n: 8 }],
  { up: { ops: [{ op: 'block', n: 11 }] } }));
define(C('sidestep', 'Sidestep', 1, 'skill', 'common', 'none', '👣',
  'Where you were is empty now.', [{ op: 'block', n: 4 }, { op: 'draw', n: 1 }],
  { up: { ops: [{ op: 'block', n: 7 }, { op: 'draw', n: 1 }] } }));
define(C('smokeVeil', 'Smoke Veil', 1, 'skill', 'common', 'enemy', '🌁',
  'It cannot hit what it cannot find.', [{ op: 'block', n: 5 }, { op: 'weak', n: 2 }],
  { up: { ops: [{ op: 'block', n: 8 }, { op: 'weak', n: 2 }] } }));
define(C('trip', 'Trip', 1, 'skill', 'common', 'enemy', '🪤',
  'Down it goes, pride first.', [{ op: 'weak', n: 2 }, { op: 'vulnerable', n: 1 }],
  { up: { ops: [{ op: 'weak', n: 3 }, { op: 'vulnerable', n: 2 }] } }));
define(C('focusBreath', 'Focus Breath', 0, 'skill', 'common', 'none', '🕯',
  'In through the smoke, out through the flame.', [{ op: 'draw', n: 2 }],
  { exhaust: true, up: { ops: [{ op: 'draw', n: 3 }] } }));
define(C('mend', 'Mend', 1, 'skill', 'common', 'none', '🩹',
  'Stitch, salve, keep walking.', [{ op: 'heal', n: 5 }],
  { exhaust: true, up: { ops: [{ op: 'heal', n: 8 }] } }));

// ---- Uncommon -----------------------------------------------------------
define(C('aegisSlam', 'Aegis Slam', 1, 'attack', 'uncommon', 'enemy', '🛡',
  'Your wall becomes your weapon.', [{ op: 'damagePerBlock', n: 1 }],
  { up: { cost: 0 } }));
define(C('execution', 'Execution', 2, 'attack', 'uncommon', 'enemy', '🪓',
  'The lantern judges. The axe agrees.', [{ op: 'damage', n: 16 }, { op: 'vulnerable', n: 2 }],
  { up: { ops: [{ op: 'damage', n: 21 }, { op: 'vulnerable', n: 2 }] } }));
define(C('phantomBlades', 'Phantom Blades', 1, 'attack', 'uncommon', 'enemy', '🗡',
  'Three knives, none of them real. All of them sharp.', [{ op: 'damage', n: 3, hits: 3 }],
  { up: { ops: [{ op: 'damage', n: 4, hits: 3 }] } }));
define(C('soulHarvest', 'Soul Harvest', 2, 'attack', 'uncommon', 'enemy', '🌙',
  'What it loses, you keep.', [{ op: 'damage', n: 10 }, { op: 'heal', n: 5 }],
  { up: { ops: [{ op: 'damage', n: 13 }, { op: 'heal', n: 7 }] } }));
define(C('catalyst', 'Catalyst', 1, 'skill', 'uncommon', 'enemy', '🧪',
  'Poison, but faster.', [{ op: 'doublePoison' }],
  { exhaust: true, up: { exhaust: false } }));
define(C('stoke', 'Stoke', 0, 'skill', 'uncommon', 'none', '🔥',
  'Feed the flame a memory.', [{ op: 'energy', n: 1 }, { op: 'draw', n: 1 }],
  { exhaust: true, up: { ops: [{ op: 'energy', n: 2 }, { op: 'draw', n: 1 }] } }));
define(C('bulwark', 'Bulwark', 2, 'skill', 'uncommon', 'none', '🏰',
  'A wall with a heartbeat.', [{ op: 'block', n: 16 }],
  { up: { ops: [{ op: 'block', n: 21 }] } }));
define(C('deathMark', 'Death Mark', 1, 'skill', 'uncommon', 'enemy', '☠',
  'The lantern has chosen.', [{ op: 'vulnerable', n: 3 }],
  { up: { ops: [{ op: 'vulnerable', n: 4 }] } }));
define(C('emberHeart', 'Ember Heart', 1, 'power', 'uncommon', 'none', '♥',
  'It beats in time with the flame.', [{ op: 'power', id: 'emberHeart' }, { op: 'strength', n: 2 }],
  { up: { ops: [{ op: 'power', id: 'emberHeart' }, { op: 'strength', n: 3 }] } }));
define(C('stoneMantle', 'Stone Mantle', 1, 'power', 'uncommon', 'none', '⬢',
  'Wear the mountain lightly.', [{ op: 'power', id: 'stoneMantle' }, { op: 'dexterity', n: 2 }],
  { up: { ops: [{ op: 'power', id: 'stoneMantle' }, { op: 'dexterity', n: 3 }] } }));
define(C('thornCoat', 'Thorn Coat', 1, 'power', 'uncommon', 'none', '✦',
  'Touch me and bleed.', [{ op: 'power', id: 'thornCoat' }, { op: 'thorns', n: 3 }],
  { up: { ops: [{ op: 'power', id: 'thornCoat' }, { op: 'thorns', n: 5 }] } }));
define(C('venomGlands', 'Venom Glands', 1, 'power', 'uncommon', 'none', '☠',
  'Every cut now carries a second cut.', [{ op: 'power', id: 'venomGlands' }],
  { up: { cost: 0 } }));

// ---- Rare ---------------------------------------------------------------
define(C('firestorm', 'Firestorm', 3, 'attack', 'rare', 'all', '🌋',
  'The deep remembers the sun, briefly.', [{ op: 'damageAll', n: 13 }],
  { up: { ops: [{ op: 'damageAll', n: 17 }] } }));
define(C('kingsbane', 'Kingsbane', 2, 'attack', 'rare', 'enemy', '👑',
  'Forged for one neck only.', [{ op: 'damage', n: 12 }, { op: 'damagePerPoison', n: 1 }],
  { up: { ops: [{ op: 'damage', n: 16 }, { op: 'damagePerPoison', n: 1 }] } }));
define(C('adrenalSurge', 'Adrenal Surge', 0, 'skill', 'rare', 'none', '⚡',
  'Time dilates. So does courage.', [{ op: 'energy', n: 2 }, { op: 'draw', n: 2 }],
  { exhaust: true, up: { ops: [{ op: 'energy', n: 2 }, { op: 'draw', n: 3 }] } }));
define(C('secondWind', 'Second Wind', 1, 'skill', 'rare', 'none', '🌬',
  'Breathe in the light itself.', [{ op: 'heal', n: 9 }, { op: 'block', n: 9 }],
  { exhaust: true, up: { ops: [{ op: 'heal', n: 13 }, { op: 'block', n: 13 }] } }));
define(C('kindledWrath', 'Kindled Wrath', 2, 'power', 'rare', 'none', '♨',
  'Anger, banked like coals.', [{ op: 'power', id: 'kindledWrath' }],
  { up: { cost: 1 } }));
define(C('deepLantern', 'Deep Lantern', 3, 'power', 'rare', 'none', '✺',
  'A second heart, made of light.', [{ op: 'power', id: 'deepLantern' }],
  { up: { cost: 2 } }));
define(C('barricade', 'Barricade', 3, 'power', 'rare', 'none', '▦',
  'What is built here stays built.', [{ op: 'power', id: 'barricade' }, { op: 'block', n: 8 }],
  { up: { cost: 2 } }));
define(C('mirrorWard', 'Mirror Ward', 2, 'power', 'rare', 'none', '◈',
  'Every blow returns home.', [{ op: 'power', id: 'mirrorWard' }],
  { up: { cost: 1 } }));

export const STARTER_DECK = [
  'emberStrike', 'emberStrike', 'emberStrike', 'emberStrike', 'emberStrike',
  'guard', 'guard', 'guard', 'guard',
  'lanternFlare',
];

export const DRAFTABLE = Object.values(CARDS).filter((c) => c.rarity !== 'starter');

// Resolve a card instance ({id, up}) to its effective definition.
export function cardDef(instance) {
  const base = CARDS[instance.id];
  if (!instance.up || !base.up) return { ...base, upgraded: false };
  return {
    ...base,
    cost: base.up.cost !== undefined ? base.up.cost : base.cost,
    ops: base.up.ops || base.ops,
    exhaust: base.up.exhaust !== undefined ? base.up.exhaust : base.exhaust,
    name: `${base.name}+`,
    upgraded: true,
  };
}

// Rules text generated from the operations themselves: always truthful.
export function cardText(instance) {
  const def = cardDef(instance);
  const parts = def.ops.map((o) => opText(o));
  if (def.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

function opText(o) {
  switch (o.op) {
    case 'damage': return o.hits ? `Deal ${o.n} damage ${o.hits} times.` : `Deal ${o.n} damage.`;
    case 'damageAll': return `Deal ${o.n} damage to ALL enemies.`;
    case 'damagePerBlock': return 'Deal damage equal to your Block.';
    case 'damagePerPoison': return 'Deal extra damage equal to its Poison.';
    case 'doublePoison': return 'Double its Poison.';
    case 'block': return `Gain ${o.n} Block.`;
    case 'draw': return `Draw ${o.n} card${o.n > 1 ? 's' : ''}.`;
    case 'energy': return `Gain ${o.n} Energy.`;
    case 'heal': return `Heal ${o.n} HP.`;
    case 'selfDamage': return `Lose ${o.n} HP.`;
    case 'vulnerable': return `Apply ${o.n} Vulnerable.`;
    case 'weak': return `Apply ${o.n} Weak.`;
    case 'weakAll': return `Apply ${o.n} Weak to ALL enemies.`;
    case 'poison': return `Apply ${o.n} Poison.`;
    case 'strength': return `Gain ${o.n} Strength.`;
    case 'dexterity': return `Gain ${o.n} Dexterity.`;
    case 'thorns': return `Gain ${o.n} Thorns.`;
    case 'power': return POWERS[o.id].text;
    default: return '';
  }
}
