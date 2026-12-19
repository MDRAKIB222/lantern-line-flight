// Slim edge HUD and screens. Every number reads the one flight state, so the
// instruments, the results grade and the screenshots always reconcile:
// ALT ft, SPD kt, HDG degrees, RING n/12 and the countdown timer.
import { GAME_SUBTITLE, GAME_TITLE, lanternRings, legAtZ } from './config.js';

function pill(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fillStyle = 'rgba(24,38,48,0.62)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function instrument(ctx, x, y, label, value, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = 'rgba(255,224,160,0.95)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText(value, x, y + 27);
}

export function formatTimer(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHud(ctx, W, H, state, muted) {
  const leg = legAtZ(state.z);
  // Top-left: altitude + speed. Top-right: heading + wind.
  pill(ctx, 16, 14, 196, 58);
  instrument(ctx, 30, 36, 'ALT FT', String(Math.round(state.altFt)).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
  instrument(ctx, 128, 36, 'SPD KT', String(Math.round(state.speedKt)));
  pill(ctx, W - 212, 14, 196, 58);
  instrument(ctx, W - 198, 36, 'HDG', `${String(Math.round(state.headingDeg) % 360).padStart(3, '0')}°`);
  instrument(ctx, W - 108, 36, 'WIND', state.windKt === 0 ? 'CALM'
    : `${state.windKt > 0 ? '→' : '←'}${Math.abs(Math.round(state.windKt))}kt`);

  // Top-centre: ring progress, leg name and the countdown.
  pill(ctx, W / 2 - 128, 14, 256, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '800 24px system-ui, sans-serif';
  const ringLabel = state.ringIndex >= lanternRings.length
    ? 'RING 12/12 DONE' : `RING ${state.ringIndex + 1}/12`;
  ctx.fillText(ringLabel, W / 2, 42);
  ctx.fillStyle = state.timerS < 15 ? '#ff9d7a' : '#ffffff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${leg.name}   ·   ⏱ ${formatTimer(state.timerS)}`, W / 2, 63);

  // Mission identity, leg 1 only: an elegant wordmark in the dawn sky the
  // pilot flies under for the whole delta leg (absent later — the dawn
  // palette and ground lanterns carry the name there). Real HUD, every run.
  if (leg.id === 'delta' && state.mode === 'playing') {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(255,238,205,0.85)';
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#22384c';
    ctx.font = '900 43px system-ui, sans-serif';
    try { ctx.letterSpacing = '3px'; } catch { /* older canvas */ }
    ctx.fillText(GAME_TITLE, 34, 124);
    try { ctx.letterSpacing = '6px'; } catch { /* older canvas */ }
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillStyle = '#7a4a12';
    ctx.fillText('DAWN MAIL RUN', 37, 150);
    ctx.shadowBlur = 0;
    // Gold rule with a lit lantern dot at each end, under the subtitle.
    ctx.strokeStyle = 'rgba(184,110,20,0.9)';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(37, 162); ctx.lineTo(318, 162); ctx.stroke();
    for (const lx of [37, 318]) {
      const glow = ctx.createRadialGradient(lx, 162, 0, lx, 162, 13);
      glow.addColorStop(0, 'rgba(255,205,84,0.95)');
      glow.addColorStop(1, 'rgba(255,205,84,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(lx, 162, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff0b3';
      ctx.beginPath(); ctx.arc(lx, 162, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(146,84,16,0.9)';
      ctx.lineWidth = 1.4; ctx.stroke();
    }
    try { ctx.letterSpacing = '0px'; } catch { /* older canvas */ }
    ctx.restore();
  }

  // Bottom-left: flares + boost. Bottom-right: mute + pause hint.
  pill(ctx, 16, H - 56, 196, 42);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText(`✦ Flares +time ${'●'.repeat(state.flaresLeft)}${'○'.repeat(3 - state.flaresLeft)}`, 28, H - 37);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(30, H - 28, 150, 6);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(30, H - 28, 150 * state.boost01, 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(20,40,55,0.65)';
  ctx.shadowBlur = 4;
  ctx.fillText(`${muted ? '🔇 M unmute' : '🔊 M mute'} · P pause · R checkpoint`, W - 20, H - 24);
  ctx.shadowBlur = 0;

  // Centre attitude ladder + next-lantern direction cue.
  const cx = W / 2; const cy = H * 0.465;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.bankDeg * Math.PI / 180 * 0.55);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2.4;
  ctx.shadowColor = 'rgba(20,40,55,0.6)';
  ctx.shadowBlur = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, 0); ctx.lineTo(side * 56, 0);
    ctx.lineTo(side * 56, 7);
    ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd76a';
  ctx.fill();

  const ring = lanternRings[state.ringIndex];
  if (ring && state.mode === 'playing') {
    const dx = ring.x - state.x;
    const dAlt = ring.altFt - state.altFt;
    if (Math.abs(dx) > 55 || Math.abs(dAlt) > 260) {
      const ang = Math.atan2(-dAlt / 9, dx);
      const ax = cx + Math.cos(ang) * 118;
      const ay = cy + Math.sin(ang) * 74;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-9, -9); ctx.lineTo(-9, 9);
      ctx.closePath();
      ctx.fillStyle = '#ffb52e';
      ctx.strokeStyle = 'rgba(120,70,10,0.8)';
      ctx.lineWidth = 1.6;
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
  if (!ring && state.mode === 'playing') {
    ctx.textAlign = 'center';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(20,40,55,0.75)';
    ctx.shadowBlur = 7;
    ctx.fillText('▼ LAND ▼', cx, H * 0.30);
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText('Slow below 78 kt · gentle descent · between the lanterns', cx, H * 0.30 + 28);
    ctx.shadowBlur = 0;
  }

  // Stall warning + transient message.
  if (state.stalled && state.mode === 'playing') {
    ctx.textAlign = 'center';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillStyle = '#ff5a3c';
    ctx.shadowColor = 'rgba(255,255,255,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText('STALL — nose down, add throttle!', cx, H * 0.22);
    ctx.shadowBlur = 0;
  }
  if (state.messageS > 0 && state.mode === 'playing') {
    ctx.textAlign = 'center';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(20,40,55,0.8)';
    ctx.shadowBlur = 6;
    ctx.fillText(state.message, cx, H * 0.155);
    ctx.shadowBlur = 0;
  }
  if (state.mode === 'crashed') {
    ctx.textAlign = 'center';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(120,30,10,0.85)';
    ctx.shadowBlur = 9;
    ctx.fillText(state.crashReason, cx, H * 0.34);
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('Back to the last lantern…', cx, H * 0.34 + 34);
    ctx.shadowBlur = 0;
  }
}

function panel(ctx, W, H, w, h) {
  const x = W / 2 - w / 2; const y = H / 2 - h / 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = 'rgba(22,40,54,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,106,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  return { x, y };
}

export function drawTitleScreen(ctx, W, H, best) {
  const { y } = panel(ctx, W, H, Math.min(660, W * 0.92), 430);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(GAME_TITLE, W / 2, y + 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText(`${GAME_SUBTITLE} — thread 12 golden lanterns, then land`, W / 2, y + 108);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const lines = [
    'River delta → rust canyon (gusts) → alpine lake (narrow rings)',
    '→ coastal strip (crosswind). Each lantern +8s. Miss one and it',
    'stays lit — back to the last checkpoint. Land slow for the grade.',
    '',
    'Mouse steers · Arrows / A,D bank & pitch · W/S throttle',
    'Shift boost · Space flare (3, +6s, lights next ring)',
    'R checkpoint restart · P pause · M mute',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 148 + i * 25));
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to take off', W / 2, y + 372);
  if (best) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(`Best delivery: grade ${best.grade} · ${formatTimer(best.timeS)} left`, W / 2, y + 402);
  }
}

export function drawPauseScreen(ctx, W, H) {
  const { y } = panel(ctx, W, H, Math.min(520, W * 0.9), 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 42px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, y + 70);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 17px system-ui, sans-serif';
  const lines = [
    'Mouse steers · Arrows / A,D bank & pitch · W/S throttle',
    'Shift boost · Space flare · R checkpoint · M mute',
    '',
    'P or Enter to keep flying',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 122 + i * 30));
}

export function drawResultsScreen(ctx, W, H, state, best) {
  const { y } = panel(ctx, W, H, Math.min(600, W * 0.92), 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('MAIL DELIVERED!', W / 2, y + 64);
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.grade, W / 2, y + 182);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`Time left ${formatTimer(state.timerS)} · flown in ${formatTimer(state.elapsedS)}`, W / 2, y + 226);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(state.landingNote, W / 2, y + 258);
  if (best) ctx.fillText(`Best: grade ${best.grade} · ${formatTimer(best.timeS)} left`, W / 2, y + 290);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText('Enter or click to fly the dawn run again', W / 2, y + 348);
}
