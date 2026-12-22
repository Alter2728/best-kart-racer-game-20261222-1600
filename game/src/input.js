// Keyboard + mouse input: WASD/arrows drive, Shift drifts, Space fires the
// item, holding the mouse steers toward the pointer, buttons are clickable.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const mouse = { down: false, x: 0, y: 0 };
  const press = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code))
      e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyE') hooks.onItem();
    if (e.code === 'KeyR') hooks.onRestart();
    if (e.code === 'KeyP' || e.code === 'Escape') hooks.onPause();
    if (e.code === 'KeyM') hooks.onMute();
    if (e.code === 'Enter') hooks.onStart();
  };
  addEventListener('keydown', press);
  addEventListener('keyup', (e) => keys.delete(e.code));
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width,
      y: (e.clientY - r.top) * canvas.height / r.height };
  };
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e); mouse.down = true; mouse.x = p.x; mouse.y = p.y;
    hooks.onPointer(p);
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e); mouse.x = p.x; mouse.y = p.y;
  });
  addEventListener('pointerup', () => mouse.down = false);
  return {
    // playerAngle lets mouse steering turn the kart toward the pointer.
    read(playerAngle) {
      let steer = 0, throttle = 0, brake = false;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) steer -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) steer += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) throttle = 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) brake = true;
      if (mouse.down && mouse.y > 150) {
        const want = Math.atan2(mouse.y - canvas.height / 2, mouse.x - canvas.width / 2);
        let d = want - playerAngle;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, d * 1.8));
        throttle = 1;
      }
      return { steer, throttle, brake,
        drift: keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyK') };
    },
  };
}
