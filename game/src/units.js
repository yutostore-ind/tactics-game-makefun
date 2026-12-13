// Unit classes and the two rosters. Every class has a silhouette, a job,
// and one rule that changes how the squad around it plays.

export const CLASSES = {
  knight: {
    name: 'Knight', glyph: 'K', hp: 34, move: 4, range: [1, 1], atk: 11,
    hit: 88, speed: 5, color: '#e8b34b', dark: '#8a6420',
    role: 'Front line. Adjacent allies take 3 less damage (Guard).',
  },
  archer: {
    name: 'Archer', glyph: 'A', hp: 18, move: 4, range: [2, 3], atk: 8,
    hit: 84, speed: 7, color: '#7fd069', dark: '#3f7a34',
    role: 'Long bow. On a hill: +1 range and +10 hit.',
  },
  mage: {
    name: 'Mage', glyph: 'M', hp: 18, move: 4, range: [1, 2], atk: 10,
    hit: 82, speed: 6, color: '#b388ff', dark: '#5e3fa3', splash: 4,
    role: 'Ember bolt splashes 4 damage onto enemies beside the target.',
  },
  cleric: {
    name: 'Cleric', glyph: 'C', hp: 21, move: 4, range: [1, 2], atk: 5,
    hit: 86, speed: 6, color: '#f2e6c9', dark: '#9a8a5f', heal: 13,
    role: 'Mends an ally for 13 HP instead of attacking (click the ally).',
  },
  scout: {
    name: 'Scout', glyph: 'S', hp: 22, move: 6, range: [1, 1], atk: 9,
    hit: 90, speed: 9, color: '#4fd8e8', dark: '#1f7a8a',
    role: 'Fast feet. Flanking hits deal +5 damage.',
  },
  brute: {
    name: 'Brute', glyph: 'B', hp: 30, move: 3, range: [1, 1], atk: 10,
    hit: 80, speed: 4, color: '#e85d4f', dark: '#8a2f26',
    role: 'Slow wall of muscle. Do not trade blows with it.',
  },
  hexer: {
    name: 'Hexer', glyph: 'H', hp: 17, move: 4, range: [1, 2], atk: 9,
    hit: 82, speed: 6, color: '#ff7ab8', dark: '#9a3465', splash: 4,
    role: 'Ash hex splashes like the mage bolt.',
  },
  captain: {
    name: 'Captain', glyph: '★', hp: 30, move: 4, range: [1, 1], atk: 10,
    hit: 88, speed: 7, color: '#ffcf3f', dark: '#8a6d1a',
    role: 'The Ash Captain. Adjacent allies take 3 less damage.',
  },
};

let nextId = 1;

export function makeUnit(cls, side, x, y, name, overrides = {}) {
  const base = { ...CLASSES[cls], ...overrides };
  return {
    id: nextId++, cls, side, x, y, name,
    hp: base.hp, maxHp: base.hp, move: base.move, atk: base.atk,
    hit: base.hit, speed: base.speed, range: [...base.range],
    splash: base.splash ?? 0, heal: base.heal ?? 0,
    color: base.color, dark: base.dark, glyph: base.glyph,
    moved: false, acted: false, alive: true, flash: 0, shake: 0,
  };
}

// The Ashen Ford: five Emberline regulars hold the west bank against the
// Ash Company's raiding party. Positions are chosen so turn one already
// offers a choice — rush the ford, take the hill, or hold the trees.
export function startingRoster() {
  nextId = 1;
  return [
    makeUnit('knight', 'player', 1, 3, 'Bram'),
    makeUnit('archer', 'player', 0, 1, 'Wren'),
    makeUnit('mage', 'player', 0, 5, 'Sella'),
    makeUnit('cleric', 'player', 1, 6, 'Odile'),
    makeUnit('scout', 'player', 2, 5, 'Pip'),
    makeUnit('brute', 'enemy', 8, 3, 'Ghor'),
    makeUnit('archer', 'enemy', 9, 1, 'Vask', { hp: 15, atk: 7 }),
    makeUnit('hexer', 'enemy', 9, 5, 'Mirela'),
    makeUnit('scout', 'enemy', 7, 6, 'Tenn', { hp: 17, atk: 7 }),
    makeUnit('archer', 'enemy', 8, 6, 'Rook', { hp: 15, atk: 7 }),
    makeUnit('captain', 'enemy', 9, 3, 'Ash Captain'),
  ];
}

export function turnOrder(units) {
  return units.filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
}

export function sideAlive(units, side) {
  return units.some((u) => u.alive && u.side === side);
}
