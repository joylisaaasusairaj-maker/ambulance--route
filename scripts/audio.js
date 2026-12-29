// Web Audio API synthesizer for siren, pickup, delivery, and collision sounds
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let sirenActive = false;
  let sirenOsc = null;
  let sirenGain = null;
  let sirenTimer = null;
  let musicTimer = null;
  let engineOsc = null;
  let engineGain = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  function setMuted(nextMuted) {
    muted = nextMuted;
    if (muted) {
      stopSiren();
      stopMusic();
      stopEngine();
    }
  }

  function isMuted() {
    return muted;
  }

  function startSiren() {
    if (muted || sirenActive) return;
    ensureContext();
    if (!ctx) return;

    sirenActive = true;
    sirenOsc = ctx.createOscillator();
    sirenGain = ctx.createGain();
    sirenOsc.type = 'triangle';
    sirenGain.gain.value = 0.06;

    sirenOsc.connect(sirenGain);
    sirenGain.connect(ctx.destination);
    sirenOsc.start();

    let high = false;
    sirenOsc.frequency.setValueAtTime(640, ctx.currentTime);
    sirenTimer = window.setInterval(() => {
      if (!ctx || !sirenOsc) return;
      high = !high;
      sirenOsc.frequency.exponentialRampToValueAtTime(
        high ? 920 : 640,
        ctx.currentTime + 0.22
      );
    }, 240);
  }

  function stopSiren() {
    sirenActive = false;
    if (sirenTimer) {
      clearInterval(sirenTimer);
      sirenTimer = null;
    }
    if (sirenOsc) {
      try {
        sirenOsc.stop();
        sirenOsc.disconnect();
      } catch (_) {}
      sirenOsc = null;
    }
    if (sirenGain) {
      sirenGain.disconnect();
      sirenGain = null;
    }
  }

  function playNotes(notes, duration = 0.1) {
    if (muted) return;
    ensureContext();
    if (!ctx) return;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * duration;
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    });
  }

  function playPickup() {
    playNotes([523.25, 659.25, 783.99], 0.09);
  }

  function playDeliver() {
    playNotes([523.25, 659.25, 783.99, 1046.5], 0.1);
  }

  function playCrash() {
    if (muted) return;
    ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  }

  function playClick() {
    if (muted) return;
    ensureContext();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  }

  function startMusic() {
    if (muted || musicTimer) return;
    ensureContext();
    if (!ctx) return;

    const bassNotes = [110, 110, 130.81, 146.83];
    let step = 0;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = bassNotes[step % bassNotes.length];
      step += 1;
      gain.gain.setValueAtTime(0.025, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.22);
    }, 320);
  }

  function stopMusic() {
    if (musicTimer) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  function updateEngine(speedRatio) {
    if (muted || !ctx) return;
    if (!engineOsc) {
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineGain.gain.value = 0.015;
      engineOsc.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
    }
    const clamped = Math.min(1, Math.max(0, speedRatio));
    engineOsc.frequency.setTargetAtTime(55 + clamped * 65, ctx.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(0.012 + clamped * 0.02, ctx.currentTime, 0.08);
  }

  function stopEngine() {
    if (engineOsc) {
      try {
        engineOsc.stop();
        engineOsc.disconnect();
      } catch (_) {}
      engineOsc = null;
    }
    if (engineGain) {
      engineGain.disconnect();
      engineGain = null;
    }
  }

  return {
    ensureContext,
    setMuted,
    isMuted,
    startSiren,
    stopSiren,
    playPickup,
    playDeliver,
    playCrash,
    playClick,
    startMusic,
    stopMusic,
    updateEngine,
    stopEngine,
  };
})();
