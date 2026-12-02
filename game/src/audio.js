// Audio: tiny WebAudio synth for Sunpatch Garden. No audio files — every
// sound is a few oscillators. Created lazily on first use so the page stays
// silent (and error-free) until the player interacts.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  // One short tone. `when` delays it in seconds from now.
  function tone(freq, dur, type, gain, when) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      const t0 = ac.currentTime + (when || 0);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.015);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(amp);
      amp.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Sound is garnish; a blocked AudioContext must never break the game.
    }
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensure();
    },
    plant() {
      tone(320, 0.12, 'triangle', 0.07);
      tone(480, 0.14, 'triangle', 0.05, 0.07);
    },
    water() {
      tone(900, 0.10, 'sine', 0.05);
      tone(700, 0.10, 'sine', 0.05, 0.06);
      tone(520, 0.16, 'sine', 0.05, 0.12);
    },
    harvest() {
      tone(523, 0.10, 'triangle', 0.08);
      tone(659, 0.10, 'triangle', 0.08, 0.07);
      tone(784, 0.18, 'triangle', 0.08, 0.14);
    },
    coin() {
      tone(988, 0.09, 'square', 0.04);
      tone(1319, 0.16, 'square', 0.04, 0.08);
    },
    buy() {
      tone(660, 0.08, 'triangle', 0.06);
      tone(880, 0.12, 'triangle', 0.06, 0.06);
    },
    shovel() {
      tone(180, 0.10, 'sawtooth', 0.04);
      tone(120, 0.14, 'sawtooth', 0.04, 0.08);
    },
    error() {
      tone(160, 0.16, 'square', 0.05);
    },
    dayEnd() {
      tone(392, 0.14, 'sine', 0.06);
      tone(523, 0.14, 'sine', 0.06, 0.11);
      tone(659, 0.22, 'sine', 0.06, 0.22);
    },
    rain() {
      tone(600, 0.12, 'sine', 0.03);
      tone(500, 0.12, 'sine', 0.03, 0.09);
      tone(420, 0.18, 'sine', 0.03, 0.18);
    },
  };
}
