// Unit classes: five banner heroes and the ash-raider kinds they face.
// Every class has a distinct silhouette (drawn in render.js), a weapon range
// band, and one signature ability the forecast panel can explain.

export const CLASSES = {
  knight: {
    label: 'Knight', glyph: '♞', hp: 30, atk: 11, def: 6, move: 4, speed: 5,
    range: [1, 1], hit: 90, crit: 5, magic: false,
    ability: { id: 'shieldwall', name: 'Shieldwall', text: 'Adjacent allies gain +3 defence while Bram stands beside them.' },
    blurb: 'Armoured anchor. Slow, nearly unbreakable, shields friends beside him.',
  },
  rider: {
    label: 'Rider', glyph: '♜', hp: 24, atk: 10, def: 3, move: 7, speed: 9,
    range: [1, 1], hit: 88, crit: 10, magic: false,
    ability: { id: 'charge', name: 'Ember Charge', text: '+1 damage for every 2 tiles moved this turn before striking.' },
    blurb: 'Lance rider. Crosses the field in a breath and hits hardest at full gallop.',
  },
  archer: {
    label: 'Archer', glyph: '♝', hp: 20, atk: 9, def: 2, move: 5, speed: 8,
    range: [2, 3], hit: 92, crit: 15, magic: false,
    ability: { id: 'longshot', name: 'Longshot', text: 'From a hill, range grows to 4 and shots ignore half of cover.' },
    blurb: 'Longbow scout. Deadly from high ground, helpless up close.',
  },
  mage: {
    label: 'Mage', glyph: '♟', hp: 18, atk: 12, def: 1, move: 5, speed: 6,
    range: [1, 2], hit: 85, crit: 10, magic: true,
    ability: { id: 'nova', name: 'Ember Nova', text: 'Her strike also scorches foes beside the target for half damage.' },
    blurb: 'Ember mage. Magic ignores armour; her fire splashes onto neighbours.',
  },
  cleric: {
    label: 'Cleric', glyph: '✚', hp: 21, atk: 6, def: 2, move: 5, speed: 7,
    range: [1, 2], hit: 90, crit: 0, magic: true,
    ability: { id: 'mend', name: 'Mend', text: 'Instead of attacking, restore 12 HP to an ally within 2 tiles.' },
    blurb: 'Field cleric. Keeps the banner standing; her light also stings.',
  },

  brute: {
    label: 'Ash Brute', glyph: '♟', hp: 30, atk: 12, def: 3, move: 4, speed: 4,
    range: [1, 1], hit: 82, crit: 5, magic: false,
    ability: { id: 'none', name: 'Heavy maul', text: 'Slow swings that cave in armour and morale alike.' },
    blurb: 'A wall of muscle with a maul.',
  },
  skirmisher: {
    label: 'Skirmisher', glyph: '♞', hp: 20, atk: 9, def: 2, move: 6, speed: 10,
    range: [1, 1], hit: 90, crit: 12, magic: false,
    ability: { id: 'none', name: 'Quick knives', text: 'Fast feet, faster knives. Strikes before most can answer.' },
    blurb: 'Raider with twin knives; hunts the wounded.',
  },
  'archer-foe': {
    label: 'Ash Archer', glyph: '♝', hp: 18, atk: 9, def: 1, move: 5, speed: 8,
    range: [2, 3], hit: 88, crit: 10, magic: false,
    ability: { id: 'none', name: 'Ash arrows', text: 'Keeps her distance and peppers whoever crosses open ground.' },
    blurb: 'Raider bowman on the far bank.',
  },
  hexer: {
    label: 'Hexer', glyph: '♜', hp: 17, atk: 11, def: 1, move: 5, speed: 6,
    range: [1, 2], hit: 84, crit: 8, magic: true,
    ability: { id: 'none', name: 'Cinder hex', text: 'Cinder magic that ignores armour, like your mage\'s fire.' },
    blurb: 'Ash cultist; armour means nothing to her hexes.',
  },
  warchief: {
    label: 'Warchief Brakka', glyph: '♚', hp: 40, atk: 14, def: 5, move: 5, speed: 7,
    range: [1, 1], hit: 88, crit: 10, magic: false,
    ability: { id: 'dread', name: 'Dread Standard', text: 'While Brakka stands, raiders beside him gain +2 attack.' },
    blurb: 'The Ashen Standard himself. Bring him down and the raid breaks.',
  },
};

// The five heroes, in roster order. Names are ours; classes give the stats.
export const HEROES = [
  { name: 'Bram', cls: 'knight' },
  { name: 'Ysolt', cls: 'rider' },
  { name: 'Fen', cls: 'archer' },
  { name: 'Mira', cls: 'mage' },
  { name: 'Sella', cls: 'cleric' },
];

const FOE_NAMES = {
  brute: ['Ghor', 'Maw', 'Tusk', 'Rusk'],
  skirmisher: ['Vex', 'Slink', 'Pell', 'Quill', 'Dart'],
  'archer-foe': ['Sable', 'Rook', 'Wren'],
  hexer: ['Odra', 'Cinder', 'Maev'],
  warchief: ['Brakka'],
};

let nextId = 1;

export function makeUnit({ name, cls, side, x, y, level = 1, hpBonus = 0, atkBonus = 0 }) {
  const base = CLASSES[cls];
  const maxHp = base.hp + hpBonus;
  return {
    id: nextId++,
    name, cls, side, x, y,
    level,
    maxHp, hp: maxHp,
    atk: base.atk + atkBonus,
    def: base.def,
    move: base.move,
    speed: base.speed,
    range: [...base.range],
    hit: base.hit,
    crit: base.crit,
    magic: base.magic,
    xp: 0,
    alive: true,
    acted: false,
    movedTiles: 0,
  };
}

export function foeName(cls, index) {
  const pool = FOE_NAMES[cls] || ['Raider'];
  return pool[index % pool.length];
}

export function classOf(unit) {
  return CLASSES[unit.cls];
}
