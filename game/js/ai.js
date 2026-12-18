// ai.js - the Warden's brain. It plays an open hand, so its choices
// must be readable: it defends the lane you threaten hardest, hunts
// suit advantage, and saves its biggest spell for a killing blow.
// Difficulty is how often it takes the best line instead of a fair one.
import { LANES, suitAdvantage } from "./cards.js";
import { lanePower } from "./rules.js";

function unitScore(state, card, lane) {
  const facing = state.player.lanes[lane];
  let score = card.power * 2 - card.cost;
  if (LANES[lane].favor === card.suit) score += 2;
  if (facing) {
    score += suitAdvantage(card.suit, facing.suit) * 2;
    const threat = lanePower(state, "player", lane);
    // Blocking a lane that would hit for a lot is worth real points,
    // and exactly matching or beating the threat is worth more.
    score += Math.min(threat, 6);
    if (card.power >= threat) score += 4;
  } else {
    score += 3; // an open lane hits face for full power
  }
  if (card.ability === "pierce" && state.player.shield > 0) score += 3;
  if (card.ability === "draw" || card.ability === "surge") score += 2;
  if (card.ability === "mend" && state.foe.life <= 12) score += 4;
  if (card.ability === "shield" && state.foe.life <= 10) score += 3;
  return score;
}

function spellScore(state, card) {
  const foe = state.foe;
  switch (card.ability) {
    case "blast":
      if (card.power >= state.player.life) return 100; // take the kill
      return card.power * 2 - card.cost + (state.player.life <= 8 ? 4 : 0);
    case "drain": return 7 - card.cost + (foe.life <= 12 ? 4 : 0);
    case "echo": {
      const units = foe.lanes.filter(Boolean).length;
      return units * 4 - card.cost;
    }
    case "surge2": return foe.hand.some((c) => c.cost > foe.energy) ? 5 : -2;
    default: return 0;
  }
}

// Every legal play the Warden could make right now, best first.
export function rankedPlays(state) {
  const plays = [];
  for (const card of state.foe.hand) {
    if (card.cost > state.foe.energy) continue;
    if (card.kind === "spell") {
      plays.push({ uid: card.uid, lane: null, score: spellScore(state, card), name: card.name });
    } else {
      for (let lane = 0; lane < 3; lane++) {
        if (state.foe.lanes[lane]) continue;
        plays.push({ uid: card.uid, lane, score: unitScore(state, card, lane), name: card.name });
      }
    }
  }
  return plays.sort((a, b) => b.score - a.score);
}

// One decision. skill 0..1: the chance of taking the top-ranked play;
// otherwise it picks from the next few, which a sharp player can punish.
export function choosePlay(state, skill, rng) {
  const plays = rankedPlays(state).filter((p) => p.score > 0);
  if (plays.length === 0) return null;
  if (rng() < skill || plays.length === 1) return plays[0];
  const window = plays.slice(0, Math.min(4, plays.length));
  return window[Math.floor(rng() * window.length)];
}

// A one-line tell shown above the Warden's hand, so its plan can be read.
export function wardenIntent(state) {
  const plays = rankedPlays(state);
  if (plays.length === 0) return "The Warden has no play left this round.";
  const top = plays[0];
  if (top.lane === null) return `The Warden is holding ${top.name} ready.`;
  const facing = state.player.lanes[top.lane];
  return facing
    ? `The Warden eyes the ${LANES[top.lane].name}, where your ${facing.name} stands.`
    : `The Warden wants the open ${LANES[top.lane].name}.`;
}
