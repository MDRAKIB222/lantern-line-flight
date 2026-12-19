// Lantern Line course definition: one dawn mail run, twelve golden lantern
// rings in order across four legs, then a coastal runway landing. All course
// numbers live here so the HUD, the flight model and the screenshots read the
// same single source of truth.

export const GAME_TITLE = 'LANTERN LINE';
export const GAME_SUBTITLE = 'Dawn Mail Run';
export const BEST_KEY = 'lantern-line-best-v1';
export const STEP = 1 / 60;

export const START_TIMER_SECONDS = 125;
export const RING_TIME_BONUS_SECONDS = 8;
export const FLARE_TIME_BONUS_SECONDS = 6;
export const FLARES_PER_RUN = 3;
export const STALL_SPEED_KT = 48;
export const LANDING_MAX_SPEED_KT = 78;
export const LANDING_MAX_DESCENT_FT_S = 20;

// The four legs. `fromZ`/`toZ` are metres along the course; `floorFt` is the
// surface altitude the aircraft must stay above; `headingDeg` is the compass
// heading the mail route flies on that leg (the HUD eases toward it).
export const terrainLegs = [
  {
    id: 'delta', name: 'River Delta', fromZ: -400, toZ: 2200, floorFt: 0, headingDeg: 42,
    skyTop: '#5d89bd', skyMid: '#e9b58c', skyLow: '#ffc978', sun: '#fff3c4',
    fog: 'rgba(255,198,142,', groundFar: '#a9bd7d',
  },
  {
    id: 'canyon', name: 'Rust Canyon', fromZ: 2200, toZ: 4300, floorFt: 620, headingDeg: 118,
    skyTop: '#5a80b2', skyMid: '#edb287', skyLow: '#ffd27d', sun: '#fff6cf',
    fog: 'rgba(255,196,140,', groundFar: '#c47a4e',
  },
  {
    id: 'alpine', name: 'Alpine Lake', fromZ: 4300, toZ: 6500, floorFt: 2580, headingDeg: 286,
    skyTop: '#537cae', skyMid: '#e2b49b', skyLow: '#ffd9a0', sun: '#fff6cf',
    fog: 'rgba(238,214,190,', groundFar: '#4a7fa8',
  },
  {
    id: 'coast', name: 'Coastal Strip', fromZ: 6500, toZ: 9800, floorFt: 0, headingDeg: 90,
    skyTop: '#5c8ab8', skyMid: '#efb98d', skyLow: '#ffcf87', sun: '#fff3c4',
    fog: 'rgba(255,200,145,', groundFar: '#a9bd7d',
  },
];

// Twelve lantern rings, flown in order. x is metres left(-)/right(+) of the
// route centreline, altFt the ring centre altitude, radiusM the hoop radius
// (narrower on the alpine leg, as briefed on the start screen).
export const lanternRings = [
  { z: 700, x: -40, altFt: 780, radiusM: 38, leg: 0 },
  { z: 1180, x: 90, altFt: 920, radiusM: 38, leg: 0 },
  { z: 1660, x: -20, altFt: 850, radiusM: 38, leg: 0 },
  { z: 2700, x: 60, altFt: 1380, radiusM: 36, leg: 1 },
  { z: 3180, x: -110, altFt: 1520, radiusM: 36, leg: 1 },
  { z: 3660, x: 30, altFt: 1420, radiusM: 36, leg: 1 },
  { z: 4900, x: -70, altFt: 3520, radiusM: 30, leg: 2 },
  { z: 5380, x: 100, altFt: 3720, radiusM: 30, leg: 2 },
  { z: 5860, x: -30, altFt: 3860, radiusM: 30, leg: 2 },
  { z: 7100, x: 80, altFt: 1950, radiusM: 36, leg: 3 },
  { z: 7580, x: -60, altFt: 1150, radiusM: 36, leg: 3 },
  { z: 8060, x: 0, altFt: 520, radiusM: 36, leg: 3 },
];

// The coastal strip after ring 12: threshold, length and half-width in metres.
export const coastalRunway = { zStart: 8620, zEnd: 9560, x: 0, halfWidthM: 26, altFt: 24 };

export const START_STATE = { x: 0, z: 0, altFt: 820, speedKt: 92, throttle: 0.62 };

export function legAtZ(z) {
  for (const leg of terrainLegs) if (z < leg.toZ) return leg;
  return terrainLegs[terrainLegs.length - 1];
}

export function legIndexAtZ(z) {
  for (let i = 0; i < terrainLegs.length; i += 1) if (z < terrainLegs[i].toZ) return i;
  return terrainLegs.length - 1;
}
