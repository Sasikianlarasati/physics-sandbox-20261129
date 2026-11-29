// Synthesised sound effects with the WebAudio API — no audio files.
// Every effect is a short oscillator blip, so the game ships zero bytes
// of audio and still thuds, pops and chimes.
let context = null;
let lastThudAt = 0;

function audioContext() {
  if (context) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  } catch {
    return null;
  }
  return context;
}

function blip(freqStart, freqEnd, duration, type, gainValue) {
  const ctx = audioContext();
  if (!ctx || ctx.state === 'suspended') return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), ctx.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  } catch { /* audio is decoration; never break the game */ }
}

/** A dull thud whose pitch falls with the impact speed. Throttled to one per 60 ms. */
export function playThud(impact) {
  const now = performance.now();
  if (now - lastThudAt < 60) return;
  lastThudAt = now;
  const strength = Math.min(1, impact / 900);
  blip(160 + strength * 60, 55, 0.12, 'sine', 0.05 + strength * 0.16);
}

/** A soft pop when a balloon or a bomb goes off. */
export function playPop() { blip(520, 90, 0.18, 'triangle', 0.22); }

/** A bright two-note chime when a star is collected. */
export function playStar() {
  blip(880, 880, 0.1, 'sine', 0.14);
  setTimeout(() => blip(1318, 1318, 0.16, 'sine', 0.14), 70);
}

/** A rising whoosh while the rocket burns. */
export function playLaunch() { blip(180, 720, 0.7, 'sawtooth', 0.1); }

/** Unlock audio on the first user gesture (browsers require it). */
export function unlockAudio() { audioContext(); }
