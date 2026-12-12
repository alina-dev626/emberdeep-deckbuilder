// Emberdeep — a roguelike deckbuilder about carrying the last lantern
// down to the Hollow King. This controller owns the screens (title, map,
// battle, reward, rest, shop, treasure, endings) and wires player input
// to the combat engine and run structure. Played with mouse or keyboard:
// click a card (then an enemy, if it needs a target), or press 1-9 to
// play a card and E to end the turn.

import { makeRng } from './rng.js';
import { CARDS, STARTER_DECK, cardDef } from './cards.js';
import { RELICS } from './relics.js';
import {
  createBattle, playCard, endPlayerTurn, canPlay, livingEnemies, makeInstance,
} from './combat.js';
import {
  TOTAL_FLOORS, NODE_KINDS, createRun, reachableNodes, enterNode,
  rollEncounter, rollCardReward, rollRelic, gainRelic, battleGold,
  rollShop, addCardToDeck, runScore,
} from './run.js';
import { enemyArt, heroArt, lanternMark } from './art.js';
import {
  el, escapeHtml, cardElement, statusChips, hpBar, intentBadge,
  relicRow, relicCard, floatText,
} from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const stage = document.getElementById('stage');
const topbar = document.getElementById('topbar');
const toast = document.getElementById('toast');

const G = {
  run: null,
  battle: null,
  battleKind: 'battle',
  screen: 'title',
  selectedCard: -1, // hand index awaiting a target
  reward: null,
  shop: null,
  treasure: null,
  lastLog: '',
};

let toastTimer = null;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

// ---- Top bar ------------------------------------------------------------
function renderTopbar() {
  const run = G.run;
  topbar.innerHTML = '';
  const brand = el('div', 'brand', `${lanternMark(26)}<span class="brand-name">EMBERDEEP</span>`);
  topbar.appendChild(brand);
  if (run) {
    const hp = G.battle && !G.battle.over ? G.battle.player.hp : run.hp;
    topbar.appendChild(el('span', 'top-stat', `❤️ ${hp}<small>/${run.maxHp}</small>`));
    topbar.appendChild(el('span', 'top-stat', `◍ ${run.gold} <small>gold</small>`));
    topbar.appendChild(el('span', 'top-stat',
      run.floor > 0 ? `Floor ${run.floor}<small>/${TOTAL_FLOORS}</small>` : 'The descent awaits'));
    const relics = el('span', 'relics', relicRow(run.relics));
    topbar.appendChild(relics);
  }
  topbar.appendChild(el('span', 'spacer'));
  if (run) {
    const deckBtn = el('button', 'btn btn-small', `Deck (${run.deck.length})`);
    deckBtn.onclick = () => { sfx.click(); showDeckOverlay(run.deck, 'Your Deck'); };
    topbar.appendChild(deckBtn);
  }
  const helpBtn = el('button', 'btn btn-small', 'How to play');
  helpBtn.onclick = () => { sfx.click(); showHelpOverlay(); };
  topbar.appendChild(helpBtn);
  const muteBtn = el('button', 'btn btn-small', isMuted() ? '🔇' : '🔊');
  muteBtn.title = 'Toggle sound';
  muteBtn.onclick = () => { setMuted(!isMuted()); renderTopbar(); };
  topbar.appendChild(muteBtn);
}

// ---- Run lifecycle ------------------------------------------------------
function newRun(seedLabel) {
  const rng = makeRng(seedLabel);
  G.run = createRun(rng, seedLabel);
  for (const id of STARTER_DECK) G.run.deck.push(makeInstance(id));
  G.battle = null;
  G.selectedCard = -1;
  renderTopbar();
  showMap('Choose your first room. Every road ends at the Hollow King on floor 9.');
}

function finishRun(won) {
  const run = G.run;
  run.over = true;
  run.won = won;
  G.screen = 'end';
  renderTopbar();
  if (won) sfx.victory(); else sfx.defeat();
  const s = run.stats;
  const screen = el('div', 'screen');
  screen.innerHTML = `
    <div class="title-hero">${heroArt()}</div>
    <h1>${won ? 'THE LANTERN IS LIT' : 'THE LANTERN GOES OUT'}</h1>
    <p class="subtitle">${won
      ? 'The Hollow King kneels, and dawn pours up the stairwell behind you. The deep is dark no longer.'
      : `You fell on floor ${run.floor} of ${TOTAL_FLOORS}. The dark keeps your deck — but the next lantern-bearer will shuffle it again.`}</p>
    <div class="end-stats">
      <div><div class="stat-num">${run.floor}/${TOTAL_FLOORS}</div><div class="stat-label">Floor reached</div></div>
      <div><div class="stat-num">${s.battlesWon}</div><div class="stat-label">Battles won</div></div>
      <div><div class="stat-num">${s.elitesSlain}</div><div class="stat-label">Elites slain</div></div>
      <div><div class="stat-num">${run.deck.length}</div><div class="stat-label">Cards in deck</div></div>
      <div><div class="stat-num">${run.relics.length}</div><div class="stat-label">Relics found</div></div>
      <div><div class="stat-num">${s.damageDealt}</div><div class="stat-label">Damage dealt</div></div>
    </div>
    <div class="score-line">Final score: <span>${runScore(run)}</span></div>`;
  const again = el('button', 'btn btn-primary', 'Light a new lantern — play again');
  again.onclick = () => { sfx.click(); newRun(`run-${Date.now()}`); };
  screen.appendChild(again);
  screen.appendChild(el('p', 'keys', 'Every run shuffles a new map, new enemies and new cards to draft.'));
  stage.replaceChildren(screen);
}

// ---- Title --------------------------------------------------------------
function showTitle() {
  G.screen = 'title';
  renderTopbar();
  const screen = el('div', 'screen');
  screen.innerHTML = `
    <div class="title-hero">${heroArt()}</div>
    <h1>EMBERDEEP</h1>
    <p class="subtitle">A roguelike deckbuilder. Carry the last lantern down nine floors
      of hungry dark, build a deck from the cards you win, and take the Hollow King's crown of ash.</p>
    <div class="howto">
      <div><b>⚔ Fight with cards</b>Each turn: draw 5 cards, gain 3 Energy. Click a card to play it — attacks then ask for a target.</div>
      <div><b>◎ Read the intent</b>The badge over each enemy is exactly what it will do when you end your turn. Block it, weaken it, or kill it first.</div>
      <div><b>✦ Build your deck</b>Win a battle, draft 1 of 3 cards. Elites guard relics; rest sites heal or upgrade; shops sell power.</div>
      <div><b>♚ End the run</b>Choose your road on the map. Floor 9 is the Hollow King. Death ends the run — the next one is different.</div>
    </div>`;
  const start = el('button', 'btn btn-primary', 'Begin the descent');
  start.onclick = () => { sfx.victory(); newRun(`run-${Date.now()}`); };
  screen.appendChild(start);
  screen.appendChild(el('p', 'keys',
    'Mouse: click cards and enemies &nbsp;·&nbsp; Keyboard: <kbd>1</kbd>–<kbd>9</kbd> play a card, <kbd>E</kbd> end turn, <kbd>Esc</kbd> cancel'));
  stage.replaceChildren(screen);
}

// ---- Map ----------------------------------------------------------------
function showMap(message) {
  G.screen = 'map';
  G.battle = null;
  renderTopbar();
  const run = G.run;
  const reachable = new Set(reachableNodes(run).map((n) => `${n.floor}-${n.index}`));
  const screen = el('div', 'screen');
  screen.innerHTML = `<h2>The road down</h2>
    <p class="subtitle">${escapeHtml(message || 'Choose the next room. Glowing rooms are within reach.')}</p>`;
  const wrap = el('div', 'map-wrap');
  wrap.innerHTML = '<svg class="map-lines" aria-hidden="true"></svg>';
  const svg = wrap.querySelector('svg');
  const nodeEls = new Map();
  for (let floor = TOTAL_FLOORS; floor >= 1; floor--) {
    const row = el('div', 'map-row');
    row.style.top = `${((TOTAL_FLOORS - floor) / (TOTAL_FLOORS - 1)) * 82 + 7}%`;
    const tag = el('span', 'floor-tag', `F${floor}`);
    tag.style.top = row.style.top;
    wrap.appendChild(tag);
    for (const node of run.map[floor - 1]) {
      const kind = NODE_KINDS[node.kind];
      const key = `${node.floor}-${node.index}`;
      const btn = el('button', 'map-node'
        + (node.kind === 'boss' ? ' boss-node' : '')
        + (reachable.has(key) ? ' reachable' : '')
        + (run.visited.includes(key) ? ' visited' : '')
        + (run.position && run.position.floor === node.floor && run.position.index === node.index ? ' current' : ''),
        `${kind.icon}<span class="node-label">${kind.label}</span>`);
      btn.title = `${kind.label} — ${kind.blurb}`;
      btn.dataset.key = key;
      if (reachable.has(key)) {
        btn.onclick = () => { sfx.click(); enterRoom(node); };
      }
      nodeEls.set(key, btn);
      row.appendChild(btn);
    }
    wrap.appendChild(row);
  }
  screen.appendChild(wrap);
  stage.replaceChildren(screen);
  // Draw the roads between rooms once layout is known.
  requestAnimationFrame(() => {
    const wrapRect = wrap.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${wrapRect.width} ${wrapRect.height}`);
    let paths = '';
    for (const row of run.map) {
      for (const node of row) {
        const from = nodeEls.get(`${node.floor}-${node.index}`).getBoundingClientRect();
        for (const nextIndex of node.next) {
          const to = nodeEls.get(`${node.floor + 1}-${nextIndex}`).getBoundingClientRect();
          const x1 = from.left + from.width / 2 - wrapRect.left;
          const y1 = from.top + from.height / 2 - wrapRect.top;
          const x2 = to.left + to.width / 2 - wrapRect.left;
          const y2 = to.top + to.height / 2 - wrapRect.top;
          const lit = run.visited.includes(`${node.floor}-${node.index}`)
            && run.visited.includes(`${node.floor + 1}-${nextIndex}`);
          paths += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"
            stroke="${lit ? '#f2762e' : '#33503f'}" stroke-width="${lit ? 3.5 : 2.5}"
            stroke-dasharray="${lit ? '0' : '6 6'}" opacity="${lit ? 0.95 : 0.75}"/>`;
        }
      }
    }
    svg.innerHTML = paths;
  });
}

function enterRoom(node) {
  const run = G.run;
  enterNode(run, node);
  renderTopbar();
  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    startBattle(node.kind);
  } else if (node.kind === 'rest') {
    showRest();
  } else if (node.kind === 'shop') {
    G.shop = rollShop(run);
    showShop();
  } else if (node.kind === 'treasure') {
    G.treasure = { relicId: rollRelic(run), gold: run.rng.int(25, 45) };
    showTreasure();
  }
}

// ---- Battle -------------------------------------------------------------
function startBattle(kind) {
  const run = G.run;
  G.battleKind = kind;
  G.battle = createBattle({
    hp: run.hp, maxHp: run.maxHp, deck: run.deck,
    enemyIds: rollEncounter(run, kind), rng: run.rng,
    relics: run.relics, floor: run.floor,
  });
  G.selectedCard = -1;
  G.lastLog = kind === 'boss'
    ? 'The Hollow King rises. Read his intent — and mind the axe.'
    : kind === 'elite'
      ? 'An elite blocks the way. Slay it and claim its relic.'
      : 'Enemies telegraph their next move above their heads.';
  G.screen = 'battle';
  renderBattle();
}

function renderBattle(events = []) {
  const state = G.battle;
  const run = G.run;
  renderTopbar();
  const root = el('div', 'battle');
  const field = el('div', 'battlefield');

  // Player side.
  const p = state.player;
  const playerSide = el('div', 'player-side');
  const playerBox = el('div', 'combatant');
  playerBox.id = 'player-box';
  playerBox.innerHTML = `
    <div class="art">${heroArt()}</div>
    <div class="combatant-name">Lantern-Bearer</div>
    ${hpBar(p.hp, p.maxHp, 'Your health')}
    <div class="chips">${statusChips(p, { isPlayer: true })}</div>`;
  playerSide.appendChild(playerBox);
  field.appendChild(playerSide);

  // Enemies.
  const enemiesBox = el('div', 'enemies');
  const targeting = G.selectedCard >= 0;
  state.enemies.forEach((enemy, index) => {
    const box = el('div', 'combatant'
      + (enemy.tier === 'boss' ? ' boss' : enemy.tier === 'elite' ? ' elite' : '')
      + (enemy.hp <= 0 ? ' dead' : '')
      + (targeting && enemy.hp > 0 ? ' targetable' : ''));
    box.id = `enemy-box-${index}`;
    box.innerHTML = `
      ${enemy.hp > 0 ? intentBadge(state, enemy) : ''}
      <div class="art">${enemyArt(enemy)}</div>
      <div class="combatant-tier">${enemy.tier === 'boss' ? '♚ Final Boss' : enemy.tier === 'elite' ? '♛ Elite' : `Floor ${state.floor}`}</div>
      <div class="combatant-name">${escapeHtml(enemy.name)}</div>
      ${hpBar(enemy.hp, enemy.maxHp, `${enemy.name} health`)}
      <div class="chips">${statusChips(enemy)}</div>`;
    box.title = enemy.blurb;
    if (targeting && enemy.hp > 0) {
      box.onclick = () => playFromHand(G.selectedCard, index);
    }
    enemiesBox.appendChild(box);
  });
  field.appendChild(enemiesBox);
  root.appendChild(field);

  const last = state.log[state.log.length - 1];
  root.appendChild(el('div', 'battle-log',
    targeting
      ? '<b>Choose a target</b> for your card — or click the card again to cancel.'
      : escapeHtml(G.lastLog || last || '')));

  // Hand zone: energy, piles, hand, end turn.
  const zone = el('div', 'hand-zone');
  zone.appendChild(el('div', 'energy-orb',
    `<span class="energy-num">${p.energy}</span><span class="energy-label">ENERGY</span>`));
  const drawPile = el('button', 'pile',
    `<span class="pile-count">${state.drawPile.length}</span><span class="pile-label">Draw</span>`);
  drawPile.title = 'Cards left in your draw pile';
  drawPile.onclick = () => showDeckOverlay(
    state.drawPile.slice().sort((a, b) => a.id.localeCompare(b.id)),
    'Draw Pile', 'Shown in no particular order — the next draw stays a surprise.');
  zone.appendChild(drawPile);

  const hand = el('div', 'hand');
  const n = state.hand.length;
  state.hand.forEach((instance, index) => {
    const playable = canPlay(state, index).ok;
    const card = cardElement(instance, { playable, selected: index === G.selectedCard });
    const tilt = n > 1 ? (index - (n - 1) / 2) * 2.4 : 0;
    const lift = n > 1 ? Math.abs(index - (n - 1) / 2) * 4 : 0;
    card.style.transform = `rotate(${tilt}deg) translateY(${lift}px)`;
    card.onclick = () => clickHandCard(index);
    hand.appendChild(card);
  });
  zone.appendChild(hand);

  const discardPile = el('button', 'pile',
    `<span class="pile-count">${state.discardPile.length}</span><span class="pile-label">Discard</span>`);
  discardPile.title = 'Cards in your discard pile (reshuffled when the draw pile empties)';
  discardPile.onclick = () => showDeckOverlay(state.discardPile, 'Discard Pile',
    'When the draw pile empties, these are shuffled back in.');
  zone.appendChild(discardPile);

  const endWrap = el('div', 'end-turn');
  const endBtn = el('button', 'btn btn-primary', `End Turn ⏎`);
  endBtn.disabled = state.over;
  endBtn.title = 'Discard your hand; enemies perform their shown intents (E)';
  endBtn.onclick = () => doEndTurn();
  endWrap.appendChild(endBtn);
  zone.appendChild(endWrap);
  root.appendChild(zone);

  stage.replaceChildren(root);
  animateEvents(events);
}

function animateEvents(events) {
  for (const ev of events) {
    const targetBox = ev.who === 'player'
      ? document.getElementById('player-box')
      : ev.enemy !== undefined ? document.getElementById(`enemy-box-${ev.enemy}`) : null;
    if (ev.type === 'damage' && targetBox) {
      if (ev.amount > 0) {
        floatText(targetBox, `-${ev.amount}`, ev.kind === 'poison' ? 'poison' : 'damage');
        targetBox.classList.add('hit');
        if (ev.who === 'player') sfx.hurt(); else sfx.attack();
      } else if (ev.blocked > 0) {
        floatText(targetBox, `Blocked ${ev.blocked}`, 'blocked');
        sfx.block();
      }
    } else if (ev.type === 'heal' && targetBox && ev.amount > 0) {
      floatText(targetBox, `+${ev.amount} ♥`, 'heal');
      sfx.heal();
    } else if ((ev.type === 'buff' || ev.type === 'debuff') && targetBox) {
      floatText(targetBox, ev.label, ev.type);
      if (ev.type === 'buff') sfx.buff(); else sfx.debuff();
    } else if (ev.type === 'block' && targetBox) {
      floatText(targetBox, `⛨ +${ev.amount}`, 'blocked');
      sfx.block();
    } else if (ev.type === 'playCard') {
      sfx.playCard();
    } else if (ev.type === 'phoenix') {
      showToast('The Phoenix Feather burns — you survive with 12 HP!');
      sfx.heal();
    } else if (ev.type === 'shuffle') {
      showToast('Draw pile empty — discard shuffled back in.');
      sfx.draw();
    }
  }
}

function clickHandCard(index) {
  const state = G.battle;
  if (!state || state.over) return;
  if (G.selectedCard === index) {
    G.selectedCard = -1;
    renderBattle();
    return;
  }
  const check = canPlay(state, index);
  if (!check.ok) {
    showToast(check.reason);
    sfx.debuff();
    return;
  }
  if (check.def.target === 'enemy' && livingEnemies(state).length > 1) {
    G.selectedCard = index;
    sfx.click();
    renderBattle();
    return;
  }
  const target = check.def.target === 'enemy'
    ? state.enemies.indexOf(livingEnemies(state)[0]) : -1;
  playFromHand(index, target);
}

function playFromHand(index, targetIndex) {
  const state = G.battle;
  const result = playCard(state, index, targetIndex);
  G.selectedCard = -1;
  if (!result.ok) {
    showToast(result.reason);
    renderBattle();
    return;
  }
  G.lastLog = state.log[state.log.length - 1] || '';
  renderBattle(result.events);
  afterBattleAction();
}

function doEndTurn() {
  const state = G.battle;
  if (!state || state.over) return;
  G.selectedCard = -1;
  sfx.endTurn();
  const result = endPlayerTurn(state);
  G.lastLog = state.log[state.log.length - 1] || '';
  renderBattle(result.events);
  if (!state.over) {
    const banner = el('div', 'turn-banner', `TURN ${state.turn}`);
    stage.appendChild(banner);
    setTimeout(() => banner.remove(), 1000);
  }
  afterBattleAction();
}

function afterBattleAction() {
  const state = G.battle;
  if (!state.over) return;
  const run = G.run;
  run.hp = Math.max(0, state.player.hp);
  run.stats.damageDealt += state.stats.damageDealt;
  run.stats.turns += state.turn;
  if (state.phoenixUsed) {
    run.relics = run.relics.filter((id) => id !== 'phoenixFeather');
  }
  setTimeout(() => {
    if (!state.won) {
      finishRun(false);
      return;
    }
    run.stats.battlesWon += 1;
    if (G.battleKind === 'elite') run.stats.elitesSlain += 1;
    if (G.battleKind === 'boss') {
      finishRun(true);
      return;
    }
    if (run.relics.includes('bloodVial')) {
      run.hp = Math.min(run.maxHp, run.hp + 3);
    }
    const gold = battleGold(run, G.battleKind);
    run.gold += gold;
    run.stats.goldEarned += gold;
    G.reward = {
      gold,
      cards: rollCardReward(run, { elite: G.battleKind === 'elite' }),
      relicId: G.battleKind === 'elite' ? rollRelic(run) : null,
      kind: G.battleKind,
    };
    if (G.reward.relicId) gainRelic(run, G.reward.relicId);
    sfx.gold();
    showReward();
  }, 950);
}

// ---- Reward -------------------------------------------------------------
function showReward() {
  G.screen = 'reward';
  G.battle = null;
  renderTopbar();
  const { gold, cards, relicId, kind } = G.reward;
  const screen = el('div', 'screen');
  screen.innerHTML = `
    <h2>${kind === 'elite' ? '♛ Elite slain!' : 'Victory!'}</h2>
    <div class="reward-banner">◍ +${gold} gold${G.run.relics.includes('bloodVial') ? ' &nbsp;·&nbsp; ♥ Blood Vial heals 3' : ''}</div>
    ${relicId ? '<p class="subtitle">The elite guarded a relic — it is yours:</p>' : ''}
    <p class="subtitle">Draft <b>1 card</b> into your deck (${G.run.deck.length} cards), or skip to keep it lean.</p>`;
  if (relicId) {
    const row = el('div', 'choice-row');
    row.appendChild(relicCard(relicId));
    screen.appendChild(row);
  }
  const row = el('div', 'choice-row');
  for (const cardId of cards) {
    const card = cardElement(makeInstance(cardId));
    card.onclick = () => {
      addCardToDeck(G.run, cardId);
      sfx.gold();
      showMap(`${CARDS[cardId].name} joins your deck. Choose the next room.`);
    };
    row.appendChild(card);
  }
  screen.appendChild(row);
  const skip = el('button', 'btn', 'Skip — take no card');
  skip.onclick = () => { sfx.click(); showMap('You leave the spoils and press on. Choose the next room.'); };
  screen.appendChild(skip);
  stage.replaceChildren(screen);
}

// ---- Rest ---------------------------------------------------------------
function showRest() {
  G.screen = 'rest';
  renderTopbar();
  const run = G.run;
  const healAmount = Math.floor(run.maxHp * 0.3);
  const screen = el('div', 'screen');
  screen.innerHTML = `<h2>🔥 Rest Site</h2>
    <p class="subtitle">A brazier of captured dawnlight. Rest a while — you are at ♥ ${run.hp}/${run.maxHp}.</p>`;
  const options = el('div', 'option-cards');
  const rest = el('div', 'option-card',
    `<div class="option-icon">♥</div><h3>Rest</h3>
     <p>Heal ${healAmount} HP (30% of max). You would rise to ♥ ${Math.min(run.maxHp, run.hp + healAmount)}/${run.maxHp}.</p>`);
  rest.onclick = () => {
    run.hp = Math.min(run.maxHp, run.hp + healAmount);
    sfx.heal();
    showMap(`You rest and recover ${healAmount} HP. Choose the next room.`);
  };
  options.appendChild(rest);
  const upgradeable = run.deck.filter((c) => !c.up);
  const smith = el('div', 'option-card',
    `<div class="option-icon">🔨</div><h3>Smith</h3>
     <p>Upgrade a card forever: bigger numbers, sometimes a cheaper cost. ${upgradeable.length} cards can be upgraded.</p>`);
  smith.onclick = () => {
    if (!upgradeable.length) { showToast('Every card is already upgraded.'); return; }
    sfx.click();
    showCardPicker('Choose a card to upgrade', upgradeable, (instance) => {
      instance.up = true;
      sfx.buff();
      showMap(`${cardDef(instance).name} is forged anew. Choose the next room.`);
    });
  };
  options.appendChild(smith);
  screen.appendChild(options);
  stage.replaceChildren(screen);
}

// ---- Shop ---------------------------------------------------------------
function showShop() {
  G.screen = 'shop';
  renderTopbar();
  const run = G.run;
  const shop = G.shop;
  const screen = el('div', 'screen');
  screen.innerHTML = `<h2>◍ The Lantern Shop</h2>
    <p class="subtitle">"Gold for light, light for gold." You carry ◍ ${run.gold}.</p>`;
  const row = el('div', 'choice-row');
  for (const item of shop.cards) {
    const wrap = el('div', 'shop-item' + (item.sold ? ' sold' : ''));
    wrap.appendChild(cardElement(makeInstance(item.cardId), { small: true }));
    wrap.appendChild(el('div', 'price-tag', item.sold ? 'SOLD' : `◍ ${item.price}`));
    if (!item.sold) {
      wrap.style.cursor = 'pointer';
      wrap.onclick = () => {
        if (run.gold < item.price) { showToast(`Not enough gold: needs ${item.price}, you have ${run.gold}.`); sfx.debuff(); return; }
        run.gold -= item.price;
        item.sold = true;
        addCardToDeck(run, item.cardId);
        sfx.gold();
        showShop();
      };
    }
    row.appendChild(wrap);
  }
  if (shop.relic) {
    const wrap = el('div', 'shop-item' + (shop.relic.sold ? ' sold' : ''));
    wrap.appendChild(relicCard(shop.relic.relicId));
    wrap.appendChild(el('div', 'price-tag', shop.relic.sold ? 'SOLD' : `◍ ${shop.relic.price}`));
    if (!shop.relic.sold) {
      wrap.style.cursor = 'pointer';
      wrap.onclick = () => {
        if (run.gold < shop.relic.price) { showToast(`Not enough gold: needs ${shop.relic.price}, you have ${run.gold}.`); sfx.debuff(); return; }
        run.gold -= shop.relic.price;
        shop.relic.sold = true;
        gainRelic(run, shop.relic.relicId);
        sfx.gold();
        showShop();
      };
    }
    row.appendChild(wrap);
  }
  screen.appendChild(row);
  const services = el('div', 'option-cards');
  const heal = el('div', 'option-card' + (shop.heal.sold ? ' sold' : ''),
    `<div class="option-icon">🩹</div><h3>Field Dressing</h3>
     <p>Heal ${shop.heal.amount} HP now. ♥ ${run.hp}/${run.maxHp}</p>
     <div class="price-tag">◍ ${shop.heal.price}</div>`);
  heal.onclick = () => {
    if (shop.heal.sold) return;
    if (run.gold < shop.heal.price) { showToast('Not enough gold for the dressing.'); sfx.debuff(); return; }
    if (run.hp >= run.maxHp) { showToast('You are already at full health.'); return; }
    run.gold -= shop.heal.price;
    shop.heal.sold = true;
    run.hp = Math.min(run.maxHp, run.hp + shop.heal.amount);
    sfx.heal();
    showShop();
  };
  services.appendChild(heal);
  const remove = el('div', 'option-card' + (shop.remove.sold ? ' sold' : ''),
    `<div class="option-icon">✂</div><h3>Card Removal</h3>
     <p>Burn one card from your deck forever. A lean deck draws its best cards more often.</p>
     <div class="price-tag">◍ ${shop.remove.price}</div>`);
  remove.onclick = () => {
    if (shop.remove.sold) return;
    if (run.gold < shop.remove.price) { showToast('Not enough gold for removal.'); sfx.debuff(); return; }
    sfx.click();
    showCardPicker('Choose a card to remove forever', run.deck.slice(), (instance) => {
      run.gold -= shop.remove.price;
      shop.remove.sold = true;
      run.deck = run.deck.filter((c) => c.uid !== instance.uid);
      sfx.buff();
      showShop();
    }, () => showShop());
  };
  services.appendChild(remove);
  screen.appendChild(services);
  const leave = el('button', 'btn btn-primary', 'Leave the shop');
  leave.onclick = () => { sfx.click(); showMap('The shopkeeper dims his lantern. Choose the next room.'); };
  screen.appendChild(leave);
  stage.replaceChildren(screen);
}

// ---- Treasure -----------------------------------------------------------
function showTreasure() {
  G.screen = 'treasure';
  renderTopbar();
  const run = G.run;
  const { relicId, gold } = G.treasure;
  const screen = el('div', 'screen');
  screen.innerHTML = `<h2>✦ Treasure</h2>
    <p class="subtitle">A chest of black glass, unlocked by lantern-light. Inside: ◍ ${gold} gold${relicId ? ' and a relic' : ''}.</p>`;
  if (relicId) {
    const row = el('div', 'choice-row');
    row.appendChild(relicCard(relicId));
    screen.appendChild(row);
  }
  const claim = el('button', 'btn btn-primary', 'Claim the treasure');
  claim.onclick = () => {
    run.gold += gold;
    run.stats.goldEarned += gold;
    if (relicId) gainRelic(run, relicId);
    sfx.gold();
    showMap(relicId
      ? `${RELICS[relicId].name} is yours, and ${gold} gold besides. Choose the next room.`
      : `${gold} gold richer. Choose the next room.`);
  };
  screen.appendChild(claim);
  stage.replaceChildren(screen);
}

// ---- Overlays -----------------------------------------------------------
function showDeckOverlay(cards, title, note) {
  const overlay = el('div', 'overlay');
  overlay.innerHTML = `<h2>${escapeHtml(title)} (${cards.length})</h2>
    ${note ? `<p class="subtitle">${escapeHtml(note)}</p>` : ''}`;
  const grid = el('div', 'deck-grid');
  const sorted = cards.slice().sort((a, b) =>
    cardDef(a).type.localeCompare(cardDef(b).type) || a.id.localeCompare(b.id));
  for (const instance of sorted) grid.appendChild(cardElement(instance, { small: true }));
  if (!cards.length) grid.appendChild(el('p', 'subtitle', 'Nothing here.'));
  overlay.appendChild(grid);
  const close = el('button', 'btn btn-primary overlay-close', 'Close');
  close.onclick = () => overlay.remove();
  overlay.appendChild(close);
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  document.body.appendChild(overlay);
}

function showCardPicker(title, cards, onPick, onCancel) {
  G.screen = 'picker';
  renderTopbar();
  const screen = el('div', 'screen');
  screen.innerHTML = `<h2>${escapeHtml(title)}</h2>
    <p class="subtitle">Your deck holds ${G.run.deck.length} cards. Click one.</p>`;
  const grid = el('div', 'deck-grid');
  for (const instance of cards) {
    const card = cardElement(instance, { small: true });
    card.style.cursor = 'pointer';
    card.onclick = () => onPick(instance);
    grid.appendChild(card);
  }
  screen.appendChild(grid);
  if (onCancel) {
    const back = el('button', 'btn', 'Back');
    back.onclick = () => { sfx.click(); onCancel(); };
    screen.appendChild(back);
  }
  stage.replaceChildren(screen);
}

function showHelpOverlay() {
  const overlay = el('div', 'overlay');
  overlay.innerHTML = `<h2>How to play Emberdeep</h2>
    <div class="help-body">
      <p><b>The goal.</b> Descend 9 floors and slay the Hollow King. Death ends the run;
      every run has a new map, new enemies and new cards on offer.</p>
      <p><b>Battle.</b> Each turn you draw 5 cards and gain 3 Energy. Click a card to play it;
      attack cards ask you to click a target when several enemies stand. Unplayed cards are
      discarded at end of turn, and the discard pile is shuffled back in when the draw pile empties.</p>
      <p><b>Intents.</b> The badge above an enemy is its exact next move — ⚔ damage (already
      counting its Strength and your Vulnerable), ⛨ Block, ♨ a buff, ☁ a debuff, ✦ a summon,
      ⚠ a charged attack next turn. Plan your Block around it.</p>
      <p><b>Statuses.</b> ⛨ Block absorbs attack damage and expires at the start of your next
      turn. ♨ Strength adds damage to every hit. ⬢ Dexterity improves Block cards. ☠ Poison
      drains HP each turn ignoring Block. ☁ Weak cuts attack damage by 25%. ◎ Vulnerable
      takes 50% more attack damage. ✦ Thorns wounds attackers.</p>
      <p><b>Building.</b> After each victory draft 1 of 3 cards (or skip). Elites and treasure
      grant relics. Rest sites heal 30% or upgrade a card. Shops sell cards, a relic, healing
      and card removal. Powers last the whole battle; Exhaust cards leave until the next battle.</p>
      <p><b>Keys.</b> 1–9 play the card in that hand slot, E ends the turn, Esc cancels targeting.</p>
    </div>`;
  const close = el('button', 'btn btn-primary overlay-close', 'Back to the descent');
  close.onclick = () => overlay.remove();
  overlay.appendChild(close);
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
  document.body.appendChild(overlay);
}

// ---- Keyboard -----------------------------------------------------------
document.addEventListener('keydown', (e) => {
  if (G.screen !== 'battle' || !G.battle || G.battle.over) return;
  if (e.key >= '1' && e.key <= '9') {
    const index = Number(e.key) - 1;
    if (index < G.battle.hand.length) clickHandCard(index);
  } else if (e.key === 'e' || e.key === 'E' || e.key === ' ') {
    e.preventDefault();
    doEndTurn();
  } else if (e.key === 'Escape' && G.selectedCard >= 0) {
    G.selectedCard = -1;
    renderBattle();
  }
});

// ---- Screenshot staging -------------------------------------------------
// ?shot=battle|map|reward|boss renders a real mid-run moment of the game
// itself, so screenshots show the game exactly as it plays.
function stageShot(kind, seed) {
  const rng = makeRng(seed);
  G.run = createRun(rng, seed);
  const run = G.run;
  const drafted = ['emberStrike', 'guard', 'lanternFlare', 'cleave', 'venomDart',
    'brace', 'twinFangs', 'emberHeart', 'aegisSlam', 'sidestep', 'phantomBlades',
    'smokeVeil', 'execution', 'stoke', 'thornCoat', 'firestorm'];
  run.deck = drafted.map((id, i) => makeInstance(id, i === 10));
  run.relics = ['emberIdol', 'ironLantern', 'glassEye'];
  run.gold = 118;
  run.hp = 54;
  run.stats.battlesWon = 4;
  run.stats.elitesSlain = 1;

  if (kind === 'map') {
    // Walk a real path up the generated map so the lit road is truthful,
    // preferring a fork so the choice ahead is visible.
    let bestPath = null;
    const walk = (node, path) => {
      if (node.floor === 4) {
        if (!bestPath || node.next.length > bestPath[bestPath.length - 1].next.length) bestPath = path;
        return;
      }
      for (const next of node.next) walk(run.map[node.floor][next], [...path, run.map[node.floor][next]]);
    };
    for (const start of run.map[0]) walk(start, [start]);
    const node = bestPath[bestPath.length - 1];
    run.visited = bestPath.map((n) => `${n.floor}-${n.index}`);
    run.floor = 4;
    run.position = { floor: 4, index: node.index };
    const ahead = reachableNodes(run).map((n) => NODE_KINDS[n.kind].label).join(' or ');
    showMap(`Floor 4 cleared. Ahead: ${ahead}. Every road ends at the Hollow King — choose the next room.`);
    return;
  }
  if (kind === 'reward') {
    run.floor = 5;
    G.reward = { gold: 38, cards: ['firestorm', 'kindledWrath', 'aegisSlam'], relicId: 'phoenixFeather', kind: 'elite' };
    gainRelic(run, 'phoenixFeather');
    showReward();
    return;
  }
  // battle / boss: a live fight, a few turns in.
  run.floor = kind === 'boss' ? 9 : 6;
  run.position = { floor: run.floor, index: 0 };
  G.battleKind = kind === 'boss' ? 'boss' : 'battle';
  G.battle = createBattle({
    hp: run.hp, maxHp: run.maxHp, deck: run.deck,
    enemyIds: kind === 'boss' ? ['hollowKing', 'cinderImp'] : ['rustKnight', 'lanternEater'],
    rng: run.rng, relics: run.relics, floor: run.floor,
  });
  const state = G.battle;
  state.turn = kind === 'boss' ? 4 : 3;
  state.player.block = 11;
  state.player.strength = 3;
  state.player.thorns = 3;
  state.player.powers = [{ id: 'emberHeart' }, { id: 'thornCoat' }];
  state.player.energy = 3;
  const handIds = kind === 'boss'
    ? ['firestorm', 'phantomBlades', 'brace', 'venomDart', 'stoke']
    : ['execution', 'cleave', 'aegisSlam', 'smokeVeil', 'twinFangs'];
  state.hand = handIds.map((id) => makeInstance(id, id === 'phantomBlades'));
  state.discardPile = [makeInstance('guard'), makeInstance('emberStrike'), makeInstance('sidestep')];
  state.enemies[0].hp = kind === 'boss' ? 96 : 31;
  state.enemies[0].vulnerable = 2;
  state.enemies[0].poison = 4;
  if (state.enemies[1]) state.enemies[1].hp = kind === 'boss' ? 19 : 27;
  // Pin the intents so the screenshot teaches the mechanic at a glance.
  const moves = (id) => state.enemies.find((e) => e.id === id);
  if (kind === 'boss') {
    moves('hollowKing').intent = { name: 'Crownfall', icon: '⚔', dmg: 15, weight: 1 };
    moves('cinderImp').intent = { name: 'Double Jab', icon: '⚔', dmg: 4, hits: 2, weight: 1 };
    G.lastLog = 'The Hollow King raises his crown of ash — Crownfall is coming. Block, or end him first.';
  } else {
    moves('rustKnight').intent = { name: 'Overhead Chop', icon: '⚔', dmg: 15, weight: 1 };
    moves('lanternEater').intent = { name: 'Drain Light', icon: '⚔', dmg: 8, heal: 5, weight: 1 };
    G.lastLog = 'Turn 3 — the Knight winds up an Overhead Chop for 15. Your Aegis Slam hits for your 11 Block.';
  }
  G.screen = 'battle';
  renderBattle();
}

// ---- Boot ---------------------------------------------------------------
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot, params.get('seed') || 'emberdeep-shot');
} else if (params.get('seed')) {
  newRun(params.get('seed'));
} else {
  showTitle();
}
