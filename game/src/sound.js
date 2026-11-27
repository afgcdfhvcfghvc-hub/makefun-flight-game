// Small WebAudio sounds, synthesised at run time — no audio files to load. The engine hum
// follows the throttle; a chime marks a ring or a delivery, a thud marks a crash. Audio only
// starts after the first key or pointer press, as browsers require.
export function createSound() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let started = false;

  function ensure() {
    if (started) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      context = new AudioContextClass();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      started = true;
    } catch {
      // No audio on this browser: the game plays silently.
    }
  }

  function blip(frequency, duration, type, volume) {
    if (!context) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start();
    osc.stop(context.currentTime + duration);
  }

  return {
    /** Call on the first input gesture so the engine can start. */
    unlock() {
      ensure();
      if (context && context.state === 'suspended') void context.resume();
    },
    /** Engine hum follows throttle and speed. */
    engine(throttle, speedKt) {
      if (!context || !engineOsc) return;
      engineOsc.frequency.value = 50 + throttle * 70 + speedKt * 0.15;
      engineGain.gain.value = 0.02 + throttle * 0.05;
    },
    ring() {
      blip(880, 0.35, 'sine', 0.18);
      setTimeout(() => blip(1318, 0.4, 'sine', 0.15), 90);
    },
    crash() {
      blip(70, 0.6, 'sine', 0.3);
    },
    land() {
      blip(523, 0.3, 'sine', 0.15);
      setTimeout(() => blip(784, 0.45, 'sine', 0.15), 120);
    },
  };
}
