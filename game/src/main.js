// Boot and the one loop for Lantern Line: input is read every frame, the
// flight model advances in fixed 1/60 s steps, the renderer paints the
// chase view and the HUD reads the same state. Screens: title, playing,
// paused, crashed (brief flash, then checkpoint respawn) and results.
// ?shot=1..4 stages one real moment per leg for screenshots.
import { BEST_KEY, STEP } from './config.js';
import {
  EVENT_CRASH, EVENT_FLARE, EVENT_LANDED, EVENT_RING, createFlightState,
  resetRun, respawnAtCheckpoint, stepFlight,
} from './flightModel.js';
import { createInput, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_START } from './input.js';
import { createRenderer } from './render.js';
import { drawHud, drawPauseScreen, drawResultsScreen, drawTitleScreen } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createFlightState();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(BEST_KEY) || 'null');
    return parsed && parsed.grade ? parsed : null;
  } catch { return null; }
}

function saveBest() {
  const gradeRank = { S: 4, A: 3, B: 2, C: 1 };
  const best = readBest();
  if (!best || gradeRank[state.grade] > gradeRank[best.grade]
    || (state.grade === best.grade && state.timerS > best.timeS)) {
    try {
      window.localStorage.setItem(BEST_KEY,
        JSON.stringify({ grade: state.grade, timeS: Math.round(state.timerS) }));
    } catch { /* storage off: the best lasts this visit only */ }
  }
}

function drawFrame() {
  renderer.draw(state);
  const { W, H } = renderer.size;
  const ctx = canvas.getContext('2d');
  if (state.mode !== 'title') drawHud(ctx, W, H, state, audio.muted);
  if (state.mode === 'title') drawTitleScreen(ctx, W, H, readBest());
  else if (state.mode === 'paused') drawPauseScreen(ctx, W, H);
  else if (state.mode === 'results') drawResultsScreen(ctx, W, H, state, readBest());
}

if (shot) {
  stageShot(shot, state);
  let painted = 0;
  const paint = () => {
    drawFrame();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startRun() {
    audio.start();
    resetRun(state);
    accumulator = 0;
    announce('Takeoff. Fly through lantern 1 of 12 over the river delta.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (!actions) return;
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_START) {
      audio.start();
      if (state.mode === 'title' || state.mode === 'results') startRun();
      else if (state.mode === 'paused') state.mode = 'playing';
    }
    if (actions & ACTION_PAUSE) {
      if (state.mode === 'playing') { state.mode = 'paused'; announce('Paused.'); }
      else if (state.mode === 'paused') state.mode = 'playing';
    }
    if (actions & ACTION_RESTART
      && (state.mode === 'playing' || state.mode === 'crashed')) {
      respawnAtCheckpoint(state);
      announce('Back at the last lantern checkpoint.');
    }
  }

  function step() {
    const events = stepFlight(state, input.controls(), STEP);
    if (events & EVENT_RING) {
      audio.ringChime();
      announce(state.message);
    }
    if (events & EVENT_FLARE) audio.flarePop();
    if (events & EVENT_CRASH) {
      audio.crashThud();
      announce(`${state.crashReason}. Returning to the last lantern.`);
    }
    if (events & EVENT_LANDED) {
      audio.landingFanfare();
      saveBest();
      announce(`Mail delivered. Grade ${state.grade}. ${state.landingNote}`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (state.mode === 'playing' || state.mode === 'crashed') {
      while (accumulator >= STEP
        && (state.mode === 'playing' || state.mode === 'crashed')) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // Gentle title-screen drift so the delta lives behind the panel.
      if (state.mode === 'title') {
        state.timeS += 1 / 60;
        state.propAngle = (state.propAngle + 0.5) % (Math.PI * 2);
        state.bankDeg = Math.sin(state.timeS * 0.4) * 9;
      }
    }
    audio.update(state);
    drawFrame();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') state.mode = 'paused';
  });

  announce('Lantern Line, dawn mail run. Press Enter or click to take off.');
  requestAnimationFrame(frame);
}

// Exposed for scripted playtests of the real loop (same objects the game uses).
window.__lantern = { state, resetRun, stepFlight, stageShot };
