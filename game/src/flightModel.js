// Arcade flight model and race rules for Lantern Line. One mutable `state`
// object is the single source of truth: the HUD, renderer, results screen and
// staged screenshots all read these exact fields, so their numbers reconcile.
import {
  FLARES_PER_RUN, FLARE_TIME_BONUS_SECONDS, LANDING_MAX_DESCENT_FT_S,
  LANDING_MAX_SPEED_KT, RING_TIME_BONUS_SECONDS, STALL_SPEED_KT,
  START_STATE, START_TIMER_SECONDS, coastalRunway, lanternRings, legAtZ,
  legIndexAtZ,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_CRASH = 2;
export const EVENT_LANDED = 4;
export const EVENT_TIMEOUT = 8;
export const EVENT_FLARE = 16;

const KT_TO_MS = 0.514444;
const FT_PER_M = 3.28084;

export function createFlightState() {
  return {
    mode: 'title', // title | playing | paused | crashed | results
    x: START_STATE.x, z: START_STATE.z, altFt: START_STATE.altFt,
    speedKt: START_STATE.speedKt, throttle: START_STATE.throttle,
    bankDeg: 0, pitch: 0, headingDeg: 42, climbFtS: 0,
    ringIndex: 0, // next ring to fly through (12 = all done, land now)
    timerS: START_TIMER_SECONDS, elapsedS: 0,
    flaresLeft: FLARES_PER_RUN, flareGlowS: 0, boost01: 1,
    windKt: 0, stalled: false, crashReason: '', crashFlashS: 0,
    message: '', messageS: 0, grade: '', landingNote: '',
    checkpoint: null, propAngle: 0, timeS: 0,
    particles: [], ringFlashS: 0,
  };
}

export function resetRun(state) {
  const fresh = createFlightState();
  Object.assign(state, fresh, { mode: 'playing' });
  saveCheckpoint(state);
  return state;
}

function saveCheckpoint(state) {
  state.checkpoint = {
    x: state.x, z: state.z, altFt: state.altFt, speedKt: state.speedKt,
    throttle: state.throttle, headingDeg: state.headingDeg,
    ringIndex: state.ringIndex, timerS: state.timerS,
  };
}

export function respawnAtCheckpoint(state) {
  const cp = state.checkpoint;
  if (!cp) { resetRun(state); return; }
  Object.assign(state, {
    x: cp.x, z: cp.z, altFt: cp.altFt, speedKt: Math.max(cp.speedKt, 78),
    throttle: cp.throttle, headingDeg: cp.headingDeg, ringIndex: cp.ringIndex,
    // Respawn never refunds time: the clock keeps what the mistake cost.
    timerS: Math.max(14, Math.min(state.timerS, cp.timerS) - 4),
    bankDeg: 0, pitch: 0, climbFtS: 0,
    mode: 'playing', crashFlashS: 0, stalled: false, particles: [],
    message: 'Back at the last lantern — fly on!', messageS: 2.2,
  });
}

function burst(state, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    state.particles.push({
      x: state.x, z: state.z + 12, altFt: state.altFt,
      vx: Math.cos(a) * 14, vz: 6, vAlt: Math.sin(a) * 42,
      lifeS: 0.9, colour,
    });
  }
}

// Wind: calm over the delta, gusts in the canyon and alpine legs, a steady
// crosswind on the coastal final. Deterministic in course time.
export function windAt(state) {
  const leg = legIndexAtZ(state.z);
  if (leg === 0) return 0;
  if (leg === 3) return 7 + Math.sin(state.timeS * 0.9) * 3;
  return Math.sin(state.timeS * 1.7 + state.z * 0.004) * (leg === 1 ? 9 : 6);
}

// Surface altitude under the aircraft, including canyon walls: straying wide
// of the canyon centreline below the rim is rock, not air.
export function surfaceAltFt(state) {
  const leg = legAtZ(state.z);
  if (leg.id === 'canyon' && Math.abs(state.x) > 240) return 2150;
  if (leg.id === 'alpine' && Math.abs(state.x) > 420) return 3400;
  return leg.floorFt;
}

/**
 * Advance the flight by dt seconds. `controls` is
 * { bankTargetDeg, pitchTarget, throttleDelta, boost, flare }.
 * Returns an EVENT_* bitmask for sound/announcements.
 */
export function stepFlight(state, controls, dt) {
  if (state.mode === 'crashed') {
    state.crashFlashS -= dt;
    if (state.crashFlashS <= 0) respawnAtCheckpoint(state);
    return EVENT_NONE;
  }
  if (state.mode !== 'playing') return EVENT_NONE;

  let events = EVENT_NONE;
  state.timeS += dt;
  state.elapsedS += dt;
  state.timerS -= dt;
  if (state.messageS > 0) state.messageS -= dt;
  if (state.flareGlowS > 0) state.flareGlowS -= dt;
  if (state.ringFlashS > 0) state.ringFlashS -= dt;

  // Controls ease toward their targets so the floatplane feels weighty.
  const ease = Math.min(1, dt * 3.2);
  state.bankDeg += (controls.bankTargetDeg - state.bankDeg) * ease;
  state.pitch += (controls.pitchTarget - state.pitch) * Math.min(1, dt * 2.6);
  state.throttle = clamp(state.throttle + controls.throttleDelta * dt, 0, 1);

  // Boost burns a meter that refills slowly; it buys speed, not altitude.
  const boosting = controls.boost && state.boost01 > 0.02;
  state.boost01 = clamp(state.boost01 + (boosting ? -dt / 4.5 : dt / 14), 0, 1);

  // Speed: throttle sets a cruise target, pitch trades speed for height.
  const cruiseKt = 52 + state.throttle * 74 + (boosting ? 26 : 0);
  state.speedKt += (cruiseKt - state.speedKt) * Math.min(1, dt * 0.55);
  state.speedKt -= state.pitch * 11 * dt;
  state.speedKt = clamp(state.speedKt, 34, 158);

  // Stall: slow with the nose high, the wing lets go and she sinks.
  state.stalled = state.speedKt < STALL_SPEED_KT && state.pitch > 0.22;
  const liftPitch = state.stalled ? -0.55 : state.pitch;
  state.climbFtS = liftPitch * state.speedKt * 1.22;
  state.altFt += state.climbFtS * dt;
  state.altFt = Math.min(state.altFt, 5200);

  // Forward and lateral motion; bank slides the aircraft across the route,
  // wind pushes it whether the pilot likes it or not.
  const speedMs = state.speedKt * KT_TO_MS;
  const prevZ = state.z;
  state.z += speedMs * dt;
  state.windKt = windAt(state);
  state.x += (Math.sin(state.bankDeg * Math.PI / 180) * speedMs * 0.92
    + state.windKt * KT_TO_MS) * dt;
  state.x = clamp(state.x, -900, 900);

  // Heading eases toward the leg's route heading, swung by the bank.
  const leg = legAtZ(state.z);
  const wantedHeading = leg.headingDeg + state.bankDeg * 0.55;
  state.headingDeg = wrapDeg(state.headingDeg
    + shortestTurnDeg(state.headingDeg, wantedHeading) * Math.min(1, dt * 0.9));

  state.propAngle = (state.propAngle + dt * (14 + state.throttle * 46)) % (Math.PI * 2);

  // Flare: lights the next lantern and buys a little time.
  if (controls.flare && state.flaresLeft > 0) {
    state.flaresLeft -= 1;
    state.flareGlowS = 5;
    state.timerS += FLARE_TIME_BONUS_SECONDS;
    state.message = `Flare away! +${FLARE_TIME_BONUS_SECONDS}s — next lantern lit`;
    state.messageS = 2.2;
    burst(state, '#ffd76a', 16);
    events |= EVENT_FLARE;
  }

  // Ring pass: crossing the ring plane inside the hoop, in order. Missing
  // leaves the lantern lit and returns you to the last checkpoint.
  const ring = lanternRings[state.ringIndex];
  if (ring && prevZ < ring.z && state.z >= ring.z) {
    const dxM = state.x - ring.x;
    const dAltM = (state.altFt - ring.altFt) / FT_PER_M;
    if (Math.hypot(dxM, dAltM) <= ring.radiusM) {
      state.ringIndex += 1;
      state.timerS += RING_TIME_BONUS_SECONDS;
      state.ringFlashS = 0.7;
      state.message = state.ringIndex >= lanternRings.length
        ? 'All 12 lanterns lit — land on the coastal strip!'
        : `Lantern ${state.ringIndex}/12 lit! +${RING_TIME_BONUS_SECONDS}s`;
      state.messageS = 2.4;
      burst(state, '#ffcf4d', 26);
      saveCheckpoint(state);
      events |= EVENT_RING;
    } else {
      // A missed lantern stays lit, but the route only runs one way: flash
      // back to the last checkpoint and thread it properly this time.
      state.crashReason = `Missed lantern ${state.ringIndex + 1} — it stays lit, try again`;
      return crash(state, events);
    }
  }

  // Particles drift and fade.
  for (const p of state.particles) {
    p.lifeS -= dt; p.x += p.vx * dt; p.z += p.vz * dt; p.altFt += p.vAlt * dt;
    p.vAlt -= 55 * dt;
  }
  state.particles = state.particles.filter((p) => p.lifeS > 0);

  // Landing / crash: touching the surface anywhere.
  const surface = surfaceAltFt(state);
  if (state.altFt <= surface + 26) {
    const onRunway = state.ringIndex >= lanternRings.length
      && state.z >= coastalRunway.zStart && state.z <= coastalRunway.zEnd
      && Math.abs(state.x - coastalRunway.x) <= coastalRunway.halfWidthM;
    if (onRunway && state.speedKt <= LANDING_MAX_SPEED_KT
      && -state.climbFtS <= LANDING_MAX_DESCENT_FT_S) {
      state.mode = 'results';
      state.altFt = coastalRunway.altFt;
      const centreBonus = 1 - Math.abs(state.x) / coastalRunway.halfWidthM;
      const score = state.timerS + centreBonus * 18 - Math.max(0, state.speedKt - 58);
      state.grade = score > 52 ? 'S' : score > 38 ? 'A' : score > 24 ? 'B' : 'C';
      state.landingNote = `Touched down at ${Math.round(state.speedKt)} kt, `
        + `${Math.abs(Math.round(state.x))} m from the centreline.`;
      events |= EVENT_LANDED;
      return events;
    }
    state.crashReason = onRunway
      ? (state.speedKt > LANDING_MAX_SPEED_KT
        ? `Too fast to land (${Math.round(state.speedKt)} kt) — slow below ${LANDING_MAX_SPEED_KT} kt`
        : 'Hard landing — flare gently over the threshold')
      : state.ringIndex >= lanternRings.length
        ? 'Down outside the strip — aim for the lanterns either side'
        : leg.id === 'canyon' && Math.abs(state.x) > 240
          ? 'Clipped the canyon wall'
          : state.stalled ? 'Stalled into the ground' : 'Hit the surface';
    return crash(state, events);
  }

  if (state.timerS <= 0) {
    state.timerS = 0;
    state.crashReason = 'Out of time — the sun beat the mail run';
    events |= EVENT_TIMEOUT;
    return crash(state, events);
  }
  return events;
}

function crash(state, events) {
  state.mode = 'crashed';
  state.crashFlashS = 1.15;
  burst(state, '#ff8a5c', 22);
  return events | EVENT_CRASH;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function wrapDeg(d) { return ((d % 360) + 360) % 360; }
function shortestTurnDeg(from, to) {
  let d = wrapDeg(to) - wrapDeg(from);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
