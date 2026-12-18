// rules.js - the duel itself: turns, energy, combos and the lane clash.
// Pure state transitions. Every function returns event strings for the
// battle log, so the renderer never has to guess what just happened.
import { LANES, buildDeck, mulberry32, suitAdvantage } from "./cards.js";

export const MAX_ROUNDS = 9;
export const HAND_SIZE = 5;

export function newDuel({ seed = 1, foeLife = 24, foeName = "the Warden" } = {}) {
  const rng = mulberry32(seed);
  const side = (life) => ({
    life, shield: 0, energy: 1, deck: buildDeck(rng), hand: [],
    lanes: [null, null, null], playedThisTurn: [], damageDealt: 0,
  });
  const state = {
    rng, round: 1, phase: "player", foeName,
    // The player commits first and the Warden answers with full
    // information, so the player holds one extra energy every round.
    player: side(26), foe: side(foeLife),
    log: [], bestCombo: 0, winner: null, endReason: "",
  };
  state.player.energy = 2;
  drawUpTo(state, "player");
  drawUpTo(state, "foe");
  pushLog(state, `Round 1. ${foeName} plays with an open hand: read it, then counter it.`);
  return state;
}

export function pushLog(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

export function drawUpTo(state, who) {
  const s = state[who];
  while (s.hand.length < HAND_SIZE && s.deck.length > 0) s.hand.push(s.deck.pop());
}

function drawCards(state, who, n) {
  const s = state[who];
  for (let i = 0; i < n && s.deck.length > 0 && s.hand.length < 8; i++) {
    s.hand.push(s.deck.pop());
  }
}

function dealDamage(state, targetWho, amount, pierce, sourceName) {
  const target = state[targetWho];
  let left = amount;
  if (!pierce && target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed;
    left -= absorbed;
    if (absorbed > 0) pushLog(state, `${sourceName}: ${absorbed} stopped by Shield.`);
  }
  target.life -= left;
  const attacker = targetWho === "player" ? state.foe : state.player;
  attacker.damageDealt += left;
  return left;
}

// Effective clash strength of a lane card against the card facing it.
export function lanePower(state, who, laneIndex) {
  const card = state[who].lanes[laneIndex];
  if (!card) return 0;
  const other = who === "player" ? "foe" : "player";
  const facing = state[other].lanes[laneIndex];
  let power = card.power + (card.bonus || 0);
  power += suitAdvantage(card.suit, facing ? facing.suit : null);
  if (LANES[laneIndex].favor === card.suit) power += 1;
  return power;
}

export function canPlay(state, who, card, laneIndex) {
  const s = state[who];
  if (card.cost > s.energy) return "Not enough energy";
  if (card.kind === "unit") {
    if (laneIndex === null || laneIndex === undefined) return "Pick a lane";
    if (s.lanes[laneIndex]) return "That lane is taken";
  }
  return "";
}

// Plays one card from hand. laneIndex is required for units, ignored
// for spells. Returns an error string, or "" on success.
export function playCard(state, who, uid, laneIndex) {
  const s = state[who];
  const at = s.hand.findIndex((c) => c.uid === uid);
  if (at < 0) return "Card not in hand";
  const card = s.hand[at];
  const problem = canPlay(state, who, card, laneIndex);
  if (problem) return problem;
  s.hand.splice(at, 1);
  s.energy -= card.cost;
  s.playedThisTurn.push(card);
  const label = who === "player" ? "You play" : `${state.foeName} plays`;
  if (card.kind === "unit") {
    s.lanes[laneIndex] = card;
    pushLog(state, `${label} ${card.name} (${card.power}) on the ${LANES[laneIndex].name}.`);
  } else {
    pushLog(state, `${label} ${card.name}.`);
  }
  applyAbility(state, who, card);
  checkEnd(state);
  return "";
}

function applyAbility(state, who, card) {
  const s = state[who];
  const otherWho = who === "player" ? "foe" : "player";
  switch (card.ability) {
    case "draw": drawCards(state, who, 1); break;
    case "mend": s.life = Math.min(30, s.life + 3); break;
    case "shield": s.shield += 2; break;
    case "surge": s.energy += 1; break;
    case "surge2": s.energy += 2; break;
    case "blast": dealDamage(state, otherWho, card.power, false, card.name); break;
    case "drain":
      dealDamage(state, otherWho, 3, false, card.name);
      s.life = Math.min(30, s.life + 3);
      break;
    case "echo":
      for (const laneCard of s.lanes) if (laneCard) laneCard.bonus += 2;
      break;
    case "rally":
      for (const laneCard of s.lanes) if (laneCard && laneCard.uid !== card.uid) laneCard.bonus += 1;
      break;
    default: break; // pierce and plain cards act in the clash
  }
}

// Combo check for one side's turn: Harmony rewards a suit pair, a
// Crescendo rewards three plays in strictly rising cost.
export function comboBonus(state, who) {
  const played = state[who].playedThisTurn;
  const bySuit = {};
  for (const card of played) bySuit[card.suit] = (bySuit[card.suit] || 0) + 1;
  const harmonySuits = Object.keys(bySuit).filter((suit) => bySuit[suit] >= 2);
  const costs = played.map((c) => c.cost);
  let crescendo = false;
  for (let i = 0; i + 2 < costs.length; i++) {
    if (costs[i] < costs[i + 1] && costs[i + 1] < costs[i + 2]) crescendo = true;
  }
  return { harmonySuits, crescendo, size: played.length };
}

function applyCombos(state, who) {
  const s = state[who];
  const { harmonySuits, crescendo, size } = comboBonus(state, who);
  if (who === "player") state.bestCombo = Math.max(state.bestCombo, size);
  for (const suit of harmonySuits) {
    for (const laneCard of s.lanes) {
      if (laneCard && laneCard.suit === suit) laneCard.bonus += 2;
    }
    pushLog(state, `Harmony of ${suit}: those lane cards fight at +2.`);
  }
  if (crescendo) {
    drawCards(state, who, 1);
    s.life = Math.min(30, s.life + 2);
    pushLog(state, "Crescendo: rising costs draw a card and mend 2.");
  }
}

// Resolves all three lanes after both sides have played. The stronger
// card deals the difference to the losing side; an unopposed card
// deals its full power. Returns one clash record per lane for display.
export function resolveClash(state) {
  applyCombos(state, "player");
  applyCombos(state, "foe");
  const records = [];
  for (let lane = 0; lane < 3; lane++) {
    const mine = state.player.lanes[lane];
    const theirs = state.foe.lanes[lane];
    const myPower = lanePower(state, "player", lane);
    const foePower = lanePower(state, "foe", lane);
    let record = { lane, myPower, foePower, hurt: null, amount: 0 };
    if (mine && theirs) {
      if (myPower > foePower) {
        record.amount = dealDamage(state, "foe", myPower - foePower, mine.ability === "pierce", mine.name);
        record.hurt = "foe";
      } else if (foePower > myPower) {
        record.amount = dealDamage(state, "player", foePower - myPower, theirs.ability === "pierce", theirs.name);
        record.hurt = "player";
      } else {
        pushLog(state, `${LANES[lane].name}: ${myPower} meets ${foePower}. A dead heat.`);
      }
    } else if (mine) {
      record.amount = dealDamage(state, "foe", myPower, mine.ability === "pierce", mine.name);
      record.hurt = "foe";
    } else if (theirs) {
      record.amount = dealDamage(state, "player", foePower, theirs.ability === "pierce", theirs.name);
      record.hurt = "player";
    }
    if (record.hurt) {
      pushLog(state, `${LANES[lane].name}: ${myPower} vs ${foePower}, ${record.amount} damage lands.`);
    }
    records.push(record);
    state.player.lanes[lane] = null;
    state.foe.lanes[lane] = null;
  }
  return records;
}

export function checkEnd(state) {
  if (state.winner) return state.winner;
  if (state.foe.life <= 0 && state.player.life <= 0) {
    state.winner = state.player.life >= state.foe.life ? "player" : "foe";
    state.endReason = "Both banners fell; the higher life total stands.";
  } else if (state.foe.life <= 0) {
    state.winner = "player";
    state.endReason = `${state.foeName} is swept from the table.`;
  } else if (state.player.life <= 0) {
    state.winner = "foe";
    state.endReason = "Your banner goes under the tide.";
  } else if (state.round > MAX_ROUNDS) {
    state.winner = state.player.life >= state.foe.life ? "player" : "foe";
    state.endReason = `Nine rounds done. Life decides it: ${state.player.life} to ${state.foe.life}.`;
  }
  if (state.winner) state.phase = "over";
  return state.winner;
}

// Starts the next round: energy grows by one (cap 6), hands refill.
export function nextRound(state) {
  state.round += 1;
  if (checkEnd(state)) return;
  for (const who of ["player", "foe"]) {
    const s = state[who];
    s.energy = Math.min(6, state.round + (who === "player" ? 1 : 0));
    s.playedThisTurn = [];
    drawUpTo(state, who);
  }
  state.phase = "player";
  pushLog(state, `Round ${state.round}. Energy ${state.player.energy}.`);
}
