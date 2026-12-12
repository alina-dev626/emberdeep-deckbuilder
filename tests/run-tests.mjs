// Emberdeep engine tests: drive the same combat/run functions the UI
// uses, assert the numbers a player would see, walk the boundary cases,
// then let a heuristic AI play whole runs to check the game is winnable,
// losable, and that every screen's rules text matches behaviour.
// Run: node tests/run-tests.mjs

import { makeRng } from '../game/src/rng.js';
import { CARDS, STARTER_DECK, cardDef, cardText } from '../game/src/cards.js';
import { ENEMIES } from '../game/src/enemies.js';
import {
  createBattle, playCard, endPlayerTurn, canPlay, intentPreview,
  attackDamage, livingEnemies, makeInstance, allBattleCards,
} from '../game/src/combat.js';
import {
  createRun, reachableNodes, enterNode, rollEncounter, rollCardReward,
  rollRelic, gainRelic, battleGold, rollShop, addCardToDeck, runScore,
  TOTAL_FLOORS,
} from '../game/src/run.js';

let passed = 0;
let failed = 0;
function check(name, condition, detail = '') {
  if (condition) { passed++; }
  else { failed++; console.log(`FAIL: ${name} ${detail}`); }
}
function eq(name, actual, expected) {
  check(name, actual === expected, `(got ${actual}, want ${expected})`);
}

function battleWith({ deckIds, enemyIds, hp = 80, seed = 'test', relics = [] }) {
  return createBattle({
    hp, maxHp: 80, deck: deckIds.map((id) => makeInstance(id)),
    enemyIds, rng: makeRng(seed), relics, floor: 1,
  });
}
function setHand(state, ids) {
  state.hand = ids.map((id) => makeInstance(id));
}

// ---- Card library sanity -------------------------------------------------
check('at least 30 draftable cards', Object.values(CARDS).filter((c) => c.rarity !== 'starter').length >= 30);
for (const card of Object.values(CARDS)) {
  const text = cardText(makeInstance(card.id));
  check(`${card.id} has rules text`, text.length > 3);
  const upText = cardText(makeInstance(card.id, true));
  check(`${card.id} upgraded text renders`, upText.length > 3);
  check(`${card.id} cost sane`, card.cost >= 0 && card.cost <= 3);
}
eq('starter deck has 10 cards', STARTER_DECK.length, 10);

// ---- Basic battle flow ---------------------------------------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['ashMoth'] });
  eq('turn 1 at battle start', s.turn, 1);
  eq('draw 5 on turn 1', s.hand.length, 5);
  eq('3 energy on turn 1', s.player.energy, 3);
  eq('draw pile holds the rest', s.drawPile.length, 5);
  check('enemy shows an intent', !!s.enemies[0].intent);
  const preview = intentPreview(s, s.enemies[0]);
  check('intent preview has a label', preview.label.length > 0);
}

// ---- Playing cards: damage, block, energy --------------------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['hollowBeetle'] });
  setHand(s, ['emberStrike', 'guard', 'heavyMaul']);
  s.player.energy = 3;
  const hpBefore = s.enemies[0].hp;
  let r = playCard(s, 0, 0);
  check('ember strike plays', r.ok);
  eq('ember strike deals 6', s.enemies[0].hp, hpBefore - 6);
  eq('energy spent', s.player.energy, 2);
  eq('played card discarded', s.discardPile.length, 1);
  r = playCard(s, 0, -1); // guard now at index 0
  check('guard plays', r.ok);
  eq('guard grants 5 block', s.player.block, 5);
  eq('energy after guard', s.player.energy, 1);
  // Energy boundary: Heavy Maul costs 2, only 1 left.
  const handBefore = s.hand.length;
  r = playCard(s, 0, 0);
  check('unaffordable card refused', !r.ok);
  check('refusal explains energy', /Not enough Energy/.test(r.reason));
  eq('hand unchanged after refusal', s.hand.length, handBefore);
  eq('energy unchanged after refusal', s.player.energy, 1);
  check('canPlay agrees', !canPlay(s, 0).ok);
}

// ---- Block absorbs, expires; intent matches the actual hit ---------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['rustKnight'] });
  const enemy = s.enemies[0];
  enemy.intent = ENEMIES.rustKnight.moves.find((m) => m.name === 'Rusty Slash');
  const preview = intentPreview(s, enemy);
  eq('intent previews 10 damage', preview.perHit, 10);
  setHand(s, ['brace']);
  s.player.energy = 3;
  playCard(s, 0, -1);
  eq('brace grants 8 block', s.player.block, 8);
  const hpBefore = s.player.hp;
  endPlayerTurn(s);
  eq('block absorbed 8 of 10', s.player.hp, hpBefore - 2);
  eq('block expired at next turn start', s.player.block, 0);
  eq('hand discarded then redrawn to 5', s.hand.length, 5);
  eq('energy refilled', s.player.energy, 3);
  eq('turn advanced', s.turn, 2);
}

// ---- Vulnerable / Weak / Strength math -----------------------------------
{
  eq('vulnerable adds 50%', attackDamage(10, { strength: 0, weak: 0 }, { vulnerable: 1 }), 15);
  eq('weak cuts 25%', attackDamage(10, { strength: 0, weak: 1 }, { vulnerable: 0 }), 7);
  eq('strength adds per hit', attackDamage(4, { strength: 3, weak: 0 }, { vulnerable: 0 }), 7);
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['hollowBeetle'] });
  setHand(s, ['lanternFlare', 'emberStrike']);
  s.player.energy = 3;
  const hp0 = s.enemies[0].hp;
  playCard(s, 0, 0); // 4 dmg + 1 vulnerable
  eq('flare damage', s.enemies[0].hp, hp0 - 4);
  eq('vulnerable applied', s.enemies[0].vulnerable, 1);
  playCard(s, 0, 0); // strike 6 -> 9 through vulnerable
  eq('strike through vulnerable deals 9', s.enemies[0].hp, hp0 - 13);
}

// ---- Poison ticks ignoring block; catalyst doubles -----------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['hollowBeetle'] });
  const enemy = s.enemies[0];
  enemy.block = 20;
  enemy.poison = 3;
  enemy.intent = ENEMIES.hollowBeetle.moves.find((m) => m.name === 'Shell Up');
  const hp0 = enemy.hp;
  endPlayerTurn(s);
  eq('poison ignores block', enemy.hp, hp0 - 3);
  eq('poison counts down', enemy.poison, 2);

  const s2 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['rustKnight'] });
  s2.enemies[0].poison = 4;
  setHand(s2, ['catalyst']);
  s2.player.energy = 3;
  playCard(s2, 0, 0);
  eq('catalyst doubles poison', s2.enemies[0].poison, 8);
  eq('catalyst exhausts', s2.exhaustPile.length, 1);
}

// ---- Draw pile reshuffle --------------------------------------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['ashMoth'] });
  s.drawPile = [];
  s.discardPile = [makeInstance('guard'), makeInstance('guard'), makeInstance('emberStrike')];
  s.hand = [];
  setHand(s, ['focusBreath']);
  s.player.energy = 3;
  const r = playCard(s, 0, -1);
  check('draw through reshuffle plays', r.ok);
  check('shuffle event fired', r.events.some((e) => e.type === 'shuffle'));
  eq('drew 2 from reshuffled pile', s.hand.length, 2);
  eq('one card left in draw pile', s.drawPile.length, 1);
  eq('discard empty after shuffle', s.discardPile.length, 0);
  eq('focus breath exhausted, not discarded', s.exhaustPile.length, 1);
}

// ---- Powers, thorns, aegis slam, multi-hit --------------------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['cinderImp'] });
  setHand(s, ['emberHeart', 'twinFangs', 'thornCoat']);
  s.player.energy = 3;
  playCard(s, 0, -1);
  eq('ember heart grants 2 strength', s.player.strength, 2);
  eq('power card leaves the deck cycle', s.exhaustPile.length, 1);
  const hp0 = s.enemies[0].hp;
  playCard(s, 0, 0); // twin fangs 4+2 twice
  eq('strength applies to each hit', s.enemies[0].hp, hp0 - 12);

  const s2 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['rustKnight'] });
  s2.player.block = 11;
  setHand(s2, ['aegisSlam']);
  s2.player.energy = 3;
  const hp1 = s2.enemies[0].hp;
  playCard(s2, 0, 0);
  eq('aegis slam deals damage equal to block', s2.enemies[0].hp, hp1 - 11);

  const s3 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['ashMoth'] });
  s3.player.thorns = 3;
  s3.enemies[0].intent = ENEMIES.ashMoth.moves.find((m) => m.name === 'Nibble');
  const ehp = s3.enemies[0].hp;
  endPlayerTurn(s3);
  eq('thorns wounds the attacker', s3.enemies[0].hp, ehp - 3);
}

// ---- Enemy behaviours: summon, charge, enrage, ritual ---------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['paleMatriarch'] });
  s.enemies[0].intent = ENEMIES.paleMatriarch.moves.find((m) => m.name === 'Summon Brood');
  endPlayerTurn(s);
  eq('matriarch summons a moth', s.enemies.length, 2);
  check('summoned enemy has an intent', !!s.enemies[1].intent);

  const boss = battleWith({ deckIds: STARTER_DECK, enemyIds: ['hollowKing'] });
  const king = boss.enemies[0];
  king.intent = ENEMIES.hollowKing.moves.find((m) => m.name === 'Raise the Axe');
  const preview = intentPreview(boss, king);
  check('charge intent is telegraphed', /Charging/.test(preview.label));
  endPlayerTurn(boss);
  eq('execution follows the charge', king.intent.name, 'Execution');
  const execPreview = intentPreview(boss, king);
  eq('execution previews 23', execPreview.perHit, 23);
  const hp0 = boss.player.hp;
  boss.player.block = 0;
  endPlayerTurn(boss);
  eq('execution lands for the previewed 23', boss.player.hp, hp0 - 23);

  const boss2 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['hollowKing'] });
  setHand(boss2, ['heavyMaul']);
  boss2.player.energy = 3;
  boss2.enemies[0].hp = 72; // just above half of 138
  playCard(boss2, 0, 0);
  check('king enrages below half', boss2.enemies[0].enraged);
  eq('enrage grants 3 strength', boss2.enemies[0].strength, 3);

  const cult = battleWith({ deckIds: STARTER_DECK, enemyIds: ['thornCultist'] });
  eq('cultist opens with the ritual', cult.enemies[0].intent.name, 'Dark Ritual');
  endPlayerTurn(cult);
  eq('ritual grants 3 strength', cult.enemies[0].strength, 3);
  check('ritual never repeats', cult.enemies[0].intent.name !== 'Dark Ritual');
}

// ---- Death, victory, phoenix feather --------------------------------------
{
  const s = battleWith({ deckIds: STARTER_DECK, enemyIds: ['rustKnight'], hp: 5 });
  s.enemies[0].intent = ENEMIES.rustKnight.moves.find((m) => m.name === 'Overhead Chop');
  endPlayerTurn(s);
  check('lethal hit ends the battle', s.over && !s.won);
  eq('hp floors at 0', s.player.hp, 0);
  check('no plays after death', !playCard(s, 0, 0).ok);

  const s2 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['ashMoth'] });
  s2.enemies[0].hp = 5;
  setHand(s2, ['emberStrike']);
  s2.player.energy = 3;
  playCard(s2, 0, 0);
  check('killing the last enemy wins', s2.over && s2.won);
  eq('kill counted', s2.stats.kills, 1);

  const s3 = battleWith({ deckIds: STARTER_DECK, enemyIds: ['rustKnight'], hp: 5, relics: ['phoenixFeather'] });
  s3.enemies[0].intent = ENEMIES.rustKnight.moves.find((m) => m.name === 'Overhead Chop');
  endPlayerTurn(s3);
  check('phoenix feather prevents death', !s3.over);
  eq('survives with 12 hp', s3.player.hp, 12);
  check('feather marked used', s3.phoenixUsed);
}

// ---- Relic battle-start hooks ---------------------------------------------
{
  const s = battleWith({
    deckIds: STARTER_DECK, enemyIds: ['ashMoth', 'cinderImp'],
    relics: ['emberIdol', 'ironLantern', 'travelerBoots', 'thornCharm', 'glassEye', 'venomSac', 'secondSkin'],
  });
  eq('ember idol strength', s.player.strength, 1);
  eq('iron lantern energy', s.player.energy, 4);
  eq('traveler boots draw', s.hand.length, 6);
  eq('thorn charm thorns', s.player.thorns, 2);
  eq('second skin block', s.player.block, 6);
  check('glass eye vulnerable on all', s.enemies.every((e) => e.vulnerable === 1));
  check('venom sac poison on all', s.enemies.every((e) => e.poison === 2));
}

// ---- Map structure ---------------------------------------------------------
for (let i = 0; i < 40; i++) {
  const run = createRun(makeRng(`map-${i}`), `map-${i}`);
  eq('map has 9 floors', run.map.length, TOTAL_FLOORS);
  eq('boss alone on floor 9', run.map[8].length, 1);
  eq('floor 9 is the boss', run.map[8][0].kind, 'boss');
  check('floor 1 is all battles', run.map[0].every((n) => n.kind === 'battle'));
  // Every node reachable from some floor-1 node, every path ends at boss.
  const seen = new Set(run.map[0].map((n) => `1-${n.index}`));
  for (let f = 1; f < TOTAL_FLOORS; f++) {
    for (const node of run.map[f - 1]) {
      if (!seen.has(`${f}-${node.index}`)) continue;
      for (const next of node.next) seen.add(`${f + 1}-${next}`);
    }
  }
  check('boss reachable', seen.has('9-0'));
  const totalNodes = run.map.flat().length;
  eq('every node reachable', seen.size, totalNodes);
  check('no elite before floor 3',
    run.map.slice(0, 2).flat().every((n) => n.kind !== 'elite'));
}

// ---- Rewards / shop / relics ----------------------------------------------
{
  const run = createRun(makeRng('rewards'), 'rewards');
  run.deck = STARTER_DECK.map((id) => makeInstance(id));
  const picks = rollCardReward(run);
  eq('card reward offers 3', picks.length, 3);
  eq('reward picks are distinct', new Set(picks).size, 3);
  check('reward picks are draftable', picks.every((id) => CARDS[id].rarity !== 'starter'));
  gainRelic(run, 'luckyDie');
  eq('lucky die offers 4', rollCardReward(run).length, 4);
  const relicId = rollRelic(run);
  check('relic roll gives unowned relic', relicId && !run.relics.includes(relicId));
  const hpBefore = run.hp;
  gainRelic(run, 'stoneHeart');
  eq('stone heart raises max hp', run.maxHp, 92);
  eq('stone heart heals', run.hp, hpBefore + 12);
  const shop = rollShop(run);
  eq('shop stocks 4 cards', shop.cards.length, 4);
  check('shop prices positive', shop.cards.every((c) => c.price > 0));
  check('battle gold in range', battleGold(run, 'battle') >= 12);
  check('elite gold in range', battleGold(run, 'elite') >= 30);
  const before = run.deck.length;
  addCardToDeck(run, 'cleave');
  eq('drafting grows the deck', run.deck.length, before + 1);
  check('score is positive', runScore(run) > 0);
}

// ---- Full-run simulation with a heuristic player ---------------------------
// Plays whole runs through the real map/reward/rest/shop flow, the way a
// decent player would: block big intents, focus fire, draft strong cards,
// rest when hurt, buy when rich. Proves the game can be won and lost.
function incomingDamage(state) {
  let total = 0;
  for (const e of livingEnemies(state)) {
    const p = intentPreview(state, e);
    if (p.perHit) total += p.perHit * (p.hits || 1);
  }
  return total;
}

function aiPlayBattle(state) {
  let guard = 0;
  while (!state.over && guard++ < 200) {
    // Play cards until none are playable / worthwhile.
    let played = true;
    let inner = 0;
    while (played && !state.over && inner++ < 30) {
      played = false;
      const incoming = incomingDamage(state);
      const needBlock = incoming - state.player.block;
      // Score every playable card in hand.
      let best = null;
      state.hand.forEach((instance, index) => {
        const checkResult = canPlay(state, index);
        if (!checkResult.ok) return;
        const def = checkResult.def;
        let score = 0;
        for (const op of def.ops) {
          if (op.op === 'damage') score += op.n * (op.hits || 1) * 1.15;
          if (op.op === 'damageAll') score += op.n * livingEnemies(state).length * 1.15;
          if (op.op === 'damagePerBlock') score += state.player.block * 1.15;
          if (op.op === 'damagePerPoison') score += 6;
          if (op.op === 'block') score += Math.min(op.n + state.player.dexterity, Math.max(needBlock, 0)) * 1.25 + 1;
          if (op.op === 'draw') score += op.n * 3.2;
          if (op.op === 'energy') score += op.n * 4;
          if (op.op === 'heal') score += Math.min(op.n, state.player.maxHp - state.player.hp) * 0.9;
          if (op.op === 'poison') score += op.n * 1.6;
          if (op.op === 'vulnerable') score += op.n * 3;
          if (op.op === 'weak') score += op.n * 3.4;
          if (op.op === 'weakAll') score += op.n * 3.4 * livingEnemies(state).length;
          if (op.op === 'strength' || op.op === 'dexterity' || op.op === 'thorns') score += op.n * 3.4;
          if (op.op === 'power') score += 7;
          if (op.op === 'doublePoison') score += 5;
          if (op.op === 'selfDamage') score -= op.n * 1.2;
        }
        score -= def.cost * 2.2;
        if (def.type === 'power' && state.turn > 6) score -= 6;
        if (!best || score > best.score) best = { index, def, score };
      });
      if (best && best.score > 0.5) {
        let target = -1;
        if (best.def.target === 'enemy') {
          // Focus the weakest enemy, unless another is about to hit hard.
          const living = livingEnemies(state);
          const focus = living.reduce((a, b) => (a.hp <= b.hp ? a : b));
          target = state.enemies.indexOf(focus);
        }
        const result = playCard(state, best.index, target);
        if (result.ok) played = true;
      }
    }
    if (!state.over) endPlayerTurn(state);
  }
  return state;
}

function draftScore(cardId) {
  const def = CARDS[cardId];
  let score = { common: 10, uncommon: 16, rare: 24 }[def.rarity] || 0;
  for (const op of def.ops) {
    if (op.op === 'damage') score += op.n * (op.hits || 1);
    if (op.op === 'damageAll') score += op.n * 1.7;
    if (op.op === 'block') score += op.n * 0.9;
    if (op.op === 'draw' || op.op === 'energy') score += op.n * 4;
    if (op.op === 'poison' || op.op === 'vulnerable' || op.op === 'weak') score += op.n * 2;
    if (op.op === 'power') score += 8;
    if (op.op === 'heal') score += op.n * 0.7;
  }
  return score - def.cost * 3;
}

function simulateRun(seed) {
  const rng = makeRng(seed);
  const run = createRun(rng, seed);
  run.deck = STARTER_DECK.map((id) => makeInstance(id));
  let steps = 0;
  while (!run.over && steps++ < 60) {
    const options = reachableNodes(run);
    if (!options.length) break;
    const hpFrac = run.hp / run.maxHp;
    const choose = options.slice().sort((a, b) => {
      const value = (node) => {
        switch (node.kind) {
          case 'boss': return 100;
          case 'rest': return hpFrac < 0.55 ? 90 : 30;
          case 'elite': return hpFrac > 0.62 && run.floor >= 3 ? 70 : 5;
          case 'treasure': return 65;
          case 'shop': return run.gold >= 80 ? 60 : 25;
          default: return 50;
        }
      };
      return value(b) - value(a);
    })[0];
    enterNode(run, choose);
    if (choose.kind === 'battle' || choose.kind === 'elite' || choose.kind === 'boss') {
      const state = createBattle({
        hp: run.hp, maxHp: run.maxHp, deck: run.deck,
        enemyIds: rollEncounter(run, choose.kind), rng: run.rng,
        relics: run.relics, floor: run.floor,
      });
      aiPlayBattle(state);
      run.hp = Math.max(0, state.player.hp);
      run.stats.damageDealt += state.stats.damageDealt;
      run.stats.turns += state.turn;
      if (state.phoenixUsed) run.relics = run.relics.filter((id) => id !== 'phoenixFeather');
      if (!state.won) { run.over = true; run.won = false; break; }
      run.stats.battlesWon += 1;
      if (choose.kind === 'elite') run.stats.elitesSlain += 1;
      if (choose.kind === 'boss') { run.over = true; run.won = true; break; }
      if (run.relics.includes('bloodVial')) run.hp = Math.min(run.maxHp, run.hp + 3);
      const gold = battleGold(run, choose.kind);
      run.gold += gold;
      run.stats.goldEarned += gold;
      if (choose.kind === 'elite') {
        const relicId = rollRelic(run);
        if (relicId) gainRelic(run, relicId);
      }
      const picks = rollCardReward(run, { elite: choose.kind === 'elite' });
      const bestPick = picks.slice().sort((a, b) => draftScore(b) - draftScore(a))[0];
      if (bestPick && draftScore(bestPick) > 12) addCardToDeck(run, bestPick);
    } else if (choose.kind === 'rest') {
      if (run.hp / run.maxHp < 0.62) {
        run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
      } else {
        const upgradeable = run.deck.filter((c) => !c.up)
          .sort((a, b) => draftScore(b.id) - draftScore(a.id))[0];
        if (upgradeable) upgradeable.up = true;
        else run.hp = Math.min(run.maxHp, run.hp + Math.floor(run.maxHp * 0.3));
      }
    } else if (choose.kind === 'shop') {
      const shop = rollShop(run);
      const affordable = shop.cards.filter((c) => c.price <= run.gold)
        .sort((a, b) => draftScore(b.cardId) - draftScore(a.cardId))[0];
      if (affordable && draftScore(affordable.cardId) > 16) {
        run.gold -= affordable.price;
        addCardToDeck(run, affordable.cardId);
      }
      if (shop.relic && shop.relic.price <= run.gold) {
        run.gold -= shop.relic.price;
        gainRelic(run, shop.relic.relicId);
      }
      if (run.hp / run.maxHp < 0.5 && shop.heal.price <= run.gold) {
        run.gold -= shop.heal.price;
        run.hp = Math.min(run.maxHp, run.hp + shop.heal.amount);
      }
    } else if (choose.kind === 'treasure') {
      const relicId = rollRelic(run);
      if (relicId) gainRelic(run, relicId);
      run.gold += run.rng.int(25, 45);
    }
  }
  return run;
}

{
  const results = [];
  for (let i = 0; i < 120; i++) results.push(simulateRun(`sim-${i}`));
  const wins = results.filter((r) => r.won).length;
  const reachedBoss = results.filter((r) => r.floor >= TOTAL_FLOORS).length;
  const avgFloor = results.reduce((a, r) => a + r.floor, 0) / results.length;
  const avgDeck = results.reduce((a, r) => a + r.deck.length, 0) / results.length;
  console.log(`simulation: ${wins}/120 runs won, ${reachedBoss} reached the boss, `
    + `avg floor ${avgFloor.toFixed(1)}, avg deck ${avgDeck.toFixed(1)} cards`);
  check('game is winnable by a decent player', wins >= 8, `(wins=${wins})`);
  check('game is losable (not a formality)', wins <= 100, `(wins=${wins})`);
  check('most runs progress deep', avgFloor >= 5.5, `(avgFloor=${avgFloor})`);
  check('decks grow through drafting', avgDeck >= 14, `(avgDeck=${avgDeck})`);
  check('every simulated run terminates', results.every((r) => r.over));
}

// Restart cleanliness: a fresh run has pristine state.
{
  const run = createRun(makeRng('fresh'), 'fresh');
  run.deck = STARTER_DECK.map((id) => makeInstance(id));
  eq('fresh run hp', run.hp, 80);
  eq('fresh run gold', run.gold, 60);
  eq('fresh run relics', run.relics.length, 0);
  eq('fresh run floor', run.floor, 0);
  check('fresh run not over', !run.over && !run.won);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
