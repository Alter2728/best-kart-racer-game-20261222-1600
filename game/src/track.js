// Palm Loop circuit geometry: a closed Catmull-Rom centreline sampled into
// arc-length points. Every other module asks this file where the road is.
export const TRACK_WIDTH = 168;
export const LAPS = 3;

const CONTROL = [
  [0, -760], [520, -700], [880, -380], [720, -40], [980, 330], [730, 720],
  [230, 660], [-90, 930], [-620, 720], [-880, 310], [-560, -60],
  [-930, -420], [-520, -800],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [0, 1].map((i) => 0.5 * (
    2 * p1[i] + (-p0[i] + p2[i]) * t +
    (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 +
    (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3));
}

export const SAMPLES = (() => {
  const pts = [], per = 26, n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < per; j++) {
      pts.push(catmull(CONTROL[(i - 1 + n) % n], CONTROL[i],
        CONTROL[(i + 1) % n], CONTROL[(i + 2) % n], j / per));
    }
  }
  let len = 0;
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const seg = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const s = { x: p[0], y: p[1], dist: len, seg,
      angle: Math.atan2(q[1] - p[1], q[0] - p[0]) };
    len += seg;
    return s;
  }).map((s, i, a) => (s.total = len, s.curve =
    Math.abs(angDiff(a[(i + 14) % a.length].angle, s.angle)), s));
})();

export const TRACK_LENGTH = SAMPLES[SAMPLES.length - 1].total;
export function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
// Point at arc distance d (wraps), pushed sideways by lane (-1..1 of half width).
export function pointAt(d, lane = 0) {
  const m = ((d % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let lo = 0, hi = SAMPLES.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1;
    if (SAMPLES[mid].dist + SAMPLES[mid].seg < m) lo = mid + 1; else hi = mid; }
  const s = SAMPLES[lo], t = s.seg ? (m - s.dist) / s.seg : 0;
  const q = SAMPLES[(lo + 1) % SAMPLES.length];
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  const off = lane * (TRACK_WIDTH / 2 - 26);
  return { x: s.x + (q.x - s.x) * t + nx * off,
    y: s.y + (q.y - s.y) * t + ny * off, angle: s.angle, curve: s.curve, idx: lo };
}
// Nearest centreline sample near a hint index (window search keeps progress honest).
export function nearest(x, y, hint = 0, window = 60) {
  let best = hint, bd = Infinity, n = SAMPLES.length;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % n + n) % n, s = SAMPLES[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bd), sample: SAMPLES[best] };
}
// The plank shortcut across the inside of the west hairpin: grass, but firm.
export const SHORTCUT = { x: -700, y: -235, r: 210 };
export const inShortcut = (x, y) =>
  Math.hypot(x - SHORTCUT.x, y - SHORTCUT.y) < SHORTCUT.r;
export const ITEM_ROWS = [0.10, 0.34, 0.55, 0.78].map((f) => f * TRACK_LENGTH);
export const BOOST_PADS = [0.22, 0.47, 0.68, 0.90].map((f) => f * TRACK_LENGTH);
export const TREES = (() => {
  let seed = 1234567; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const out = [];
  for (let i = 0; i < 260 && out.length < 150; i++) {
    const x = -1250 + rnd() * 2500, y = -1150 + rnd() * 2400;
    if (nearest(x, y, Math.floor(rnd() * SAMPLES.length), SAMPLES.length).dist > 150)
      out.push({ x, y, r: 16 + rnd() * 22, palm: rnd() < 0.45, hue: rnd() });
  }
  return out;
})();
