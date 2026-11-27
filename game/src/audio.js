// Synthesised sound: every tone is a WebAudio oscillator, no audio files.
// The engine hum follows the throttle; rings, landings and crashes are short
// note bursts. Audio starts only after a user gesture and stays muted in
// screenshot and test modes.

/** Build the sound board. Call unlock() from a user gesture before playing. */
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let engineOn = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  /** Start the audio context (from a click or key press). */
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = null) {
    if (muted || !ensure()) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is decoration; never break the game.
    }
  }

  /** Engine drone: a low sawtooth whose pitch and loudness follow the throttle. */
  function setEngine(throttle, running) {
    if (muted || !ensure()) return;
    try {
      if (running && throttle > 0.02) {
        if (!engineOsc) {
          engineOsc = ctx.createOscillator();
          engineGain = ctx.createGain();
          engineOsc.type = 'sawtooth';
          engineGain.gain.value = 0.0001;
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 420;
          engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
          engineOsc.start();
          engineOn = true;
        }
        const target = 55 + throttle * 75;
        engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.1);
        engineGain.gain.setTargetAtTime(0.015 + throttle * 0.035, ctx.currentTime, 0.1);
      } else if (engineOsc) {
        engineGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
        const osc = engineOsc;
        engineOsc = null;
        engineGain = null;
        engineOn = false;
        window.setTimeout(() => {
          try {
            osc.stop();
          } catch {
            // Already stopped.
          }
        }, 400);
      }
    } catch {
      // Sound is decoration.
    }
  }

  return {
    unlock,
    setMuted(value) {
      muted = value;
      if (muted && engineOsc) setEngine(0, false);
    },
    isMuted() {
      return muted;
    },
    engineOn() {
      return engineOn;
    },
    setEngine,
    /** Two-note chime for flying through a ring. */
    chime() {
      tone(880, 0.18, 'sine', 0.12);
      tone(1318, 0.28, 'sine', 0.1, 0.09);
    },
    /** Low thunk for a touchdown. */
    thunk() {
      tone(140, 0.16, 'sine', 0.22, 0, 60);
    },
    /** Descending buzz for a crash. */
    crash() {
      tone(220, 0.7, 'sawtooth', 0.16, 0, 40);
      tone(110, 0.7, 'square', 0.1, 0.05, 30);
    },
    /** Three-note fanfare for a delivery. */
    fanfare() {
      tone(523, 0.16, 'triangle', 0.12);
      tone(659, 0.16, 'triangle', 0.12, 0.12);
      tone(784, 0.34, 'triangle', 0.14, 0.24);
    },
    /** Short click for menus. */
    click() {
      tone(660, 0.06, 'square', 0.06);
    },
    /** Stall warning warble. */
    stallWarn() {
      tone(440, 0.12, 'square', 0.07);
      tone(415, 0.12, 'square', 0.07, 0.14);
    },
  };
}
