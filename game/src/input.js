// EMBERLINE — input.js
// Keyboard + mouse, in one place: thrust keys, scan, pause, dock, mute,
// restart, and click-to-steer. The state object is plain booleans so the
// physics step never has to know where a key came from.

export function createInput() {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    mouseDown: false,
    mouseX: null,
    mouseY: null,
    // One-shot actions, consumed by the main loop each frame.
    scanPressed: false,
    pausePressed: false,
    dockPressed: false,
    mutePressed: false,
    restartPressed: false,
    startPressed: false,
    anyKey: false,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  function onKeyDown(e) {
    if (e.repeat) return;
    input.anyKey = true;
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'Space') { input.scanPressed = true; e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') input.pausePressed = true;
    if (e.code === 'KeyE') input.dockPressed = true;
    if (e.code === 'KeyM') input.mutePressed = true;
    if (e.code === 'KeyR') input.restartPressed = true;
    if (e.code === 'Enter') input.startPressed = true;
  }

  function onKeyUp(e) {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  }

  function pointerPos(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function onMouseDown(e, canvas) {
    const p = pointerPos(e, canvas);
    input.mouseDown = true;
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.anyKey = true;
  }

  function onMouseMove(e, canvas) {
    if (!input.mouseDown) return;
    const p = pointerPos(e, canvas);
    input.mouseX = p.x;
    input.mouseY = p.y;
  }

  function onMouseUp() {
    input.mouseDown = false;
    input.mouseX = null;
    input.mouseY = null;
  }

  // Wire the listeners to a canvas; returns a detach function.
  function attach(canvas) {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', (e) => onMouseDown(e, canvas));
    window.addEventListener('mousemove', (e) => onMouseMove(e, canvas));
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      onMouseDown(e.touches[0], canvas);
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      onMouseMove(e.touches[0], canvas);
    }, { passive: false });
    canvas.addEventListener('touchend', onMouseUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }

  // Clear the one-shot flags after the main loop has read them.
  function consume() {
    input.scanPressed = false;
    input.pausePressed = false;
    input.dockPressed = false;
    input.mutePressed = false;
    input.restartPressed = false;
    input.startPressed = false;
    input.anyKey = false;
  }

  return { input, attach, consume };
}
