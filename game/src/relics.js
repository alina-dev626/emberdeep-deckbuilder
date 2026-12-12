// Relics: permanent treasures found in chests, won from elites and
// bought in shops. Each one hooks a single moment of a run, so a handful
// of them quietly rewrites how a deck wants to be built.

export const RELICS = {};
function define(relic) { RELICS[relic.id] = relic; }

define({ id: 'emberIdol', name: 'Ember Idol', icon: '♨',
  text: 'Start each battle with 1 Strength.' });
define({ id: 'ironLantern', name: 'Iron Lantern', icon: '✺',
  text: 'Gain 1 Energy on the first turn of each battle.' });
define({ id: 'travelerBoots', name: "Traveler's Boots", icon: '👣',
  text: 'Draw 1 extra card on the first turn of each battle.' });
define({ id: 'bloodVial', name: 'Blood Vial', icon: '🩸',
  text: 'Heal 3 HP after each battle.' });
define({ id: 'thornCharm', name: 'Thorn Charm', icon: '✦',
  text: 'Start each battle with 2 Thorns.' });
define({ id: 'glassEye', name: 'Glass Eye', icon: '◉',
  text: 'Enemies start each battle with 1 Vulnerable.' });
define({ id: 'venomSac', name: 'Venom Sac', icon: '☠',
  text: 'Enemies start each battle with 2 Poison.' });
define({ id: 'stoneHeart', name: 'Stone Heart', icon: '♥',
  text: 'Gain 12 Max HP and heal 12.' });
define({ id: 'coinPurse', name: 'Coin Purse', icon: '◍',
  text: 'Gain 8 extra gold after each battle.' });
define({ id: 'secondSkin', name: 'Second Skin', icon: '⛨',
  text: 'Start each battle with 6 Block.' });
define({ id: 'luckyDie', name: 'Lucky Die', icon: '⚄',
  text: 'Card rewards offer 4 choices instead of 3.' });
define({ id: 'phoenixFeather', name: 'Phoenix Feather', icon: '🪶',
  text: 'The first time you would die, survive with 12 HP instead.' });

export const RELIC_IDS = Object.keys(RELICS);
