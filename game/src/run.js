// Run structure for Emberdeep: the branching map of rooms that ends at
// the Hollow King, plus everything that happens between battles —
// card rewards, relics, rest sites, shops and treasure.

import { DRAFTABLE, RARITIES } from './cards.js';
import { encounterTableFor } from './enemies.js';
import { RELIC_IDS } from './relics.js';
import { makeInstance } from './combat.js';

export const TOTAL_FLOORS = 9; // eight floors of choices, then the King
export const START_HP = 80;
export const START_GOLD = 60;

export const NODE_KINDS = {
  battle: { label: 'Battle', icon: '⚔', blurb: 'A foe blocks the way down.' },
  elite: { label: 'Elite', icon: '♛', blurb: 'A mighty foe. Win a relic.' },
  rest: { label: 'Rest Site', icon: '🔥', blurb: 'Heal, or upgrade a card.' },
  shop: { label: 'Shop', icon: '◍', blurb: 'Spend gold on cards and relics.' },
  treasure: { label: 'Treasure', icon: '✦', blurb: 'A chest glitters in the dark.' },
  boss: { label: 'The Hollow King', icon: '♚', blurb: 'The end of the road down.' },
};

export function createRun(rng, seedLabel) {
  return {
    seedLabel,
    rng,
    hp: START_HP,
    maxHp: START_HP,
    gold: START_GOLD,
    deck: [],
    relics: [],
    map: generateMap(rng),
    position: null, // {floor, index} of the room the player stands in
    visited: [],
    floor: 0,
    stats: { battlesWon: 0, elitesSlain: 0, cardsDrafted: 0, goldEarned: 0, damageDealt: 0, turns: 0 },
    over: false,
    won: false,
  };
}

// A map of TOTAL_FLOORS rows. Each room links to one or two rooms on the
// next floor; every room is reachable and the last floor is the boss.
export function generateMap(rng) {
  const floors = [];
  for (let floor = 1; floor <= TOTAL_FLOORS; floor++) {
    if (floor === TOTAL_FLOORS) {
      floors.push([{ floor, index: 0, kind: 'boss', next: [] }]);
      continue;
    }
    const width = floor === 1 ? 2 : rng.int(2, 3);
    const row = [];
    for (let index = 0; index < width; index++) {
      row.push({ floor, index, kind: rollNodeKind(rng, floor), next: [] });
    }
    floors.push(row);
  }
  for (let f = 0; f < floors.length - 1; f++) {
    const row = floors[f];
    const below = floors[f + 1];
    for (const node of row) {
      // Link to the rooms below that are nearest in relative position.
      const center = below.length === 1 ? 0
        : Math.round((node.index / Math.max(1, row.length - 1)) * (below.length - 1));
      node.next = [center];
      if (below.length > 1 && rng.chance(0.55)) {
        const extra = center + (rng.chance(0.5) ? 1 : -1);
        if (extra >= 0 && extra < below.length && !node.next.includes(extra)) node.next.push(extra);
      }
      node.next.sort((a, b) => a - b);
    }
    // Guarantee every room below has at least one path into it.
    for (const belowNode of below) {
      if (!row.some((n) => n.next.includes(belowNode.index))) {
        const nearest = row.reduce((best, n) =>
          Math.abs(n.index - belowNode.index) < Math.abs(best.index - belowNode.index) ? n : best, row[0]);
        nearest.next.push(belowNode.index);
        nearest.next.sort((a, b) => a - b);
      }
    }
  }
  return floors;
}

function rollNodeKind(rng, floor) {
  if (floor === 1) return 'battle';
  if (floor === TOTAL_FLOORS - 1) return rng.weighted([['rest', 3], ['elite', 2], ['battle', 2]]);
  return rng.weighted([
    ['battle', 10],
    ['elite', floor >= 3 ? 3 : 0],
    ['rest', 2.5],
    ['shop', 2],
    ['treasure', 1.5],
  ]);
}

// Rooms the player may enter next: floor 1 at the start, otherwise the
// rooms the current room links to.
export function reachableNodes(run) {
  if (!run.position) return run.map[0];
  const here = run.map[run.position.floor - 1][run.position.index];
  if (here.floor >= TOTAL_FLOORS) return [];
  return here.next.map((i) => run.map[here.floor][i]);
}

export function enterNode(run, node) {
  run.position = { floor: node.floor, index: node.index };
  run.floor = node.floor;
  run.visited.push(`${node.floor}-${node.index}`);
}

export function rollEncounter(run, kind) {
  const table = encounterTableFor(run.floor, kind);
  return run.rng.pick(table).slice();
}

// ---- Rewards ------------------------------------------------------------
export function rollCardReward(run, { elite = false } = {}) {
  const count = run.relics.includes('luckyDie') ? 4 : 3;
  const picks = [];
  const pool = DRAFTABLE.slice();
  for (let i = 0; i < count && pool.length; i++) {
    const rarity = run.rng.weighted(elite
      ? [['common', 30], ['uncommon', 45], ['rare', 25]]
      : [['common', 62], ['uncommon', 30], ['rare', 8]]);
    const ofRarity = pool.filter((c) => c.rarity === rarity);
    const chosen = run.rng.pick(ofRarity.length ? ofRarity : pool);
    picks.push(chosen.id);
    pool.splice(pool.indexOf(chosen), 1);
  }
  return picks;
}

export function rollRelic(run) {
  const unowned = RELIC_IDS.filter((id) => !run.relics.includes(id));
  if (!unowned.length) return null;
  return run.rng.pick(unowned);
}

export function gainRelic(run, relicId) {
  if (!relicId || run.relics.includes(relicId)) return;
  run.relics.push(relicId);
  if (relicId === 'stoneHeart') {
    run.maxHp += 12;
    run.hp = Math.min(run.maxHp, run.hp + 12);
  }
}

export function battleGold(run, kind) {
  let gold = kind === 'elite' ? run.rng.int(30, 45) : run.rng.int(12, 26);
  if (run.relics.includes('coinPurse')) gold += 8;
  return gold;
}

// ---- Shop ---------------------------------------------------------------
export function rollShop(run) {
  const cards = [];
  const pool = run.rng.shuffle(DRAFTABLE.slice());
  for (const card of pool.slice(0, 4)) {
    cards.push({ cardId: card.id, price: RARITIES[card.rarity].price + run.rng.int(-8, 12), sold: false });
  }
  const relicId = rollRelic(run);
  return {
    cards,
    relic: relicId ? { relicId, price: 130, sold: false } : null,
    heal: { amount: 20, price: 40, sold: false },
    remove: { price: 55, sold: false },
  };
}

export function addCardToDeck(run, cardId, upgraded = false) {
  const instance = makeInstance(cardId, upgraded);
  run.deck.push(instance);
  run.stats.cardsDrafted += 1;
  return instance;
}

// Final score shown on the victory and defeat screens.
export function runScore(run) {
  const s = run.stats;
  return Math.max(0,
    run.floor * 100
    + s.battlesWon * 60
    + s.elitesSlain * 150
    + (run.won ? 1000 : 0)
    + Math.max(0, run.hp) * 4
    + run.gold
    + run.deck.length * 5
    + run.relics.length * 40);
}
