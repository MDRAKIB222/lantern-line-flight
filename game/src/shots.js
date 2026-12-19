// Staged screenshot states behind ?shot=1..4: one real moment from each leg
// of the same dawn run, in course order. Each sets the genuine flight state
// (position, altitude, speed, heading, ring, timer) the renderer and HUD
// then draw — nothing is composited. Numbers reconcile across the set:
// RING 3→6→9→12, timer 1:38→1:12→0:47→0:19, slow and low for the landing.
import { lanternRings } from './config.js';

const SHOT_STATES = {
  // Cover: river delta, banked left toward lantern 3 over the channels.
  1: {
    ringIndex: 2, z: lanternRings[2].z - 330, x: lanternRings[2].x + 18,
    altFt: 850, speedKt: 96, headingDeg: 42, timerS: 98,
    bankDeg: -15, pitch: 0.08, throttle: 0.66, flaresLeft: 3,
    boost01: 0.85, windKt: 0, timeS: 24, elapsedS: 43, propAngle: 1.1,
  },
  // Rust canyon, banked hard right between the spires toward lantern 6.
  2: {
    ringIndex: 5, z: lanternRings[5].z - 330, x: lanternRings[5].x - 24,
    altFt: 1420, speedKt: 104, headingDeg: 118, timerS: 72,
    bankDeg: 28, pitch: -0.05, throttle: 0.74, flaresLeft: 2,
    boost01: 0.6, windKt: 6, timeS: 71, elapsedS: 81, propAngle: 2.4,
  },
  // Alpine lake, high and level toward lantern 9, reflection below.
  3: {
    ringIndex: 8, z: lanternRings[8].z - 330, x: lanternRings[8].x + 18,
    altFt: 3860, speedKt: 92, headingDeg: 286, timerS: 47,
    bankDeg: -10, pitch: 0.04, throttle: 0.6, flaresLeft: 2,
    boost01: 0.45, windKt: -4, timeS: 118, elapsedS: 122, propAngle: 0.6,
  },
  // Coastal finale: all 12 lit, on final approach to the lantern-edged strip.
  4: {
    ringIndex: 12, z: 8250, x: 6,
    altFt: 210, speedKt: 64, headingDeg: 90, timerS: 19,
    bankDeg: 3, pitch: -0.18, throttle: 0.3, flaresLeft: 1,
    boost01: 0.3, windKt: 7, timeS: 154, elapsedS: 151, propAngle: 1.9,
  },
};

/** Put `state` into the named shot moment (1–4) and return it. */
export function stageShot(name, state) {
  const shot = SHOT_STATES[name] || SHOT_STATES[1];
  Object.assign(state, shot, {
    mode: 'playing', climbFtS: 0, stalled: false,
    message: '', messageS: 0, flareGlowS: 0, ringFlashS: 0,
    particles: [], crashFlashS: 0,
  });
  return state;
}
