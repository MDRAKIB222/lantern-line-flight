// Canvas 2D layered pseudo-3D renderer: dawn sky and sun, distant ranges,
// a projected ground grid coloured by the terrain generators, canyon walls /
// alpine slopes, the coastal runway, golden lantern rings, scenery and the
// white-and-red floatplane in chase view. Zero dependencies, deterministic.
import { coastalRunway, lanternRings, legAtZ, legIndexAtZ, terrainLegs } from './config.js';
import {
  alpineLakeCentreX, canyonRiverCentreX, deltaRiverCentreX,
  groundColourAt, hash01, sceneryObjects,
} from './terrainLegs.js';

const FT_PER_M = 3.28084;

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function lerpColour(a, b, t) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * t)).join(',')})`;
}

/** Sky palette eased across leg boundaries so dawn light never pops. */
function skyPalette(state) {
  const i = legIndexAtZ(state.z);
  const leg = terrainLegs[i];
  const next = terrainLegs[i + 1];
  if (!next) return leg;
  const t = Math.max(0, Math.min(1, (state.z - (leg.toZ - 420)) / 420));
  if (t <= 0) return leg;
  return {
    ...leg,
    skyTop: lerpColour(leg.skyTop, next.skyTop, t),
    skyMid: lerpColour(leg.skyMid, next.skyMid, t),
    skyLow: lerpColour(leg.skyLow, next.skyLow, t),
    groundFar: lerpColour(leg.groundFar, next.groundFar, t),
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 1280; let H = 720;

  function resize() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // Camera: behind and above the floatplane, horizon a little above middle.
  function projector(state) {
    const horizonY = H * 0.43 + state.pitch * H * 0.085;
    const focal = H * 1.18;
    return {
      horizonY,
      project(wx, altFt, wz) {
        const dz = wz - state.z;
        if (dz < 8) return null;
        const scale = focal / dz;
        return {
          x: W / 2 + (wx - state.x) * scale,
          y: horizonY + ((state.altFt - altFt) / FT_PER_M) * scale,
          scale, dz,
        };
      },
    };
  }

  function drawSky(state, pal, horizonY) {
    // Dawn, every leg: blue-violet zenith melting through peach to an amber
    // horizon — never midday blue, never dark. The scene stays brightest.
    const grad = ctx.createLinearGradient(0, 0, 0, horizonY * 1.12);
    grad.addColorStop(0, pal.skyTop);
    grad.addColorStop(0.42, pal.skyMid);
    grad.addColorStop(0.78, pal.skyLow);
    grad.addColorStop(1, '#ffb36b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // Low sun just above the horizon, right of the route, peach glare.
    const sunX = W * 0.79; const sunY = horizonY - H * 0.075;
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, H * 0.58);
    glow.addColorStop(0, 'rgba(255,240,190,0.98)');
    glow.addColorStop(0.16, 'rgba(255,205,130,0.72)');
    glow.addColorStop(0.45, 'rgba(255,170,105,0.34)');
    glow.addColorStop(1, 'rgba(255,170,105,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, horizonY * 1.35);
    ctx.beginPath();
    ctx.arc(sunX, sunY, H * 0.046, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6d8';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sunX, sunY, H * 0.046, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,190,110,0.8)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Warm band hugging the whole horizon so dawn reads across the frame.
    const band = ctx.createLinearGradient(0, horizonY - H * 0.16, 0, horizonY + H * 0.05);
    band.addColorStop(0, 'rgba(255,180,110,0)');
    band.addColorStop(0.75, 'rgba(255,176,102,0.38)');
    band.addColorStop(1, 'rgba(255,160,90,0.30)');
    ctx.fillStyle = band;
    ctx.fillRect(0, horizonY - H * 0.16, W, H * 0.21);
    drawClouds(state);
  }

  function drawClouds(state) {
    ctx.save();
    for (let i = 0; i < 14; i += 1) {
      const drift = ((hash01(i, 91) * 1.5 - state.z * 0.000012 * (1 + (i % 3))) % 1.5 + 1.5) % 1.5 - 0.25;
      const cx = drift * W;
      const cy = H * (0.04 + hash01(i, 92) * 0.17);
      const s = H * (0.02 + hash01(i, 93) * 0.032);
      ctx.fillStyle = 'rgba(255,241,226,0.88)';
      for (const [ox, oy, r] of [[0, 0, 1], [-1.15, 0.18, 0.72], [1.1, 0.16, 0.78], [0.35, -0.34, 0.66]]) {
        ctx.beginPath();
        ctx.ellipse(cx + ox * s * 1.7, cy + oy * s, r * s * 1.9, r * s * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,178,128,0.55)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.42, s * 2.5, s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDistantRange(state, horizonY) {
    const leg = legAtZ(state.z);
    const shift = -state.x * 0.045;
    ctx.save();
    if (leg.id === 'alpine') {
      // Snow peaks: two ridges, far paler than near.
      for (const [base, amp, fill, snow] of [
        [horizonY + 4, H * 0.30, '#8fb6cf', '#ffffff'],
        [horizonY + 10, H * 0.21, '#477d9e', '#f4fafc'],
      ]) {
        ctx.beginPath();
        ctx.moveTo(-40, base);
        const peaks = 9;
        for (let i = 0; i <= peaks; i += 1) {
          const px = -40 + (W + 80) * (i / peaks) + shift * (amp / H);
          const py = base - amp * (0.45 + hash01(i, amp > H * 0.25 ? 5 : 6) * 0.75);
          ctx.lineTo(px, py);
          if (i < peaks) ctx.lineTo(px + (W / peaks) * 0.5, base - amp * 0.22);
        }
        ctx.lineTo(W + 40, base);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        // Snow caps on the same peaks.
        ctx.fillStyle = snow;
        for (let i = 0; i <= peaks; i += 1) {
          const px = -40 + (W + 80) * (i / peaks) + shift * (amp / H);
          const py = base - amp * (0.45 + hash01(i, amp > H * 0.25 ? 5 : 6) * 0.75);
          const wCap = W * 0.022;
          ctx.beginPath();
          ctx.moveTo(px - wCap, py + amp * 0.16);
          ctx.lineTo(px, py);
          ctx.lineTo(px + wCap, py + amp * 0.16);
          ctx.lineTo(px + wCap * 0.35, py + amp * 0.11);
          ctx.lineTo(px, py + amp * 0.17);
          ctx.lineTo(px - wCap * 0.4, py + amp * 0.1);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Pine treeline + dawn mist band on the far shore, so the horizon is
      // a place, not an empty pale stripe.
      ctx.beginPath();
      ctx.moveTo(-40, horizonY + 18);
      for (let i = 0; i <= 64; i += 1) {
        const px = -40 + (W + 80) * (i / 64);
        const th = H * (0.042 + hash01(i, 23) * 0.036);
        ctx.lineTo(px, horizonY + 18 - th);
        ctx.lineTo(px + (W / 64) * 0.5, horizonY + 14);
      }
      ctx.lineTo(W + 40, horizonY + 18);
      ctx.closePath();
      ctx.fillStyle = 'rgba(24,66,44,0.96)';
      ctx.fill();
      const mistBand = ctx.createLinearGradient(0, horizonY - H * 0.05, 0, horizonY + H * 0.07);
      mistBand.addColorStop(0, 'rgba(255,214,170,0)');
      mistBand.addColorStop(0.55, 'rgba(255,214,170,0.34)');
      mistBand.addColorStop(1, 'rgba(255,214,170,0)');
      ctx.fillStyle = mistBand;
      ctx.fillRect(0, horizonY - H * 0.05, W, H * 0.12);
    } else if (leg.id === 'canyon') {
      // Flat-topped rust mesas.
      for (const [base, amp, fill] of [[horizonY + 6, H * 0.12, '#c07a52'], [horizonY + 12, H * 0.08, '#a85f3c']]) {
        ctx.beginPath();
        ctx.moveTo(-40, base);
        let x = -40;
        let i = 0;
        while (x < W + 40) {
          const wSeg = W * (0.1 + hash01(i, 15) * 0.14);
          const top = base - amp * (0.55 + hash01(i, 16) * 0.6);
          ctx.lineTo(x + wSeg * 0.18, top);
          ctx.lineTo(x + wSeg * 0.82, top);
          ctx.lineTo(x + wSeg, base);
          x += wSeg; i += 1;
        }
        ctx.lineTo(W + 40, base);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }
    } else {
      // Delta / coast: low misty hills.
      for (const [base, amp, fill] of [[horizonY + 5, H * 0.075, 'rgba(128,158,124,0.82)'], [horizonY + 10, H * 0.045, 'rgba(88,138,96,0.95)']]) {
        ctx.beginPath();
        ctx.moveTo(-40, base);
        for (let i = 0; i <= 24; i += 1) {
          const px = -40 + (W + 80) * (i / 24);
          const py = base - amp * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + shift * 0.002)));
          ctx.lineTo(px, py);
        }
        ctx.lineTo(W + 40, base);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGround(state, pal, proj) {
    const leg = legAtZ(state.z);
    // Far ground wash under the grid so the horizon never shows sky below it.
    ctx.fillStyle = pal.groundFar;
    ctx.fillRect(0, proj.horizonY, W, H - proj.horizonY);

    const rows = [];
    for (let i = 0; i <= 62; i += 1) rows.push(20 * Math.pow(1.10, i)); // 20 m … ~7.4 km
    const cols = 34;
    for (let r = rows.length - 2; r >= 0; r -= 1) {
      const dzNear = rows[r]; const dzFar = rows[r + 1];
      const wzNear = state.z + dzNear; const wzFar = state.z + dzFar;
      const rowLeg = leg; // terrain continues to the horizon on this leg
      const fogA = Math.max(0, Math.min(0.26, (dzFar - 620) / 4200));
      for (let c = 0; c < cols; c += 1) {
        const f0 = c / cols * 2 - 1; const f1 = (c + 1) / cols * 2 - 1;
        const wxNear0 = state.x + f0 * dzNear * 1.3;
        const wxNear1 = state.x + f1 * dzNear * 1.3;
        const wxFar0 = state.x + f0 * dzFar * 1.3;
        const wxFar1 = state.x + f1 * dzFar * 1.3;
        const p0 = proj.project(wxNear0, rowLeg.floorFt, wzNear);
        const p1 = proj.project(wxNear1, rowLeg.floorFt, wzNear);
        const p2 = proj.project(wxFar1, rowLeg.floorFt, wzFar);
        const p3 = proj.project(wxFar0, rowLeg.floorFt, wzFar);
        if (!p0 || !p1 || !p2 || !p3) continue;
        if (p3.y < proj.horizonY - 4 && p0.y < proj.horizonY - 4) continue;
        const wxMid = state.x + (f0 + f1) / 2 * ((dzNear + dzFar) / 2) * 1.3;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        // Far alpine rows are lake to the treeline, not snowfield mosaic:
        // at that range the shore/snow bands compress into a pale stripe.
        const cellColour = rowLeg.id === 'alpine' && dzFar > 1700
          ? (hash01(Math.floor(wxMid / 220), Math.floor(wzFar / 220)) < 0.5 ? '#3d7ca8' : '#4a8ab5')
          : groundColourAt(rowLeg.id, wxMid, (wzNear + wzFar) / 2);
        ctx.fillStyle = cellColour;
        ctx.fill();
        const shade = hash01(Math.floor(wxMid / 110), Math.floor((wzNear + wzFar) / 220));
        ctx.fillStyle = shade < 0.5 ? 'rgba(24,52,26,0.13)' : 'rgba(255,255,238,0.10)';
        ctx.fill();
        // Tile depth: a darker near edge + faint side edge reads as relief /
        // field contour at contact-sheet size instead of flat mosaic.
        if (dzNear < 1150) {
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
          ctx.strokeStyle = 'rgba(28,48,30,0.20)';
          ctx.lineWidth = Math.max(1, Math.min(3.2, 260 / dzNear));
          ctx.stroke();
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p3.x, p3.y);
          ctx.strokeStyle = 'rgba(28,48,30,0.10)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        // Water glint: short sun streaks inside water cells.
        if (['#2fb3a8','#35bdb0','#2fa8a0','#37b3a6','#1f6fb4','#2578bc','#185f9c','#2b9db8','#33a8c2','#7fc4e8','#8fd4e2'].includes(cellColour) && dzNear < 1500) {
          const g = hash01(Math.floor(wxMid / 55), Math.floor((wzNear + wzFar) / 55));
          if (g > 0.38) {
            const t = 0.25 + g * 0.45;
            const gx0 = p3.x + (p0.x - p3.x) * t; const gy0 = p3.y + (p0.y - p3.y) * t;
            const gx1 = p2.x + (p1.x - p2.x) * t; const gy1 = p2.y + (p1.y - p2.y) * t;
            const inset = 0.18 + hash01(Math.floor(wxMid / 55), 77) * 0.3;
            ctx.beginPath();
            ctx.moveTo(gx0 + (gx1 - gx0) * inset, gy0 + (gy1 - gy0) * inset);
            ctx.lineTo(gx0 + (gx1 - gx0) * (inset + 0.34), gy0 + (gy1 - gy0) * (inset + 0.34));
            ctx.strokeStyle = `rgba(255,252,225,${(0.35 + g * 0.4).toFixed(2)})`;
            ctx.lineWidth = Math.max(1, Math.min(3, 300 / dzNear));
            ctx.stroke();
          }
        }
        if (fogA > 0.02) {
          ctx.fillStyle = `${rowLeg.fog}${fogA.toFixed(3)})`;
          ctx.fill();
        }
      }
    }
    // Mist band hugging the horizon.
    const mist = ctx.createLinearGradient(0, proj.horizonY - H * 0.03, 0, proj.horizonY + H * 0.15);
    mist.addColorStop(0, `${leg.fog}0.22)`);
    mist.addColorStop(0.45, `${leg.fog}0.10)`);
    mist.addColorStop(1, `${leg.fog}0)`);
    ctx.fillStyle = mist;
    ctx.fillRect(0, proj.horizonY - H * 0.03, W, H * 0.18);
  }

  // Vertical faces: canyon walls and alpine slopes framing the route.
  function drawSideFaces(state, proj) {
    const leg = legAtZ(state.z);
    let faces = null;
    if (leg.id === 'canyon') {
      faces = { innerX: 238, innerAlt: 620, outerX: 430, outerAlt: 2180, bands: ['#b85c38', '#c96f42', '#a34e30', '#d98a54', '#8f452c'] };
    } else if (leg.id === 'alpine') {
      faces = { innerX: 505, innerAlt: 2580, outerX: 860, outerAlt: 3650, bands: ['#1f5436', '#2a6b42', '#5f7f92', '#c9dbe2', '#ffffff'] };
    }
    if (!faces) return;
    for (const side of [-1, 1]) {
      const steps = 26;
      for (let i = steps - 1; i >= 0; i -= 1) {
        const dz0 = 60 * Math.pow(1.16, i);
        const dz1 = 60 * Math.pow(1.16, i + 1);
        const wz0 = state.z + dz0; const wz1 = state.z + dz1;
        if (legAtZ((wz0 + wz1) / 2).id !== leg.id) continue;
        // Strata bands stacked up the face.
        const bandCount = 5;
        for (let b = 0; b < bandCount; b += 1) {
          const t0 = b / bandCount; const t1 = (b + 1) / bandCount;
          const x0 = side * (faces.innerX + (faces.outerX - faces.innerX) * t0);
          const x1 = side * (faces.innerX + (faces.outerX - faces.innerX) * t1);
          const a0 = faces.innerAlt + (faces.outerAlt - faces.innerAlt) * t0;
          const a1 = faces.innerAlt + (faces.outerAlt - faces.innerAlt) * t1;
          const p0 = proj.project(x0, a0, wz0); const p1 = proj.project(x0, a0, wz1);
          const p2 = proj.project(x1, a1, wz1); const p3 = proj.project(x1, a1, wz0);
          if (!p0 || !p1 || !p2 || !p3) continue;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fillStyle = faces.bands[(b + (side > 0 ? 1 : 0)) % faces.bands.length];
          ctx.globalAlpha = side > 0 ? 0.98 : 0.94; // sun side brighter
          ctx.fill();
          ctx.globalAlpha = 1;
          // Shadow side vs sun side, plus a dark strata contour along the
          // band's upper edge so the wall reads as layered rock / slope.
          ctx.fillStyle = side < 0 ? 'rgba(58,26,18,0.30)' : 'rgba(255,226,178,0.13)';
          ctx.fill();
          const stepShade = hash01(i * 3 + b, side > 0 ? 41 : 42);
          ctx.fillStyle = stepShade < 0.5 ? 'rgba(40,20,14,0.12)' : 'rgba(255,240,210,0.08)';
          ctx.fill();
          ctx.beginPath(); ctx.moveTo(p3.x, p3.y); ctx.lineTo(p2.x, p2.y);
          ctx.strokeStyle = leg.id === 'canyon' ? 'rgba(74,32,20,0.45)' : 'rgba(24,48,40,0.35)';
          ctx.lineWidth = Math.max(1, Math.min(3, 240 / dz0));
          ctx.stroke();
        }
      }
    }
  }

  function drawRunway(state, proj) {
    if (legAtZ(state.z).id !== 'coast' || state.z > coastalRunway.zEnd + 200) return;
    const { zStart, zEnd, x, halfWidthM, altFt } = coastalRunway;
    const quad = (x0, x1, z0, z1, fill) => {
      const p0 = proj.project(x0, altFt, z0); const p1 = proj.project(x1, altFt, z0);
      const p2 = proj.project(x1, altFt, z1); const p3 = proj.project(x0, altFt, z1);
      if (!p0 || !p1 || !p2 || !p3) return;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    quad(x - halfWidthM - 6, x + halfWidthM + 6, zStart - 8, zEnd + 24, '#7d8a7a'); // apron shoulder
    quad(x - halfWidthM, x + halfWidthM, zStart, zEnd, '#33393d');
    quad(x - halfWidthM * 0.55, x + halfWidthM * 0.55, zStart, zEnd, '#454e52'); // worn centre
    quad(x - halfWidthM, x - halfWidthM + 2.2, zStart, zEnd, '#f5f2e6');
    quad(x + halfWidthM - 2.2, x + halfWidthM, zStart, zEnd, '#f5f2e6');
    // Threshold piano keys.
    for (let i = 0; i < 6; i += 1) {
      const kx = x - halfWidthM + 4 + i * ((halfWidthM * 2 - 8) / 6);
      quad(kx, kx + 4.6, zStart + 14, zStart + 62, '#ffffff');
    }
    // Touchdown-zone bars either side of the centreline.
    for (const dzOff of [150, 230]) {
      quad(x - halfWidthM + 5, x - 6, zStart + dzOff, zStart + dzOff + 34, '#ffffff');
      quad(x + 6, x + halfWidthM - 5, zStart + dzOff, zStart + dzOff + 34, '#ffffff');
    }
    // Glowing threshold bar the eye lands on first.
    quad(x - halfWidthM, x + halfWidthM, zStart - 4, zStart + 12, '#ffcf4d');
    // Centreline dashes.
    for (let z = zStart + 110; z < zEnd - 60; z += 95) {
      quad(x - 1.4, x + 1.4, z, z + 42, '#ffffff');
    }
    // Edge lanterns: the line of gold lights the strip is named for.
    for (let z = zStart; z <= zEnd; z += 92) {
      for (const side of [-1, 1]) {
        const p = proj.project(x + side * (halfWidthM + 7), altFt + 14, z);
        if (!p) continue;
        const r = Math.max(2.4, 4.4 * p.scale * 0.34);
        const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
        glow.addColorStop(0, 'rgba(255,205,84,0.9)');
        glow.addColorStop(1, 'rgba(255,205,84,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff0b3';
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(146,84,16,0.8)';
        ctx.lineWidth = Math.max(1, r * 0.24);
        ctx.stroke();
      }
    }
    // Lantern arch over the touchdown point: the payoff gate of the run.
    const archZ = zStart + 86;
    const archR = halfWidthM + 10;
    const archPts = [];
    for (let i = 0; i <= 24; i += 1) {
      const a = Math.PI - (i / 24) * Math.PI;
      const pt = proj.project(x + Math.cos(a) * archR,
        altFt + Math.sin(a) * archR * FT_PER_M, archZ);
      if (pt) archPts.push(pt);
    }
    if (archPts.length > 4) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      archPts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.strokeStyle = 'rgba(255,190,60,0.40)';
      ctx.lineWidth = Math.max(7, archPts[12].scale * 7);
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      archPts.forEach((pt, i) => (i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)));
      ctx.strokeStyle = '#e8930c';
      ctx.lineWidth = Math.max(3.5, archPts[12].scale * 3.4);
      ctx.lineCap = 'round';
      ctx.stroke();
      for (let i = 0; i < archPts.length; i += 2) {
        const pt = archPts[i];
        const br = Math.max(3, pt.scale * 3.1);
        const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, br * 3.4);
        glow.addColorStop(0, 'rgba(255,214,100,0.85)');
        glow.addColorStop(1, 'rgba(255,214,100,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, br * 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6c8';
        ctx.beginPath(); ctx.arc(pt.x, pt.y, br, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(146,84,16,0.85)';
        ctx.lineWidth = Math.max(1, br * 0.26);
        ctx.stroke();
      }
    }
  }


  // Smooth river ribbons over the ground grid: a winding banked channel
  // with sun glints reads as water at a glance, where grid cells read as
  // mosaic. Delta main + branch, the canyon river, the coastal foam line.
  function drawRiverRibbon(state, proj, centreFn, halfW, floorFt, bank, water) {
    const pts = [];
    for (let i = 0; i <= 30; i += 1) {
      const dz = 36 * Math.pow(1.155, i); // 36 m … ~2.7 km
      const wz = state.z + dz;
      pts.push({ wz, cx: centreFn(wz), dz });
    }
    const strip = (w, fill) => {
      ctx.beginPath();
      let started = false;
      for (const pt of pts) {
        const q = proj.project(pt.cx - w, floorFt, pt.wz);
        if (!q) continue;
        if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
      }
      for (let i = pts.length - 1; i >= 0; i -= 1) {
        const q = proj.project(pts[i].cx + w, floorFt, pts[i].wz);
        if (q) ctx.lineTo(q.x, q.y);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };
    if (bank) strip(halfW * 1.28, bank);
    strip(halfW, water);
    // Sun glints: short warm streaks across the current.
    for (let i = 2; i < pts.length - 1; i += 2) {
      const pt = pts[i];
      if (pt.dz > 1500) break;
      const g = hash01(Math.floor(pt.wz / 90), 57);
      if (g < 0.3) continue;
      const off = (g - 0.5) * halfW * 1.1;
      const a = proj.project(pt.cx + off - halfW * 0.3, floorFt, pt.wz);
      const b = proj.project(pt.cx + off + halfW * 0.3, floorFt, pt.wz);
      if (!a || !b) continue;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(255,240,200,${(0.35 + g * 0.4).toFixed(2)})`;
      ctx.lineWidth = Math.max(1, Math.min(3, 320 / pt.dz));
      ctx.stroke();
    }
  }

  function drawWaterways(state, proj) {
    const leg = legAtZ(state.z);
    if (leg.id === 'delta') {
      drawRiverRibbon(state, proj, deltaRiverCentreX,
        80, 0, 'rgba(232,217,160,0.9)', 'rgba(38,172,160,0.94)');
    } else if (leg.id === 'canyon') {
      drawRiverRibbon(state, proj, canyonRiverCentreX,
        34, 620, 'rgba(230,193,136,0.9)', 'rgba(42,168,156,0.94)');
    }
  }

  // Lit lanterns along the route itself — the line the game is named for,
  // in every frame: river-bank posts, canyon floor edges, lake buoys and
  // shore posts, coastal strip posts. Deterministic spacing, far to near.
  function drawRouteLanterns(state, proj) {
    const leg = legAtZ(state.z);
    const routes = {
      delta: { centre: deltaRiverCentreX, off: 98, floorFt: 0, postFt: 28, reflect: true },
      canyon: { centre: canyonRiverCentreX, off: 56, floorFt: 620, postFt: 28, reflect: true },
      alpine: { centre: alpineLakeCentreX, off: 150, floorFt: 2580, postFt: 12, reflect: false, spacing: 240 },
      coast: { centre: () => 0, off: 66, floorFt: 0, postFt: 26, reflect: false },
    };
    const route = routes[leg.id];
    if (!route) return;
    const spacing = route.spacing || 150;
    const first = Math.ceil((state.z + 60) / spacing) * spacing;
    const posts = [];
    for (let wz = first; wz < state.z + 1750; wz += spacing) {
      if (legAtZ(wz).id !== leg.id) continue;
      for (const side of [-1, 1]) {
        posts.push({ wz, x: route.centre(wz) + side * route.off, side });
      }
      // Alpine shore posts too, far out on the pine shore.
      if (leg.id === 'alpine') {
        for (const side of [-1, 1]) {
          posts.push({ wz: wz + 75, x: alpineLakeCentreX(wz) + side * 468, side });
        }
      }
    }
    posts.sort((a, b) => b.wz - a.wz);
    for (const post of posts) {
      const base = proj.project(post.x, route.floorFt, post.wz);
      const top = proj.project(post.x, route.floorFt + route.postFt, post.wz);
      if (!base || !top || base.x < -60 || base.x > W + 60) continue;
      const r = Math.max(2.4, Math.min(6.2, 3.4 * base.scale));
      if (route.postFt > 20) {
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y);
        ctx.strokeStyle = 'rgba(74,52,34,0.85)';
        ctx.lineWidth = Math.max(1, r * 0.32);
        ctx.stroke();
      }
      if (route.reflect) {
        ctx.beginPath();
        ctx.ellipse(base.x, base.y + r * 0.9, r * 0.85, r * 1.9, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,196,84,0.30)';
        ctx.fill();
      }
      const glow = ctx.createRadialGradient(top.x, top.y, 0, top.x, top.y, r * 4.2);
      glow.addColorStop(0, 'rgba(255,208,92,0.92)');
      glow.addColorStop(1, 'rgba(255,208,92,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(top.x, top.y, r * 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3c0';
      ctx.beginPath(); ctx.arc(top.x, top.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(146,84,16,0.9)';
      ctx.lineWidth = Math.max(1, r * 0.26);
      ctx.stroke();
    }
  }

  function drawScenery(state, proj) {
    const currentLegId = legAtZ(state.z).id;
    for (const obj of sceneryObjects) {
      if (legAtZ(obj.z).id !== currentLegId) continue; // scenery belongs to its leg
      const dz = obj.z - state.z;
      if (dz < 40 || dz > 1650) continue;
      const base = proj.project(obj.x, obj.altFt, obj.z);
      if (!base || base.x < -W * 0.3 || base.x > W * 1.3) continue;
      const s = base.scale * obj.scale;
      if (obj.kind === 'house') {
        const w = 19 * s; const h = 10 * s;
        ctx.fillStyle = hash01(obj.seed, 3) < 0.5 ? '#fdf6e3' : '#f7e8c8';
        ctx.fillRect(base.x - w / 2, base.y - h, w, h);
        ctx.beginPath(); // red gable roof
        ctx.moveTo(base.x - w * 0.62, base.y - h);
        ctx.lineTo(base.x, base.y - h - 7.5 * s);
        ctx.lineTo(base.x + w * 0.62, base.y - h);
        ctx.closePath();
        ctx.fillStyle = '#c63a2e';
        ctx.fill();
        ctx.fillStyle = 'rgba(70,50,40,0.8)';
        ctx.fillRect(base.x - w * 0.1, base.y - h * 0.62, w * 0.2, h * 0.62);
      } else if (obj.kind === 'pine') {
        const h = 27 * s; const w = 11 * s;
        ctx.fillStyle = '#5d4230';
        ctx.fillRect(base.x - s * 0.8, base.y - h * 0.18, s * 1.6, h * 0.18);
        for (let t = 0; t < 3; t += 1) {
          const ty = base.y - h * (0.14 + t * 0.27);
          const tw = w * (1 - t * 0.26);
          ctx.beginPath();
          ctx.moveTo(base.x - tw / 2, ty);
          ctx.lineTo(base.x, ty - h * 0.38);
          ctx.lineTo(base.x + tw / 2, ty);
          ctx.closePath();
          ctx.fillStyle = ['#245c3a', '#2b6a44', '#33784e'][t];
          ctx.fill();
        }
      } else if (obj.kind === 'spire') {
        const h = 215 * s; const w = 88 * s;
        const strata = ['#a34e30', '#c96f42', '#b85c38', '#d98a54'];
        for (let b = 0; b < 4; b += 1) {
          const y0 = base.y - (h * b) / 4; const y1 = base.y - (h * (b + 1)) / 4;
          const w0 = w * (1 - b * 0.17); const w1 = w * (1 - (b + 1) * 0.17);
          ctx.beginPath();
          ctx.moveTo(base.x - w0 / 2, y0);
          ctx.lineTo(base.x - w1 / 2 + w * 0.05, y1);
          ctx.lineTo(base.x + w1 / 2, y1);
          ctx.lineTo(base.x + w0 / 2, y0);
          ctx.closePath();
          ctx.fillStyle = strata[b];
          ctx.fill();
        }
      } else if (obj.kind === 'lighthouse') {
        const h = 46 * s; const w = 11 * s;
        for (let b = 0; b < 4; b += 1) {
          ctx.fillStyle = b % 2 ? '#c63a2e' : '#fdfaf0';
          const y0 = base.y - (h * b) / 4;
          ctx.fillRect(base.x - w / 2 + b * s * 0.5, y0 - h / 4, w - b * s, h / 4);
        }
        ctx.fillStyle = '#33414a';
        ctx.fillRect(base.x - w * 0.42, base.y - h - 5 * s, w * 0.84, 5 * s);
        ctx.beginPath();
        ctx.moveTo(base.x - w * 0.55, base.y - h - 5 * s);
        ctx.lineTo(base.x, base.y - h - 11 * s);
        ctx.lineTo(base.x + w * 0.55, base.y - h - 5 * s);
        ctx.closePath();
        ctx.fillStyle = '#c63a2e';
        ctx.fill();
        const lamp = ctx.createRadialGradient(base.x, base.y - h - 2.5 * s, 0, base.x, base.y - h - 2.5 * s, 26 * s);
        lamp.addColorStop(0, 'rgba(255,240,170,0.95)');
        lamp.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = lamp;
        ctx.beginPath(); ctx.arc(base.x, base.y - h - 2.5 * s, 26 * s, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawRing(state, proj, ring, isNext) {
    const centre = proj.project(ring.x, ring.altFt, ring.z);
    if (!centre) return;
    const r = ring.radiusM * centre.scale;
    if (r < 4) return;
    const pulse = isNext && state.flareGlowS > 0
      ? 1 + Math.sin(state.timeS * 7) * 0.045 : 1;
    const rr = r * pulse;
    // Additive bloom halo so the lantern reads at contact-sheet size.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(centre.x, centre.y, rr * 0.62, centre.x, centre.y, rr * 1.7);
    halo.addColorStop(0, 'rgba(255,196,64,0)');
    halo.addColorStop(0.52, `rgba(255,180,40,${isNext ? 0.42 : 0.20})`);
    halo.addColorStop(1, 'rgba(255,196,64,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Glassy centre so terrain reads through the hoop.
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,224,140,0.10)';
    ctx.fill();
    // Thick torus: dark outer rim, gold body, shaded inner rim, bright
    // sunlit arc along the top — volume, not a thin outline.
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(5, rr * 0.27);
    ctx.strokeStyle = isNext ? '#a85e08' : 'rgba(168,94,8,0.8)';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(4, rr * 0.21);
    ctx.strokeStyle = isNext ? '#f59e0b' : 'rgba(245,158,11,0.8)';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr - rr * 0.105, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, rr * 0.055);
    ctx.strokeStyle = 'rgba(146,84,16,0.65)';
    ctx.stroke();
    ctx.beginPath(); ctx.arc(centre.x, centre.y, rr + rr * 0.07, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineWidth = Math.max(2, rr * 0.07);
    ctx.strokeStyle = '#fff0b3';
    ctx.stroke();
    // Lantern bulbs strung around the hoop.
    const bulbs = r < 15 ? 0 : r < 34 ? 10 : 14;
    for (let i = 0; i < bulbs; i += 1) {
      const a = (i / bulbs) * Math.PI * 2 + 0.22;
      const bx = centre.x + Math.cos(a) * rr;
      const by = centre.y + Math.sin(a) * rr;
      const br = Math.max(2.4, rr * 0.13);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath(); ctx.arc(bx, by, br * 2.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,190,60,0.34)';
      ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6c8';
      ctx.fill();
      ctx.strokeStyle = 'rgba(146,84,16,0.85)';
      ctx.lineWidth = Math.max(1, br * 0.28);
      ctx.stroke();
    }
  }

  function drawParticles(state, proj) {
    for (const p of state.particles) {
      const pt = proj.project(p.x, p.altFt, p.z);
      if (!pt) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.lifeS));
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(2, 3.2 * pt.scale * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Near/far contrast: far ground melts into dawn fog, near ground deepens.
  function drawDepthOverlay(state, proj) {
    const grad = ctx.createLinearGradient(0, proj.horizonY, 0, H);
    const leg = legAtZ(state.z);
    grad.addColorStop(0, `${leg.fog}0.12)`);
    grad.addColorStop(0.35, 'rgba(255,190,120,0.10)');
    grad.addColorStop(0.62, `${leg.fog}0)`);
    grad.addColorStop(1, 'rgba(30,46,28,0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, proj.horizonY, W, H - proj.horizonY);
  }

  // Hard offset shadow of the floatplane on the surface below: lower and
  // darker when low, smaller and fainter when high. Sun is upper right, so
  // the shadow falls down-left. This is what sells altitude in chase view.
  function drawPlaneShadow(state) {
    const leg = legAtZ(state.z);
    const heightFt = Math.max(0, state.altFt - leg.floorFt);
    const t = Math.max(0, Math.min(1, heightFt / 1400)); // 0 low .. 1 high
    const alpha = 0.35 - t * 0.15;
    const w = (W * 0.30) * (1 - t * 0.30);
    const cx = W / 2 - W * (0.045 + t * 0.045);
    const cy = H * (0.868 - t * 0.012);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.bankDeg * Math.PI / 180 * 0.55);
    // Soft edge: same silhouette stamped a few times, growing and fainter.
    for (const [grow, a] of [[1.10, 0.35], [1.05, 0.55], [1, 1]]) {
      ctx.fillStyle = `rgba(18,42,40,${(alpha * a).toFixed(3)})`;
      const hw = (w / 2) * grow;
      ctx.beginPath(); // wing bar
      ctx.moveTo(-hw, -H * 0.016 * grow);
      ctx.lineTo(hw, -H * 0.016 * grow);
      ctx.lineTo(hw * 0.94, H * 0.020 * grow);
      ctx.lineTo(-hw * 0.94, H * 0.020 * grow);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); // fuselage + floats
      ctx.ellipse(0, H * 0.010, w * 0.065 * grow, H * 0.038 * grow, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(side * w * 0.155, H * 0.024, w * 0.030 * grow, H * 0.026 * grow, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath(); // tailplane
      ctx.ellipse(0, H * 0.046, w * 0.19 * grow, H * 0.011 * grow, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(state) {
    const pal = skyPalette(state);
    const proj = projector(state);
    drawSky(state, pal, proj.horizonY);
    drawDistantRange(state, proj.horizonY);
    drawGround(state, pal, proj);
    drawSideFaces(state, proj);
    drawWaterways(state, proj);
    drawDepthOverlay(state, proj);
    drawRunway(state, proj);
    drawRouteLanterns(state, proj);
    drawScenery(state, proj);
    // Lantern reflection streak on the alpine lake.
    if (legAtZ(state.z).id === 'alpine' && lanternRings[state.ringIndex]) {
      const ring = lanternRings[state.ringIndex];
      const rp = proj.project(ring.x, legAtZ(state.z).floorFt, ring.z);
      if (rp) {
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = '#ffcf4d';
        ctx.lineWidth = Math.max(2, ring.radiusM * rp.scale * 0.1);
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, ring.radiusM * rp.scale * 0.95, ring.radiusM * rp.scale * 0.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    // Rings far-to-near: the next lantern plus the two beyond it for depth.
    for (let i = Math.min(lanternRings.length - 1, state.ringIndex + 1);
      i >= state.ringIndex; i -= 1) {
      if (lanternRings[i].z - state.z > 2400) continue;
      // The ring beyond only within the same leg: across a leg boundary it
      // projects far off the route line and reads as an artifact, not depth.
      if (i > state.ringIndex && lanternRings[state.ringIndex]
        && lanternRings[i].leg !== lanternRings[state.ringIndex].leg) continue;
      drawRing(state, proj, lanternRings[i], i === state.ringIndex);
    }
    drawParticles(state, proj);
    drawPlaneShadow(state);
    drawFloatplane(ctx, W, H, state);
    if (state.mode === 'crashed') {
      ctx.fillStyle = `rgba(255,120,70,${Math.max(0, state.crashFlashS * 0.32).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  return { draw, get size() { return { W, H }; } };
}

/** The hero: a big white-and-red floatplane in chase view, banked with the
 *  flight model, prop disc spinning, floats and red wingtips/tail readable
 *  even shrunk to a contact-sheet cell. */
export function drawFloatplane(ctx, W, H, state) {
  const bob = Math.sin(state.timeS * 2.1) * H * 0.006;
  const cx = W / 2;
  const cy = H * (0.662 - state.pitch * 0.16) + bob;
  const s = Math.min(W, H * 1.55) / 1290; // unit scale: wingspan ~372 units
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bankDeg * Math.PI / 180 * 0.92);
  ctx.scale(s, s * (1 - Math.abs(state.pitch) * 0.06));
  const outline = 'rgba(74,34,24,0.72)';
  ctx.lineJoin = 'round';

  // Wingtip contrail streaks: always streaming, stronger in a bank.
  {
    const bankBoost = Math.min(1, Math.abs(state.bankDeg) / 30);
    for (const side of [-1, 1]) {
      for (const [off, alpha, width] of [[0, 0.34 + bankBoost * 0.3, 6], [10, 0.16 + bankBoost * 0.18, 10]]) {
        ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(side * (196 - off), -24);
        ctx.quadraticCurveTo(side * (214 - off), 40, side * (176 - off), 132);
        ctx.stroke();
      }
    }
    // Exhaust puffs trailing from the cowl sides, phased by course time.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i += 1) {
        const ph = ((state.timeS * 1.6 + i / 5) % 1 + 1) % 1;
        const px = side * (34 + ph * 26);
        const py = -58 + ph * 150;
        ctx.beginPath();
        ctx.arc(px, py, 5 + ph * 13, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(240,244,246,${(0.30 * (1 - ph)).toFixed(2)})`;
        ctx.fill();
      }
    }
    // Float wake foam streaks under the pontoons.
    for (const side of [-1, 1]) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(side * 66, 118);
      ctx.quadraticCurveTo(side * 74, 150, side * 62, 182);
      ctx.stroke();
    }
  }

  // Floats (pontoons) with struts — drawn first, they hang lowest.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#7c8a90';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 20, 6); ctx.lineTo(side * 64, 62);
    ctx.moveTo(side * 16, 52); ctx.lineTo(side * 64, 84);
    ctx.stroke();
    const fx = side * 66;
    ctx.beginPath();
    ctx.moveTo(fx, 8);
    ctx.quadraticCurveTo(fx + side * 17, 26, fx + side * 15, 74);
    ctx.quadraticCurveTo(fx + side * 13, 112, fx, 122);
    ctx.quadraticCurveTo(fx - side * 13, 112, fx - side * 15, 74);
    ctx.quadraticCurveTo(fx - side * 17, 26, fx, 8);
    ctx.closePath();
    const floatGrad = ctx.createLinearGradient(fx - 16, 0, fx + 16, 0);
    floatGrad.addColorStop(0, '#dfe7ea');
    floatGrad.addColorStop(0.5, '#ffffff');
    floatGrad.addColorStop(1, '#c3ced2');
    ctx.fillStyle = floatGrad;
    ctx.fill();
    ctx.strokeStyle = outline; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.beginPath(); // red float nose
    ctx.moveTo(fx, 8);
    ctx.quadraticCurveTo(fx + side * 17, 26, fx + side * 15, 44);
    ctx.lineTo(fx - side * 15, 44);
    ctx.quadraticCurveTo(fx - side * 17, 26, fx, 8);
    ctx.closePath();
    ctx.fillStyle = '#d23c2e';
    ctx.fill();
  }

  // Main wing: broad white span, red tips, slight dihedral.
  ctx.beginPath();
  ctx.moveTo(-208, -42);
  ctx.lineTo(-56, -28); ctx.lineTo(56, -28); ctx.lineTo(208, -42);
  ctx.lineTo(208, -8); ctx.lineTo(56, 10); ctx.lineTo(-56, 10); ctx.lineTo(-208, -8);
  ctx.closePath();
  const wingGrad = ctx.createLinearGradient(0, -36, 0, 18);
  wingGrad.addColorStop(0, '#ffffff');
  wingGrad.addColorStop(1, '#dde5e8');
  ctx.fillStyle = wingGrad;
  ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 4; ctx.stroke();
  // Wing trailing-edge shade so the span has thickness, not paper flatness.
  ctx.beginPath();
  ctx.moveTo(-208, -8); ctx.lineTo(-56, 10); ctx.lineTo(56, 10); ctx.lineTo(208, -8);
  ctx.lineTo(208, 2); ctx.lineTo(56, 19); ctx.lineTo(-56, 19); ctx.lineTo(-208, 2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(120,140,148,0.45)';
  ctx.fill();
  for (const side of [-1, 1]) { // red wingtips
    ctx.beginPath();
    ctx.moveTo(side * 208, -42); ctx.lineTo(side * 152, -36);
    ctx.lineTo(side * 152, -2); ctx.lineTo(side * 208, -8);
    ctx.closePath();
    ctx.fillStyle = '#d23c2e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,30,22,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
    // Aileron hinge line + mail roundel.
    ctx.beginPath();
    ctx.moveTo(side * 70, 9); ctx.lineTo(side * 132, 0);
    ctx.strokeStyle = 'rgba(110,125,132,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 104, -12, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f5a623'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 104, -12, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3cf'; ctx.fill();
  }

  // Fuselage: teardrop from red cowl (nose, up-screen) to the tail.
  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.quadraticCurveTo(38, -88, 40, -34);
  ctx.quadraticCurveTo(40, 26, 24, 74);
  ctx.quadraticCurveTo(14, 100, 0, 104);
  ctx.quadraticCurveTo(-14, 100, -24, 74);
  ctx.quadraticCurveTo(-40, 26, -40, -34);
  ctx.quadraticCurveTo(-38, -88, 0, -96);
  ctx.closePath();
  const fuseGrad = ctx.createLinearGradient(-42, 0, 42, 0);
  fuseGrad.addColorStop(0, '#cfdadd');
  fuseGrad.addColorStop(0.32, '#ffffff');
  fuseGrad.addColorStop(0.72, '#ffffff');
  fuseGrad.addColorStop(1, '#bfcdd2');
  ctx.fillStyle = fuseGrad;
  ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 4; ctx.stroke();
  // Red cheatlines along the hull.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 33, -52);
    ctx.quadraticCurveTo(side * 38, 6, side * 22, 70);
    ctx.lineTo(side * 15, 70);
    ctx.quadraticCurveTo(side * 30, 4, side * 25, -52);
    ctx.closePath();
    ctx.fillStyle = '#d23c2e';
    ctx.fill();
  }
  // Fuselage volume: shaded right flank + bright spine highlight (3/4 feel).
  ctx.beginPath();
  ctx.moveTo(12, -92);
  ctx.quadraticCurveTo(38, -80, 40, -30);
  ctx.quadraticCurveTo(40, 30, 24, 74);
  ctx.quadraticCurveTo(18, 92, 8, 100);
  ctx.quadraticCurveTo(20, 30, 18, -40);
  ctx.quadraticCurveTo(17, -78, 12, -92);
  ctx.closePath();
  ctx.fillStyle = 'rgba(130,155,165,0.38)';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-14, -90);
  ctx.quadraticCurveTo(-20, -30, -16, 40);
  ctx.quadraticCurveTo(-13, 78, -6, 98);
  ctx.lineTo(-1, 98);
  ctx.quadraticCurveTo(-9, 40, -11, -30);
  ctx.quadraticCurveTo(-11, -72, -8, -90);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  // Cabin windows + canopy.
  ctx.beginPath();
  ctx.ellipse(0, -46, 24, 30, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#274b63';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-7, -56, 10, 16, -0.3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(190,228,246,0.85)';
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 27, -2, 7, 13, side * 0.15, 0, Math.PI * 2);
    ctx.fillStyle = '#31566e';
    ctx.fill();
  }
  // Mail satchel stripe on the rear deck.
  ctx.fillStyle = '#f5a623';
  ctx.fillRect(-18, 16, 36, 17);
  ctx.strokeStyle = 'rgba(138,90,18,0.8)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-18, 16, 36, 17);
  ctx.fillStyle = '#6e4308';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAIL', 0, 29);

  // Tailplane + red fin.
  ctx.beginPath();
  ctx.moveTo(-88, 78); ctx.lineTo(-20, 86); ctx.lineTo(20, 86); ctx.lineTo(88, 78);
  ctx.lineTo(88, 98); ctx.lineTo(20, 106); ctx.lineTo(-20, 106); ctx.lineTo(-88, 98);
  ctx.closePath();
  ctx.fillStyle = '#f4f8f9';
  ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 3.4; ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 88, 78); ctx.lineTo(side * 62, 81);
    ctx.lineTo(side * 62, 101); ctx.lineTo(side * 88, 98);
    ctx.closePath();
    ctx.fillStyle = '#d23c2e';
    ctx.fill();
  }
  ctx.beginPath(); // fin, edge-on to the chase camera, red with white flash
  ctx.moveTo(-8, 108); ctx.lineTo(-6, 44); ctx.quadraticCurveTo(0, 34, 7, 44);
  ctx.lineTo(9, 108); ctx.closePath();
  ctx.fillStyle = '#c62f24';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,22,0.55)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-6, 66, 13, 10);

  // Propeller: translucent disc, three blurred blades, red cowl + spinner.
  ctx.beginPath();
  ctx.ellipse(0, -92, 80, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46,60,72,0.42)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,54,66,0.85)';
  ctx.lineWidth = 4.2;
  ctx.stroke();
  ctx.save();
  ctx.translate(0, -92);
  ctx.scale(1, 0.21);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.rotate(state.propAngle + (i * Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(17, -38, 8, -94);
    ctx.quadraticCurveTo(0, -104, -8, -94);
    ctx.quadraticCurveTo(-17, -38, 0, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(32,42,52,0.88)';
    ctx.fill();
    ctx.beginPath(); // yellow blade tip, readable at a glance
    ctx.moveTo(-7, -82); ctx.lineTo(7, -82); ctx.lineTo(4, -98); ctx.lineTo(-4, -98);
    ctx.closePath();
    ctx.fillStyle = 'rgba(245,180,40,0.92)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, -92, 27, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d23c2e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,22,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -96, 9, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fdf6e3';
  ctx.fill();

  ctx.restore();
}
