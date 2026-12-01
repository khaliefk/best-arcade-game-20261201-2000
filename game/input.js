// Keyboard and mouse state. Movement keys are level-triggered (held),
// dash / bomb / pause / restart are edge-triggered queues the game drains
// once per fixed step, so a tap between frames is never lost.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 640, y: 300, down: false, rightQueued: false, clicked: false };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (!keys.has(code)) pressed.add(code);
    keys.add(code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (event.button === 0) {
      mouse.down = true;
      mouse.clicked = true;
    }
    if (event.button === 2) mouse.rightQueued = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    mouse,
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    firing() {
      return mouse.down;
    },
    takeDash() {
      const hit = pressed.has('ShiftLeft') || pressed.has('ShiftRight') || pressed.has('Space');
      pressed.delete('ShiftLeft');
      pressed.delete('ShiftRight');
      pressed.delete('Space');
      return hit;
    },
    takeBomb() {
      const hit = pressed.has('KeyE') || mouse.rightQueued;
      pressed.delete('KeyE');
      mouse.rightQueued = false;
      return hit;
    },
    takePause() {
      const hit = pressed.has('KeyP') || pressed.has('Escape');
      pressed.delete('KeyP');
      pressed.delete('Escape');
      return hit;
    },
    takeMute() {
      const hit = pressed.has('KeyM');
      pressed.delete('KeyM');
      return hit;
    },
    takeRestart() {
      const hit = pressed.has('KeyR');
      pressed.delete('KeyR');
      // A restart must not inherit a queued dash: swallow Space/Enter
      // only when the restart actually fires, so mid-run Space dashes
      // (polled through takeDash) stay untouched.
      if (hit) {
        pressed.delete('Space');
        pressed.delete('Enter');
      }
      return hit;
    },
    takeStart() {
      const hit = pressed.has('Enter') || pressed.has('Space') || mouse.clicked;
      // Space doubles as the dash key. Consuming the start press must
      // also clear it from the edge queue, or the first playing step
      // after a Space restart would read it as a dash.
      pressed.delete('Enter');
      pressed.delete('Space');
      mouse.clicked = false;
      return hit;
    },
    anyGesture() {
      return keys.size > 0 || mouse.down;
    },
  };
}
