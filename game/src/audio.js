// Synthesized WebAudio: water, casts, splashes, reel clicks and catch jingles.
// No audio files; everything is oscillators and filtered noise, created on first gesture.
let ctx = null;
let muted = false;
let ambience = null;

export function setMuted(v) { muted = v; if (ambience) ambience.gain.gain.value = v ? 0 : 0.05; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, Math.max(1, c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function startAmbience() {
  const c = ensure(); if (!c || ambience) return;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, 3); src.loop = true;
  const filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = c.createGain(); gain.gain.value = muted ? 0 : 0.05;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.13;
  const lfoGain = c.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(c.destination);
  src.start(); lfo.start();
  ambience = { src, gain };
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  const c = ensure(); if (!c || muted) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(Math.min(0.22, vol), t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.05);
}

function splash(vol = 0.22, dur = 0.35, cutoff = 1400) {
  const c = ensure(); if (!c || muted) return;
  const src = c.createBufferSource(); src.buffer = noiseBuffer(c, dur);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = cutoff; f.Q.value = 0.7;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  src.connect(f); f.connect(g); g.connect(c.destination);
  src.start();
}

export const sfx = {
  cast() { tone(320, 0.28, 'sine', 0.07, 90); splash(0.05, 0.2, 2400); },
  plop() { tone(520, 0.16, 'sine', 0.14, 140); splash(0.16, 0.28, 1100); },
  nibble() { tone(880, 0.07, 'triangle', 0.08); },
  bite() { tone(1175, 0.14, 'square', 0.1); tone(1568, 0.2, 'square', 0.09, null, 0.09); splash(0.24, 0.4, 900); },
  hook(perfect) { tone(perfect ? 1568 : 1046, 0.22, 'triangle', 0.16); if (perfect) tone(2093, 0.3, 'triangle', 0.14, null, 0.1); },
  reel() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.025); },
  strain() { tone(140, 0.12, 'sawtooth', 0.05, 110); },
  snap() { tone(2400, 0.09, 'square', 0.14, 300); splash(0.2, 0.5, 700); },
  escape() { tone(660, 0.35, 'sine', 0.12, 220); splash(0.18, 0.45, 800); },
  coin() { tone(1568, 0.1, 'square', 0.07); tone(2093, 0.16, 'square', 0.07, null, 0.07); },
  buy() { tone(784, 0.12, 'triangle', 0.13); tone(1046, 0.18, 'triangle', 0.13, null, 0.09); },
  quest() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.13, null, i * 0.11)); },
  catchFish(rarity) {
    splash(0.26, 0.55, 1000);
    const base = [523, 587, 659, 784, 1046][Math.min(4, rarity)] || 523;
    [0, 4, 7, 12].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.34, 'triangle', 0.14, null, 0.08 + i * 0.1));
    if (rarity >= 3) [16, 19, 24].forEach((s, i) => tone(base * Math.pow(2, s / 12), 0.5, 'sine', 0.12, null, 0.5 + i * 0.13));
  },
  ui() { tone(740, 0.06, 'triangle', 0.06); },
  error() { tone(220, 0.18, 'square', 0.08, 160); },
};
