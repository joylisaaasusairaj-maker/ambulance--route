// Web Audio API synthesizer for siren, pickup, delivery, and collision sounds
window.SoundFX = (() => {
  let ctx = null;
  let muted = false;
  let sirenActive = false;
  let sirenOsc = null;
  let sirenGain = null;
  let sirenTimer = null;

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

  return {
    ensureContext,
    setMuted,
    isMuted,
    startSiren,
    stopSiren,
    playPickup,
    playDeliver,
    playCrash,
  };
})();
