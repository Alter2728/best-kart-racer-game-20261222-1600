// Canvas renderer: the Palm Loop circuit, karts, items and the race HUD.
// Everything is drawn from engine state each frame; no images, no fonts loaded.
import { SAMPLES, TRACK_WIDTH, TREES, SHORTCUT, BOOST_PADS, pointAt } from './track.js';
import { standings, positionOf, ITEMS, LAPS } from './engine.js';

export const W = 1280, H = 720;
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}.${Math.floor((t % 1) * 10)}`;
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n] || 'th');

function path(ctx, width, style, dash) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y));
  ctx.closePath();
  ctx.lineWidth = width; ctx.strokeStyle = style;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.setLineDash(dash || []); ctx.stroke(); ctx.setLineDash([]);
}

function drawWorld(ctx, state, cam, zoom, t) {
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-cam.x, -cam.y);
  // Grass with mown stripes and a sandy apron under the road.
  ctx.fillStyle = '#37a24b'; ctx.fillRect(cam.x - W, cam.y - H, W * 2, H * 2);
  ctx.fillStyle = '#2f9443';
  for (let x = Math.floor((cam.x - W) / 180) * 180; x < cam.x + W; x += 360)
    ctx.fillRect(x, cam.y - H, 180, H * 2);
  path(ctx, TRACK_WIDTH + 64, '#e8d28a');
  path(ctx, TRACK_WIDTH + 26, '#f4f4f4');
  path(ctx, TRACK_WIDTH + 26, '#d92b2b', [46, 46]);
  path(ctx, TRACK_WIDTH, '#3c414d');
  path(ctx, TRACK_WIDTH - 14, '#454b59');
  path(ctx, 5, 'rgba(255,255,255,.55)', [34, 40]);
  // Plank shortcut through the west hairpin.
  ctx.save(); ctx.translate(SHORTCUT.x, SHORTCUT.y); ctx.rotate(0.7);
  ctx.fillStyle = '#b07a3f';
  for (let i = -6; i <= 6; i++) ctx.fillRect(-150, i * 26 - 10, 300, 20);
  ctx.fillStyle = '#7c5225';
  ctx.font = 'bold 30px system-ui'; ctx.textAlign = 'center';
  ctx.fillText('SHORTCUT', 0, 10); ctx.restore();
  // Start / finish checker line + gantry posts.
  const s0 = pointAt(0, 0), nx = -Math.sin(s0.angle), ny = Math.cos(s0.angle);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 10; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
    const off = -TRACK_WIDTH / 2 + c * TRACK_WIDTH / 10;
    ctx.save();
    ctx.translate(s0.x + nx * off + Math.cos(s0.angle) * r * 17,
      s0.y + ny * off + Math.sin(s0.angle) * r * 17);
    ctx.rotate(s0.angle); ctx.fillRect(0, 0, 17, TRACK_WIDTH / 10); ctx.restore();
  }
  // Boost pads: glowing chevrons you can read at speed.
  for (const d of BOOST_PADS) {
    const p = pointAt(d, 0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = 'rgba(255,140,0,.85)';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 14, -46); ctx.lineTo(i * 30 + 16, 0);
      ctx.lineTo(i * 30 - 14, 46); ctx.lineTo(i * 30 - 30, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const tree of TREES) {
    if (Math.abs(tree.x - cam.x) > W / zoom + 80 || Math.abs(tree.y - cam.y) > H / zoom + 80) continue;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.beginPath(); ctx.ellipse(tree.x + 8, tree.y + 10, tree.r, tree.r * 0.6, 0, 0, 7); ctx.fill();
    if (tree.palm) {
      ctx.strokeStyle = '#1e7d32'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + tree.hue * 3;
        ctx.beginPath(); ctx.moveTo(tree.x, tree.y);
        ctx.quadraticCurveTo(tree.x + Math.cos(a) * tree.r, tree.y + Math.sin(a) * tree.r - 8,
          tree.x + Math.cos(a) * tree.r * 1.5, tree.y + Math.sin(a) * tree.r * 1.5 + 10);
        ctx.stroke();
      }
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath(); ctx.arc(tree.x, tree.y, 6, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = tree.hue < 0.5 ? '#1f7a38' : '#27934a';
      ctx.beginPath(); ctx.arc(tree.x, tree.y, tree.r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.3, tree.y - tree.r * 0.3, tree.r * 0.55, 0, 7); ctx.fill();
    }
  }
  // Item boxes: spinning rainbow crates with a fat question mark.
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(t * 4 + box.spin) * 5;
    ctx.save(); ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(0, 26 - bob, 24, 8, 0, 0, 7); ctx.fill();
    ctx.rotate(Math.sin(box.spin) * 0.35);
    const g = ctx.createLinearGradient(-24, -24, 24, 24);
    g.addColorStop(0, '#ff5d7e'); g.addColorStop(0.5, '#ffd93f'); g.addColorStop(1, '#19b8d6');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(-25, -25, 50, 50, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#17202e'; ctx.font = '900 38px system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2); ctx.restore();
  }
  ctx.font = '34px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const peel of state.peels) ctx.fillText('🍌', peel.x, peel.y);
  for (const shell of state.shells) {
    ctx.save(); ctx.translate(shell.x, shell.y); ctx.rotate(shell.age * 9);
    ctx.fillText('🥥', 0, 0); ctx.restore();
  }
  for (const kart of [...state.karts].sort((a, b) => a.y - b.y)) drawKart(ctx, kart, t);
  ctx.restore();
}

function drawKart(ctx, k, t) {
  ctx.save(); ctx.translate(k.x, k.y);
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath(); ctx.ellipse(4, 12, 34, 15, 0, 0, 7); ctx.fill();
  if (k.boost > 0) {
    const flick = 26 + Math.sin(t * 40 + k.id) * 9;
    const g = ctx.createLinearGradient(-30, 0, -30 - flick - 34, 0);
    g.addColorStop(0, 'rgba(255,220,80,.95)'); g.addColorStop(1, 'rgba(255,90,0,0)');
    ctx.save(); ctx.rotate(k.angle); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-28, -11); ctx.lineTo(-30 - flick - 36, 0);
    ctx.lineTo(-28, 11); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  ctx.rotate(k.angle);
  if (k.drift > 0.1) {
    ctx.fillStyle = k.drift > 0.85 ? '#57c8ff' : '#ffd93f';
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i - 3) * 0.22;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (30 + (i % 3) * 9), Math.sin(a) * 24, 4.5, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = '#14181f';
  for (const [wx, wy] of [[17, -21], [17, 21], [-18, -22], [-18, 22]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(k.steerVis * 0.45);
    ctx.beginPath(); ctx.roundRect(-10, -7, 20, 14, 5); ctx.fill(); ctx.restore();
  }
  ctx.fillStyle = k.color; ctx.strokeStyle = k.dark; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-30, -20, 62, 40, 15); ctx.fill(); ctx.stroke();
  ctx.fillStyle = k.dark;
  ctx.beginPath(); ctx.roundRect(-34, -24, 12, 48, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(18, -13, 15, 26, 7); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(-4, 0, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#17202e'; ctx.font = '900 16px system-ui';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.id + 1), -4, 1);
  ctx.fillStyle = k.helmet; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(9, 0, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(20,30,45,.9)';
  ctx.beginPath(); ctx.roundRect(12, -8, 8, 16, 4); ctx.fill();
  ctx.restore();
  if (k.shield > 0) {
    ctx.strokeStyle = `rgba(255,220,60,${0.65 + Math.sin(t * 8) * 0.3})`;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(k.x, k.y, 46, 0, 7); ctx.stroke();
    ctx.font = '26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('⭐', k.x, k.y - 52);
  }
  if (k.spin > 0) {
    ctx.font = '30px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('💫', k.x, k.y - 46);
  }
  // Name plate so rivals read as racers, not blobs.
  ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
  const label = k.isPlayer ? '▼ YOU' : k.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = k.isPlayer ? 'rgba(255,207,63,.95)' : 'rgba(10,16,26,.72)';
  ctx.beginPath(); ctx.roundRect(k.x - w / 2, k.y - 66, w, 24, 12); ctx.fill();
  ctx.fillStyle = k.isPlayer ? '#17202e' : '#fff';
  ctx.textBaseline = 'middle'; ctx.fillText(label, k.x, k.y - 53);
}

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(10,18,30,${alpha})`;
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill(); ctx.stroke();
}
function text(ctx, s, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px system-ui`; ctx.textAlign = align;
  ctx.textBaseline = 'middle'; ctx.fillStyle = color; ctx.fillText(s, x, y);
}

function drawHud(ctx, state, t) {
  const player = state.karts[0], pos = positionOf(state, player);
  panel(ctx, 18, 16, 330, 92);
  text(ctx, 'PALM LOOP KART GP', 36, 42, 25, '#ffd93f');
  text(ctx, `LAP ${player.lap}/${LAPS}   •   ${fmtTime(state.time)}`, 36, 78, 24);
  panel(ctx, W - 238, 16, 220, 92);
  text(ctx, ordinal(pos), W - 128, 52, 52, pos === 1 ? '#ffd93f' : '#fff', 'center', 900);
  text(ctx, 'POSITION', W - 128, 90, 16, '#bcd', 'center');
  // Standings tower.
  panel(ctx, 18, 122, 196, 8 * 30 + 40, 0.62);
  text(ctx, 'STANDINGS', 34, 142, 16, '#ffd93f');
  standings(state).forEach((k, i) => {
    const y = 170 + i * 30;
    ctx.fillStyle = k.color;
    ctx.beginPath(); ctx.roundRect(32, y - 10, 20, 20, 5); ctx.fill();
    text(ctx, `${i + 1}. ${k.name}`, 60, y, 18, k.isPlayer ? '#ffd93f' : '#fff');
    if (k.finished) text(ctx, '🏁', 196, y, 16, '#fff', 'right');
  });
  // Item slot.
  const flash = state.playerItemFlash > 0 ? 1 + state.playerItemFlash * 0.25 : 1;
  ctx.save(); ctx.translate(96, H - 92); ctx.scale(flash, flash);
  panel(ctx, -78, -62, 156, 124, 0.85);
  if (player.item) {
    text(ctx, ITEMS[player.item].icon, 0, -18, 54, '#fff', 'center');
    text(ctx, ITEMS[player.item].label, 0, 28, 17, '#ffd93f', 'center');
    text(ctx, 'SPACE / CLICK', 0, 48, 13, '#bcd', 'center');
  } else {
    text(ctx, '?', 0, -14, 52, 'rgba(255,255,255,.35)', 'center', 900);
    text(ctx, 'ITEM BOX', 0, 32, 16, '#bcd', 'center');
  }
  ctx.restore();
  // Speedometer.
  panel(ctx, W - 232, H - 128, 214, 110, 0.8);
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  text(ctx, String(kmh), W - 150, H - 82, 58, player.boost > 0 ? '#ffb020' : '#fff', 'center', 900);
  text(ctx, 'km/h', W - 66, H - 66, 20, '#bcd', 'center');
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.roundRect(W - 212, H - 42, 174, 12, 6); ctx.fill();
  ctx.fillStyle = player.boost > 0 ? '#ff8c00' : '#3ecf5a';
  ctx.beginPath(); ctx.roundRect(W - 212, H - 42, 174 * Math.min(1, kmh / 260), 12, 6); ctx.fill();
  if (player.drift > 0.1)
    text(ctx, player.drift > 0.85 ? 'DRIFT BOOST READY!' : 'DRIFTING…',
      W / 2, H - 46, 26, player.drift > 0.85 ? '#57c8ff' : '#ffd93f', 'center', 900);
  if (player.offroad && state.phase === 'racing')
    text(ctx, 'OFF TRACK — GRASS IS SLOW!', W / 2, 128, 24, '#ff8a8a', 'center', 900);
  drawMinimap(ctx, state);
  if (state.messageT > 0 && state.phase !== 'countdown') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.messageT);
    text(ctx, state.message, W / 2, 190, 54, '#ffd93f', 'center', 900);
    ctx.restore();
  }
}

function drawMinimap(ctx, state) {
  const x = W - 238, y = 122, w = 220, h = 220;
  panel(ctx, x, y, w, h, 0.62);
  const sx = (v) => x + w / 2 + v * 0.098, sy = (v) => y + h / 2 + v * 0.098;
  ctx.beginPath();
  SAMPLES.forEach((s, i) => i ? ctx.lineTo(sx(s.x), sy(s.y)) : ctx.moveTo(sx(s.x), sy(s.y)));
  ctx.closePath();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3c414d'; ctx.lineWidth = 6; ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.color; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
  }
  text(ctx, 'PALM LOOP', x + w / 2, y + h - 16, 15, '#ffd93f', 'center');
}

export function draw(ctx, state, view, t) {
  const player = state.karts[0];
  const cam = view.cam || player;
  const zoom = view.zoom || 0.92;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7ec8e3'); sky.addColorStop(1, '#37a24b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  drawWorld(ctx, state, cam, zoom, t);
  drawHud(ctx, state, t);
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.count);
    ctx.fillStyle = 'rgba(8,14,24,.42)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '🏁 PALM LOOP KART GP 🏁', W / 2, 108, 62, '#ffd93f', 'center', 900);
    text(ctx, '8 karts • 3 laps • item boxes • drift boost • plank shortcut', W / 2, 158, 27, '#fff', 'center');
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = n <= 3 - i ? '#e33' : 'rgba(255,255,255,.3)';
      ctx.beginPath(); ctx.arc(W / 2 - 70 + i * 70, 218, 24, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
    }
    text(ctx, String(Math.max(1, n)), W / 2, 292, 76, '#fff', 'center', 900);
    text(ctx, 'WASD / Arrows drive • SHIFT drift • SPACE item • mouse steers', W / 2, H - 42, 24, '#fff', 'center');
  }
  if (state.phase === 'finished' || view.results) {
    ctx.fillStyle = 'rgba(8,14,24,.58)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 330, 74, 660, 560, 0.94);
    const pos = positionOf(state, player);
    text(ctx, pos === 1 ? '🏆 YOU WIN!' : `🏁 FINISHED ${ordinal(pos)}`, W / 2, 132, 56, '#ffd93f', 'center', 900);
    text(ctx, `Your time ${fmtTime(player.finishTime || state.time)}` +
      (player.bestLap ? ` • best lap ${fmtTime(player.bestLap)}` : ''), W / 2, 182, 24, '#bcd', 'center');
    standings(state).forEach((k, i) => {
      const y = 232 + i * 42;
      if (k.isPlayer) { ctx.fillStyle = 'rgba(255,207,63,.22)';
        ctx.beginPath(); ctx.roundRect(W / 2 - 300, y - 19, 600, 38, 10); ctx.fill(); }
      ctx.fillStyle = k.color;
      ctx.beginPath(); ctx.roundRect(W / 2 - 280, y - 13, 34, 26, 7); ctx.fill();
      text(ctx, `${i + 1}.  ${k.name}`, W / 2 - 230, y, 26, k.isPlayer ? '#ffd93f' : '#fff');
      text(ctx, k.finished ? fmtTime(k.finishTime) : `LAP ${k.lap}/${LAPS}`,
        W / 2 + 280, y, 24, '#bcd', 'right');
    });
    text(ctx, 'Press R or click RESTART to race again', W / 2, 592, 23, '#fff', 'center');
  }
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(8,14,24,.5)'; ctx.fillRect(0, 0, W, H);
    text(ctx, '⏸ PAUSED', W / 2, H / 2 - 30, 64, '#fff', 'center', 900);
    text(ctx, 'P resume • R restart', W / 2, H / 2 + 34, 26, '#bcd', 'center');
  }
}
