// Calm focus sounds generated live with the Web Audio API (no audio files).
// Modes: "pads" (slow, soft chords) and "piano" (gentle, sparse piano notes).

const CHORDS = [
  [130.81, 196.0, 246.94, 329.63], // Cmaj7
  [110.0, 164.81, 246.94, 261.63], // Am9-ish
  [87.31, 174.61, 220.0, 329.63], // Fmaj7
  [98.0, 146.83, 196.0, 293.66], // G6sus
];

let ctx = null;
let master = null;
let nodes = [];
let timers = [];

// Keep a list of playing oscillators so they can be stopped; drop each when it ends.
function track(osc) {
  nodes.push(osc);
  osc.onended = () => {
    const i = nodes.indexOf(osc);
    if (i >= 0) nodes.splice(i, 1);
  };
}

// A short silent WAV, looped through an <audio> element while music plays.
// On iPhone/iPad this moves Safari into "media playback" mode, so the music
// is heard even when the ring/silent switch is on.
let silentEl = null;
function silentWavUrl() {
  const rate = 8000, samples = 4000; // 0.5 s, 8-bit mono
  const buf = new Uint8Array(44 + samples);
  const v = new DataView(buf.buffer);
  const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, "data"); v.setUint32(40, samples, true);
  buf.fill(128, 44); // 128 = silence for 8-bit audio
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function unlockSafari() {
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { /* unsupported */ }
  try {
    if (!silentEl) {
      silentEl = new Audio(silentWavUrl());
      silentEl.loop = true;
      silentEl.setAttribute("playsinline", "");
    }
    silentEl.play().catch(() => {});
  } catch { /* ignore */ }
  // Play one silent sample through Web Audio inside the tap to wake it up.
  try {
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  } catch { /* ignore */ }
}

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  unlockSafari();
  if (ctx.state !== "running") ctx.resume();
}

// Soft piano: a steady, flowing arpeggio over a looping four-chord progression
// (Cmaj7, Am7, Fmaj7, G6). An even, predictable rhythm is easy to tune out.
const PIANO_PROGRESSION = [
  { bass: 65.41, tones: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
  { bass: 55.0, tones: [220.0, 261.63, 329.63, 392.0] }, // Am7
  { bass: 43.65, tones: [220.0, 261.63, 349.23, 440.0] }, // Fmaj7
  { bass: 49.0, tones: [246.94, 293.66, 392.0, 329.63] }, // G6
];
// Up-and-down pattern through the four chord tones (indexes), 8 notes per chord.
const ARP = [0, 1, 2, 3, 2, 1, 2, 1];
const STEP = 0.6; // seconds between notes

function makeEcho() {
  const delay = ctx.createDelay();
  delay.delayTime.value = 0.45;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.28;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  delay.connect(feedback).connect(delay);
  delay.connect(wet).connect(master);
  return delay;
}

function pianoNote(freq, when, loud, echo, decay = 4.5) {
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(1500, when);
  tone.frequency.exponentialRampToValueAtTime(500, when + 2);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(loud, when + 0.03);
  env.gain.exponentialRampToValueAtTime(loud * 0.35, when + 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  tone.connect(env);
  env.connect(master);
  env.connect(echo);
  // Fundamental plus two quiet overtones gives a warm piano-like timbre.
  [[1, 1], [2, 0.18], [3, 0.05]].forEach(([mult, level]) => {
    const osc = ctx.createOscillator();
    osc.type = mult === 1 ? "triangle" : "sine";
    osc.frequency.value = freq * mult;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(tone);
    osc.start(when);
    osc.stop(when + decay + 0.1);
    track(osc);
  });
}

function startPiano() {
  const echo = makeEcho();
  let bar = 0;
  let next = ctx.currentTime + 0.1;
  const scheduleBar = () => {
    const chord = PIANO_PROGRESSION[bar % PIANO_PROGRESSION.length];
    // Soft, long bass note under each chord.
    pianoNote(chord.bass * 2, next, 0.1, echo, 6);
    ARP.forEach((idx, i) => {
      const accent = i % 4 === 0 ? 0.075 : 0.055;
      const humanize = (Math.random() - 0.5) * 0.02;
      pianoNote(chord.tones[idx], next + i * STEP + humanize, accent, echo, 3.5);
    });
    next += ARP.length * STEP;
    bar++;
  };
  // Schedule a little ahead so timing stays smooth.
  scheduleBar();
  scheduleBar();
  timers.push(setInterval(() => {
    if (next - ctx.currentTime < ARP.length * STEP) scheduleBar();
  }, 500));
}

function playChord(chord) {
  const now = ctx.currentTime;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  filter.connect(master);
  chord.forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = i === 0 ? "sine" : "triangle";
    osc.frequency.value = f;
    osc.detune.value = (Math.random() - 0.5) * 8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.07, now + 3);
    g.gain.linearRampToValueAtTime(0.06, now + 8);
    g.gain.linearRampToValueAtTime(0, now + 11);
    osc.connect(g).connect(filter);
    osc.start(now);
    osc.stop(now + 11.5);
    track(osc);
  });
}

function startPads() {
  let i = 0;
  const next = () => { playChord(CHORDS[i % CHORDS.length]); i++; };
  next();
  timers.push(setInterval(next, 8000));
}

export function startAmbient(mode, volume) {
  try {
    ensureCtx();
    stopSources();
    if (mode === "piano") startPiano();
    else startPads();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(volume, ctx.currentTime, 0.8);
    return true;
  } catch {
    return false;
  }
}

export function setAmbientVolume(volume) {
  if (ctx && master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.2);
}

function stopSources() {
  timers.forEach(clearInterval);
  timers = [];
  nodes.forEach((n) => { try { n.stop(); } catch { /* already stopped */ } });
  nodes = [];
}

export function stopAmbient() {
  if (!ctx) return;
  if (silentEl) silentEl.pause();
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  const t = setTimeout(stopSources, 1500);
  timers.push(t);
}
