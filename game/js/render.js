// render.js - everything the eye sees: card faces with painted suit
// art, the three lanes, life and energy readouts, floating damage,
// the battle log and the drifting particle backdrop.
import { LANES, SUITS } from "./cards.js";
import { lanePower } from "./rules.js";

const SUIT_ART = {
  tide: '<svg viewBox="0 0 100 70"><path d="M4 22 Q18 6 32 22 T60 22 T88 22" fill="none" stroke="#bff1ff" stroke-width="6" stroke-linecap="round"/><path d="M4 42 Q18 26 32 42 T60 42 T88 42" fill="none" stroke="#5fd4f2" stroke-width="6" stroke-linecap="round" opacity=".75"/><path d="M4 60 Q18 46 32 60 T60 60" fill="none" stroke="#2e9ec4" stroke-width="6" stroke-linecap="round" opacity=".5"/></svg>',
  ember: '<svg viewBox="0 0 100 70"><path d="M50 4 C62 22 76 30 76 48 a26 20 0 1 1 -52 0 C24 30 38 22 50 4Z" fill="#ffb03d"/><path d="M50 26 C58 38 64 42 64 52 a14 11 0 1 1 -28 0 C36 42 42 38 50 26Z" fill="#ff6a1f"/><path d="M50 44 C54 50 57 52 57 57 a7 6 0 1 1 -14 0 C43 52 46 50 50 44Z" fill="#ffe9a8"/></svg>',
  gale: '<svg viewBox="0 0 100 70"><path d="M8 20 H58 a12 10 0 1 0 -12 -12" fill="none" stroke="#d8ffd2" stroke-width="6" stroke-linecap="round"/><path d="M4 40 H74 a12 10 0 1 1 -12 12" fill="none" stroke="#8fe89a" stroke-width="6" stroke-linecap="round" opacity=".8"/><path d="M14 58 H46" fill="none" stroke="#4caf6d" stroke-width="6" stroke-linecap="round" opacity=".55"/></svg>',
};

export function cardElement(card, { small = false, selected = false, playable = true, faceDown = false } = {}) {
  const el = document.createElement("div");
  const suit = SUITS[card.suit];
  el.className = "card" + (small ? " small" : "") + (selected ? " selected" : "")
    + (playable ? "" : " unplayable") + (faceDown ? " facedown" : "");
  el.dataset.uid = card.uid;
  el.style.setProperty("--suit", suit.color);
  el.style.setProperty("--suit-deep", suit.deep);
  if (faceDown) {
    el.innerHTML = '<div class="card-back"><span>≋♨༄</span></div>';
    return el;
  }
  const kindLine = card.kind === "unit" ? `${suit.name} unit` : `${suit.name} spell`;
  el.innerHTML = `
    <div class="card-top">
      <span class="cost" title="Energy cost">${card.cost}</span>
      <span class="card-name">${card.name}</span>
      <span class="suit-glyph">${suit.glyph}</span>
    </div>
    <div class="card-art">${SUIT_ART[card.suit]}</div>
    <div class="card-kind">${kindLine}</div>
    <div class="card-text">${card.text}</div>
    <div class="card-foot">
      <span class="power" title="Clash power">${card.kind === "unit" ? card.power + (card.bonus || 0) : "✦"}</span>
      <span class="suit-name">${suit.name}</span>
    </div>`;
  return el;
}

function lifeBar(el, life, shield) {
  const pct = Math.max(0, Math.min(100, (life / 30) * 100));
  el.querySelector(".life-fill").style.width = pct + "%";
  el.querySelector(".life-num").textContent = life;
  const shieldEl = el.querySelector(".shield-num");
  shieldEl.textContent = shield > 0 ? `🛡 ${shield}` : "";
}

function energyPips(el, energy, round) {
  const cap = Math.min(6, Math.max(round, energy));
  let html = "";
  for (let i = 0; i < cap; i++) html += `<span class="pip${i < energy ? " lit" : ""}"></span>`;
  el.innerHTML = html + `<span class="energy-num">${energy}</span>`;
}

// Paints the whole table from state. ui carries selection and phase
// flags the rules do not know about.
export function renderTable(state, ui) {
  const $ = (id) => document.getElementById(id);
  $("round-label").textContent = `Round ${state.round} of 9`;
  $("phase-label").textContent = ui.phaseText;
  lifeBar($("foe-life"), state.foe.life, state.foe.shield);
  lifeBar($("player-life"), state.player.life, state.player.shield);
  energyPips($("player-energy"), state.player.energy, state.round);
  energyPips($("foe-energy"), state.foe.energy, state.round);
  $("foe-deck").textContent = `Deck ${state.foe.deck.length}`;
  $("player-deck").textContent = `Deck ${state.player.deck.length}`;
  $("intent").textContent = ui.intent;

  const foeHand = $("foe-hand");
  foeHand.innerHTML = "";
  for (const card of state.foe.hand) {
    foeHand.appendChild(cardElement(card, { small: true, playable: false }));
  }

  for (let lane = 0; lane < 3; lane++) {
    const laneEl = document.querySelector(`.lane[data-lane="${lane}"]`);
    laneEl.classList.toggle("targetable", ui.targeting && !state.player.lanes[lane]);
    laneEl.classList.toggle("clashing", ui.clashLane === lane);
    const foeSlot = laneEl.querySelector(".slot.foe");
    const mySlot = laneEl.querySelector(".slot.player");
    foeSlot.innerHTML = "";
    mySlot.innerHTML = "";
    if (state.foe.lanes[lane]) {
      foeSlot.appendChild(cardElement(state.foe.lanes[lane], { small: true }));
    } else {
      foeSlot.innerHTML = '<div class="empty-slot">open</div>';
    }
    if (state.player.lanes[lane]) {
      mySlot.appendChild(cardElement(state.player.lanes[lane], { small: true }));
    } else {
      mySlot.innerHTML = `<div class="empty-slot">${ui.targeting ? "play here" : "empty"}</div>`;
    }
    const myP = lanePower(state, "player", lane);
    const foeP = lanePower(state, "foe", lane);
    const vs = laneEl.querySelector(".vs");
    vs.innerHTML = `<span class="vs-foe">${state.foe.lanes[lane] ? foeP : "–"}</span>`
      + `<span class="vs-mark">⚔</span>`
      + `<span class="vs-mine">${state.player.lanes[lane] ? myP : "–"}</span>`;
    vs.classList.toggle("winning", myP > foeP && !!state.player.lanes[lane]);
    vs.classList.toggle("losing", foeP > myP && !!state.foe.lanes[lane]);
  }

  const hand = $("player-hand");
  hand.innerHTML = "";
  state.player.hand.forEach((card, i) => {
    const playable = ui.myTurn && card.cost <= state.player.energy
      && (card.kind === "spell" || state.player.lanes.some((l) => !l));
    const el = cardElement(card, {
      selected: ui.selectedUid === card.uid,
      playable,
    });
    el.dataset.index = i;
    el.title = `Key ${i + 1}`;
    hand.appendChild(el);
  });

  const log = $("log");
  log.innerHTML = state.log.slice(-7).map((line) => `<div>${line}</div>`).join("");
  log.scrollTop = log.scrollHeight;

  $("end-turn").disabled = !ui.myTurn;
  $("mulligan").disabled = !(ui.myTurn && ui.mulliganLeft);
}

// A damage or heal number that rises from a life readout and fades.
export function floatNumber(anchorId, text, kind) {
  const anchor = document.getElementById(anchorId);
  if (!anchor) return;
  const el = document.createElement("div");
  el.className = "floater " + kind;
  el.textContent = text;
  const rect = anchor.getBoundingClientRect();
  el.style.left = rect.left + rect.width / 2 + "px";
  el.style.top = rect.top + "px";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1600);
}

export function showBanner(text, sub = "") {
  const banner = document.getElementById("banner");
  banner.innerHTML = `<div class="banner-main">${text}</div>`
    + (sub ? `<div class="banner-sub">${sub}</div>` : "");
  banner.classList.remove("show");
  void banner.offsetWidth; // restart the animation
  banner.classList.add("show");
}

// Slow drifting motes behind the table, tinted by the three suits.
export function startBackdrop(canvas) {
  const ctx = canvas.getContext("2d");
  const colors = ["#2ec5e8", "#ff8a3d", "#7ee08a"];
  let motes = [];
  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    motes = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2.6,
      vx: -0.12 + Math.random() * 0.24,
      vy: -0.3 + Math.random() * 0.35,
      color: colors[Math.floor(Math.random() * 3)],
      alpha: 0.12 + Math.random() * 0.4,
    }));
  }
  resize();
  window.addEventListener("resize", resize);
  (function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const mote of motes) {
      mote.x += mote.vx;
      mote.y += mote.vy;
      if (mote.y < -6) { mote.y = canvas.height + 6; mote.x = Math.random() * canvas.width; }
      if (mote.x < -6) mote.x = canvas.width + 6;
      if (mote.x > canvas.width + 6) mote.x = -6;
      ctx.globalAlpha = mote.alpha;
      ctx.fillStyle = mote.color;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  })();
}

export { LANES };
