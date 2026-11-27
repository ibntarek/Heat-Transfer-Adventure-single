/* ==========================================================
   audio.js  –  Sound effects made with the Web Audio API
   - No sound files needed.
   - Nothing plays until the student's first click / touch / key.
   - Sound ON/OFF + volume are saved in localStorage.
   Sounds: click, activate, correct, wrong, complete, achievement, transition
   ========================================================== */
const GameAudio = (() => {
  const KEY = 'hta.sound.v1';
  let ctx = null, master = null, unlocked = false;
  const prefs = { muted: false, volume: 0.5 };
  const listeners = [];

  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === 'object') {
      prefs.muted = !!s.muted;
      if (typeof s.volume === 'number') prefs.volume = Math.min(1, Math.max(0, s.volume));
    }
  } catch (e) { /* storage may be unavailable – ignore */ }

  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
  function notify() { listeners.forEach(fn => fn({ muted: prefs.muted, volume: prefs.volume })); }

  function applyGain() {
    if (!master) return;
    // 0.7 keeps even 100% volume comfortable for a classroom.
    master.gain.setTargetAtTime(prefs.muted ? 0 : prefs.volume * 0.7, ctx.currentTime, 0.02);
  }

  /** Must be called from a user gesture (browser autoplay rules). */
  function unlock() {
    if (unlocked) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.connect(ctx.destination);
      unlocked = true;
      applyGain();
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { /* no audio available */ }
  }

  function tone(freq, t0, dur, o = {}) {
    const { type = 'sine', gain = 0.25, slideTo = null, attack = 0.01 } = o;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  function noise(t0, dur, o = {}) {
    const { from = 400, to = 3000, gain = 0.2 } = o;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.05);
  }

  const sounds = {
    click:       t => { tone(760, t, 0.07, { type: 'triangle', gain: 0.18 }); tone(1140, t + 0.03, 0.06, { type: 'sine', gain: 0.08 }); },
    activate:    t => { tone(260, t, 0.38, { type: 'sine', gain: 0.22, slideTo: 880 }); tone(520, t + 0.05, 0.3, { type: 'triangle', gain: 0.08, slideTo: 1320 }); },
    correct:     t => { [523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.09, 0.28, { type: 'triangle', gain: 0.22 })); },
    wrong:       t => { tone(230, t, 0.22, { type: 'square', gain: 0.1, slideTo: 190 }); tone(170, t + 0.17, 0.3, { type: 'square', gain: 0.1, slideTo: 130 }); },
    complete:    t => { [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * 0.11, 0.3, { type: 'triangle', gain: 0.2 })); tone(1046.5, t + 0.46, 0.55, { type: 'sine', gain: 0.16 }); },
    achievement: t => { [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, t + i * 0.09, 0.45, { type: 'triangle', gain: 0.18 })); [1318.5, 1568].forEach((f, i) => tone(f, t + 0.5 + i * 0.1, 0.5, { type: 'sine', gain: 0.1 })); },
    transition:  t => { noise(t, 0.45, { from: 300, to: 3200, gain: 0.22 }); tone(180, t, 0.4, { type: 'sine', gain: 0.1, slideTo: 420 }); }
  };

  function play(name) {
    if (!unlocked || !ctx || prefs.muted || prefs.volume === 0) return;
    const fn = sounds[name];
    if (fn) { try { fn(ctx.currentTime + 0.01); } catch (e) {} }
  }

  return {
    unlock, play,
    isMuted: () => prefs.muted,
    getVolume: () => prefs.volume,
    setMuted(m) { prefs.muted = !!m; applyGain(); save(); notify(); },
    toggleMute() { this.setMuted(!prefs.muted); return prefs.muted; },
    setVolume(v) { prefs.volume = Math.min(1, Math.max(0, v)); if (prefs.volume > 0 && prefs.muted) prefs.muted = false; applyGain(); save(); notify(); },
    onChange(fn) { listeners.push(fn); }
  };
})();
