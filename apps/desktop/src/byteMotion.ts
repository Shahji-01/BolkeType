// Values are in degrees and fractions of the window, independent of display scale.
function spring(frequency: number, damping: number) {
  let value = 0,
    velocity = 0;
  return (target: number, elapsed: number) => {
    // Substeps keep the spring stable even across a slow desktop frame.
    while (elapsed > 0) {
      const dt = Math.min(elapsed, 1 / 120);
      velocity += ((target - value) * frequency * frequency - 2 * damping * frequency * velocity) * dt;
      value += velocity * dt;
      elapsed -= dt;
    }
    if (Math.abs(value - target) < 0.002 && Math.abs(velocity) < 0.02) {
      value = target;
      velocity = 0;
    }
    return value;
  };
}
const clamp = (v: number) => Math.min(1, Math.max(-1, v));

export function byteMotion(node: HTMLButtonElement) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const roll = spring(19, 0.52),
    pitch = spring(18, 0.68),
    yaw = spring(18, 0.68);
  const eyesX = spring(33, 0.85),
    eyesY = spring(33, 0.85);
  let x = 0,
    y = 0,
    dragging = false,
    vx = 0,
    vy = 0,
    lastMove = 0,
    lastFrame = 0,
    frame = 0;
  function draw(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min(0.05, (now - lastFrame) / 1000));
    lastFrame = now;
    const decay = Math.exp(-Math.max(0, now - lastMove - 24) / 75);
    const horizontal = dragging ? vx * decay : x,
      vertical = dragging ? vy * decay : y;
    const tx = horizontal * 2.15,
      ty = vertical * 1.7;
    const angle = horizontal * (dragging ? 8 : 2.3);
    const rx = -vertical * (dragging ? 6 : 4),
      ry = horizontal * (dragging ? 5 : 4);
    const a = roll(angle, dt),
      b = pitch(rx, dt),
      c = yaw(ry, dt);
    const u = eyesX(tx, dt),
      v = eyesY(ty, dt);
    const style = node.style;
    style.setProperty('--roll', a + 'deg');
    style.setProperty('--pitch', b + 'deg');
    style.setProperty('--yaw', c + 'deg');
    style.setProperty('--look-x', u + 'px');
    style.setProperty('--look-y', v + 'px');
    style.setProperty('--shine-x', 42 - u * 12 + '%');
    style.setProperty('--shine-y', 13 - v * 6 + '%');
    if (a !== angle || b !== rx || c !== ry || u !== tx || v !== ty || (dragging && decay > 0.002))
      frame = requestAnimationFrame(draw);
  }
  function start() {
    if (reduced.matches || frame) return;
    lastFrame = performance.now();
    frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    for (const name of ['roll', 'pitch', 'yaw', 'look-x', 'look-y', 'shine-x', 'shine-y'])
      node.style.removeProperty('--' + name);
  }
  reduced.addEventListener('change', stop);
  return {
    look(clientX: number, clientY: number) {
      x = clamp((2 * clientX) / node.clientWidth - 1);
      y = clamp((2 * clientY) / node.clientHeight - 1);
      start();
    },
    drag(dx: number, dy: number, now: number) {
      const dt = dragging ? Math.max(8, now - lastMove) : 16;
      vx = clamp(dx / dt);
      vy = clamp(dy / dt);
      lastMove = now;
      dragging = true;
      start();
    },
    center() {
      dragging = false;
      x = y = 0;
      start();
    },
    dispose() {
      reduced.removeEventListener('change', stop);
      stop();
    },
  };
}
