// DOM building blocks for Emberdeep's interface: cards, status chips,
// health bars, intent badges and relic rows. The controller in main.js
// assembles these into screens; everything here is presentation only.

import { CARD_TYPES, RARITIES, POWERS, cardDef, cardText } from './cards.js';
import { RELICS } from './relics.js';
import { intentPreview } from './combat.js';

export function el(tag, className, html) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// A full card face: cost gem, name, art medallion, type line, rules text.
// Used in the hand, in rewards, in the shop and in the deck viewer.
export function cardElement(instance, { playable = true, selected = false, small = false } = {}) {
  const def = cardDef(instance);
  const card = el('div', `card card-${def.type} rarity-${def.rarity}`
    + (playable ? '' : ' card-unplayable') + (selected ? ' card-selected' : '')
    + (small ? ' card-small' : ''));
  card.dataset.uid = instance.uid;
  card.title = `${def.name} — ${cardText(instance)}`;
  card.innerHTML = `
    <div class="card-cost" aria-label="Costs ${def.cost} Energy">${def.cost}</div>
    <div class="card-name">${escapeHtml(def.name)}</div>
    <div class="card-art"><span class="card-icon">${def.icon}</span></div>
    <div class="card-type">${CARD_TYPES[def.type].label} · ${RARITIES[def.rarity].label}</div>
    <div class="card-text">${escapeHtml(cardText(instance))}</div>
    <div class="card-flavor">${escapeHtml(def.flavor)}</div>`;
  return card;
}

// Status chips for a combatant: only the statuses that are active.
export function statusChips(entity, { isPlayer = false } = {}) {
  const chips = [];
  const add = (icon, label, value, cls) => {
    if (value > 0) chips.push(`<span class="chip ${cls}" title="${label}">${icon} ${value}</span>`);
  };
  add('⛨', 'Block: absorbs attack damage', entity.block, 'chip-block');
  add('♨', 'Strength: attacks deal more damage', entity.strength, 'chip-buff');
  if (isPlayer) add('⬢', 'Dexterity: Block cards grant more Block', entity.dexterity, 'chip-buff');
  add('✦', 'Thorns: attackers take damage', entity.thorns, 'chip-buff');
  add('☠', 'Poison: loses HP each turn, ignoring Block', entity.poison, 'chip-poison');
  add('☁', 'Weak: attacks deal 25% less damage', entity.weak, 'chip-debuff');
  add('◎', 'Vulnerable: takes 50% more attack damage', entity.vulnerable, 'chip-debuff');
  if (isPlayer && entity.powers) {
    for (const pw of entity.powers) {
      const def = POWERS[pw.id];
      if (def) chips.push(`<span class="chip chip-power" title="${escapeHtml(def.name)}: ${escapeHtml(def.text)}">${def.icon}</span>`);
    }
  }
  return chips.join('');
}

export function hpBar(hp, maxHp, label) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const tone = pct > 50 ? 'hp-good' : pct > 25 ? 'hp-hurt' : 'hp-critical';
  return `<div class="hpbar ${tone}" role="img" aria-label="${label}: ${hp} of ${maxHp} HP">
    <div class="hpfill" style="width:${pct}%"></div>
    <span class="hptext">❤️ ${hp} / ${maxHp}</span></div>`;
}

// The enemy's telegraphed next move, big enough to plan around.
export function intentBadge(state, enemy) {
  const preview = intentPreview(state, enemy);
  const danger = preview.perHit !== undefined && preview.perHit * (preview.hits || 1) >= 14;
  return `<div class="intent${danger ? ' intent-danger' : ''}" title="Next move: ${escapeHtml(preview.moveName || '')}">
    <span class="intent-icon">${preview.icon}</span>
    <span class="intent-label">${escapeHtml(preview.label)}</span>
    <span class="intent-name">${escapeHtml(preview.moveName || '')}</span></div>`;
}

export function relicRow(relicIds) {
  if (!relicIds.length) return '<span class="relics-empty">No relics yet</span>';
  return relicIds.map((id) => {
    const relic = RELICS[id];
    return `<span class="relic" title="${escapeHtml(relic.name)}: ${escapeHtml(relic.text)}">${relic.icon}</span>`;
  }).join('');
}

export function relicCard(relicId) {
  const relic = RELICS[relicId];
  const node = el('div', 'relic-card');
  node.innerHTML = `<div class="relic-icon">${relic.icon}</div>
    <div class="relic-name">${escapeHtml(relic.name)}</div>
    <div class="relic-text">${escapeHtml(relic.text)}</div>`;
  return node;
}

// Floating combat text: damage numbers, heals, buffs.
export function floatText(container, text, kind) {
  const node = el('div', `float-text float-${kind}`, escapeHtml(text));
  node.style.left = `${38 + Math.random() * 24}%`;
  container.appendChild(node);
  setTimeout(() => node.remove(), 1150);
}
