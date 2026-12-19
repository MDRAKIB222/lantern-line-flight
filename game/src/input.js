// Keyboard + mouse controls. Mouse position steers (bank toward the cursor,
// climb/dive with its height); keys do the same job without a mouse, W/S work
// the throttle, Shift boosts, Space drops a flare, R returns to the last
// lantern checkpoint and P pauses. One-shot actions are queued for main.js.
import { clamp } from './flightModel.js';

export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let flareQueued = false;
  const mouse = { x: 0, y: 0, active: false };

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space') flareQueued = true;
    if (code === 'Enter') actions |= ACTION_START;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyR') actions |= ACTION_RESTART;
    if (code === 'KeyM') actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { actions |= ACTION_START; });

  return {
    /** Current continuous controls for stepFlight. */
    controls() {
      let bankTargetDeg = mouse.active ? clamp(mouse.x * 52, -52, 52) : 0;
      let pitchTarget = mouse.active ? clamp(-mouse.y * 0.85, -0.85, 0.85) : 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) bankTargetDeg = -46;
      if (keys.has('ArrowRight') || keys.has('KeyD')) bankTargetDeg = 46;
      if (keys.has('ArrowUp')) pitchTarget = 0.72;
      if (keys.has('ArrowDown')) pitchTarget = -0.72;
      let throttleDelta = 0;
      if (keys.has('KeyW')) throttleDelta += 0.55;
      if (keys.has('KeyS')) throttleDelta -= 0.55;
      const flare = flareQueued;
      flareQueued = false;
      return {
        bankTargetDeg, pitchTarget, throttleDelta,
        boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        flare,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
