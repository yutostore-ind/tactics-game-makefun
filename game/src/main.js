// Emberline Tactics — game flow: selection, movement, strikes, the enemy
// phase, win/lose, keyboard + mouse input, and staged demo scenes used for
// screenshots (?demo=cover|battle|flank|victory).

import { startingRoster, sideAlive, turnOrder } from './units.js';
import {
  COLS, ROWS, reachableTiles, pathTo, rangeTiles, inRange, unitAt, key,
} from './board.js';
import { previewAttack, resolveAttack, resolveHeal, describeAttack } from './combat.js';
import { planActivation } from './ai.js';
import { drawBoard, TILE } from './render.js';
import {
  renderTurnOrder, renderPhase, renderUnitCard, renderPreview, logLine, clearLog,
} from './hud.js';
import { sfx, setMuted, isMuted } from './audio-synth.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const DEMO = params.get('demo');

// Seeded RNG when ?seed= is present so screenshots and tests are stable.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = params.has('seed') ? mulberry32(Number(params.get('seed')) || 1) : Math.random;

const state = {
  units: [],
  phase: 'player', // player | enemy | won | lost
  round: 1,
  selected: null,
  inspected: null,
  activeEnemy: null,
  moveOverlay: new Map(),
  rangeOverlay: [],
  targetable: [],
  pathPreview: [],
  hover: null,
  cursor: { x: 1, y: 3 },
  floaters: [],
  projectiles: [],
  animPos: new Map(),
  banner: null,
  busy: false,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, DEMO ? Math.min(ms, 30) : ms));
const tileCenter = (x, y) => ({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });

function refresh() {
  renderTurnOrder(state);
  renderPhase(state);
  renderUnitCard(state, state.inspected ?? state.selected);
}

function computeOverlays() {
  state.moveOverlay = new Map();
  state.rangeOverlay = [];
  state.targetable = [];
  state.pathPreview = [];
  const u = state.selected;
  if (!u || state.phase !== 'player' || u.acted) return;
  if (!u.moved) state.moveOverlay = reachableTiles(u, state.units);
  state.rangeOverlay = rangeTiles(u);
  state.targetable = state.units.filter((t) => t.alive && t.id !== u.id &&
    inRange(u, t) &&
    ((t.side === 'enemy') || (u.heal > 0 && t.side === 'player' && t.hp < t.maxHp)));
}

function select(unit) {
  state.selected = unit;
  state.inspected = null;
  if (unit) {
    state.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  computeOverlays();
  updatePreview();
  refresh();
}

function nextReadyUnit(afterId = -1) {
  const ready = state.units.filter((u) => u.alive && u.side === 'player' && !u.acted);
  return ready.find((u) => u.id > afterId) ?? ready[0] ?? null;
}

function addFloater(x, y, text, color, size = 24) {
  const c = tileCenter(x, y);
  state.floaters.push({ x: c.x, y: c.y - 26, text, color, size, life: DEMO ? 99 : 1.6 });
}

async function animateMove(unit, path) {
  if (path.length < 2) return;
  sfx.move();
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const start = performance.now();
    const dur = DEMO ? 1 : 170;
    await new Promise((resolve) => {
      const step = (now) => {
        const t = Math.min(1, (now - start) / dur);
        state.animPos.set(unit.id, {
          x: from.x + (to.x - from.x) * t,
          y: from.y + (to.y - from.y) * t,
        });
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  state.animPos.delete(unit.id);
}

async function animateProjectile(attacker, target) {
  const a = tileCenter(attacker.x, attacker.y);
  const b = tileCenter(target.x, target.y);
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (dist < TILE * 1.4) return; // melee resolves in place
  const color = attacker.cls === 'mage' || attacker.cls === 'hexer' ? '#c9a2ff' : '#ffe9a8';
  const proj = { x: a.x, y: a.y - 10, vx: 0, vy: 0, color };
  state.projectiles.push(proj);
  const start = performance.now();
  const dur = DEMO ? 1 : Math.max(180, dist * 0.55);
  await new Promise((resolve) => {
    const step = (now) => {
      const t = Math.min(1, (now - start) / dur);
      proj.x = a.x + (b.x - a.x) * t;
      proj.y = (a.y - 10) + (b.y - 10 - (a.y - 10)) * t - Math.sin(t * Math.PI) * 26;
      proj.vx = (b.x - a.x) / (dur / 1000);
      proj.vy = (b.y - a.y) / (dur / 1000);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  state.projectiles = state.projectiles.filter((p) => p !== proj);
}

function applyAttackEvent(event) {
  const { defender } = event;
  defender.flash = 1;
  defender.shake = event.hit ? 1 : 0.4;
  if (event.hit) {
    sfx.hit();
    addFloater(defender.x, defender.y, `−${event.dealt}`, '#ffd34d', 28);
    if (event.killed) {
      sfx.death();
      addFloater(defender.x, defender.y, 'FALLEN', '#ff5c48', 22);
    }
    for (const s of event.splashed) {
      s.unit.flash = 1;
      addFloater(s.unit.x, s.unit.y, `−${s.dealt} splash`, '#c9a2ff', 19);
    }
  } else {
    sfx.miss();
    addFloater(defender.x, defender.y, 'MISS', '#b9c4d6', 24);
  }
  logLine(describeAttack(event),
    event.attacker.side === 'player' ? (event.hit ? 'good' : '') : (event.hit ? 'bad' : 'good'));
}

function checkEnd() {
  if (!sideAlive(state.units, 'enemy')) {
    state.phase = 'won';
    state.selected = null;
    computeOverlays();
    sfx.victory();
    showOverlay('Victory!', `The Ash Company breaks and runs. The ford holds — ` +
      `${state.units.filter((u) => u.alive && u.side === 'player').length} of your five ` +
      `still standing after ${state.round} round${state.round === 1 ? '' : 's'}.`);
    logLine('Victory — the Ashen Ford is yours.', 'turn');
    refresh();
    return true;
  }
  if (!sideAlive(state.units, 'player')) {
    state.phase = 'lost';
    state.selected = null;
    computeOverlays();
    sfx.defeat();
    showOverlay('The ford is lost', 'The last Emberline regular falls. ' +
      'Use the trees, the hill, and each other — then try again.');
    logLine('Defeat — the raiders take the ford.', 'turn');
    refresh();
    return true;
  }
  return false;
}

function showOverlay(title, text) {
  document.getElementById('overlay-title').textContent = title;
  document.getElementById('overlay-text').textContent = text;
  document.getElementById('overlay').hidden = false;
}

async function playerAttack(attacker, target) {
  state.busy = true;
  computeOverlaysClear();
  await animateProjectile(attacker, target);
  const event = resolveAttack(attacker, target, state.units, rng);
  applyAttackEvent(event);
  attacker.acted = true;
  state.busy = false;
  if (checkEnd()) return;
  await sleep(420);
  select(nextReadyUnit(attacker.id));
}

async function playerHeal(cleric, ally) {
  state.busy = true;
  const event = resolveHeal(cleric, ally);
  sfx.heal();
  ally.flash = 1;
  addFloater(ally.x, ally.y, `+${event.dealt}`, '#9fe8a8', 26);
  logLine(`${cleric.name} mends ${ally.name} for ${event.dealt} HP.`, 'good');
  cleric.acted = true;
  state.busy = false;
  await sleep(420);
  select(nextReadyUnit(cleric.id));
}

function computeOverlaysClear() {
  state.moveOverlay = new Map();
  state.rangeOverlay = [];
  state.targetable = [];
  state.pathPreview = [];
  renderPreview(null);
}

async function playerMove(unit, x, y) {
  const path = pathTo(state.moveOverlay, x, y);
  if (path.length < 2) return;
  state.busy = true;
  computeOverlaysClear();
  await animateMove(unit, path);
  unit.moved = true;
  state.busy = false;
  computeOverlays();
  updatePreview();
  refresh();
  if (!state.targetable.length) {
    logLine(`${unit.name} moves up. No target in range — Wait (W) or pick another unit.`);
  }
}

async function endTurn() {
  if (state.phase !== 'player' || state.busy) return;
  state.phase = 'enemy';
  state.selected = null;
  state.inspected = null;
  computeOverlaysClear();
  state.banner = { title: 'Ash Company', sub: 'The raiders answer…', color: '#ff9a8a' };
  sfx.turn();
  logLine(`— Round ${state.round}: Ash Company phase —`, 'turn');
  refresh();
  await sleep(950);
  state.banner = null;

  const enemies = turnOrder(state.units).filter((u) => u.side === 'enemy');
  for (const enemy of enemies) {
    if (!enemy.alive || state.phase !== 'enemy') continue;
    state.activeEnemy = enemy;
    refresh();
    await sleep(340);
    const plan = planActivation(enemy, state.units);
    if (plan.moveTo) {
      const reach = reachableTiles(enemy, state.units);
      const path = pathTo(reach, plan.moveTo.x, plan.moveTo.y);
      if (path.length > 1) await animateMove(enemy, path);
      else { enemy.x = plan.moveTo.x; enemy.y = plan.moveTo.y; }
    }
    let target = plan.target;
    if (target && (!target.alive || !inRange(enemy, target))) {
      // Re-plan the strike from the new tile if the world changed.
      target = state.units
        .filter((u) => u.alive && u.side === 'player' && inRange(enemy, u))
        .sort((a, b) => a.hp - b.hp)[0] ?? null;
    }
    if (target) {
      await animateProjectile(enemy, target);
      const event = resolveAttack(enemy, target, state.units, rng);
      applyAttackEvent(event);
      await sleep(560);
      if (checkEnd()) { state.activeEnemy = null; return; }
    } else {
      logLine(`${enemy.name} advances, watching for an opening.`);
      await sleep(260);
    }
    state.activeEnemy = null;
    refresh();
  }

  state.round += 1;
  for (const u of state.units) { u.moved = false; u.acted = false; }
  state.phase = 'player';
  state.banner = { title: `Round ${state.round}`, sub: 'Your move, commander.', color: '#7df0e2' };
  sfx.turn();
  logLine(`— Round ${state.round}: your move —`, 'turn');
  refresh();
  await sleep(900);
  state.banner = null;
  select(nextReadyUnit());
}

function waitSelected() {
  const u = state.selected;
  if (!u || state.phase !== 'player' || state.busy || u.acted) return;
  u.acted = true;
  logLine(`${u.name} holds position.`);
  select(nextReadyUnit(u.id));
}

function updatePreview() {
  const u = state.selected;
  const focus = state.hover ?? state.cursor;
  if (!u || state.phase !== 'player' || u.acted || !focus) {
    renderPreview(null);
    return;
  }
  const target = unitAt(state.units, focus.x, focus.y);
  if (target && target.side === 'enemy' && inRange(u, target)) {
    renderPreview({ attacker: u, target, ...previewAttack(u, target, state.units) });
  } else if (target && u.heal > 0 && target.side === 'player' &&
             target.id !== u.id && target.hp < target.maxHp && inRange(u, target)) {
    renderPreview({ heal: true, target, dealt: Math.min(u.heal, target.maxHp - target.hp) });
  } else {
    renderPreview(null);
  }
}

function handleTile(x, y) {
  if (state.phase !== 'player' || state.busy) return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  const u = state.selected;

  if (clicked && u && !u.acted && clicked.id !== u.id && inRange(u, clicked)) {
    if (clicked.side === 'enemy') { playerAttack(u, clicked); return; }
    if (u.heal > 0 && clicked.side === 'player' && clicked.hp < clicked.maxHp) {
      playerHeal(u, clicked);
      return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    select(clicked);
    return;
  }
  if (clicked) {
    state.inspected = clicked;
    refresh();
    return;
  }
  if (u && !u.moved && !u.acted && state.moveOverlay.has(key(x, y))) {
    playerMove(u, x, y);
  }
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  const tile = tileFromEvent(event);
  state.hover = tile;
  state.pathPreview = [];
  const u = state.selected;
  if (tile && u && !u.moved && !u.acted && state.moveOverlay.has(key(tile.x, tile.y))) {
    state.pathPreview = pathTo(state.moveOverlay, tile.x, tile.y);
  }
  updatePreview();
});
canvas.addEventListener('mouseleave', () => {
  state.hover = null;
  state.pathPreview = [];
  updatePreview();
});
canvas.addEventListener('click', (event) => {
  const tile = tileFromEvent(event);
  if (tile) handleTile(tile.x, tile.y);
});

document.getElementById('end-turn').addEventListener('click', endTurn);
document.getElementById('wait').addEventListener('click', waitSelected);
document.getElementById('restart').addEventListener('click', () => newGame());
document.getElementById('overlay-restart').addEventListener('click', () => newGame());
const helpEl = document.getElementById('help');
document.getElementById('help-btn').addEventListener('click', () => { helpEl.hidden = false; });
document.getElementById('help-close').addEventListener('click', () => { helpEl.hidden = true; });
const muteBtn = document.getElementById('mute');
muteBtn.addEventListener('click', () => {
  setMuted(!isMuted());
  muteBtn.textContent = isMuted() ? 'Sound off (M)' : 'Sound on (M)';
});

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'h') { helpEl.hidden = !helpEl.hidden; return; }
  if (k === 'm') { muteBtn.click(); return; }
  if (k === 'r') { newGame(); return; }
  if (state.phase !== 'player' || state.busy) return;
  const moves = {
    arrowup: [0, -1], w: null, arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (k === 'w' && event.shiftKey === false && state.selected) {
    // W is Wait; arrow keys / WASD conflict resolved: W waits, ↑ moves.
    waitSelected();
    return;
  }
  if (moves[k]) {
    const [dx, dy] = moves[k];
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dy)),
    };
    state.hover = null;
    updatePreview();
    event.preventDefault();
    return;
  }
  if (k === 'enter' || k === ' ') {
    handleTile(state.cursor.x, state.cursor.y);
    event.preventDefault();
  } else if (k === 'e') {
    endTurn();
  } else if (k === 'tab') {
    select(nextReadyUnit(state.selected?.id ?? -1));
    event.preventDefault();
  } else if (k === 'escape') {
    select(null);
  }
});

function newGame() {
  state.units = startingRoster();
  state.phase = 'player';
  state.round = 1;
  state.selected = null;
  state.inspected = null;
  state.activeEnemy = null;
  state.floaters = [];
  state.projectiles = [];
  state.animPos.clear();
  state.banner = null;
  state.busy = false;
  document.getElementById('overlay').hidden = true;
  clearLog();
  logLine('The Ash Company crosses at dawn. Defeat all six raiders.', 'turn');
  logLine('Bram holds the centre. Wren wants the hill; Sella wants a crowd.');
  select(nextReadyUnit());
  if (DEMO) stageDemo(DEMO);
}

// Staged scenes for screenshots: real game state, arranged mid-battle so the
// board, overlays, preview and log all show what the game actually does.
function stageDemo(name) {
  const byName = (n) => state.units.find((u) => u.name === n);
  const place = (n, x, y, hp) => {
    const u = byName(n);
    u.x = x; u.y = y;
    if (hp !== undefined) u.hp = hp;
    return u;
  };
  clearLog();
  if (name === 'cover') {
    state.round = 2;
    place('Bram', 3, 3, 24);
    place('Wren', 4, 1, 18);           // on the hill: +1 range
    place('Sella', 2, 5, 13);
    place('Odile', 2, 6, 19);
    place('Pip', 4, 5, 16);
    place('Ghor', 6, 3, 27);
    place('Vask', 8, 1, 15);
    place('Mirela', 8, 5, 17);
    place('Tenn', 6, 6, 14);
    place('Rook', 8, 6, 15);
    place('Ash Captain', 7, 3, 30);
    logLine('— Round 2: your move —', 'turn');
    logLine('Wren takes the hill. Her bow reaches one tile farther.', 'good');
    logLine('Ghor shrugs off Bram\'s blow — the Captain guards him.');
    select(byName('Wren'));
    state.hover = { x: 8, y: 1 };
    state.pathPreview = [];
    updatePreview();
  } else if (name === 'battle') {
    state.round = 3;
    state.phase = 'enemy';
    place('Bram', 4, 4, 15);
    place('Wren', 4, 1, 11);
    place('Sella', 3, 5, 16);
    place('Odile', 3, 6, 19);
    place('Pip', 7, 5, 9);
    place('Ghor', 5, 4, 18);
    place('Vask', 7, 1, 12);
    place('Mirela', 8, 5, 8);
    place('Tenn', 6, 6, 17);
    place('Rook', 8, 6, 15);
    place('Ash Captain', 6, 4, 29);
    state.activeEnemy = byName('Ash Captain');
    state.cursor = { x: 6, y: 4 };
    addFloater(4, 4, '−10', '#ff8a7a', 28);
    addFloater(4, 1, 'MISS', '#b9c4d6', 24);
    addFloater(7, 5, '−4 splash', '#c9a2ff', 19);
    const a = tileCenter(8, 5), b = tileCenter(7, 5);
    state.projectiles.push({
      x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 30,
      vx: -260, vy: -140, color: '#c9a2ff',
    });
    logLine('— Round 3: Ash Company phase —', 'turn');
    logLine('Ash Captain hits Bram for 10.', 'bad');
    logLine('Vask misses Wren — rolled 81 vs 59% (forest cover −25 hit).', 'good');
    logLine('Mirela\'s hex splashes Pip for 4.', 'bad');
    state.selected = null;
    computeOverlaysClear();
    renderUnitCard(state, byName('Ash Captain'));
    refresh();
    renderUnitCard(state, byName('Ash Captain'));
  } else if (name === 'flank') {
    state.round = 4;
    place('Bram', 5, 4, 12);
    place('Wren', 4, 1, 18);
    place('Sella', 4, 5, 16);
    place('Odile', 4, 6, 19);
    place('Pip', 7, 4, 16);
    place('Ghor', 6, 4, 13);
    place('Vask', 8, 1, 6);
    place('Mirela', 8, 5, 17);
    place('Tenn', 7, 6, 17);
    place('Rook', 8, 6, 10);
    place('Ash Captain', 9, 3, 22);
    logLine('— Round 4: your move —', 'turn');
    logLine('Pip slips behind Ghor. Bram holds his gaze from the front.', 'good');
    logLine('Odile mends Sella for 3 HP.', 'good');
    const pip = byName('Pip');
    pip.moved = true;
    select(pip);
    state.hover = { x: 6, y: 4 };
    updatePreview();
  } else if (name === 'victory') {
    state.round = 6;
    place('Bram', 6, 3, 9);
    place('Wren', 5, 1, 14);
    place('Sella', 5, 5, 16);
    place('Odile', 5, 6, 19);
    place('Pip', 7, 4, 12);
    for (const n of ['Ghor', 'Vask', 'Mirela', 'Tenn', 'Rook', 'Ash Captain']) {
      const u = byName(n);
      u.hp = 0; u.alive = false;
    }
    logLine('Pip hits Ash Captain for 14 (flanked +15 hit, scout flank +5 damage). Ash Captain falls!', 'good');
    state.cursor = { x: 6, y: 3 };
    checkEnd();
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  for (const u of state.units) {
    u.flash = Math.max(0, u.flash - dt * 2.2);
    u.shake = Math.max(0, u.shake - dt * 2.6);
  }
  for (const f of state.floaters) {
    f.y -= dt * 34;
    if (f.life < 90) f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}

newGame();
requestAnimationFrame(frame);
