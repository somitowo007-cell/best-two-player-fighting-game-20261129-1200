// audio.js — generated WebAudio sound: no audio files, every effect is a
// short oscillator or noise burst shaped by an envelope. Safe to construct
// anywhere; without an AudioContext (headless tests) every call is a no-op.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    const AC = typeof globalThis !== 'undefined' ? globalThis.AudioContext || globalThis.webkitAudioContext : null;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function tone(freq, endFreq, seconds, type, gainPeak) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + seconds);
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gainPeak, filterFreq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function play(name) {
    if (muted) return;
    switch (name) {
      case 'punch':
        noise(0.08, 0.5, 900);
        tone(180, 70, 0.08, 'square', 0.25);
        break;
      case 'kick':
        noise(0.12, 0.6, 600);
        tone(140, 50, 0.12, 'square', 0.3);
        break;
      case 'hit':
        noise(0.1, 0.7, 1200);
        tone(320, 90, 0.1, 'sawtooth', 0.3);
        break;
      case 'block':
        tone(520, 380, 0.07, 'triangle', 0.3);
        break;
      case 'bolt':
        tone(880, 220, 0.22, 'sawtooth', 0.25);
        noise(0.18, 0.3, 2400);
        break;
      case 'jump':
        tone(300, 620, 0.12, 'sine', 0.18);
        break;
      case 'land':
        noise(0.05, 0.25, 400);
        break;
      case 'ko':
        tone(400, 40, 0.6, 'sawtooth', 0.4);
        noise(0.4, 0.5, 500);
        break;
      case 'round':
        tone(660, 660, 0.12, 'square', 0.2);
        setTimeout(() => tone(990, 990, 0.16, 'square', 0.2), 130);
        break;
      case 'select':
        tone(740, 880, 0.08, 'triangle', 0.22);
        break;
      default:
        break;
    }
  }

  return {
    play,
    resume() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = Boolean(value);
      if (master) master.gain.value = muted ? 0 : 0.35;
    },
    get muted() {
      return muted;
    },
  };
}
