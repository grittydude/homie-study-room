// Calm focus sounds generated live with the Web Audio API (no audio files).
// Modes: "pads" (slow, soft chords), "rain" (gentle rainfall), "brown" (deep steady noise).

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

function noiseBuffer(brown) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    } else data[i] = white;
  }
  return buf;
}

function startNoise(brown) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(brown);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = brown ? "lowpass" : "bandpass";
  filter.frequency.value = brown ? 500 : 1200;
  filter.Q.value = brown ? 0.5 : 0.4;
  const g = ctx.createGain();
  g.gain.value = brown ? 0.9 : 0.5;
  src.connect(filter).connect(g).connect(master);
  src.start();
  nodes.push(src);
  if (!brown) {
    // Slowly vary the rain's intensity so it feels natural.
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.07;
    depth.gain.value = 0.15;
    lfo.connect(depth).connect(g.gain);
    lfo.start();
    nodes.push(lfo);
  }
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
    if (mode === "pads") startPads();
    else startNoise(mode === "brown");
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
