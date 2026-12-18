// main.js - glue: screens, input (mouse and keyboard), the turn
// sequence with its animations, and seeded demo scenes used to
// play-test every screen (open the page with #table, #win or #loss).
import { makeCard } from "./cards.js";
import {
  checkEnd, comboBonus, newDuel, nextRound, playCard, pushLog, resolveClash,
} from "./rules.js";
import { choosePlay, wardenIntent } from "./ai.js";
import { cardElement, floatNumber, renderTable, showBanner, startBackdrop } from "./render.js";
import { isMuted, sfx, startAmbient, toggleMute } from "./audio.js";

const DIFFICULTY = {
  calm:    { foeLife: 20, skill: 0.45, label: "Calm" },
  storm:   { foeLife: 24, skill: 0.8,  label: "Storm" },
  tempest: { foeLife: 26, skill: 0.97, label: "Tempest" },
};

let state = null;
let difficulty = DIFFICULTY.storm;
const ui = {
  selectedUid: null, targeting: false, myTurn: false,
  phaseText: "", intent: "", clashLane: -1, mulliganLeft: true,
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const $ = (id) => document.getElementById(id);

function showScreen(name) {
  for (const screen of document.querySelectorAll(".screen")) {
    screen.classList.toggle("active", screen.id === `screen-${name}`);
  }
}

function paint() {
  if (!state) return;
  ui.intent = state.phase === "over" ? "" : wardenIntent(state);
  renderTable(state, ui);
}

function selectedCard() {
  return state?.player.hand.find((c) => c.uid === ui.selectedUid) || null;
}

function startDuel(level) {
  difficulty = DIFFICULTY[level] || DIFFICULTY.storm;
  state = newDuel({
    seed: (Date.now() % 100000) + 7,
    foeLife: difficulty.foeLife,
    foeName: "the Warden",
  });
  ui.selectedUid = null;
  ui.targeting = false;
  ui.myTurn = true;
  ui.mulliganLeft = true;
  ui.phaseText = `Your move · ${difficulty.label} Warden`;
  showScreen("table");
  startAmbient();
  showBanner("ROUND 1", "Read the Warden's open hand");
  sfx.deal();
  paint();
}

function tryPlay(uid, lane) {
  const card = state.player.hand.find((c) => c.uid === uid);
  if (!card || !ui.myTurn) return;
  const lifeBefore = state.foe.life;
  const problem = playCard(state, "player", uid, lane);
  if (problem) {
    ui.phaseText = problem;
    sfx.denied();
    paint();
    return;
  }
  if (card.kind === "spell") sfx.spell(); else sfx.play(card.suit);
  if (state.foe.life < lifeBefore) {
    floatNumber("foe-life", `-${lifeBefore - state.foe.life}`, "hurt");
  }
  const combo = comboBonus(state, "player");
  if (combo.harmonySuits.length || combo.crescendo) sfx.combo();
  ui.selectedUid = null;
  ui.targeting = false;
  ui.phaseText = "Your move · play more, or end the turn";
  paint();
  if (checkEnd(state)) finishDuel();
}

async function endTurn() {
  if (!ui.myTurn || !state) return;
  ui.myTurn = false;
  ui.selectedUid = null;
  ui.targeting = false;
  ui.phaseText = "The Warden answers...";
  paint();
  await sleep(650);
  // The Warden plays its whole turn, one readable card at a time.
  for (let guard = 0; guard < 8; guard++) {
    const play = choosePlay(state, difficulty.skill, state.rng);
    if (!play) break;
    const card = state.foe.hand.find((c) => c.uid === play.uid);
    const lifeBefore = state.player.life;
    if (playCard(state, "foe", play.uid, play.lane)) break;
    if (card.kind === "spell") sfx.spell(); else sfx.play(card.suit);
    if (state.player.life < lifeBefore) {
      floatNumber("player-life", `-${lifeBefore - state.player.life}`, "hurt");
      sfx.hurt();
    }
    paint();
    await sleep(780);
    if (checkEnd(state)) { finishDuel(); return; }
  }
  ui.phaseText = "The lanes clash!";
  showBanner("CLASH", "Stronger card deals the difference");
  paint();
  await sleep(900);
  const records = resolveClash(state);
  for (const record of records) {
    ui.clashLane = record.lane;
    paint();
    if (record.amount > 0) {
      sfx.clash(record.amount >= 4);
      floatNumber(record.hurt === "foe" ? "foe-life" : "player-life",
        `-${record.amount}`, "hurt");
      if (record.hurt === "player") sfx.hurt();
    }
    await sleep(720);
  }
  ui.clashLane = -1;
  if (checkEnd(state)) { finishDuel(); return; }
  nextRound(state);
  if (checkEnd(state)) { finishDuel(); return; }
  ui.myTurn = true;
  ui.phaseText = "Your move";
  showBanner(`ROUND ${state.round}`, `Energy ${state.player.energy} · read the open hand`);
  sfx.deal();
  paint();
}

function confetti() {
  const colors = ["#2ec5e8", "#ff8a3d", "#7ee08a", "#ffe9a8"];
  for (let i = 0; i < 90; i++) {
    const bit = document.createElement("div");
    bit.className = "confetti-bit";
    bit.style.left = Math.random() * 100 + "vw";
    bit.style.background = colors[i % colors.length];
    bit.style.animationDuration = 2.2 + Math.random() * 2.4 + "s";
    bit.style.animationDelay = Math.random() * 0.9 + "s";
    document.body.appendChild(bit);
    setTimeout(() => bit.remove(), 6000);
  }
}

function finishDuel() {
  ui.myTurn = false;
  paint();
  const won = state.winner === "player";
  setTimeout(() => {
    $("end-title").textContent = won ? "VICTORY" : "DEFEAT";
    $("end-title").className = "end-title " + (won ? "win" : "lose");
    $("end-reason").textContent = state.endReason
      + (won ? " The three lanes sing your name." : " Shuffle up and read the hand again.");
    $("stat-rounds").textContent = Math.min(state.round, 9);
    $("stat-damage").textContent = state.player.damageDealt;
    $("stat-combo").textContent = state.bestCombo;
    $("stat-life").textContent = Math.max(0, state.player.life);
    const fan = $("end-fan");
    fan.innerHTML = "";
    for (const id of ["storm-herald", "tidecaller", "kiln-brute", "skyfall"]) {
      fan.appendChild(cardElement(makeCard(id), { small: true }));
    }
    showScreen("end");
    if (won) { sfx.win(); confetti(); } else { sfx.lose(); }
  }, 1100);
}

function mulligan() {
  if (!ui.myTurn || !ui.mulliganLeft) return;
  ui.mulliganLeft = false;
  const s = state.player;
  s.deck.push(...s.hand);
  s.hand = [];
  for (let i = s.deck.length - 1; i > 0; i--) {
    const j = Math.floor(state.rng() * (i + 1));
    [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]];
  }
  while (s.hand.length < 5) s.hand.push(s.deck.pop());
  pushLog(state, "You redraw your hand. No second chances.");
  ui.selectedUid = null;
  ui.targeting = false;
  sfx.deal();
  paint();
}

// ---- input -------------------------------------------------------------
document.addEventListener("click", (event) => {
  const difficultyButton = event.target.closest("[data-difficulty]");
  if (difficultyButton) { startDuel(difficultyButton.dataset.difficulty); return; }
  if (event.target.id === "end-turn") { endTurn(); return; }
  if (event.target.id === "mulligan") { mulligan(); return; }
  if (event.target.id === "play-again") { startDuel("storm"); return; }
  if (event.target.id === "back-title") { showScreen("title"); return; }
  if (!state || !ui.myTurn) return;
  const handCard = event.target.closest("#player-hand .card");
  if (handCard) {
    const uid = Number(handCard.dataset.uid);
    const card = state.player.hand.find((c) => c.uid === uid);
    if (!card) return;
    if (card.kind === "spell") { tryPlay(uid, null); return; }
    ui.selectedUid = ui.selectedUid === uid ? null : uid;
    ui.targeting = ui.selectedUid !== null;
    ui.phaseText = ui.targeting
      ? `${card.name} (${card.power}) · click a lane, or press Q W E`
      : "Your move";
    sfx.select();
    paint();
    return;
  }
  const lane = event.target.closest(".lane");
  if (lane && ui.selectedUid !== null) {
    tryPlay(ui.selectedUid, Number(lane.dataset.lane));
  }
});

document.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === "m") {
    ui.phaseText = toggleMute() ? "Sound off (M)" : "Sound on (M)";
    if (state) paint();
    return;
  }
  if (key === "r" && state) { startDuel("storm"); return; }
  if (!state || !ui.myTurn) return;
  if (key >= "1" && key <= "5") {
    const card = state.player.hand[Number(key) - 1];
    if (!card) return;
    if (card.kind === "spell") { tryPlay(card.uid, null); return; }
    ui.selectedUid = card.uid;
    ui.targeting = true;
    ui.phaseText = `${card.name} (${card.power}) · press Q, W or E for a lane`;
    sfx.select();
    paint();
  } else if (["q", "w", "e"].includes(key) && ui.selectedUid !== null) {
    tryPlay(ui.selectedUid, "qwe".indexOf(key));
  } else if (key === "enter" || key === " ") {
    event.preventDefault();
    endTurn();
  }
});

// ---- seeded demo scenes for play-testing each screen -------------------
function demoTable() {
  state = newDuel({ seed: 42, foeLife: 24, foeName: "the Warden" });
  state.round = 5;
  state.player.life = 17; state.player.shield = 2; state.player.energy = 3;
  state.foe.life = 13; state.foe.energy = 5;
  state.player.lanes = [makeCard("deep-current"), makeCard("ash-duelist"), null];
  state.foe.lanes = [makeCard("cinder-imp"), null, makeCard("thorn-rider")];
  state.player.hand = ["tidecaller", "second-wave", "gust-dancer", "wildfire", "zephyr-scout"]
    .map(makeCard);
  state.foe.hand = ["kiln-brute", "skyfall", "reef-warden", "spark-thief"].map(makeCard);
  state.player.playedThisTurn = [state.player.lanes[0], state.player.lanes[1]];
  state.log = [
    "Round 5. Energy 5.",
    "You play Deep Current (4) on the Sunken Reef.",
    "You play Ash Duelist (3) on the Ashen Steps.",
    "Harmony is one Tide card away. The Sky Perch stands open.",
  ];
  ui.myTurn = true;
  ui.mulliganLeft = false;
  ui.phaseText = "Your move · Gust Dancer counters the Thorn Rider";
  ui.selectedUid = state.player.hand[2].uid;
  ui.targeting = true;
  showScreen("table");
  paint();
}

function demoEnd(won) {
  state = newDuel({ seed: 7, foeLife: 24, foeName: "the Warden" });
  state.round = 8;
  state.player.life = won ? 11 : 0;
  state.foe.life = won ? 0 : 9;
  state.player.damageDealt = won ? 27 : 18;
  state.bestCombo = 4;
  state.winner = won ? "player" : "foe";
  state.endReason = won
    ? "the Warden is swept from the table."
    : "Your banner goes under the tide.";
  finishDuel();
}

function heroFan() {
  const fan = $("hero-fan");
  for (const id of ["tidecaller", "kiln-brute", "storm-herald", "second-wave"]) {
    fan.appendChild(cardElement(makeCard(id)));
  }
}

startBackdrop($("backdrop"));
heroFan();
const scene = window.location.hash.replace("#", "");
if (scene === "table") demoTable();
else if (scene === "win") demoEnd(true);
else if (scene === "loss") demoEnd(false);
else showScreen("title");
