// Tiny WebAudio synth: countdown beeps, pickups, boosts and spin-outs.
// Created on the first user gesture; M mutes. No audio files, no network.
let ctx = null, muted = false;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* silent */ } }
  if (ctx?.state === 'suspended') ctx.resume();
}
export function toggleMute() { muted = !muted; return muted; }
function tone(freq, dur = 0.14, type = 'square', vol = 0.06, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
export function playEvent(type, n) {
  if (type === 'count') tone(440, 0.16);
  else if (type === 'go') tone(880, 0.4, 'square', 0.08);
  else if (type === 'pickup') { tone(660, 0.1); setTimeout(() => tone(990, 0.14), 80); }
  else if (type === 'boost' || type === 'pad' || type === 'driftboost') tone(300, 0.35, 'sawtooth', 0.05, 700);
  else if (type === 'spin') tone(700, 0.5, 'triangle', 0.07, -520);
  else if (type === 'coconut') tone(520, 0.2, 'sine', 0.07, 500);
  else if (type === 'lap') { tone(587, 0.12); setTimeout(() => tone(880, 0.18), 110); }
  else if (type === 'finish') [523, 659, 784, 1046].forEach((f, i) =>
    setTimeout(() => tone(f, 0.28, 'square', 0.07), i * 150));
  else if (type === 'bump') tone(120, 0.09, 'triangle', 0.05);
}
