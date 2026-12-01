// WebAudio synth SFX plus a quiet bass pulse loop. The context is created
// on the first user gesture; everything here is a no-op until then, and in
// screenshot mode it never starts at all.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let bassTimer = 0;
  let bassStep = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, filterFreq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(720 + Math.random() * 120, 0.07, 'square', 0.06, 240);
    },
    enemyShoot() {
      tone(300, 0.12, 'sawtooth', 0.05, 140);
    },
    explode(big) {
      noise(big ? 0.5 : 0.22, big ? 0.5 : 0.25, big ? 900 : 1600);
      tone(big ? 90 : 140, big ? 0.45 : 0.2, 'sine', 0.3, 40);
    },
    pickup() {
      tone(880, 0.08, 'sine', 0.12, 1320);
    },
    dash() {
      noise(0.16, 0.14, 3000);
      tone(400, 0.14, 'sine', 0.08, 900);
    },
    hurt() {
      tone(220, 0.25, 'sawtooth', 0.25, 60);
      noise(0.2, 0.2, 1200);
    },
    bomb() {
      noise(0.8, 0.6, 700);
      tone(60, 0.7, 'sine', 0.5, 30);
    },
    wave() {
      tone(523, 0.14, 'triangle', 0.16);
      setTimeout(() => tone(784, 0.2, 'triangle', 0.16), 110);
    },
    gameOver() {
      tone(392, 0.3, 'triangle', 0.2, 370);
      setTimeout(() => tone(311, 0.3, 'triangle', 0.2, 294), 220);
      setTimeout(() => tone(233, 0.6, 'triangle', 0.22, 110), 440);
    },
    update(dt, playing) {
      if (!ctx || muted || !playing) return;
      bassTimer -= dt;
      if (bassTimer <= 0) {
        bassTimer = 0.42;
        const notes = [55, 55, 65.4, 49];
        tone(notes[bassStep % notes.length], 0.3, 'triangle', 0.1);
        bassStep++;
      }
    },
  };
}
