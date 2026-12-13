// Headless rules tests: movement, terrain, combat maths, AI plans, and a
// full simulated battle (greedy player vs the real enemy AI) proving the
// game loop terminates with a winner.
import assert from 'node:assert';
import { startingRoster, sideAlive } from '../game/src/units.js';
import {
  reachableTiles, pathTo, inRange, rangeTiles, terrainAt, key,
} from '../game/src/board.js';
import { previewAttack, resolveAttack, resolveHeal } from '../game/src/combat.js';
import { planActivation } from '../game/src/ai.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

check('roster is 5 vs 6 and everyone starts alive', () => {
  const units = startingRoster();
  assert.equal(units.filter((u) => u.side === 'player').length, 5);
  assert.equal(units.filter((u) => u.side === 'enemy').length, 6);
  assert.ok(units.every((u) => u.alive && u.hp === u.maxHp));
});

check('movement respects terrain cost and impassable tiles', () => {
  const units = startingRoster();
  const bram = units.find((u) => u.name === 'Bram');
  const reach = reachableTiles(bram, units);
  assert.ok(reach.has(key(1, 3)), 'start tile reachable');
  for (const node of reach.values()) {
    assert.ok(terrainAt(node.x, node.y).passable, `impassable in reach ${node.x},${node.y}`);
    assert.ok(node.cost <= bram.move);
  }
  const pip = units.find((u) => u.name === 'Pip');
  const pipReach = reachableTiles(pip, units);
  assert.ok(pipReach.size > reach.size, 'scout outruns knight');
  const path = pathTo(pipReach, 4, 4);
  assert.ok(path.length >= 2 && path[0].x === pip.x);
});

check('archer minimum range and hill bonus', () => {
  const units = startingRoster();
  const wren = units.find((u) => u.name === 'Wren');
  const adjacent = { ...units[5], x: wren.x + 1, y: wren.y };
  assert.equal(inRange(wren, adjacent), false, 'cannot shoot point blank');
  wren.x = 4; wren.y = 1; // hill
  const far = { ...units[5], x: 8, y: 1 };
  assert.equal(inRange(wren, far), true, 'hill extends bow to 4');
  assert.ok(rangeTiles(wren).length > 12);
});

check('forest cover, high ground, flank and guard explain the preview', () => {
  const units = startingRoster();
  const bram = units.find((u) => u.name === 'Bram');
  const ghor = units.find((u) => u.name === 'Ghor');
  const captain = units.find((u) => u.name === 'Ash Captain');
  const pip = units.find((u) => u.name === 'Pip');
  bram.x = 5; bram.y = 3;
  ghor.x = 6; ghor.y = 3;
  captain.x = 7; captain.y = 3; // guards Ghor
  let preview = previewAttack(bram, ghor, units);
  assert.equal(preview.damage, bram.atk - 3, 'guard shaves 3');
  assert.ok(preview.reasons.some((r) => r.includes('guarded')));
  pip.x = 7; pip.y = 3; captain.x = 9; captain.y = 3;
  preview = previewAttack(pip, ghor, units);
  assert.equal(preview.damage, pip.atk + 5, 'scout flank bonus');
  assert.ok(preview.hitChance >= 98 - 0 && preview.reasons.some((r) => r.includes('flanked')));
  const vask = units.find((u) => u.name === 'Vask');
  vask.x = 8; vask.y = 1; // forest
  const wren = units.find((u) => u.name === 'Wren');
  wren.x = 5; wren.y = 1; // hill, distance 3
  preview = previewAttack(wren, vask, units);
  assert.equal(preview.hitChance, wren.hit - 25 + 10);
});

check('resolveAttack hits, misses, splashes and kills deterministically', () => {
  const units = startingRoster();
  const sella = units.find((u) => u.name === 'Sella');
  const ghor = units.find((u) => u.name === 'Ghor');
  const captain = units.find((u) => u.name === 'Ash Captain');
  sella.x = 5; sella.y = 3; ghor.x = 6; ghor.y = 3; captain.x = 6; captain.y = 4;
  ghor.hp = 5;
  const event = resolveAttack(sella, ghor, units, () => 0.01);
  assert.ok(event.hit && event.killed && !ghor.alive);
  assert.equal(event.splashed.length, 1);
  assert.equal(captain.hp, captain.maxHp - 4);
  const miss = resolveAttack(sella, captain, units, () => 0.999);
  assert.equal(miss.hit, false);
  assert.equal(miss.dealt, 0);
});

check('heal caps at max HP', () => {
  const units = startingRoster();
  const odile = units.find((u) => u.name === 'Odile');
  const bram = units.find((u) => u.name === 'Bram');
  bram.hp = bram.maxHp - 3;
  const event = resolveHeal(odile, bram);
  assert.equal(event.dealt, 3);
  assert.equal(bram.hp, bram.maxHp);
});

check('enemy AI advances and strikes when it can', () => {
  const units = startingRoster();
  const ghor = units.find((u) => u.name === 'Ghor');
  const plan = planActivation(ghor, units);
  assert.ok(plan.moveTo, 'brute advances toward the squad');
  assert.ok(plan.moveTo.x < ghor.x, 'toward the west bank');
  const bram = units.find((u) => u.name === 'Bram');
  bram.x = ghor.x - 2; bram.y = ghor.y;
  const plan2 = planActivation(ghor, units);
  assert.ok(plan2.target, 'brute finds a target in reach');
});

check('a full simulated battle terminates with a winner', () => {
  const units = startingRoster();
  let seed = 42;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let rounds = 0;
  while (sideAlive(units, 'player') && sideAlive(units, 'enemy') && rounds < 60) {
    rounds++;
    for (const side of ['player', 'enemy']) {
      for (const unit of units.filter((u) => u.alive && u.side === side)) {
        if (!sideAlive(units, 'player') || !sideAlive(units, 'enemy')) break;
        if (unit.heal > 0) {
          const wounded = units
            .filter((u) => u.alive && u.side === side && u.id !== unit.id &&
              u.hp < u.maxHp - 4 && inRange(unit, u))
            .sort((a, b) => a.hp - b.hp)[0];
          if (wounded) { resolveHeal(unit, wounded); continue; }
        }
        const plan = planActivation(unit, units);
        if (plan.moveTo) { unit.x = plan.moveTo.x; unit.y = plan.moveTo.y; }
        let target = plan.target;
        if (target && (!target.alive || !inRange(unit, target))) target = null;
        if (target) resolveAttack(unit, target, units, rng);
      }
    }
  }
  assert.ok(rounds < 60, `battle ended in ${rounds} rounds`);
  assert.ok(sideAlive(units, 'player') !== sideAlive(units, 'enemy'), 'exactly one side stands');
  console.log(`   simulated battle: ${rounds} rounds, ` +
    `${sideAlive(units, 'player') ? 'Emberline' : 'Ash Company'} wins`);
});

console.log(`\n${passed} tests passed`);
