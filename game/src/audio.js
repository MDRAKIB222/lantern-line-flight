// Procedural WebAudio sound: engine hum tied to the throttle, wind noise tied
// to airspeed, a two-note chime per lantern, a flare pop and a soft thud for
// a crash. No audio files; everything is synthesised after the first gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensureStarted() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 72;
    const engineSub = ctx.createOscillator();
    engineSub.type = 'triangle';
    engineSub.frequency.value = 36;
    engineOsc.connect(engineFilter);
    engineSub.connect(engineFilter);
    engineFilter.connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    engineSub.start();

    // Looping filtered noise for wind over the floats.
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < data.length; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x40000000) - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function tone(freq, atS, durS, gainPeak, type = 'sine') {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t0 = ctx.currentTime + atS;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durS);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durS + 0.05);
  }

  return {
    start: ensureStarted,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    /** Called every frame while flying. */
    update(state) {
      if (!ctx) return;
      const flying = state.mode === 'playing' && !muted;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(58 + state.throttle * 74, t, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.035 + state.throttle * 0.05 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(
        flying ? Math.min(0.09, Math.max(0, (state.speedKt - 55)) * 0.0011) : 0, t, 0.15);
    },
    ringChime() { tone(880, 0, 0.5, 0.16); tone(1318, 0.09, 0.65, 0.14); },
    flarePop() { tone(520, 0, 0.18, 0.1, 'triangle'); tone(1040, 0.05, 0.3, 0.07); },
    crashThud() { tone(64, 0, 0.5, 0.3, 'sine'); tone(48, 0.02, 0.7, 0.24, 'triangle'); },
    landingFanfare() {
      tone(659, 0, 0.4, 0.15); tone(880, 0.14, 0.4, 0.15);
      tone(1108, 0.28, 0.7, 0.16); tone(1318, 0.42, 0.9, 0.14);
    },
  };
}
