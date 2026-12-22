// Race engine: kart physics, AI drivers, items, laps and finishing order.
// Pure simulation with a seeded RNG — no DOM, so node can test it directly.
import { TRACK_WIDTH, TRACK_LENGTH, LAPS, pointAt, nearest, angDiff,
  inShortcut, ITEM_ROWS, BOOST_PADS } from './track.js';

export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', dark: '#b8860b', helmet: '#e33' },
  { name: 'Mango', color: '#ff7a1a', dark: '#a34a00', helmet: '#fff' },
  { name: 'Lagoon', color: '#19b8d6', dark: '#0b6e84', helmet: '#123' },
  { name: 'Basil', color: '#3ecf5a', dark: '#1d7a33', helmet: '#ff5' },
  { name: 'Plum', color: '#a259e6', dark: '#5e2b96', helmet: '#fff' },
  { name: 'Coral', color: '#ff5d7e', dark: '#a11f3e', helmet: '#234' },
  { name: 'Slate', color: '#8fa3bf', dark: '#46586e', helmet: '#f80' },
  { name: 'Cocoa', color: '#c98a4b', dark: '#754a1d', helmet: '#0af' },
];
export const ITEMS = {
  chili: { label: 'CHILI BOOST', icon: '🌶', blurb: 'speed burst' },
  peel: { label: 'PEEL', icon: '🍌', blurb: 'drop behind you' },
  coconut: { label: 'COCONUT', icon: '🥥', blurb: 'homes on kart ahead' },
  star: { label: 'STAR SHIELD', icon: '⭐', blurb: 'fast + untouchable' },
};
const MAX_SPEED = 430, BOOST_SPEED = 610;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

export function createRace(seed = 1) {
  const rng = makeRng(seed);
  const karts = RACERS.map((r, i) => {
    const row = Math.floor(i / 2), lane = i % 2 ? 0.48 : -0.48;
    const back = 80 + row * 98;
    const p = pointAt(-back, lane);
    return { ...r, id: i, isPlayer: i === 0, x: p.x, y: p.y, angle: p.angle,
      speed: 0, steerVis: 0, progress: -back, idx: p.idx, lap: 1,
      item: null, boost: 0, spin: 0, shield: 0, invuln: 0, drift: 0,
      driftDir: 0, offroad: false, finished: false, finishTime: 0,
      skill: i === 0 ? 1 : 0.83 + rng() * 0.11, lane: (rng() - 0.5) * 1.1,
      itemTimer: 2 + rng() * 4, bestLap: 0, lapStart: 0, spark: 0 };
  });
  const boxes = [];
  for (const d of ITEM_ROWS) for (const lane of [-0.62, 0, 0.62]) {
    const p = pointAt(d, lane);
    boxes.push({ x: p.x, y: p.y, d, lane, active: true, respawn: 0, spin: rng() * 6 });
  }
  return { seed, rng, karts, boxes, peels: [], shells: [], particles: [],
    phase: 'countdown', count: 3.999, time: 0, message: '', messageT: 0,
    playerItemFlash: 0, events: [] };
}

export function standings(state) {
  return [...state.karts].sort((a, b) =>
    (b.finished - a.finished) ||
    (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
}
export function positionOf(state, kart) {
  return standings(state).indexOf(kart) + 1;
}
// Comeback-weighted item roll: leaders get peels, trailers get the good stuff.
export function rollItem(rng, position) {
  const r = rng();
  if (position <= 2) return r < 0.55 ? 'peel' : r < 0.85 ? 'chili' : 'coconut';
  if (position <= 5) return r < 0.4 ? 'chili' : r < 0.7 ? 'coconut' : r < 0.88 ? 'peel' : 'star';
  return r < 0.42 ? 'star' : r < 0.78 ? 'chili' : 'coconut';
}

function emit(state, type, kart, extra = {}) {
  state.events.push({ type, id: kart?.id, ...extra });
}
function spinOut(state, kart, by) {
  if (kart.shield > 0 || kart.invuln > 0 || kart.spin > 0 || kart.finished) return false;
  kart.spin = 1.1; kart.invuln = 2.2; kart.speed *= 0.25; kart.drift = 0;
  emit(state, 'spin', kart, { by });
  if (kart.isPlayer) flash(state, 'SPUN OUT!');
  return true;
}
function flash(state, msg) { state.message = msg; state.messageT = 1.6; }

export function useItem(state, kart) {
  if (!kart.item || kart.spin > 0 || state.phase !== 'racing') return false;
  const item = kart.item; kart.item = null;
  if (item === 'chili') { kart.boost = Math.max(kart.boost, 1.6); emit(state, 'boost', kart); }
  if (item === 'star') { kart.shield = 5; kart.boost = Math.max(kart.boost, 3.2); emit(state, 'star', kart); }
  if (item === 'peel') {
    state.peels.push({ x: kart.x - Math.cos(kart.angle) * 44,
      y: kart.y - Math.sin(kart.angle) * 44, owner: kart.id, age: 0 });
    emit(state, 'peel', kart);
  }
  if (item === 'coconut') {
    const ahead = standings(state).filter((k) => k !== kart && !k.finished &&
      k.progress > kart.progress).sort((a, b) => a.progress - b.progress)[0];
    state.shells.push({ x: kart.x + Math.cos(kart.angle) * 40,
      y: kart.y + Math.sin(kart.angle) * 40, angle: kart.angle, speed: 640,
      owner: kart.id, target: ahead?.id ?? -1, age: 0 });
    emit(state, 'coconut', kart);
  }
  if (kart.isPlayer) flash(state, ITEMS[item].label + '!');
  return true;
}

function aiInput(state, kart, dt) {
  const look = 130 + kart.speed * 0.55;
  const wobble = Math.sin(state.time * 0.35 + kart.id * 2.1) * 0.35;
  const target = pointAt(kart.progress + look, kart.lane * 0.7 + wobble);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angDiff(want, kart.angle);
  kart.itemTimer -= dt;
  if (kart.item && kart.itemTimer <= 0) {
    useItem(state, kart); kart.itemTimer = 3 + state.rng() * 5;
  }
  const curveAhead = pointAt(kart.progress + 240, 0).curve;
  const player = state.karts[0];
  const rubber = 1 + Math.max(-0.05, Math.min(0.07,
    (player.progress - kart.progress) / 9000));
  return { steer: Math.max(-1, Math.min(1, diff * 2.4)), throttle: 1,
    brake: Math.abs(diff) > 1.15 && kart.speed > 260,
    drift: Math.abs(diff) > 0.55 && kart.speed > 300,
    topScale: kart.skill * rubber * (curveAhead > 0.85 ? 0.80 : curveAhead > 0.5 ? 0.90 : 1) };
}

function stepKart(state, kart, input, dt) {
  kart.boost = Math.max(0, kart.boost - dt);
  kart.shield = Math.max(0, kart.shield - dt);
  kart.invuln = Math.max(0, kart.invuln - dt);
  const near = nearest(kart.x, kart.y, kart.idx);
  kart.idx = near.idx;
  kart.offroad = near.dist > TRACK_WIDTH / 2 && !inShortcut(kart.x, kart.y);
  let top = (kart.boost > 0 ? BOOST_SPEED : MAX_SPEED) * (input.topScale ?? 1);
  if (kart.offroad) top = Math.min(top, 185);
  if (kart.spin > 0) {
    kart.spin -= dt; kart.angle += dt * 11; kart.speed *= Math.max(0, 1 - dt * 2.4);
  } else {
    const drifting = input.drift && Math.abs(input.steer) > 0.25 && kart.speed > 240;
    if (drifting) {
      if (!kart.drift) kart.driftDir = Math.sign(input.steer);
      kart.drift += dt; kart.spark = kart.drift;
    } else {
      if (kart.drift > 0.85) { kart.boost = Math.max(kart.boost, 1.1); emit(state, 'driftboost', kart); }
      else if (kart.drift > 0.4) kart.boost = Math.max(kart.boost, 0.55);
      kart.drift = 0; kart.spark = 0;
    }
    const grip = drifting ? 1.55 : 1;
    const turn = input.steer * 2.35 * grip *
      Math.max(0.35, Math.min(1, Math.abs(kart.speed) / 190)) * (kart.speed < 0 ? -1 : 1);
    kart.angle += turn * dt;
    kart.steerVis = input.steer;
    if (input.throttle) kart.speed += (kart.boost > 0 ? 460 : 330) * dt;
    if (input.brake) kart.speed -= (kart.speed > 20 ? 520 : 190) * dt;
    kart.speed -= kart.speed * (input.throttle ? 0.22 : 0.75) * dt;
    if (kart.offroad) kart.speed -= kart.speed * 1.5 * dt;
  }
  kart.speed = Math.max(-130, Math.min(top, kart.speed));
  kart.x += Math.cos(kart.angle) * kart.speed * dt;
  kart.y += Math.sin(kart.angle) * kart.speed * dt;
  // Progress from centreline arc length, unwrapped so laps cannot be faked
  // by cutting across the infield: the window search only moves so far.
  const after = nearest(kart.x, kart.y, kart.idx);
  let delta = after.sample.dist - near.sample.dist;
  if (delta > TRACK_LENGTH / 2) delta -= TRACK_LENGTH;
  if (delta < -TRACK_LENGTH / 2) delta += TRACK_LENGTH;
  if (Math.abs(delta) < 90) kart.progress += delta;
  kart.idx = after.idx;
  const lapNow = Math.min(LAPS, Math.floor(Math.max(0, kart.progress) / TRACK_LENGTH) + 1);
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = state.time - kart.lapStart;
    if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    kart.lapStart = state.time; kart.lap = lapNow;
    emit(state, 'lap', kart, { lap: lapNow });
    if (kart.isPlayer) flash(state, lapNow === LAPS ? 'FINAL LAP!' : `LAP ${lapNow} / ${LAPS}`);
  }
  if (!kart.finished && kart.progress >= LAPS * TRACK_LENGTH) {
    kart.finished = true; kart.finishTime = state.time;
    emit(state, 'finish', kart);
    if (kart.isPlayer) { state.phase = 'finished'; flash(state, 'FINISH!'); }
  }
  for (const d of BOOST_PADS) {
    const p = pointAt(d, 0);
    if (Math.hypot(kart.x - p.x, kart.y - p.y) < 62 && kart.boost < 0.7) {
      kart.boost = 0.9; emit(state, 'pad', kart);
    }
  }
}

export function stepRace(state, dt, playerInput = {}) {
  dt = Math.min(dt, 1 / 20);
  state.events = [];
  state.messageT = Math.max(0, state.messageT - dt);
  if (state.phase === 'countdown') {
    const before = Math.ceil(state.count);
    state.count -= dt;
    if (Math.ceil(state.count) !== before && state.count > 0)
      emit(state, 'count', null, { n: Math.ceil(state.count) });
    if (state.count <= 0) { state.phase = 'racing'; flash(state, 'GO!'); emit(state, 'go', null); }
    return state;
  }
  if (state.phase === 'paused') return state;
  state.time += dt;
  for (const kart of state.karts) {
    const input = kart.finished
      ? { steer: 0, throttle: kart.speed > 60 ? 0 : 0, brake: kart.speed > 60 }
      : kart.isPlayer ? playerInput : aiInput(state, kart, dt);
    stepKart(state, kart, input, dt);
  }
  // Kart-to-kart bumps: push apart, trade a little speed, nobody teleports.
  for (let i = 0; i < state.karts.length; i++) for (let j = i + 1; j < state.karts.length; j++) {
    const a = state.karts[i], b = state.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const fast = a.speed > b.speed ? a : b;
      if (fast.shield > 0) spinOut(state, fast === a ? b : a, 'star');
      else { const t = a.speed; a.speed = b.speed * 0.96; b.speed = t * 0.96; }
      emit(state, 'bump', a);
    }
  }
  for (const box of state.boxes) {
    box.spin += dt * 3;
    if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; continue; }
    for (const kart of state.karts) {
      if (!kart.item && !kart.finished &&
          Math.hypot(kart.x - box.x, kart.y - box.y) < 46) {
        box.active = false; box.respawn = 6;
        kart.item = rollItem(state.rng, positionOf(state, kart));
        emit(state, 'pickup', kart, { item: kart.item });
        if (kart.isPlayer) { state.playerItemFlash = 1; flash(state, 'GOT ' + ITEMS[kart.item].label + '!'); }
        break;
      }
    }
  }
  for (const peel of state.peels) {
    peel.age += dt;
    for (const kart of state.karts) {
      if (peel.age > 0.6 && kart.id !== peel.owner &&
          Math.hypot(kart.x - peel.x, kart.y - peel.y) < 36) {
        if (spinOut(state, kart, 'peel') || kart.shield > 0) peel.age = 999;
      }
    }
  }
  state.peels = state.peels.filter((p) => p.age < 25);
  for (const shell of state.shells) {
    shell.age += dt;
    const target = state.karts[shell.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - shell.y, target.x - shell.x);
      shell.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, angDiff(want, shell.angle)));
    }
    shell.x += Math.cos(shell.angle) * shell.speed * dt;
    shell.y += Math.sin(shell.angle) * shell.speed * dt;
    for (const kart of state.karts) {
      if (kart.id !== shell.owner && shell.age > 0.25 &&
          Math.hypot(kart.x - shell.x, kart.y - shell.y) < 40) {
        spinOut(state, kart, 'coconut'); shell.age = 999;
      }
    }
  }
  state.shells = state.shells.filter((s) => s.age < 7);
  state.playerItemFlash = Math.max(0, state.playerItemFlash - dt);
  return state;
}
export { LAPS, TRACK_LENGTH };
