// Tiny synthesized sound effects for Emberdeep: no audio files, just
// WebAudio oscillators shaped into card snaps, hits and chimes.
// Everything is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  playCard() { tone(520, 0.09, 'triangle', 0.10, 760); },
  attack() { tone(220, 0.16, 'sawtooth', 0.10, 70); tone(90, 0.2, 'sine', 0.14, 45); },
  block() { tone(340, 0.12, 'square', 0.05, 260); },
  hurt() { tone(160, 0.22, 'sawtooth', 0.12, 60); },
  heal() { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, null, 0.09); },
  buff() { tone(440, 0.14, 'triangle', 0.09, 660); },
  debuff() { tone(330, 0.18, 'triangle', 0.09, 196); },
  draw() { tone(700, 0.06, 'triangle', 0.05, 900); },
  endTurn() { tone(392, 0.12, 'triangle', 0.08, 330); },
  gold() { tone(988, 0.1, 'sine', 0.08); tone(1319, 0.16, 'sine', 0.08, null, 0.07); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.11, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.17)); },
  click() { tone(640, 0.05, 'triangle', 0.05); },
};
