// Combat maths: the same preview the player sees is the roll that resolves,
// and every modifier carries its reason so a miss always explains itself.

import { terrainAt, isFlanked, manhattan } from './board.js';

export function guardReduction(defender, units) {
  const guarded = units.some((u) =>
    u.alive && u.side === defender.side && u.id !== defender.id &&
    (u.cls === 'knight' || u.cls === 'captain') &&
    manhattan(u.x, u.y, defender.x, defender.y) === 1);
  return guarded ? 3 : 0;
}

// Returns { hitChance, damage, splash, reasons[] } for attacker -> defender.
export function previewAttack(attacker, defender, units) {
  const reasons = [];
  let hitChance = attacker.hit;
  let damage = attacker.atk;

  const cover = terrainAt(defender.x, defender.y)?.cover ?? 0;
  if (cover > 0) {
    hitChance -= cover;
    reasons.push(`forest cover −${cover} hit`);
  }
  if (terrainAt(attacker.x, attacker.y)?.high && !terrainAt(defender.x, defender.y)?.high) {
    hitChance += 10;
    reasons.push('high ground +10 hit');
  }
  if (isFlanked(attacker, defender, units)) {
    hitChance += 15;
    reasons.push('flanked +15 hit');
    if (attacker.cls === 'scout') {
      damage += 5;
      reasons.push('scout flank +5 damage');
    }
  }
  const guard = guardReduction(defender, units);
  if (guard > 0) {
    damage = Math.max(1, damage - guard);
    reasons.push(`guarded −${guard} damage`);
  }
  hitChance = Math.max(5, Math.min(98, hitChance));
  return { hitChance, damage, splash: attacker.splash, reasons };
}

// Resolve one attack. rng() must return [0,1). Returns an event describing
// exactly what happened, including why, for the log and floating text.
export function resolveAttack(attacker, defender, units, rng = Math.random) {
  const preview = previewAttack(attacker, defender, units);
  const roll = Math.floor(rng() * 100) + 1;
  const hit = roll <= preview.hitChance;
  const event = {
    attacker, defender, hit, roll, ...preview,
    dealt: 0, splashed: [], killed: false,
  };
  if (!hit) return event;
  event.dealt = Math.min(preview.damage, defender.hp);
  defender.hp -= preview.damage;
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.alive = false;
    event.killed = true;
  }
  if (preview.splash > 0) {
    for (const other of units) {
      if (!other.alive || other.side !== defender.side || other.id === defender.id) continue;
      if (manhattan(other.x, other.y, defender.x, defender.y) !== 1) continue;
      const dealt = Math.min(preview.splash, other.hp);
      other.hp -= preview.splash;
      if (other.hp <= 0) { other.hp = 0; other.alive = false; }
      event.splashed.push({ unit: other, dealt, killed: !other.alive });
    }
  }
  return event;
}

export function resolveHeal(cleric, ally) {
  const dealt = Math.min(cleric.heal, ally.maxHp - ally.hp);
  ally.hp += dealt;
  return { healer: cleric, ally, dealt };
}

export function describeAttack(event) {
  const a = event.attacker.name, d = event.defender.name;
  const why = event.reasons.length ? ` (${event.reasons.join(', ')})` : '';
  if (!event.hit) {
    return `${a} misses ${d} — rolled ${event.roll} vs ${event.hitChance}%${why}.`;
  }
  let line = `${a} hits ${d} for ${event.dealt}${why}.`;
  if (event.killed) line += ` ${d} falls!`;
  for (const s of event.splashed) {
    line += ` Splash burns ${s.unit.name} for ${s.dealt}${s.killed ? ' — down!' : ''}.`;
  }
  return line;
}
