// Synthesised sound: short WebAudio voices, no audio files. Starts muted
// until the first user gesture, as browsers require.

let ctx = null;
let enabled = true;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setSound(on) {
  enabled = on;
  return enabled;
}

export function soundOn() {
  return enabled;
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!enabled) return;
  const ac = ensure();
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

function noise(dur, gain = 0.12, delay = 0, lowpass = 900) {
  if (!enabled) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  step() { noise(0.05, 0.05, 0, 500); },
  swing() { noise(0.14, 0.1, 0, 2400); tone(320, 0.12, 'sawtooth', 0.03, 140); },
  hit() { noise(0.16, 0.2, 0, 1100); tone(150, 0.18, 'square', 0.1, 70); },
  crit() { noise(0.22, 0.24, 0, 1600); tone(880, 0.2, 'square', 0.08, 220); tone(1320, 0.16, 'triangle', 0.1, null, 0.05); },
  miss() { noise(0.18, 0.07, 0, 3200); },
  bow() { tone(980, 0.1, 'triangle', 0.07, 520); noise(0.08, 0.05, 0, 3000); },
  magic() { tone(520, 0.3, 'sine', 0.12, 1240); tone(780, 0.26, 'triangle', 0.07, 1560, 0.04); },
  heal() { tone(523, 0.22, 'sine', 0.1); tone(659, 0.22, 'sine', 0.1, null, 0.1); tone(784, 0.3, 'sine', 0.1, null, 0.2); },
  death() { tone(220, 0.5, 'sawtooth', 0.1, 55); noise(0.4, 0.12, 0, 700); },
  levelup() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.11, null, i * 0.09)); },
  turn() { tone(440, 0.12, 'triangle', 0.08); tone(587, 0.14, 'triangle', 0.08, null, 0.09); },
  enemyTurn() { tone(330, 0.14, 'triangle', 0.08); tone(262, 0.18, 'triangle', 0.08, null, 0.1); },
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.13)); },
  defeat() { [392, 370, 349, 262].forEach((f, i) => tone(f, 0.4, 'sine', 0.12, null, i * 0.18)); },
};
