// Synthesised sound only: every effect is an oscillator (or a burst of noise made
// from an oscillator-free buffer) built by WebAudio at the moment it plays, so the
// game ships no audio files at all. The context is created lazily on the first
// player gesture, because browsers refuse audio before one; until then calls are
// no-ops. M toggles mute. Nothing here touches the simulation.

export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  // A jaunty little banjo-ish loop in A minor pentatonic, one pluck per beat.
  const MELODY = [220, 261.63, 329.63, 392, 329.63, 261.63, 220, 196];

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || ctx.state === 'suspended') return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Audio is decoration: a failure here must never stop the game.
    }
  }

  function noiseBurst(duration, volume) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || ctx.state === 'suspended') return;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (2 * ((i * 2654435761) % 1000) / 1000 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      source.connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // See tone(): audio must never stop the game.
    }
  }

  return {
    /** Call from any player gesture so the browser unlocks audio. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopMusic();
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(300, 0.16, 'sine', 0.12, 620);
    },
    corn() {
      tone(880, 0.09, 'triangle', 0.1, 1320);
    },
    hit() {
      noiseBurst(0.22, 0.2);
      tone(140, 0.25, 'sawtooth', 0.14, 60);
    },
    hide() {
      tone(520, 0.12, 'sine', 0.09, 780);
      tone(780, 0.14, 'sine', 0.08, 1040);
    },
    gobble() {
      // Three descending clucks: the turkey announcing itself on the title screen.
      tone(420, 0.09, 'square', 0.07, 300);
      window.setTimeout(() => tone(380, 0.09, 'square', 0.07, 260), 110);
      window.setTimeout(() => tone(330, 0.14, 'square', 0.07, 210), 220);
    },
    escaped() {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
        window.setTimeout(() => tone(frequency, 0.22, 'triangle', 0.12), index * 130);
      });
    },
    caught() {
      [392, 311.13, 233.08, 174.61].forEach((frequency, index) => {
        window.setTimeout(() => tone(frequency, 0.3, 'sawtooth', 0.09), index * 160);
      });
    },
    startMusic() {
      if (musicTimer !== null || muted) return;
      const ctx = ensure();
      if (ctx === null) return;
      musicStep = 0;
      musicTimer = window.setInterval(() => {
        if (muted) return;
        const frequency = MELODY[musicStep % MELODY.length];
        tone(frequency, 0.16, 'triangle', 0.045);
        musicStep += 1;
      }, 210);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
