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

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}

// Soft piano: sparse notes from a calm C major pentatonic scale, each with a
// gentle hammer attack and long natural decay, through a light echo.
const PIANO_NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const PIANO_BASS = [130.81, 110.0, 87.31, 98.0];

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

function pianoNote(freq, when, loud, echo) {
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.setValueAtTime(2200, when);
  tone.frequency.exponentialRampToValueAtTime(600, when + 2.5);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(loud, when + 0.015);
  env.gain.exponentialRampToValueAtTime(loud * 0.35, when + 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, when + 4.5);
  tone.connect(env);
  env.connect(master);
  env.connect(echo);
  // Fundamental plus two quiet overtones gives a warm piano-like timbre.
  [[1, 1], [2, 0.25], [3, 0.08]].forEach(([mult, level]) => {
    const osc = ctx.createOscillator();
    osc.type = mult === 1 ? "triangle" : "sine";
    osc.frequency.value = freq * mult;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(tone);
    osc.start(when);
    osc.stop(when + 4.6);
    nodes.push(osc);
  });
}

function startPiano() {
  const echo = makeEcho();
  let bar = 0;
  const phrase = () => {
    const now = ctx.currentTime + 0.05;
    pianoNote(PIANO_BASS[bar % PIANO_BASS.length], now, 0.16, echo);
    let t = now + 0.9;
    const count = 2 + Math.floor(Math.random() * 3);
    let idx = Math.floor(Math.random() * PIANO_NOTES.length);
    for (let i = 0; i < count; i++) {
      // Move by small steps so the melody wanders gently.
      idx = Math.max(0, Math.min(PIANO_NOTES.length - 1, idx + Math.floor(Math.random() * 5) - 2));
      pianoNote(PIANO_NOTES[idx], t, 0.09 + Math.random() * 0.04, echo);
      t += 0.8 + Math.random() * 0.9;
    }
    bar++;
  };
  phrase();
  timers.push(setInterval(phrase, 5200));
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
    nodes.push(osc);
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
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
  const t = setTimeout(stopSources, 1500);
  timers.push(t);
}
