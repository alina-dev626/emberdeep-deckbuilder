// The Emberdeep combat engine: turn-based card battles as pure state
// transitions. It knows nothing about the DOM; the interface renders the
// state and animates the events each action returns, and the test suite
// drives the very same functions a player does.
//
// Turn structure: the player draws 5, gains 3 Energy and plays cards;
// ending the turn discards the hand, then each living enemy performs the
// intent it showed at the start of the turn. Block expires when its
// owner's next turn begins. Poison ticks at the start of the owner's
// turn, ignoring Block. Vulnerable means taking 50% more attack damage;
// Weak means dealing 25% less. Both count down at the end of the
// afflicted side's turn.

import { cardDef } from './cards.js';
import { ENEMIES } from './enemies.js';

export const BASE_ENERGY = 3;
export const BASE_DRAW = 5;
export const MAX_HAND = 10;

let uidCounter = 1;
export function makeInstance(cardId, upgraded = false) {
  return { uid: uidCounter++, id: cardId, up: upgraded };
}

function freshStatuses() {
  return { strength: 0, dexterity: 0, thorns: 0, weak: 0, vulnerable: 0, poison: 0 };
}

export function createBattle({ hp, maxHp, deck, enemyIds, rng, relics = [], floor = 1 }) {
  const state = {
    floor,
    turn: 0,
    over: false,
    won: false,
    rng,
    relics: relics.slice(),
    player: {
      hp, maxHp, block: 0, energy: 0, maxEnergy: BASE_ENERGY,
      powers: [], ...freshStatuses(),
    },
    enemies: enemyIds.map((id) => spawnEnemy(id)),
    drawPile: rng.shuffle(deck.slice()),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    log: [],
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, kills: 0 },
    phoenixUsed: false,
  };
  // Relic battle-start hooks.
  if (relics.includes('emberIdol')) state.player.strength += 1;
  if (relics.includes('thornCharm')) state.player.thorns += 2;
  for (const e of state.enemies) {
    if (relics.includes('glassEye')) e.vulnerable += 1;
    if (relics.includes('venomSac')) e.poison += 2;
  }
  for (const e of state.enemies) chooseIntent(state, e);
  startPlayerTurn(state, []);
  // Granted after the first turn begins, so block expiry cannot eat it.
  if (relics.includes('secondSkin')) state.player.block += 6;
  return state;
}

export function spawnEnemy(id) {
  const def = ENEMIES[id];
  return {
    id, name: def.name, tier: def.tier, hue: def.hue, blurb: def.blurb,
    hp: def.hp, maxHp: def.hp, block: 0, intent: null, enraged: false,
    ...freshStatuses(), thorns: def.thorns || 0,
  };
}

export function livingEnemies(state) {
  return state.enemies.filter((e) => e.hp > 0);
}

// ---- Intents ------------------------------------------------------------
// The move an enemy will perform when the player ends the turn. The
// interface shows it verbatim, and endPlayerTurn executes exactly it.
export function chooseIntent(state, enemy) {
  const moves = ENEMIES[enemy.id].moves;
  if (enemy.forcedNext) {
    enemy.intent = moves.find((m) => m.name.toLowerCase() === enemy.forcedNext) || moves[0];
    enemy.forcedNext = null;
    return enemy.intent;
  }
  const pool = moves.filter((m) => {
    if (m.forcedOnly) return false;
    if (m.firstOnly && state.turn > 0) return false;
    if (m.summon && livingEnemies(state).length >= 3) return false;
    return true;
  });
  enemy.intent = state.rng.weighted(pool.map((m) => [m, m.weight]));
  return enemy.intent;
}

// What an intent will do to the player if nothing changes: the exact
// per-hit damage after Strength, Weak and the player's Vulnerable.
export function intentPreview(state, enemy) {
  const move = enemy.intent;
  if (!move) return { icon: '?', label: '—' };
  if (move.dmg) {
    const perHit = attackDamage(move.dmg, enemy, state.player);
    const label = move.hits ? `${perHit}×${move.hits}` : `${perHit}`;
    return { icon: '⚔️', label, moveName: move.name, perHit, hits: move.hits || 1 };
  }
  if (move.charge) return { icon: '⚠', label: 'Charging!', moveName: move.name };
  if (move.summon) return { icon: '✦', label: 'Summon', moveName: move.name };
  if (move.block && (move.strength || move.thorns || move.weak)) {
    return { icon: '⛨', label: `Block ${move.block}+`, moveName: move.name };
  }
  if (move.block) return { icon: '⛨', label: `Block ${move.block}`, moveName: move.name };
  if (move.strength) return { icon: '♨', label: `+${move.strength} Str`, moveName: move.name };
  const debuffs = [];
  if (move.vulnerable) debuffs.push(`${move.vulnerable} Vuln`);
  if (move.weak) debuffs.push(`${move.weak} Weak`);
  if (move.poison) debuffs.push(`${move.poison} Poison`);
  return { icon: '☁', label: debuffs.join(', ') || move.name, moveName: move.name };
}

// Attack damage after the attacker's Strength and Weak and the
// defender's Vulnerable. Poison and self-damage never pass through here.
export function attackDamage(base, attacker, defender) {
  let dmg = base + (attacker.strength || 0);
  if (attacker.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defender.vulnerable > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

// ---- Drawing ------------------------------------------------------------
export function drawCards(state, count, events) {
  for (let i = 0; i < count; i++) {
    if (state.hand.length >= MAX_HAND) return;
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) return;
      state.drawPile = state.rng.shuffle(state.discardPile);
      state.discardPile = [];
      events.push({ type: 'shuffle' });
      logLine(state, 'The discard pile is shuffled into a new draw pile.');
    }
    state.hand.push(state.drawPile.pop());
  }
}

// ---- Turn flow ----------------------------------------------------------
export function startPlayerTurn(state, events) {
  state.turn += 1;
  const p = state.player;
  // Poison ticks before anything else and ignores Block.
  if (p.poison > 0) {
    hurtPlayer(state, p.poison, events, 'poison');
    p.poison -= 1;
    if (checkBattleEnd(state, events)) return;
  }
  const hasBarricade = p.powers.some((pw) => pw.id === 'barricade');
  if (!hasBarricade) p.block = 0;
  p.energy = p.maxEnergy;
  let draw = BASE_DRAW;
  if (state.turn === 1) {
    if (state.relics.includes('ironLantern')) p.energy += 1;
    if (state.relics.includes('travelerBoots')) draw += 1;
  }
  for (const pw of p.powers) {
    if (pw.id === 'kindledWrath') { p.strength += 1; events.push({ type: 'buff', who: 'player', label: '+1 Strength' }); }
    if (pw.id === 'deepLantern') { p.energy += 1; events.push({ type: 'buff', who: 'player', label: '+1 Energy' }); }
    if (pw.id === 'mirrorWard') {
      p.block += 4 + p.dexterity; p.thorns += 1;
      events.push({ type: 'buff', who: 'player', label: '+Block, +Thorns' });
    }
  }
  drawCards(state, draw, events);
  logLine(state, `Turn ${state.turn}: draw ${draw}, ${p.energy} Energy.`);
}

export function endPlayerTurn(state) {
  if (state.over) return { ok: false, reason: 'The battle is over.', events: [] };
  const events = [];
  state.discardPile.push(...state.hand);
  state.hand = [];
  // Weak has done its work on the player's attacks this turn, and enemy
  // Vulnerable on the damage they just took; both count down now. The
  // player's Vulnerable counts down after the enemies have acted on it.
  if (state.player.weak > 0) state.player.weak -= 1;
  for (const e of state.enemies) if (e.vulnerable > 0) e.vulnerable -= 1;

  for (const enemy of state.enemies) {
    if (state.over) break;
    if (enemy.hp <= 0) continue;
    // Enemy turn start: poison ticks, block expires.
    if (enemy.poison > 0) {
      hurtEnemy(state, enemy, enemy.poison, events, 'poison');
      enemy.poison -= 1;
      if (checkBattleEnd(state, events)) break;
      if (enemy.hp <= 0) { chooseIntent(state, enemy); continue; }
    }
    enemy.block = 0;
    performMove(state, enemy, events);
    if (checkBattleEnd(state, events)) break;
    if (enemy.weak > 0) enemy.weak -= 1;
    chooseIntent(state, enemy);
  }
  if (state.player.vulnerable > 0) state.player.vulnerable -= 1;
  if (!state.over) startPlayerTurn(state, events);
  return { ok: true, events };
}

function performMove(state, enemy, events) {
  const move = enemy.intent;
  if (!move) return;
  logLine(state, `${enemy.name} uses ${move.name}.`);
  events.push({ type: 'enemyMove', enemy: state.enemies.indexOf(enemy), name: move.name });
  if (move.charge) {
    enemy.forcedNext = move.next;
    events.push({ type: 'buff', who: 'enemy', enemy: state.enemies.indexOf(enemy), label: 'Charging!' });
    return;
  }
  if (move.block) {
    enemy.block += move.block;
    events.push({ type: 'block', who: 'enemy', enemy: state.enemies.indexOf(enemy), amount: move.block });
  }
  if (move.strength) {
    enemy.strength += move.strength;
    events.push({ type: 'buff', who: 'enemy', enemy: state.enemies.indexOf(enemy), label: `+${move.strength} Strength` });
  }
  if (move.thorns) enemy.thorns += move.thorns;
  if (move.heal && !move.dmg) healEnemy(state, enemy, move.heal, events);
  if (move.summon && livingEnemies(state).length < 3) {
    const minion = spawnEnemy(move.summon);
    state.enemies.push(minion);
    chooseIntent(state, minion);
    events.push({ type: 'summon', enemy: state.enemies.length - 1, name: minion.name });
    logLine(state, `${enemy.name} summons a ${minion.name}!`);
  }
  if (move.dmg) {
    const hits = move.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (enemy.hp <= 0) break;
      if (state.player.hp <= 0) break;
      const dmg = attackDamage(move.dmg, enemy, state.player);
      hurtPlayer(state, dmg, events, 'attack');
      if (enemy.thorns >= 0 && state.player.thorns > 0 && enemy.hp > 0) {
        hurtEnemy(state, enemy, state.player.thorns, events, 'thorns');
      }
      if (checkBattleEnd(state, events)) return;
    }
    if (move.heal && enemy.hp > 0) healEnemy(state, enemy, move.heal, events);
  }
  const p = state.player;
  if (move.weak) { p.weak += move.weak; events.push({ type: 'debuff', who: 'player', label: `${move.weak} Weak` }); }
  if (move.vulnerable) { p.vulnerable += move.vulnerable; events.push({ type: 'debuff', who: 'player', label: `${move.vulnerable} Vulnerable` }); }
  if (move.poison) { p.poison += move.poison; events.push({ type: 'debuff', who: 'player', label: `${move.poison} Poison` }); }
}

// ---- Playing cards ------------------------------------------------------
export function canPlay(state, handIndex) {
  if (state.over) return { ok: false, reason: 'The battle is over.' };
  const instance = state.hand[handIndex];
  if (!instance) return { ok: false, reason: 'No such card.' };
  const def = cardDef(instance);
  if (def.cost > state.player.energy) {
    return { ok: false, reason: `Not enough Energy: ${def.name} costs ${def.cost}, you have ${state.player.energy}.` };
  }
  return { ok: true, def };
}

export function playCard(state, handIndex, targetIndex = -1) {
  const check = canPlay(state, handIndex);
  if (!check.ok) return { ok: false, reason: check.reason, events: [] };
  const def = check.def;
  let target = null;
  if (def.target === 'enemy') {
    target = state.enemies[targetIndex];
    if (!target || target.hp <= 0) {
      target = livingEnemies(state)[0] || null;
      if (!target) return { ok: false, reason: 'No living enemy to target.', events: [] };
      targetIndex = state.enemies.indexOf(target);
    }
  }
  const events = [];
  const [instance] = state.hand.splice(handIndex, 1);
  state.player.energy -= def.cost;
  state.stats.cardsPlayed += 1;
  events.push({ type: 'playCard', name: def.name, cardType: def.type });
  logLine(state, `You play ${def.name}.`);

  for (const op of def.ops) {
    if (state.over) break;
    applyOp(state, op, target, events);
  }

  if (def.type === 'power' || def.exhaust) state.exhaustPile.push(instance);
  else state.discardPile.push(instance);
  checkBattleEnd(state, events);
  return { ok: true, events };
}

function applyOp(state, op, target, events) {
  const p = state.player;
  switch (op.op) {
    case 'damage': {
      const hits = op.hits || 1;
      for (let h = 0; h < hits && target && target.hp > 0; h++) {
        strikeEnemy(state, target, op.n, events);
      }
      break;
    }
    case 'damageAll':
      for (const e of livingEnemies(state)) strikeEnemy(state, e, op.n, events);
      break;
    case 'damagePerBlock':
      if (target) strikeEnemy(state, target, p.block, events, true);
      break;
    case 'damagePerPoison':
      if (target) strikeEnemy(state, target, target.poison * op.n, events, true);
      break;
    case 'doublePoison':
      if (target) {
        target.poison *= 2;
        events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(target), label: `Poison ${target.poison}` });
      }
      break;
    case 'block': {
      const amount = op.n + p.dexterity;
      p.block += amount;
      events.push({ type: 'block', who: 'player', amount });
      break;
    }
    case 'draw': drawCards(state, op.n, events); break;
    case 'energy':
      p.energy += op.n;
      events.push({ type: 'buff', who: 'player', label: `+${op.n} Energy` });
      break;
    case 'heal': healPlayer(state, op.n, events); break;
    case 'selfDamage': hurtPlayer(state, op.n, events, 'self'); break;
    case 'vulnerable':
      if (target) { target.vulnerable += op.n; events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(target), label: `${op.n} Vulnerable` }); }
      break;
    case 'weak':
      if (target) { target.weak += op.n; events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(target), label: `${op.n} Weak` }); }
      break;
    case 'weakAll':
      for (const e of livingEnemies(state)) {
        e.weak += op.n;
        events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(e), label: `${op.n} Weak` });
      }
      break;
    case 'poison':
      if (target) { target.poison += op.n; events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(target), label: `${op.n} Poison` }); }
      break;
    case 'strength':
      p.strength += op.n;
      events.push({ type: 'buff', who: 'player', label: `+${op.n} Strength` });
      break;
    case 'dexterity':
      p.dexterity += op.n;
      events.push({ type: 'buff', who: 'player', label: `+${op.n} Dexterity` });
      break;
    case 'thorns':
      p.thorns += op.n;
      events.push({ type: 'buff', who: 'player', label: `+${op.n} Thorns` });
      break;
    case 'power':
      p.powers.push({ id: op.id });
      events.push({ type: 'power', id: op.id });
      break;
    default: break;
  }
}

// One attack hit from the player: Strength, Weak, Vulnerable, Block,
// Thorns and the Venom Glands power all resolve here.
function strikeEnemy(state, enemy, base, events, raw = false) {
  const dmg = raw ? Math.max(0, base) : attackDamage(base, state.player, enemy);
  hurtEnemy(state, enemy, dmg, events, 'attack');
  if (state.player.powers.some((pw) => pw.id === 'venomGlands') && enemy.hp > 0) {
    enemy.poison += 1;
    events.push({ type: 'debuff', who: 'enemy', enemy: state.enemies.indexOf(enemy), label: '1 Poison' });
  }
  if (enemy.thorns > 0 && state.player.hp > 0) {
    hurtPlayer(state, enemy.thorns, events, 'thorns');
  }
  checkBattleEnd(state, events);
}

// Damage to an enemy after Block. Attack damage is reduced by Block;
// poison and thorns ignore it.
export function hurtEnemy(state, enemy, amount, events, kind) {
  let remaining = amount;
  let blocked = 0;
  if (kind === 'attack' && enemy.block > 0) {
    blocked = Math.min(enemy.block, remaining);
    enemy.block -= blocked;
    remaining -= blocked;
  }
  enemy.hp = Math.max(0, enemy.hp - remaining);
  if (kind === 'attack') state.stats.damageDealt += remaining;
  events.push({
    type: 'damage', who: 'enemy', enemy: state.enemies.indexOf(enemy),
    amount: remaining, blocked, kind,
  });
  if (enemy.hp <= 0 && !enemy.countedDead) {
    enemy.countedDead = true;
    state.stats.kills += 1;
    events.push({ type: 'death', enemy: state.enemies.indexOf(enemy), name: enemy.name });
    logLine(state, `${enemy.name} is destroyed.`);
  }
  // The Hollow King enrages once, below half health.
  if (enemy.id === 'hollowKing' && !enemy.enraged && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.enraged = true;
    enemy.strength += 3;
    events.push({ type: 'buff', who: 'enemy', enemy: state.enemies.indexOf(enemy), label: 'ENRAGED +3 Strength' });
    logLine(state, 'The Hollow King enrages!');
  }
}

export function hurtPlayer(state, amount, events, kind) {
  const p = state.player;
  let remaining = amount;
  let blocked = 0;
  if (kind === 'attack' && p.block > 0) {
    blocked = Math.min(p.block, remaining);
    p.block -= blocked;
    remaining -= blocked;
  }
  p.hp -= remaining;
  state.stats.damageTaken += remaining;
  events.push({ type: 'damage', who: 'player', amount: remaining, blocked, kind });
  if (p.hp <= 0 && state.relics.includes('phoenixFeather') && !state.phoenixUsed) {
    state.phoenixUsed = true;
    p.hp = 12;
    events.push({ type: 'phoenix' });
    logLine(state, 'The Phoenix Feather burns: you survive with 12 HP!');
  }
  if (p.hp < 0) p.hp = 0;
}

function healPlayer(state, amount, events) {
  const p = state.player;
  const healed = Math.min(amount, p.maxHp - p.hp);
  p.hp += healed;
  events.push({ type: 'heal', who: 'player', amount: healed });
}

function healEnemy(state, enemy, amount, events) {
  const healed = Math.min(amount, enemy.maxHp - enemy.hp);
  enemy.hp += healed;
  events.push({ type: 'heal', who: 'enemy', enemy: state.enemies.indexOf(enemy), amount: healed });
}

export function checkBattleEnd(state, events) {
  if (state.over) return true;
  if (state.player.hp <= 0) {
    state.over = true;
    state.won = false;
    events.push({ type: 'defeat' });
    logLine(state, 'The lantern goes out.');
    return true;
  }
  if (livingEnemies(state).length === 0) {
    state.over = true;
    state.won = true;
    events.push({ type: 'victory' });
    logLine(state, 'Victory! The way down is clear.');
    return true;
  }
  return false;
}

function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

// The whole deck in the battle, wherever each card currently sits.
export function allBattleCards(state) {
  return [...state.drawPile, ...state.hand, ...state.discardPile, ...state.exhaustPile];
}
