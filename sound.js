// Music (made with ACE Music V1 Flash, see art/music.txt) and the small sounds, which the browser makes itself.
"use strict";
const sound = (() => {
  const VOLUME = 0.42, MARGIN = 0.25; // each music file has this many extra seconds around its loop
  const TUNES = { menu: 'lib/music/menu.mp3', run: 'lib/music/run.mp3' };
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51]; // happy C major pentatonic
  let ctx = null, out, musicOut, on = true, noise;
  const tunes = {};
  const BEATS = 80, FIRST = 0.47; // the run tune has 80 beats; its first one comes 0.47 beats after the loop starts
  let beat = 0; // where the run tune is now, counted in beats

  function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    if (!window.AudioContext) return;
    ctx = new AudioContext();
    out = ctx.createDynamicsCompressor(); out.connect(ctx.destination);
    musicOut = ctx.createBiquadFilter(); musicOut.type = 'lowpass'; musicOut.frequency.value = 18000; musicOut.connect(out);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const name in TUNES) loadTune(name).catch(e => console.error('Music not loaded:', name, e));
  }
  async function loadTune(name) {
    const file = await fetch(TUNES[name]);
    if (!file.ok) throw new Error(file.status);
    const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    const safeMargin = buffer.duration > 2 * MARGIN ? MARGIN : 0;
    const len = Math.max(0.05, buffer.duration - 2 * safeMargin);
    Object.assign(source, { buffer, loop: true, loopStart: safeMargin, loopEnd: buffer.duration - safeMargin });
    gain.gain.value = 0;
    source.connect(gain).connect(musicOut);
    tunes[name] = { source, gain, playing: false, pos: 0, at: 0, length: len };
  }

  function beep(freq, len, vol = 0.07, to = freq, type = 'triangle', delay = 0) {
    if (!ctx) return;
    const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + len);
    a.gain.setValueAtTime(0.001, t); a.gain.linearRampToValueAtTime(vol, t + 0.012); a.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(a).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  function hiss(from, to, len, vol, q = 0.8) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(), t = ctx.currentTime;
    s.buffer = noise; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
    a.gain.setValueAtTime(0.001, t); a.gain.linearRampToValueAtTime(vol, t + len * 0.2); a.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f).connect(a).connect(out); s.start(t, Math.random() * 0.3); s.stop(t + len);
  }

  for (const kind of ['pointerdown', 'pointerup', 'keydown']) addEventListener(kind, wake, true);
  wake();
  return {
    wake, beep,
    toggleMusic() { on = !on; return on; },
    musicOn: () => on,
    beat: () => beat,
    jump() { beep(330, 0.24, 0.10, 760); hiss(500, 2600, 0.32, 0.16); },
    boing() { beep(240, 0.32, 0.13, 980, 'sine'); beep(480, 0.26, 0.09, 1320, 'triangle', 0.05); hiss(700, 3200, 0.36, 0.14); },
    land(wet) { beep(150, 0.16, 0.20, 55, 'sine'); wet ? hiss(1400, 500, 0.35, 0.30) : hiss(700, 220, 0.22, 0.32); },
    duck() { beep(420, 0.2, 0.08, 190); hiss(2400, 500, 0.5, 0.20); },
    step(wet, speed) { const v = Math.min(1, speed / 5); wet ? hiss(1500, 700, 0.16, 0.13 * v) : hiss(1100, 450, 0.08, 0.10 * v); },
    coin(combo = 0, big = false) {
      const f = SCALE[Math.min(SCALE.length - 1, combo % SCALE.length)];
      beep(f, 0.16, 0.09, f * 1.02, 'triangle');
      beep(f * 1.5, big ? 0.28 : 0.18, big ? 0.09 : 0.05, f * 1.5, 'sine', 0.055);
      if (big) beep(f * 2, 0.3, 0.08, f * 2, 'sine', 0.11);
    },
    clear(streak = 1) {
      const base = streak >= 3 ? 659.25 : 587.33;
      beep(base, 0.14, 0.075, base, 'triangle');
      beep(base * 1.25, 0.2, 0.085, base * 1.25, 'sine', 0.07);
    },
    powerup(kind) {
      const notes = kind === 'star' ? [523, 659, 784, 1047, 1319] : [440, 554, 659, 880];
      notes.forEach((f, i) => beep(f, 0.22, 0.09, f * 1.04, 'triangle', i * 0.06));
    },
    smash() {
      beep(180, 0.14, 0.13, 620, 'sine');
      beep(520, 0.22, 0.08, 1280, 'triangle', 0.04);
      hiss(900, 3200, 0.24, 0.14, 1.2);
    },
    unlock() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => beep(f, 0.32, 0.1, f, 'triangle', i * 0.09));
    },
    dolphin() {
      beep(920, 0.14, 0.04, 1480, 'sine');
      hiss(1200, 480, 0.28, 0.12);
    },
    firework() {
      hiss(900, 2600, 0.22, 0.09, 1.4);
      beep(240 + Math.random() * 140, 0.18, 0.06, 90, 'sine', 0.02);
      beep(1100 + Math.random() * 400, 0.24, 0.03, 700, 'sine', 0.06);
    },
    tick(dt) {
      if (mode !== 'pause' && !tunes.run?.playing) beat += dt * 2.1;
      if (!ctx) return;
      const want = mode === 'run' || mode === 'pause' ? 'run' : 'menu', slow = mode === 'run' && waiting, t = ctx.currentTime;
      for (const name in tunes) {
        const m = tunes[name], loud = on && name === want ? VOLUME * (mode === 'pause' ? 0.25 : slow ? 0.35 : mode === 'done' ? 0.7 : 1) : 0;
        if (loud && !m.playing) { m.source.start(0, MARGIN); m.playing = true; m.at = t; }
        if (m.playing) { m.pos += (t - m.at) * m.source.playbackRate.value; m.at = t; }
        m.gain.gain.setTargetAtTime(loud, t, loud ? 0.25 : 0.4);
        m.source.playbackRate.setTargetAtTime(slow && name === 'run' ? 0.88 : 1, t, 0.2);
      }
      const run = tunes.run;
      if (run?.playing && mode !== 'pause') beat = (run.pos - (ctx.outputLatency || 0)) / run.length * BEATS - FIRST;
      musicOut.frequency.setTargetAtTime(slow || mode === 'pause' ? 900 : 18000, t, 0.15);
    },
  };
})();
const beep = sound.beep;
