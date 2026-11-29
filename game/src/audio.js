// Tiny generated sound effects (WebAudio, no files): whooshes, thuds,
// block clinks, the projectile zap and the KO bell. Muted with M.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds);
  }

  function noise(seconds, gain, freq) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  return {
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    whoosh() { noise(0.12, 0.12, 900); },
    hit() { tone(150, 0.12, 'square', 0.16, 60); noise(0.08, 0.14, 500); },
    block() { tone(700, 0.06, 'triangle', 0.1, 500); },
    zap() { tone(900, 0.22, 'sawtooth', 0.09, 180); },
    jump() { tone(300, 0.12, 'sine', 0.06, 520); },
    ko() { tone(520, 0.5, 'triangle', 0.18, 130); noise(0.3, 0.12, 300); },
    bell() { tone(880, 0.35, 'sine', 0.12); tone(1320, 0.3, 'sine', 0.06); },
    select() { tone(660, 0.08, 'square', 0.07, 880); },
  };
}
