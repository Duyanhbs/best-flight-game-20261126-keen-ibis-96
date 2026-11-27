// Keyboard and mouse input. Arrows/WASD fly the plane, G toggles the gear,
// P pauses, M mutes, Enter/Space confirms menus, R restarts after a crash.
// The mouse clicks menu buttons and drags the throttle slider on the HUD.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_GEAR = 'gear';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';

/** Build the input state; attach listeners to the window and canvas. */
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    pitchUp: false,
    pitchDown: false,
    throttleUp: false,
    throttleDown: false,
    /** Mouse position in canvas pixels. */
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    /** True for one frame after a click. */
    clicked: false,
    /** True for one frame after a confirm key or a click. */
    confirm: false,
    pause: false,
    gear: false,
    mute: false,
    restart: false,
  };

  function press(action) {
    input[action] = true;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(key.toLowerCase());
    if (key === 'Enter' || key === ' ') press(ACTION_CONFIRM);
    if (key === 'p' || key === 'P' || key === 'Escape') press(ACTION_PAUSE);
    if (key === 'g' || key === 'G') press(ACTION_GEAR);
    if (key === 'm' || key === 'M') press(ACTION_MUTE);
    if (key === 'r' || key === 'R') press(ACTION_RESTART);
    updateHeld();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    updateHeld();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    updateHeld();
  });

  function updateHeld() {
    input.pitchUp = keys.has('arrowup') || keys.has('w');
    input.pitchDown = keys.has('arrowdown') || keys.has('s');
    input.throttleUp = keys.has('arrowright') || keys.has('d');
    input.throttleDown = keys.has('arrowleft') || keys.has('a');
  }

  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    input.mouseDown = true;
    input.clicked = true;
    input.confirm = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  /** Clear the one-frame actions after the game has read them. */
  function endFrame() {
    input.confirm = false;
    input.pause = false;
    input.gear = false;
    input.mute = false;
    input.restart = false;
    input.clicked = false;
  }

  return { input, endFrame };
}
