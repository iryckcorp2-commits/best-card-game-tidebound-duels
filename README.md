# best-card-game-tidebound-duels

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/iryckcorp2-commits/best-card-game-tidebound-duels/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/iryckcorp2-commits/best-card-game-tidebound-duels/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Tidebound Duels** is an open-hand card duel across three lanes.
The Warden, your opponent, plays with every card face up and its
intent announced, so each round is a read: counter its suit, claim
the lane it wants, and break its life total before round nine ends.

Three suits chase each other in a ring: Tide douses Ember, Ember
burns Gale, Gale scatters Tide, and the winning suit fights at +2.
Each lane favors one suit at +1. Units clash lane by lane and the
stronger card deals the difference; an open lane hits for full
power. Two cards of a suit in one turn is Harmony (+2 to those lane
cards), three plays in rising cost is a Crescendo (draw and mend).
Eighteen original cards carry draw, mend, shield, pierce, surge,
rally, echo and drain effects, and the Warden defends threatened
lanes, hunts suit advantage and takes a killing spell when it sees
one. Three difficulties, keyboard and mouse play, synthesized
WebAudio sound, no network requests and no build step.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in build
```

Source is split by job under `game/js/`: `cards.js` (suits, pool,
decks), `rules.js` (turns, combos, clash), `ai.js` (the Warden),
`render.js` (cards, table, backdrop), `audio.js` (synthesized
sound) and `main.js` (screens and input). Screenshots of the title,
a mid-duel table, victory and defeat live in `screenshots/`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
