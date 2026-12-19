// Procedural terrain for the four legs. The renderer projects a ground grid
// and asks `groundColourAt` for each cell, so the delta's branching channels,
// the canyon strata, the alpine lake and the coast are genuinely different
// generators, not palette swaps. Scenery objects (village, pines, spires,
// lighthouse) are placed deterministically — same course every flight.
import { coastalRunway } from './config.js';

/** Small deterministic hash → [0,1). No Math.random anywhere in the course. */
export function hash01(a, b) {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const DELTA_FIELDS = ['#8fbf5e', '#a8cc62', '#7ab254', '#c9d66b', '#e3cf72', '#94c46a', '#b5d977'];
const CANYON_STRATA = ['#b85c38', '#c96f42', '#a34e30', '#d98a54', '#8f452c', '#e0a066'];
const ALPINE_SHORE = ['#1f5436', '#28603e', '#1c4c30', '#2e6b46'];
const COAST_FIELDS = ['#93c464', '#a9cf6e', '#84b95a', '#c4d672'];

export function deltaRiverCentreX(z) {
  return Math.sin(z * 0.0022) * 190 + Math.sin(z * 0.0006) * 60;
}
export function canyonRiverCentreX(z) { return Math.sin(z * 0.0021) * 55; }
export function alpineLakeCentreX(z) { return Math.sin(z * 0.001) * 110; }
export function coastShoreX(z) { return -280 + Math.sin(z * 0.0015) * 55; }

/** Ground colour at world (x metres, z metres) on the given leg. */
export function groundColourAt(legId, x, z) {
  const cellX = Math.floor(x / 110);
  const cellZ = Math.floor(z / 110);
  const h = hash01(cellX, cellZ);
  if (legId === 'delta') {
    const main = Math.abs(x - deltaRiverCentreX(z));
    const branch = Math.abs(x - (deltaRiverCentreX(z) - 350 + Math.sin(z * 0.0024) * 90));
    if (main < 78 || branch < 40) return h < 0.5 ? '#2fb3a8' : '#35bdb0';
    if (main < 96 || branch < 54) return '#e8d9a0'; // sandy bank
    return DELTA_FIELDS[Math.floor(h * DELTA_FIELDS.length)];
  }
  if (legId === 'canyon') {
    const ax = Math.abs(x);
    if (ax > 235) {
      const band = Math.floor((ax * 0.9 + z * 0.22) / 52);
      return CANYON_STRATA[Math.abs(band) % CANYON_STRATA.length];
    }
    const riverD = Math.abs(x - canyonRiverCentreX(z));
    if (riverD < 36) return h < 0.5 ? '#2fa8a0' : '#37b3a6';
    if (riverD < 56) return h < 0.5 ? '#e6c188' : '#dbaf74'; // wet sandy bank
    return h < 0.45 ? '#d9a05f' : h < 0.8 ? '#cf9250' : '#c28247';
  }
  if (legId === 'alpine') {
    const d = Math.abs(x - alpineLakeCentreX(z));
    if (d < 430) {
      const sparkle = hash01(Math.floor(x / 46), Math.floor(z / 46));
      return sparkle > 0.93 ? '#7fc4e8' : h < 0.5 ? '#185f9c' : '#1f6fb4';
    }
    if (d < 500) return '#d8cf9e';
    if (d < 760) return ALPINE_SHORE[Math.floor(h * ALPINE_SHORE.length)];
    return h < 0.55 ? '#eef4f6' : '#cfdde4'; // snowfields
  }
  // coast
  if (z >= coastalRunway.zStart - 60 && z <= coastalRunway.zEnd + 160
    && Math.abs(x - coastalRunway.x) <= coastalRunway.halfWidthM + 14) return '#8a8f8c';
  const shore = coastShoreX(z);
  if (x < shore - 26) {
    const sparkle = hash01(Math.floor(x / 52), Math.floor(z / 52));
    return sparkle > 0.94 ? '#8fd4e2' : h < 0.5 ? '#2b9db8' : '#33a8c2';
  }
  if (x < shore + 42) return '#f0dc9f'; // beach
  return COAST_FIELDS[Math.floor(h * COAST_FIELDS.length)];
}

// --- Deterministic scenery -------------------------------------------------
// kind: house | pine | spire | lighthouse. altFt is the ground it stands on.
export const sceneryObjects = [];

function scatter(kind, count, zFrom, zTo, xFn, altFt, scaleFn, seedBase) {
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0 : i / (count - 1);
    const z = zFrom + (zTo - zFrom) * t + (hash01(seedBase + i, 7) - 0.5) * 70;
    sceneryObjects.push({
      kind, z, x: xFn(i, z), altFt,
      scale: scaleFn ? scaleFn(i) : 1, seed: seedBase + i,
    });
  }
}

// Red-roof village on the delta's west bank, and another behind the strip.
scatter('house', 16, 1520, 2080, (i) => -255 - hash01(i, 31) * 150, 0, (i) => 0.8 + hash01(i, 32) * 0.7, 100);
scatter('house', 12, 8780, 9340, (i) => 230 + hash01(i, 41) * 210, 0, (i) => 0.8 + hash01(i, 42) * 0.7, 200);
// Pine shoreline either side of the alpine lake.
scatter('pine', 46, 4350, 6450, (i, z) => alpineLakeCentreX(z) + (i % 2 ? 1 : -1) * (455 + hash01(i, 51) * 190), 2580, (i) => 0.8 + hash01(i, 52) * 0.9, 300);
// Rock spires guarding the canyon rings.
scatter('spire', 22, 2280, 4250, (i) => (i % 2 ? 1 : -1) * (295 + hash01(i, 61) * 230), 620, (i) => 0.8 + hash01(i, 62) * 1.1, 400);
// Palms-ish shore trees and the lighthouse on the final.
scatter('pine', 14, 6600, 8500, (i, z) => coastShoreX(z) + 95 + hash01(i, 71) * 60, 0, (i) => 0.55 + hash01(i, 72) * 0.4, 500);
sceneryObjects.push({ kind: 'lighthouse', x: 215, z: 8780, altFt: 0, scale: 1, seed: 999 });
sceneryObjects.sort((a, b) => b.z - a.z);
