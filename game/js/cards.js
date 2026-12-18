// cards.js - the suits, the card pool and deck building for Tidebound Duels.
// Three suits chase each other in a ring: Tide douses Ember, Ember burns
// Gale, Gale scatters Tide. A card with the winning suit fights at +2.

export const SUITS = {
  tide:  { name: "Tide",  glyph: "≋", beats: "ember", color: "#2ec5e8", deep: "#0b5e7a" },
  ember: { name: "Ember", glyph: "♨", beats: "gale",  color: "#ff8a3d", deep: "#8a3405" },
  gale:  { name: "Gale",  glyph: "༄", beats: "tide",  color: "#7ee08a", deep: "#1e6b34" },
};

export const LANES = [
  { name: "Sunken Reef",  favor: "tide",  hint: "Tide cards fight at +1 here" },
  { name: "Ashen Steps",  favor: "ember", hint: "Ember cards fight at +1 here" },
  { name: "Sky Perch",    favor: "gale",  hint: "Gale cards fight at +1 here" },
];

// kind "unit" claims a lane and clashes; kind "spell" resolves at once.
// power is a unit's clash strength, or a spell's size where it applies.
export const POOL = [
  { id: "reef-warden",  name: "Reef Warden",   suit: "tide",  cost: 2, power: 3, kind: "unit",  ability: "shield", text: "On play: gain 2 Shield." },
  { id: "mist-reader",  name: "Mist Reader",   suit: "tide",  cost: 1, power: 1, kind: "unit",  ability: "draw",   text: "On play: draw a card." },
  { id: "deep-current", name: "Deep Current",  suit: "tide",  cost: 3, power: 4, kind: "unit",  ability: "",       text: "Steady as the undertow." },
  { id: "tidecaller",   name: "Tidecaller",    suit: "tide",  cost: 4, power: 5, kind: "unit",  ability: "mend",   text: "On play: mend 3 life." },
  { id: "undertow",     name: "Undertow",      suit: "tide",  cost: 2, power: 2, kind: "spell", ability: "blast",  text: "Deal 2 damage to the foe." },
  { id: "second-wave",  name: "Second Wave",   suit: "tide",  cost: 3, power: 0, kind: "spell", ability: "echo",   text: "Your lane cards fight at +2." },
  { id: "cinder-imp",   name: "Cinder Imp",    suit: "ember", cost: 1, power: 2, kind: "unit",  ability: "",       text: "Small, loud, flammable." },
  { id: "ash-duelist",  name: "Ash Duelist",   suit: "ember", cost: 2, power: 3, kind: "unit",  ability: "pierce", text: "Pierce: clash damage ignores Shield." },
  { id: "kiln-brute",   name: "Kiln Brute",    suit: "ember", cost: 4, power: 6, kind: "unit",  ability: "",       text: "It does not knock." },
  { id: "spark-thief",  name: "Spark Thief",   suit: "ember", cost: 2, power: 2, kind: "unit",  ability: "surge",  text: "On play: gain 1 energy." },
  { id: "flare-up",     name: "Flare Up",      suit: "ember", cost: 1, power: 1, kind: "spell", ability: "blast",  text: "Deal 1 damage to the foe." },
  { id: "wildfire",     name: "Wildfire",      suit: "ember", cost: 5, power: 4, kind: "spell", ability: "blast",  text: "Deal 4 damage to the foe." },
  { id: "zephyr-scout", name: "Zephyr Scout",  suit: "gale",  cost: 1, power: 1, kind: "unit",  ability: "draw",   text: "On play: draw a card." },
  { id: "thorn-rider",  name: "Thorn Rider",   suit: "gale",  cost: 3, power: 4, kind: "unit",  ability: "pierce", text: "Pierce: clash damage ignores Shield." },
  { id: "storm-herald", name: "Storm Herald",  suit: "gale",  cost: 5, power: 7, kind: "unit",  ability: "rally",  text: "On play: your other lane cards +1." },
  { id: "gust-dancer",  name: "Gust Dancer",   suit: "gale",  cost: 2, power: 3, kind: "unit",  ability: "mend",   text: "On play: mend 3 life." },
  { id: "crosswind",    name: "Crosswind",     suit: "gale",  cost: 2, power: 0, kind: "spell", ability: "surge2", text: "Gain 2 energy this turn." },
  { id: "skyfall",      name: "Skyfall",       suit: "gale",  cost: 4, power: 3, kind: "spell", ability: "drain",  text: "Deal 3, mend 3." },
];

let uidCounter = 1;
export function makeCard(defId) {
  const def = POOL.find((c) => c.id === defId);
  return { ...def, uid: uidCounter++, bonus: 0 };
}

// Deterministic shuffle so a seeded demo table always looks the same.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildDeck(rng) {
  const recipe = [
    "reef-warden", "reef-warden", "mist-reader", "mist-reader", "deep-current",
    "tidecaller", "undertow", "undertow", "second-wave",
    "cinder-imp", "cinder-imp", "ash-duelist", "ash-duelist", "kiln-brute",
    "spark-thief", "flare-up", "flare-up", "wildfire",
    "zephyr-scout", "zephyr-scout", "thorn-rider", "storm-herald",
    "gust-dancer", "gust-dancer", "crosswind", "skyfall",
    "deep-current", "kiln-brute", "thorn-rider", "tidecaller",
  ];
  const deck = recipe.map(makeCard);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function suitAdvantage(attackerSuit, defenderSuit) {
  if (!defenderSuit) return 0;
  return SUITS[attackerSuit].beats === defenderSuit ? 2 : 0;
}
