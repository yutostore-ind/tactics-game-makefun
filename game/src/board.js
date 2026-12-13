// The map: terrain, movement costs, reachability and attack ranges.
// Pure functions over plain data so the rules can be tested headlessly.

export const COLS = 10;
export const ROWS = 8;

// . plain   T forest (cover, cost 2)   ^ hill (high ground)
// ~ river (impassable)   # ruin wall (impassable, blocks nothing else)
const MAP_ROWS = [
  '..T...T...',
  '.T..^^..T.',
  '....^^....',
  '..T.~~..#.',
  '..#....T..',
  '.T...~~...',
  '....T...T.',
  '..T....T..',
];

export const TERRAIN = {
  '.': { name: 'Plain', cost: 1, cover: 0, passable: true },
  T: { name: 'Forest', cost: 2, cover: 25, passable: true },
  '^': { name: 'Hill', cost: 2, cover: 0, passable: true, high: true },
  '~': { name: 'River', cost: Infinity, cover: 0, passable: false },
  '#': { name: 'Ruin wall', cost: Infinity, cover: 0, passable: false },
};

export function terrainAt(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[MAP_ROWS[y][x]];
}

export function tileChar(x, y) {
  return MAP_ROWS[y][x];
}

export const key = (x, y) => `${x},${y}`;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) ?? null;
}

// Dijkstra over terrain costs. Enemies block the path entirely; allies may
// be passed through but not stopped on. Returns Map key -> {x,y,cost,from}.
export function reachableTiles(unit, units) {
  const dist = new Map();
  const start = key(unit.x, unit.y);
  dist.set(start, { x: unit.x, y: unit.y, cost: 0, from: null });
  const queue = [dist.get(start)];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const terrain = terrainAt(nx, ny);
      if (!terrain || !terrain.passable) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = cur.cost + terrain.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!dist.has(k) || cost < dist.get(k).cost) {
        const node = { x: nx, y: ny, cost, from: key(cur.x, cur.y) };
        dist.set(k, node);
        queue.push(node);
      }
    }
  }
  // Cannot end the move on an occupied tile (own start tile excepted).
  for (const [k, node] of dist) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant.id !== unit.id) dist.delete(k);
  }
  return dist;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? reachable.get(node.from) : null;
  }
  return path;
}

// Effective attack range: an archer standing on a hill shoots one farther.
export function effectiveRange(unit) {
  const [lo, hi] = unit.range;
  const bonus = unit.cls === 'archer' && terrainAt(unit.x, unit.y)?.high ? 1 : 0;
  return [lo, hi + bonus];
}

export function inRange(attacker, target, fromX = attacker.x, fromY = attacker.y) {
  const [lo, hi] = effectiveRange({ ...attacker, x: fromX, y: fromY });
  const d = manhattan(fromX, fromY, target.x, target.y);
  return d >= lo && d <= hi;
}

// Every tile the unit could strike from where it stands (for the overlay).
export function rangeTiles(unit) {
  const [lo, hi] = effectiveRange(unit);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}

// A flank: an ally of the attacker stands on the opposite side of the
// defender, so the defender cannot face both.
export function isFlanked(attacker, defender, units) {
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  if (Math.abs(defender.x - attacker.x) + Math.abs(defender.y - attacker.y) !== 1) return false;
  const beyond = unitAt(units, defender.x + dx, defender.y + dy);
  return Boolean(beyond && beyond.side === attacker.side && beyond.id !== attacker.id);
}
