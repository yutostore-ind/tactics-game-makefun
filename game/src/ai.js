// Enemy AI: each raider scores every tile it can reach against every
// target it could strike from there, then takes the best trade — favouring
// kills, soft targets, cover and high ground, and refusing to stand in the
// open next to three blades for no gain. The cleric-minded hexer keeps its
// distance; the brute walks at the nearest throat.

import { reachableTiles, inRange, terrainAt, manhattan } from './board.js';
import { previewAttack } from './combat.js';

function tileSafety(unit, x, y, units) {
  let score = 0;
  const terrain = terrainAt(x, y);
  if (terrain?.cover) score += 6;          // trees are armour
  if (terrain?.high) score += 4;           // hills shoot down
  for (const foe of units) {
    if (!foe.alive || foe.side === unit.side) continue;
    const d = manhattan(x, y, foe.x, foe.y);
    if (d === 1) score -= 5;               // standing in reach hurts
    if (foe.hp <= 10 && d <= 3) score += 2; // hover near a finishable foe
  }
  return score;
}

function attackValue(unit, x, y, target, units) {
  const ghost = { ...unit, x, y };
  const preview = previewAttack(ghost, target, units);
  const expected = (preview.hitChance / 100) * Math.min(preview.damage, target.hp);
  let value = expected * 3;
  if (preview.damage >= target.hp) value += 26 * (preview.hitChance / 100); // kill
  if (target.cls === 'cleric' || target.cls === 'mage') value += 5;        // soft, vital
  if (target.cls === 'archer') value += 3;
  if (preview.splash > 0) {
    const neighbours = units.filter((u) => u.alive && u.side === target.side &&
      u.id !== target.id && manhattan(u.x, u.y, target.x, target.y) === 1).length;
    value += neighbours * preview.splash * 1.6;
  }
  return value;
}

// Plan one enemy activation: { moveTo: {x,y} | null, target: unit | null }.
export function planActivation(unit, units) {
  const foes = units.filter((u) => u.alive && u.side !== unit.side);
  if (!foes.length) return { moveTo: null, target: null };
  const reachable = reachableTiles(unit, units);
  let best = null;

  for (const node of reachable.values()) {
    const safety = tileSafety(unit, node.x, node.y, units);
    for (const target of foes) {
      if (!inRange(unit, target, node.x, node.y)) continue;
      const score = attackValue(unit, node.x, node.y, target, units) + safety;
      if (!best || score > best.score) {
        best = { score, moveTo: { x: node.x, y: node.y }, target };
      }
    }
  }
  if (best) {
    if (best.moveTo.x === unit.x && best.moveTo.y === unit.y) best.moveTo = null;
    return best;
  }

  // Nobody in reach: advance toward the nearest foe, ending on the safest
  // tile that still closes the distance. Ranged units stop at their range.
  const nearest = foes.slice().sort((a, b) =>
    manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  let bestTile = null;
  for (const node of reachable.values()) {
    const d = manhattan(node.x, node.y, nearest.x, nearest.y);
    const wanted = unit.range[1] > 1 ? Math.max(unit.range[0], unit.range[1] - 1) : 1;
    const score = -Math.abs(d - wanted) * 8 + tileSafety(unit, node.x, node.y, units);
    if (!bestTile || score > bestTile.score) bestTile = { score, x: node.x, y: node.y };
  }
  const moveTo = bestTile && (bestTile.x !== unit.x || bestTile.y !== unit.y)
    ? { x: bestTile.x, y: bestTile.y } : null;
  return { moveTo, target: null };
}
