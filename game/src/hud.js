// HUD: turn-order strip, unit card, damage preview and the battle log.
// Plain DOM beside the canvas so text stays crisp at any size.

import { CLASSES, turnOrder } from './units.js';
import { terrainAt } from './board.js';

const $ = (id) => document.getElementById(id);

export function renderTurnOrder(state) {
  const strip = $('turn-order');
  strip.innerHTML = '';
  const label = document.createElement('span');
  label.className = 'strip-label';
  label.textContent = 'Turn order';
  strip.appendChild(label);
  for (const unit of turnOrder(state.units)) {
    const chip = document.createElement('span');
    chip.className = `chip ${unit.side}` +
      (state.selected?.id === unit.id ? ' selected' : '') +
      (state.activeEnemy?.id === unit.id ? ' active' : '') +
      (unit.side === 'player' && unit.acted && state.phase === 'player' ? ' spent' : '');
    chip.title = `${unit.name} — ${CLASSES[unit.cls].name}, speed ${unit.speed}`;
    chip.innerHTML = `<b style="color:${unit.color}">${unit.glyph}</b> ${unit.name}`;
    strip.appendChild(chip);
  }
}

export function renderPhase(state) {
  const el = $('phase');
  if (state.phase === 'player') {
    const left = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted).length;
    el.textContent = `Round ${state.round} — Your move · ${left} unit${left === 1 ? '' : 's'} ready`;
    el.className = 'phase player';
  } else if (state.phase === 'enemy') {
    el.textContent = `Round ${state.round} — Ash Company is moving…`;
    el.className = 'phase enemy';
  } else {
    el.textContent = state.phase === 'won' ? 'Victory at the Ashen Ford' : 'The ford is lost';
    el.className = `phase ${state.phase}`;
  }
  $('end-turn').disabled = state.phase !== 'player' || state.busy;
}

export function renderUnitCard(state, unit) {
  const card = $('unit-card');
  if (!unit) {
    card.innerHTML = '<p class="hint">Click one of your units (teal ring) to move and strike. ' +
      'Blue tiles are moves, red frames are attack range. ' +
      'Forest gives cover, hills shoot farther, flank with a friend.</p>';
    return;
  }
  const cls = CLASSES[unit.cls];
  const terrain = terrainAt(unit.x, unit.y);
  const range = unit.range[0] === unit.range[1] ? `${unit.range[0]}` : `${unit.range[0]}–${unit.range[1]}`;
  card.innerHTML = `
    <h3><span style="color:${unit.color}">${unit.glyph}</span> ${unit.name}
      <small>${cls.name} · ${unit.side === 'player' ? 'Emberline' : 'Ash Company'}</small></h3>
    <div class="stat-grid">
      <span>HP <b>${unit.hp}/${unit.maxHp}</b></span>
      <span>Move <b>${unit.move}</b></span>
      <span>Range <b>${range}</b></span>
      <span>Attack <b>${unit.atk}</b></span>
      <span>Hit <b>${unit.hit}%</b></span>
      <span>Ground <b>${terrain.name}</b></span>
    </div>
    <p class="role">${cls.role}</p>
    ${unit.side === 'player' && state.phase === 'player'
      ? `<p class="state-line">${unit.acted ? 'Done for this round.'
        : unit.moved ? 'Moved — now strike, heal, or Wait (W).'
        : 'Ready: click a blue tile to move, or a marked enemy to strike.'}</p>`
      : ''}`;
}

export function renderPreview(preview) {
  const el = $('preview');
  if (!preview) {
    el.innerHTML = '<p class="hint">Hover an enemy in range to preview the shot — ' +
      'hit chance, damage, and exactly why.</p>';
    return;
  }
  if (preview.heal) {
    el.innerHTML = `<h3>Mend ${preview.target.name}</h3>
      <p class="big">+${preview.dealt} HP</p>
      <p class="why">Odile's mending never misses.</p>`;
    return;
  }
  const { attacker, target, hitChance, damage, splash, reasons } = preview;
  const lethal = damage >= target.hp;
  el.innerHTML = `
    <h3>${attacker.name} → ${target.name}</h3>
    <p class="big">${hitChance}% hit · ${damage} damage${lethal ? ' · <span class="lethal">LETHAL</span>' : ''}</p>
    ${splash ? `<p class="why">Splash: ${splash} to enemies beside ${target.name}.</p>` : ''}
    <p class="why">${reasons.length ? reasons.join(' · ') : 'Clean shot, no modifiers.'}</p>
    <p class="why">${target.name} would be left at ${Math.max(0, target.hp - damage)} HP.</p>`;
}

export function logLine(text, kind = '') {
  const log = $('log');
  const line = document.createElement('div');
  line.className = `log-line ${kind}`;
  line.textContent = text;
  log.prepend(line);
  while (log.children.length > 30) log.removeChild(log.lastChild);
}

export function clearLog() {
  $('log').innerHTML = '';
}
