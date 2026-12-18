// audio.js - every sound is synthesized with WebAudio: card snaps,
// suit chimes, clash thuds and a slow tide of ambient chords.
// No audio files, no network, and M mutes the whole table.

let ctx = null;
let muted = false;
let ambientTimer = null;

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq = 440, type = "sine", at = 0, dur = 0.18, gain = 0.12, slideTo = null }) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ at = 0, dur = 0.12, gain = 0.1, lowpass = 1200 }) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const length = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, length, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ac.createBufferSource();
  source.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ac.destination);
  source.start(t0);
}

const SUIT_NOTES = { tide: 392, ember: 523.25, gale: 659.25 };

export const sfx = {
  deal() { noiseBurst({ dur: 0.07, gain: 0.05, lowpass: 2400 }); },
  select() { tone({ freq: 740, type: "triangle", dur: 0.07, gain: 0.06 }); },
  play(suit) {
    noiseBurst({ dur: 0.09, gain: 0.09, lowpass: 3000 });
    tone({ freq: SUIT_NOTES[suit] || 440, type: "triangle", dur: 0.22, gain: 0.1 });
    tone({ freq: (SUIT_NOTES[suit] || 440) * 1.5, type: "sine", at: 0.05, dur: 0.2, gain: 0.05 });
  },
  spell() {
    tone({ freq: 880, type: "sine", dur: 0.3, gain: 0.09, slideTo: 1320 });
    tone({ freq: 1174, type: "sine", at: 0.08, dur: 0.25, gain: 0.05 });
  },
  clash(big) {
    noiseBurst({ dur: 0.2, gain: big ? 0.2 : 0.12, lowpass: 700 });
    tone({ freq: big ? 82 : 110, type: "sine", dur: 0.32, gain: 0.18, slideTo: 48 });
  },
  hurt() { tone({ freq: 220, type: "sawtooth", dur: 0.2, gain: 0.05, slideTo: 146 }); },
  combo() {
    [523.25, 659.25, 783.99].forEach((freq, i) =>
      tone({ freq, type: "triangle", at: i * 0.07, dur: 0.24, gain: 0.09 }));
  },
  denied() { tone({ freq: 160, type: "square", dur: 0.12, gain: 0.04 }); },
  win() {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
      tone({ freq, type: "triangle", at: i * 0.13, dur: 0.5, gain: 0.11 }));
  },
  lose() {
    [392, 329.63, 261.63, 196].forEach((freq, i) =>
      tone({ freq, type: "sine", at: i * 0.18, dur: 0.55, gain: 0.1 }));
  },
};

// A slow two-chord swell under the game, quiet enough to think over.
export function startAmbient() {
  if (ambientTimer || muted) return;
  const chords = [[196, 246.94, 293.66], [174.61, 220, 261.63]];
  let step = 0;
  const swell = () => {
    if (muted) return;
    for (const freq of chords[step % chords.length]) {
      tone({ freq, type: "sine", dur: 4.6, gain: 0.018 });
    }
    step++;
  };
  swell();
  ambientTimer = setInterval(swell, 4600);
}

export function toggleMute() {
  muted = !muted;
  if (muted && ambientTimer) {
    clearInterval(ambientTimer);
    ambientTimer = null;
  }
  if (!muted) startAmbient();
  return muted;
}

export function isMuted() { return muted; }
