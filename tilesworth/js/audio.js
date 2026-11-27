let enabled = true;
let context = null;

export function setEnabled(value) {
  enabled = Boolean(value);
}

export function isEnabled() {
  return enabled;
}

function getContext() {
  if (!enabled) return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!context) context = new AudioContextClass();
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

function playTone(audioContext, frequency, offset, duration, type, volume) {
  const start = audioContext.currentTime + offset;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

export function playSuccess() {
  const audioContext = getContext();
  if (!audioContext) return;
  playTone(audioContext, 880, 0, 0.16, 'sine', 0.09);
  playTone(audioContext, 1318.5, 0.09, 0.2, 'sine', 0.07);
}

export function playError() {
  const audioContext = getContext();
  if (!audioContext) return;
  playTone(audioContext, 196, 0, 0.18, 'sawtooth', 0.055);
  playTone(audioContext, 147, 0.13, 0.2, 'sawtooth', 0.04);
}

export function playClack(count = 1) {
  const audioContext = getContext();
  if (!audioContext || count < 1) return;
  for (let index = 0; index < count; index += 1) {
    const offset = index * 0.04;
    playTone(audioContext, 520, offset, 0.03, 'triangle', 0.04);
    playTone(audioContext, 180, offset + 0.004, 0.05, 'sine', 0.028);
  }
}

export function playTickle() {
  const audioContext = getContext();
  if (!audioContext) return;
  playTone(audioContext, 523.25, 0, 0.08, 'triangle', 0.045);
  playTone(audioContext, 659.25, 0.07, 0.08, 'triangle', 0.045);
  playTone(audioContext, 783.99, 0.14, 0.1, 'triangle', 0.04);
}
