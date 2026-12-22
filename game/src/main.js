// Boot + game loop: wires input, engine, renderer and sound together.
// ?shot=grid|race|drift|finish stages a deterministic frame for screenshots.
import { createRace, stepRace, useItem, TRACK_LENGTH } from './engine.js';
import { pointAt, angDiff } from './track.js';
import { draw, W, H } from './render.js';
import { createInput } from './input.js';
import { ensureAudio, playEvent, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
let state = createRace(seed);
let view = {};
let frozen = false;

// Autopilot used only to stage screenshot frames through the real engine.
function autopilot(kart, boost = false) {
  const target = pointAt(kart.progress + 150 + kart.speed * 0.5, 0.1);
  const diff = angDiff(Math.atan2(target.y - kart.y, target.x - kart.x), kart.angle);
  return { steer: Math.max(-1, Math.min(1, diff * 2.4)), throttle: 1,
    brake: Math.abs(diff) > 1.2 && kart.speed > 280,
    drift: Math.abs(diff) > 0.6 && kart.speed > 300,
    topScale: boost ? 1.10 : 1.02 };
}
function simulate(seconds, boostPlayer = false) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    if (boostPlayer && i % 420 === 0 && state.phase === 'racing')
      state.karts[0].boost = Math.max(state.karts[0].boost, 1.4);
    if (i % 300 === 150) useItem(state, state.karts[0]);
    stepRace(state, 1 / 60, autopilot(state.karts[0], boostPlayer));
    if (state.phase === 'finished') break;
  }
}
function stageShot(name) {
  frozen = true;
  if (name === 'grid') {
    state.count = 2.4;
    view = { cam: pointAt(-215, 0), zoom: 0.88 };
  } else if (name === 'race') {
    simulate(30);
    const p = state.karts[0];
    p.item = 'coconut'; state.playerItemFlash = 0.6;
    state.message = `LAP ${p.lap} / 3`; state.messageT = 1.5;
    view = { zoom: 0.92 };
  } else if (name === 'drift') {
    simulate(13.5);
    const p = state.karts[0];
    p.drift = 1.0; p.boost = 1.2; p.item = 'star'; p.speed = 520;
    state.peels.push({ x: p.x + Math.cos(p.angle) * 150, y: p.y + Math.sin(p.angle) * 150, owner: 1, age: 2 });
    state.shells.push({ x: p.x + Math.cos(p.angle) * 230, y: p.y + Math.sin(p.angle) * 230,
      angle: p.angle, speed: 640, owner: 0, target: 1, age: 0.8 });
    state.message = 'DRIFT BOOST!'; state.messageT = 1.5;
    view = { zoom: 0.98 };
  } else if (name === 'finish') {
    simulate(95, true);
    if (state.phase !== 'finished') {
      // Fallback staging: park the field just past the line in race order.
      state.karts.forEach((k, i) => {
        k.progress = 3 * TRACK_LENGTH + (8 - i) * 30;
        k.finished = i < 5; k.finishTime = 58 + i * 2.4; k.lap = 3;
      });
      state.karts[0].finished = true; state.karts[0].finishTime = 58;
      state.karts[0].bestLap = 18.4; state.phase = 'finished';
    }
    view = { cam: pointAt(30, 0), zoom: 0.85, results: true };
  }
  draw(ctx, state, view, 1.25);
}
if (shot) stageShot(shot);

const input = createInput(canvas, {
  onItem: () => { ensureAudio(); useItem(state, state.karts[0]); },
  onRestart: () => restart(),
  onPause: () => togglePause(),
  onMute: () => toggleMute(),
  onStart: () => { ensureAudio(); if (state.phase === 'finished') restart(); },
  onPointer: (p) => {
    ensureAudio();
    if (state.phase === 'finished') restart();
    else if (p.x < 190 && p.y > H - 170) useItem(state, state.karts[0]);
  },
});
function restart() {
  state = createRace(seed + Math.floor(Math.random() * 100000));
  view = {}; frozen = false;
}
function togglePause() {
  if (state.phase === 'racing') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'racing';
}
for (const [id, fn] of [['btn-restart', restart], ['btn-pause', togglePause],
  ['btn-item', () => useItem(state, state.karts[0])],
  ['btn-mute', () => toggleMute()]]) {
  document.getElementById(id)?.addEventListener('click', () => { ensureAudio(); fn(); });
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (frozen) return;
  acc += Math.min(0.1, (now - last) / 1000); last = now;
  while (acc >= 1 / 60) {
    stepRace(state, 1 / 60, input.read(state.karts[0].angle));
    for (const e of state.events)
      if (e.id === 0 || e.type === 'count' || e.type === 'go') playEvent(e.type, e.n);
    acc -= 1 / 60;
  }
  const p = state.karts[0];
  const look = state.phase === 'countdown' ? pointAt(-190, 0)
    : { x: p.x + Math.cos(p.angle) * 90, y: p.y + Math.sin(p.angle) * 90 };
  view = { cam: look, zoom: state.phase === 'countdown' ? 0.80 : 0.92,
    results: state.phase === 'finished' };
  draw(ctx, state, view, now / 1000);
}
if (!shot) requestAnimationFrame(frame);
window.__kart = { get state() { return state; }, restart };
