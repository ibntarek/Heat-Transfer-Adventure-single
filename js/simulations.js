/* ==========================================================
   simulations.js  –  Scene 1 lab bench simulation
   A small, honest model:
   - Switching the heater on warms the water gradually.
   - The thermometer follows the water temperature with a short delay.
   - A spoon in the water warms up gradually (it is NOT instant):
       metal handle warms quickly, wooden handle very slowly.
   (Later scenes add their own simulations to this file.)
   ========================================================== */
const LabSim = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);

  const ROOM = 25, WATER_MAX = 95;
  const BEAKER = { x1: 262, x2: 398, top: 30, bottom: 212 };   // drop zone for spoons
  const FULL_VB = [0, 0, 900, 250];
  const COMPACT_VB = [12, 14, 540, 236];                         // phones / narrow screens

  const SPOON_DEF = {
    metal: { id: 'spoonMetal', heat: 'heatMetal', val: 'valMetal', rest: { x: 45, y: 182, rot: 90 }, slot: { x: 300, y: 182, rot: -9 }, k: 0.13 },
    wood:  { id: 'spoonWood',  heat: 'heatWood',  val: 'valWood',  rest: { x: 45, y: 213, rot: 90 }, slot: { x: 340, y: 182, rot: 5 },  k: 0.012 }
  };

  let svg, cb = () => {}, raf = 0, last = 0, running = false;
  let vb = FULL_VB.slice();
  const s = { heater: false, water: ROOM, thermo: ROOM, steam: [], bubbles: [], fizz: [], metalWarm: false, compared: false };
  const spoons = {};
  let el = {};

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function mix(c1, c2, t) {
    const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const a = p(c1), b = p(c2);
    return '#' + a.map((v, i) => Math.round(lerp(v, b[i], t)).toString(16).padStart(2, '0')).join('');
  }
  function circle(parent, r) {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', r); c.setAttribute('cx', -50); c.setAttribute('cy', -50);
    parent.appendChild(c); return c;
  }

  /* ---------- setup ---------- */
  function init(svgEl, callback) {
    svg = svgEl; cb = callback || cb;
    el = {
      water: $('water'), waterTop: $('waterTop'), waterBot: $('waterBot'), mercury: $('mercury'),
      heater: $('heater'), plateTop: $('plateTop'), led: $('led'), knob: $('knobLine'), heaterLabel: $('heaterLabel'),
      valWater: $('valWater'), steamLayer: $('steamLayer'), bubbleLayer: $('bubbleLayer'), fizzLayer: $('fizzLayer'),
      gSpoons: $('gSpoons'), gTop: $('gTop'), ringHeater: $('ringHeater'), ringSpoon: $('ringSpoon')
    };

    for (let i = 0; i < 12; i++) { const c = circle(el.steamLayer, 5); c.setAttribute('fill', '#fff'); c.setAttribute('opacity', 0); s.steam.push({ c, on: false }); }
    for (let i = 0; i < 9; i++) { const c = circle(el.bubbleLayer, 3); c.setAttribute('fill', 'none'); c.setAttribute('stroke', '#fff'); c.setAttribute('stroke-width', 1.4); c.setAttribute('opacity', 0); s.bubbles.push({ c, on: false }); }

    // heater
    Interactions.onActivate(el.heater, () => setHeater(!s.heater));

    // spoons
    Object.keys(SPOON_DEF).forEach(name => {
      const d = SPOON_DEF[name];
      const sp = spoons[name] = {
        name, d, el: $(d.id), heatStop: $(d.heat), valEl: $(d.val),
        cur: { ...d.rest }, tgt: { ...d.rest }, inWater: false, wasIn: false, dragging: false, temp: ROOM, grab: { dx: 0, dy: 0 }
      };
      place(sp);
      Interactions.makeDraggable(sp.el, svg, {
        onStart(p) {
          sp.wasIn = sp.inWater; sp.dragging = true; sp.inWater = false;
          sp.grab = { dx: sp.cur.x - p.x, dy: sp.cur.y - p.y };
          el.gTop.appendChild(sp.el);
          sp.tgt.rot = 0; hideHints();
        },
        onMove(p) {
          sp.tgt.x = clamp(p.x + sp.grab.dx, vb[0] + 10, vb[0] + vb[2] - 10);
          sp.tgt.y = clamp(p.y + sp.grab.dy, vb[1] + 150, vb[1] + vb[3] - 20);
          sp.cur.x = sp.tgt.x; sp.cur.y = sp.tgt.y;
        },
        onDrop(p) {
          sp.dragging = false;
          const inside = p.x > BEAKER.x1 && p.x < BEAKER.x2 && p.y > BEAKER.top && p.y < BEAKER.bottom;
          inside ? dip(sp) : lift(sp);
        },
        onTap() { sp.dragging = false; sp.wasIn ? lift(sp) : dip(sp); },
        onCancel() { sp.dragging = false; lift(sp); }
      });
    });

    // decorative samples
    const cold = $('coldBeaker'), flask = $('flask');
    Interactions.onActivate(cold, () => { fizzBurst(); cb('sample', { which: 'beaker' }); });
    Interactions.onActivate(flask, () => {
      const b = $('flaskBody'); b.classList.remove('wobble'); void b.getBoundingClientRect(); b.classList.add('wobble');
      cb('sample', { which: 'flask' });
    });

    showHint('heater');
    render();
  }

  function place(sp) {
    sp.el.setAttribute('transform', `translate(${sp.cur.x.toFixed(2)} ${sp.cur.y.toFixed(2)}) rotate(${sp.cur.rot.toFixed(2)})`);
  }

  function dip(sp) {
    sp.inWater = true; sp.dragging = false;
    sp.tgt = { ...sp.d.slot };
    el.gSpoons.appendChild(sp.el);
    cb('spoon', { name: sp.name, inWater: true });
  }
  function lift(sp) {
    sp.inWater = false; sp.dragging = false;
    sp.tgt = { ...sp.d.rest };
    el.gSpoons.appendChild(sp.el);
    cb('spoon', { name: sp.name, inWater: false });
  }

  function setHeater(on) {
    s.heater = on;
    el.heater.setAttribute('aria-pressed', String(on));
    el.heater.setAttribute('aria-label', on ? 'Heater is on. Click to switch off' : 'Heater is off. Click to switch on');
    el.heater.classList.toggle('on', on);
    el.heaterLabel.textContent = on ? 'HEATER: ON' : 'HEATER: OFF';
    if (on) showHint('spoon');
    cb('heater', { on });
  }

  /* ---------- hint rings (pulsing circles that tell the student what to try) ---------- */
  function showHint(which) {
    el.ringHeater.style.display = which === 'heater' ? '' : 'none';
    el.ringSpoon.style.display = which === 'spoon' ? '' : 'none';
  }
  function hideHints() { el.ringHeater.style.display = 'none'; el.ringSpoon.style.display = 'none'; }

  /* ---------- extra effects ---------- */
  function fizzBurst() {
    for (let i = 0; i < 14; i++) {
      const c = circle(el.fizzLayer, 2 + Math.random() * 3);
      c.setAttribute('fill', '#fff'); c.setAttribute('opacity', .75);
      s.fizz.push({ c, x: 600 + Math.random() * 60, y: 190 - Math.random() * 20, vy: 40 + Math.random() * 60, life: 0, max: 1.1 + Math.random() * .9 });
    }
  }

  /* ---------- main update ---------- */
  function update(dt) {
    // water temperature
    if (s.heater) s.water += (WATER_MAX - s.water) * 0.06 * dt;
    else s.water += (ROOM - s.water) * 0.02 * dt;
    s.thermo += (s.water - s.thermo) * Math.min(1, 0.9 * dt);

    // spoons: easing + gradual heating by conduction along the handle
    Object.values(spoons).forEach(sp => {
      if (!sp.dragging) {
        const f = Math.min(1, 11 * dt);
        sp.cur.x = lerp(sp.cur.x, sp.tgt.x, f); sp.cur.y = lerp(sp.cur.y, sp.tgt.y, f); sp.cur.rot = lerp(sp.cur.rot, sp.tgt.rot, f);
      } else { sp.cur.rot = lerp(sp.cur.rot, sp.tgt.rot, Math.min(1, 14 * dt)); }
      if (sp.inWater) sp.temp += (s.water - sp.temp) * sp.d.k * dt;
      else sp.temp += (ROOM - sp.temp) * 0.04 * dt;
      place(sp);
    });

    // events for the story hints
    const m = spoons.metal, w = spoons.wood;
    if (!s.metalWarm && m.temp >= 45) { s.metalWarm = true; cb('metalWarm'); }
    if (!s.compared && s.metalWarm && w.inWater && w.temp < 35 && m.temp >= 50) { s.compared = true; cb('compared'); }

    // steam + bubbles
    const hot = s.water;
    if (hot > 55 && Math.random() < dt * (hot - 55) * 0.35) spawn(s.steam, p => { p.x = 285 + Math.random() * 90; p.y = 98; p.vy = 18 + Math.random() * 16; p.life = 0; p.max = 1.6 + Math.random(); });
    if (hot > 62 && Math.random() < dt * (hot - 62) * 0.5) spawn(s.bubbles, p => { p.x = 282 + Math.random() * 96; p.y = 192; p.vy = 30 + Math.random() * 25; p.life = 0; p.max = 2; });
    s.steam.forEach(p => {
      if (!p.on) return; p.life += dt; p.y -= p.vy * dt; p.x += Math.sin(p.life * 3 + p.y) * 8 * dt;
      const t = p.life / p.max; if (t >= 1) { p.on = false; p.c.setAttribute('opacity', 0); return; }
      p.c.setAttribute('cx', p.x); p.c.setAttribute('cy', p.y); p.c.setAttribute('r', 5 + t * 9); p.c.setAttribute('opacity', (0.4 * (1 - t)).toFixed(3));
    });
    s.bubbles.forEach(p => {
      if (!p.on) return; p.life += dt; p.y -= p.vy * dt;
      if (p.y < 104) { p.on = false; p.c.setAttribute('opacity', 0); return; }
      p.c.setAttribute('cx', (p.x + Math.sin(p.life * 6) * 2).toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('opacity', .8);
    });
    s.fizz = s.fizz.filter(p => {
      p.life += dt; p.y -= p.vy * dt; p.x += Math.sin(p.life * 8 + p.vy) * 10 * dt;
      if (p.life >= p.max || p.y < 100) { p.c.remove(); return false; }
      p.c.setAttribute('cx', p.x); p.c.setAttribute('cy', p.y); return true;
    });
  }
  function spawn(pool, init) { const p = pool.find(q => !q.on); if (p) { p.on = true; init(p); } }

  /* ---------- drawing the numbers and colours ---------- */
  function render() {
    const t = clamp((s.water - ROOM) / (WATER_MAX - ROOM), 0, 1);
    el.waterTop.setAttribute('stop-color', mix('#8fe3ff', '#ffd08a', t));
    el.waterBot.setAttribute('stop-color', mix('#34a9e8', '#ff7a2e', t));

    const frac = clamp(s.thermo / 110, 0, 1);
    const h = 8 + frac * 140;
    el.mercury.setAttribute('y', 190 - h); el.mercury.setAttribute('height', h);

    el.plateTop.setAttribute('fill', s.heater ? '#ff7a1a' : '#7b8aa3');
    el.led.setAttribute('fill', s.heater ? '#ff3b3b' : '#5a2020');
    el.knob.setAttribute('transform', s.heater ? 'rotate(90 276 214)' : '');

    el.valWater.textContent = Math.round(s.thermo) + '°C';
    Object.values(spoons).forEach(sp => {
      const f = clamp((sp.temp - ROOM) / 60, 0, 1);
      sp.heatStop.setAttribute('offset', f.toFixed(3));
      const known = sp.inWater || sp.temp > ROOM + 0.5;
      sp.valEl.textContent = known ? Math.round(sp.temp) + '°C' : '—';
      sp.valEl.classList.toggle('dim', !known);
    });
  }

  function loop(ts) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
    update(dt); render();
    raf = requestAnimationFrame(loop);
  }

  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  /** Put everything back to the beginning. */
  function reset() {
    s.heater = false; s.water = ROOM; s.thermo = ROOM; s.metalWarm = false; s.compared = false;
    el.heater.classList.remove('on'); el.heater.setAttribute('aria-pressed', 'false'); el.heaterLabel.textContent = 'HEATER: OFF';
    Object.values(spoons).forEach(sp => { sp.inWater = false; sp.dragging = false; sp.temp = ROOM; sp.cur = { ...sp.d.rest }; sp.tgt = { ...sp.d.rest }; el.gSpoons.appendChild(sp.el); place(sp); });
    s.steam.forEach(p => { p.on = false; p.c.setAttribute('opacity', 0); }); s.bubbles.forEach(p => { p.on = false; p.c.setAttribute('opacity', 0); });
    showHint('heater'); render();
  }

  /** Use a tighter view on phones so the objects stay big enough to touch. */
  function setCompact(compact) {
    vb = (compact ? COMPACT_VB : FULL_VB).slice();
    svg.setAttribute('viewBox', vb.join(' '));
    svg.classList.toggle('compact', compact);
  }

  return { init, start, stop, reset, setCompact, hideHints, showHint };
})();


/* ==========================================================
   StationSims  –  Scene 2: the three heat-transfer stations
   1) CONDUCTION  heat spreads along a rod (1-D diffusion). Particles
                  only vibrate – they never leave their places.
   2) CONVECTION  heated water rises, cooler water sinks (circulation).
   3) RADIATION   waves cross empty space and warm an object.
   One shared animation loop drives all three.
   ========================================================== */
const StationSims = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function mixHex(a, b, t) {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('');
  }
  /** cold blue -> warm orange -> hot red */
  function heatColor(T) {
    const t = clamp((T - 25) / 70, 0, 1);
    return t < .5 ? mixHex('#4fa6ff', '#ffb23f', t * 2) : mixHex('#ffb23f', '#ff3b1f', (t - .5) * 2);
  }
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  let cb = () => {}, raf = 0, last = 0, running = false, clock = 0;
  const sims = {};

  /* ------------------------------------------------------ 1) CONDUCTION */
  function Conduction() {
    const svg = $('svg-cond'), rod = $('rodG'), body = $('rodBody'), parts = $('rodParts');
    const tag = $('rodTag'), note = $('rodNote'), glow = $('plateGlow'), hot = $('plateHot'), ring = $('ringCond');
    const N = 16, SP = 16.4, X0 = 9;
    const MAT = {
      metal: { a: 3.4, fill: 'url(#gRodMetal)' },     // thermal conductor: heat spreads quickly
      wood:  { a: 0.22, fill: 'url(#gRodWood)' }      // thermal insulator: heat spreads very slowly
    };
    const REST = { x: 118, y: 71 }, PLATE = { x: 40, y: 155 };
    const HEATED_COLS = 4;                              // columns that sit on the plate
    let mat = 'metal', T = new Array(N).fill(25);
    let pos = { ...REST }, tgt = { ...REST }, grab = { dx: 0, dy: 0 };
    let onPlate = false, dragging = false, explored = false, tOn = 0, told = false, wasOn = false;
    const dots = [];

    for (let i = 0; i < N; i++) for (let r = 0; r < 2; r++) {
      const c = mk('circle', { r: 4.3, cx: X0 + i * SP, cy: r ? 6.3 : -6.3, stroke: '#0a1a33', 'stroke-width': 1 }, parts);
      dots.push({ c, i, bx: X0 + i * SP, by: r ? 6.3 : -6.3, p1: Math.random() * 6.28, p2: Math.random() * 6.28, f1: 9 + Math.random() * 6, f2: 8 + Math.random() * 6 });
    }

    function place() { rod.setAttribute('transform', `translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)})`); }
    function snap(toPlate) {
      onPlate = toPlate; tgt = toPlate ? { ...PLATE } : { ...REST };
      ring.style.display = 'none';
      if (toPlate && !wasOn) { wasOn = true; cb('cond:plate'); }
    }
    function setMaterial(m) {
      mat = m; body.setAttribute('fill', MAT[m].fill); T.fill(25); tOn = 0; told = false;
      document.querySelectorAll('#st-cond .chip').forEach(b => {
        const on = b.dataset.mat === m; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
      });
      cb('cond:material', { mat: m });
    }

    Interactions.makeDraggable(rod, svg, {
      onStart(p) { dragging = true; onPlate = false; grab = { dx: pos.x - p.x, dy: pos.y - p.y }; ring.style.display = 'none'; },
      onMove(p) { pos.x = clamp(p.x + grab.dx, 6, 134); pos.y = clamp(p.y + grab.dy, 34, 160); },
      onDrop() { dragging = false; snap(pos.y > 108); },
      onTap() { dragging = false; snap(!onPlate); },
      onCancel() { dragging = false; snap(false); }
    });

    function update(dt) {
      if (!dragging) { const f = Math.min(1, 12 * dt); pos.x = lerp(pos.x, tgt.x, f); pos.y = lerp(pos.y, tgt.y, f); }
      // heat conduction along the rod (explicit finite differences, small sub-steps)
      const a = MAT[mat].a, loss = onPlate ? 0.015 : 0.08;
      let left = dt;
      while (left > 1e-6) {
        const h = Math.min(0.04, left); left -= h;
        const nT = T.slice();
        for (let i = 0; i < N; i++) {
          const l = T[i > 0 ? i - 1 : i], r = T[i < N - 1 ? i + 1 : i];
          nT[i] = T[i] + a * h * (l - 2 * T[i] + r) - loss * (T[i] - 25) * h;
        }
        if (onPlate) for (let i = 0; i < HEATED_COLS; i++) nT[i] += (95 - nT[i]) * Math.min(1, 2.5 * h);
        T = nT;
      }
      if (onPlate) tOn += dt; else tOn = 0;
      const far = T[N - 1];
      if (!explored && mat === 'metal' && onPlate && far >= 40) { explored = true; cb('explored', 'cond'); }
      if (!told && onPlate && mat === 'wood' && tOn > 9 && far < 30) { told = true; cb('cond:woodslow'); }
    }

    function render(t) {
      place();
      const maxT = Math.max(...T);
      dots.forEach(d => {
        const Ti = T[d.i], amp = 0.5 + clamp((Ti - 25) / 70, 0, 1) * 3.1;   // hotter = bigger vibration
        d.c.setAttribute('cx', (d.bx + amp * Math.sin(t * d.f1 + d.p1)).toFixed(2));   // vibrate IN PLACE
        d.c.setAttribute('cy', (d.by + amp * Math.cos(t * d.f2 + d.p2)).toFixed(2));
        d.c.setAttribute('fill', heatColor(Ti));
      });
      tag.textContent = 'Far end: ' + Math.round(T[N - 1]) + '°C';
      note.setAttribute('opacity', onPlate && maxT > 40 ? clamp((maxT - 40) / 15, 0, 1).toFixed(2) : 0);
      glow.setAttribute('opacity', (0.45 + 0.15 * Math.sin(t * 3)).toFixed(2));
      hot.setAttribute('fill', t % 1 < .5 ? '#ff6a1a' : '#ff7e33');
    }

    function reset() {
      T.fill(25); pos = { ...REST }; tgt = { ...REST }; onPlate = false; dragging = false; explored = false; told = false; wasOn = false; tOn = 0;
      setMaterial('metal'); ring.style.display = '';
    }
    return { update, render, reset, setMaterial, getMaterial: () => mat, setExplored(v) { explored = v; } };
  }

  /* ------------------------------------------------------ 2) CONVECTION */
  function Convection() {
    const svg = $('svg-conv'), layer = $('cvParticles'), arrows = $('cvArrows'), labels = $('cvLabels');
    const flame = $('flameConv'), core = $('flameCore'), burner = $('burner'), ring = $('ringConv'), temp = $('cvTemp');
    const wTop = $('cvWaterTop'), wBot = $('cvWaterBot');
    const X0 = 130, X1 = 270, Y0 = 48, Y1 = 144, W = X1 - X0, H = Y1 - Y0, CX = 200;
    const N = 70;
    const P = [];
    let on = false, waterT = 25, gs = 0, explored = false;

    for (let i = 0; i < N; i++) {
      const c = mk('circle', { r: 3.6, stroke: 'rgba(5,20,50,.5)', 'stroke-width': .8 }, layer);
      P.push({ c, x: X0 + Math.random() * W, y: Y0 + Math.random() * H, T: 25 });
    }
    flame.style.opacity = 0; core.style.opacity = 0;

    function setHeater(v) {
      on = !!v;
      burner.setAttribute('aria-pressed', String(on));
      burner.setAttribute('aria-label', on ? 'Burner is on. Click to switch off' : 'Burner is off. Click to switch on');
      ring.style.display = 'none';
      cb('conv:on', { on });
    }
    Interactions.onActivate(burner, () => setHeater(!on));

    function update(dt) {
      // water temperature rises while heated, falls when the burner is off
      waterT += on ? (80 - waterT) * 0.15 * dt : (25 - waterT) * 0.04 * dt;
      gs = clamp((waterT - 25) / 35, 0, 1);                   // strength of the circulation
      const V = 34 * gs;                                       // max up-flow speed (px/s)

      P.forEach(p => {
        const hx = (p.x - X0) / W, hh = (Y1 - p.y) / H;       // 0..1 across, 0..1 height
        // two counter-rotating rolls: up in the middle (above the burner), down at the sides
        const up = -Math.cos(2 * Math.PI * hx) * Math.sin(Math.PI * hh) * V;
        const u = (W / (2 * H)) * Math.sin(2 * Math.PI * hx) * Math.cos(Math.PI * hh) * V;
        p.x += (u + (Math.random() - .5) * 14) * dt;           // + random thermal jiggle
        p.y += (-up + (Math.random() - .5) * 14) * dt;
        p.x = clamp(p.x, X0, X1); p.y = clamp(p.y, Y0, Y1);

        // particles near the flame gain thermal energy; others lose it to the cooler surroundings
        if (on && p.y > Y1 - 16 && Math.abs(p.x - CX) < 34) p.T += (95 - p.T) * Math.min(1, 2.2 * dt);
        const top = clamp((hh - .7) / .3, 0, 1), side = clamp((Math.abs(hx - .5) - .35) / .15, 0, 1);
        p.T += (25 - p.T) * (0.01 + 0.09 * top + 0.06 * side) * dt;
      });
      if (!explored && on && gs >= .7) { explored = true; cb('explored', 'conv'); }
    }

    function render(t) {
      P.forEach(p => {
        p.c.setAttribute('cx', p.x.toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1));
        p.c.setAttribute('fill', heatColor(p.T));
      });
      const w = clamp((waterT - 25) / 55, 0, 1);
      wTop.setAttribute('stop-color', mixHex('#8fe3ff', '#ffd9a0', w * .8));
      wBot.setAttribute('stop-color', mixHex('#34a9e8', '#ff9a52', w * .8));
      arrows.setAttribute('opacity', gs.toFixed(2));
      labels.setAttribute('opacity', clamp((gs - .35) / .4, 0, 1).toFixed(2));
      const fl = on ? 1 : 0;
      flame.style.opacity = fl; core.style.opacity = fl;
      if (on) { const s = 1 + 0.1 * Math.sin(t * 20); flame.setAttribute('transform', `translate(200 182) scale(1 ${s.toFixed(3)}) translate(-200 -182)`); }
      temp.textContent = Math.round(waterT) + '°C';
    }
    function reset() {
      on = false; waterT = 25; gs = 0; explored = false;
      P.forEach(p => { p.x = X0 + Math.random() * W; p.y = Y0 + Math.random() * H; p.T = 25; });
      setHeater(false); ring.style.display = '';
    }
    return { update, render, reset, setHeater, isOn: () => on, setExplored(v) { explored = v; } };
  }

  /* ------------------------------------------------------ 3) RADIATION */
  function Radiation() {
    const svg = $('svg-rad'), sun = $('sunG'), glow = $('sunGlow'), rays = $('sunRays'), waves = $('waves'), lbl = $('waveLbl');
    const obj = $('objG'), objGlow = $('objGlow'), merc = $('radMerc'), temp = $('radTemp'), ring = $('ringRad'), starsG = $('stars');
    const SX = 62, SY = 112, OY = 118, XMIN = 232, XMAX = 335;
    let on = false, ox = 290, T = 20, gl = 0, explored = false, dragging = false, grabDx = 0;
    const lines = [], wavesP = [];

    for (let i = 0; i < 28; i++) mk('circle', { cx: (Math.random() * 400).toFixed(0), cy: (Math.random() * 230).toFixed(0), r: (0.6 + Math.random() * 1.2).toFixed(1), fill: '#fff', opacity: (0.3 + Math.random() * .6).toFixed(2) }, starsG);
    for (let i = 0; i < 12; i++) lines.push(mk('line', { x1: SX + 41, y1: SY, x2: SX + 53, y2: SY, transform: `rotate(${i * 30} ${SX} ${SY})` }, rays));
    for (let k = 0; k < 4; k++) wavesP.push(mk('path', { 'stroke-dasharray': '12 9' }, waves));

    function buildWaves() {
      const x1 = SX + 40, x2 = ox - 32;
      wavesP.forEach((p, k) => {
        const y0 = 82 + k * 20, amp = 5; let d = '';
        for (let x = x1; x <= x2; x += 5) d += (x === x1 ? 'M' : 'L') + x + ' ' + (y0 + amp * Math.sin((x - x1) / 7 + k)).toFixed(1) + ' ';
        p.setAttribute('d', d);
      });
    }
    function setSun(v) {
      on = !!v;
      sun.setAttribute('aria-pressed', String(on));
      sun.setAttribute('aria-label', on ? 'The Sun is on. Click to switch off' : 'The Sun is off. Click to switch on');
      ring.style.display = 'none';
      cb('rad:on', { on });
    }
    Interactions.onActivate(sun, () => setSun(!on));

    function place() { obj.setAttribute('transform', `translate(${ox.toFixed(1)} ${OY})`); }
    Interactions.makeDraggable(obj, svg, {
      onStart(p) { dragging = true; grabDx = ox - p.x; ring.style.display = 'none'; },
      onMove(p) { ox = clamp(p.x + grabDx, XMIN, XMAX); buildWaves(); },
      onDrop() { dragging = false; cb('rad:moved'); },
      onTap() { dragging = false; },
      onKey() {}
    });
    obj.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault(); ox = clamp(ox + (e.key === 'ArrowLeft' ? -10 : 10), XMIN, XMAX); buildWaves(); cb('rad:moved');
      }
    });

    function update(dt) {
      gl += ((on ? 1 : 0) - gl) * Math.min(1, 4 * dt);
      const I = lerp(1, .4, (ox - XMIN) / (XMAX - XMIN) * .9 + .1 * 0);           // closer = more energy received
      const target = on ? 20 + 55 * I : 20;
      T += (target - T) * (on ? 0.12 : 0.04) * dt;
      if (!explored && on && T >= 38) { explored = true; cb('explored', 'rad'); }
    }
    function render(t) {
      place();
      glow.setAttribute('opacity', (gl * (0.85 + 0.1 * Math.sin(t * 4))).toFixed(2));
      waves.setAttribute('opacity', gl.toFixed(2)); lbl.setAttribute('opacity', gl.toFixed(2));
      lines.forEach(l => l.setAttribute('opacity', (0.15 + 0.85 * gl).toFixed(2)));
      rays.setAttribute('transform', `rotate(${(t * 12 * gl).toFixed(1)} ${SX} ${SY})`);
      wavesP.forEach(p => p.setAttribute('stroke-dashoffset', (-t * 26).toFixed(1)));
      objGlow.setAttribute('opacity', clamp((T - 20) / 55, 0, 1).toFixed(2) * .8);
      const h = 6 + clamp(T / 100, 0, 1) * 62;
      merc.setAttribute('y', 40 - h); merc.setAttribute('height', h);
      temp.textContent = Math.round(T) + '°C';
    }
    function reset() { on = false; ox = 290; T = 20; gl = 0; explored = false; buildWaves(); setSun(false); ring.style.display = ''; }
    buildWaves();
    return { update, render, reset, setSun, isOn: () => on, setExplored(v) { explored = v; } };
  }

  /* ------------------------------------------------------ shared loop */
  function init(callback) {
    cb = callback || cb;
    sims.cond = Conduction(); sims.conv = Convection(); sims.rad = Radiation();
    Object.values(sims).forEach(s => { s.update(0.001); s.render(0); });
  }
  function loop(ts) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; clock += dt;
    Object.values(sims).forEach(s => { s.update(dt); s.render(clock); });
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  function reset() { Object.values(sims).forEach(s => s.reset()); }
  /** mark stations already completed in an earlier visit (so they are not re-announced) */
  function markExplored(key) { sims[key] && sims[key].setExplored(true); }

  return { init, start, stop, reset, markExplored, sims, helpers: { heatColor, mixHex, mk, clamp, lerp } };
})();


/* ==========================================================
   ConductionLab  –  Scene 3
   Part 1: three spoons (metal / wood / plastic) in boiling water
   Part 2: iron and copper rods with wax pins above a burner
   Both parts use the same 1-D heat-conduction model:
   energy spreads cell to cell along the solid; the solid never moves.
   Metals conduct fast, wood/plastic very slowly – but never instantly.
   ========================================================== */
const ConductionLab = (() => {
  const { heatColor, mixHex, mk, clamp, lerp } = StationSims.helpers;
  const $ = id => document.getElementById(id);
  let cb = () => {}, raf = 0, last = 0, running = false, clock = 0;
  const labs = {};

  /** one explicit finite-difference step for a row of cells */
  function diffuse(T, a, loss, dt) {
    const N = T.length; let left = dt;
    while (left > 1e-6) {
      const h = Math.min(0.04, left); left -= h;
      const nT = T.slice();
      for (let i = 0; i < N; i++) {
        const l = T[i > 0 ? i - 1 : i], r = T[i < N - 1 ? i + 1 : i];
        nT[i] = T[i] + a * h * (l - 2 * T[i] + r) - loss * (T[i] - 25) * h;
      }
      for (let i = 0; i < N; i++) T[i] = nT[i];
    }
  }
  const fmtTime = s => { s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const feel = T => T >= 55 ? ['HOT', '#ff7a5a'] : T >= 38 ? ['WARM', '#ffd23f'] : ['COOL', '#7fdcff'];

  /* ---------------------------------------------- PART 1: SPOONS */
  function SpoonLab() {
    const svg = $('svg-spoons');
    const N = 16, SUB = 6, TIPL = 186;
    const dotY = i => -22 - i * 10.7;
    const DEF = {
      metal:   { id: 'spMetal',   a: 1.8,  slot: { x: 280, y: 330, rot: 0 }, rest: { x: 24, y: 292, rot: 90 }, lab: 'lbMetal',   name: 'Metal' },
      wood:    { id: 'spWood',    a: 0.16, slot: { x: 340, y: 330, rot: 0 }, rest: { x: 24, y: 332, rot: 90 }, lab: 'lbWood',    name: 'Wood' },
      plastic: { id: 'spPlastic', a: 0.12, slot: { x: 400, y: 330, rot: 0 }, rest: { x: 24, y: 372, rot: 90 }, lab: 'lbPlastic', name: 'Plastic' }
    };
    const spoons = {};
    const probeEl = $('probe'), merc = $('slMerc'), ringProbe = $('ringProbe'), ringSp = $('ringSpoons');
    const DOCK = { x: 550, y: 378, rot: 0 };
    let probe = { ...DOCK }, probeTgt = { ...DOCK }, probeDrag = false, probeGrab = { dx: 0, dy: 0 };
    let attached = null, paused = false, speed = 4, elapsed = 0, minuteSent = false, gate = true;
    const read = { metal: false, wood: false, plastic: false };
    const bubbles = [], steam = [];

    Object.keys(DEF).forEach(k => {
      const d = DEF[k], el = $(d.id), g = el.querySelector('.dots');
      const sp = spoons[k] = { k, d, el, T: new Array(N).fill(25), dots: [], cur: { ...d.rest }, tgt: { ...d.rest }, inWater: false, wasIn: false, dragging: false, tIn: 0, grab: { dx: 0, dy: 0 } };
      for (let i = 0; i < N; i++) sp.dots.push({ c: mk('circle', { r: 3.3, cx: 0, cy: dotY(i), stroke: '#0a1a33', 'stroke-width': .8 }, g), by: dotY(i), p1: Math.random() * 6.28, p2: Math.random() * 6.28, f1: 9 + Math.random() * 6, f2: 8 + Math.random() * 6 });
      Interactions.makeDraggable(el, svg, {
        onStart(p) { if (!gate) { cb('gated'); } sp.wasIn = sp.inWater; sp.dragging = gate; sp.inWater = false; sp.grab = { dx: sp.cur.x - p.x, dy: sp.cur.y - p.y }; if (gate) { $('gSpoons3').appendChild(el); sp.tgt.rot = 0; ringSp.style.display = 'none'; } },
        onMove(p) { if (!gate) return; sp.cur.x = clamp(p.x + sp.grab.dx, 10, 630); sp.cur.y = clamp(p.y + sp.grab.dy, 200, 380); sp.tgt.x = sp.cur.x; sp.tgt.y = sp.cur.y; },
        onDrop(p) { if (!gate) { sp.inWater = sp.wasIn; return; } sp.dragging = false; (p.x > 250 && p.x < 430 && p.y > 150 && p.y < 375) ? dip(sp) : lift(sp); },
        onTap() { if (!gate) { sp.inWater = sp.wasIn; return; } sp.dragging = false; sp.wasIn ? lift(sp) : dip(sp); },
        onCancel() { sp.dragging = false; lift(sp); }
      });
    });
    function dip(sp) { sp.inWater = true; sp.dragging = false; sp.tgt = { ...sp.d.slot }; cb('spoon', { name: sp.k, inWater: true }); }
    function lift(sp) { sp.inWater = false; sp.dragging = false; sp.tgt = { ...sp.d.rest }; cb('spoon', { name: sp.k, inWater: false }); }

    const tipOf = sp => { const r = sp.cur.rot * Math.PI / 180; return { x: sp.cur.x + TIPL * Math.sin(r), y: sp.cur.y - TIPL * Math.cos(r) }; };

    Interactions.makeDraggable(probeEl, svg, {
      onStart(p) { probeDrag = true; probeGrab = { dx: probe.x - p.x, dy: probe.y - p.y }; ringProbe.style.display = 'none'; },
      onMove(p) { probe.x = clamp(p.x + probeGrab.dx, 10, 630); probe.y = clamp(p.y + probeGrab.dy, 120, 400); probe.rot = 0; },
      onDrop(p) {
        probeDrag = false;
        let best = null, bd = 48;
        Object.values(spoons).forEach(sp => { const t = tipOf(sp), d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bd) { bd = d; best = sp.k; } });
        attach(best);
      },
      onTap() { probeDrag = false; const order = [null, 'metal', 'wood', 'plastic']; attach(order[(order.indexOf(attached) + 1) % order.length]); },
      onCancel() { probeDrag = false; attach(attached); }
    });
    function attach(k) { attached = k; cb('probe', { name: k }); }

    for (let i = 0; i < 10; i++) { const c = mk('circle', { r: 3, fill: 'none', stroke: '#fff', 'stroke-width': 1.4, opacity: 0, cx: -50, cy: -50 }, $('slBubbles')); bubbles.push({ c, on: false }); }
    for (let i = 0; i < 8; i++) { const c = mk('circle', { r: 5, fill: '#fff', opacity: 0, cx: -50, cy: -50 }, $('slSteam')); steam.push({ c, on: false }); }
    const spawn = (pool, f) => { const p = pool.find(q => !q.on); if (p) { p.on = true; f(p); } };

    function update(dt) {
      const ds = paused ? 0 : dt * speed;
      let anyIn = false;
      Object.values(spoons).forEach(sp => {
        if (!sp.dragging) { const f = Math.min(1, 11 * dt); sp.cur.x = lerp(sp.cur.x, sp.tgt.x, f); sp.cur.y = lerp(sp.cur.y, sp.tgt.y, f); sp.cur.rot = lerp(sp.cur.rot, sp.tgt.rot, f); }
        else sp.cur.rot = lerp(sp.cur.rot, sp.tgt.rot, Math.min(1, 14 * dt));
        if (ds > 0) {
          diffuse(sp.T, sp.d.a, sp.inWater ? 0.02 : 0.08, ds);
          if (sp.inWater) { for (let i = 0; i <= SUB; i++) sp.T[i] += (100 - sp.T[i]) * Math.min(1, 3 * ds); sp.tIn += ds; }
        }
        if (sp.inWater) anyIn = true;
      });
      if (anyIn && ds > 0) elapsed += ds;
      const all = Object.values(spoons);
      if (!minuteSent && elapsed >= 60 && all.every(s => s.inWater)) { minuteSent = true; cb('minute'); }

      // thermometer follows the spoon it is attached to
      if (!probeDrag) {
        if (attached) { const t = tipOf(spoons[attached]); probeTgt = { x: t.x + 20, y: t.y - 2, rot: 18 }; } else probeTgt = { ...DOCK };
        const f = Math.min(1, 12 * dt); probe.x = lerp(probe.x, probeTgt.x, f); probe.y = lerp(probe.y, probeTgt.y, f); probe.rot = lerp(probe.rot, probeTgt.rot, f);
      }
      if (attached) { const sp = spoons[attached]; if (!read[attached] && sp.inWater && sp.tIn >= 30) { read[attached] = true; cb('probeRead', { name: attached }); } }

      // boiling water effects
      if (Math.random() < dt * 9) spawn(bubbles, p => { p.x = 262 + Math.random() * 156; p.y = 360; p.vy = 40 + Math.random() * 40; });
      if (Math.random() < dt * 3) spawn(steam, p => { p.x = 270 + Math.random() * 140; p.y = 228; p.vy = 16 + Math.random() * 12; p.life = 0; });
      bubbles.forEach(p => { if (!p.on) return; p.y -= p.vy * dt; if (p.y < 240) { p.on = false; p.c.setAttribute('opacity', 0); return; } p.c.setAttribute('cx', (p.x + Math.sin(p.y / 9) * 2).toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('opacity', .75); });
      steam.forEach(p => { if (!p.on) return; p.life += dt; p.y -= p.vy * dt; const t = p.life / 2.2; if (t >= 1) { p.on = false; p.c.setAttribute('opacity', 0); return; } p.c.setAttribute('cx', (p.x + Math.sin(p.life * 3) * 6).toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('r', 5 + t * 8); p.c.setAttribute('opacity', (0.28 * (1 - t)).toFixed(2)); });
    }

    function render(t) {
      Object.values(spoons).forEach(sp => {
        sp.el.setAttribute('transform', `translate(${sp.cur.x.toFixed(1)} ${sp.cur.y.toFixed(1)}) rotate(${sp.cur.rot.toFixed(1)})`);
        sp.dots.forEach((d, i) => {
          const Ti = sp.T[i], amp = 0.4 + clamp((Ti - 25) / 75, 0, 1) * 2.8;
          d.c.setAttribute('cx', (amp * Math.sin(t * d.f1 + d.p1)).toFixed(2));            // vibrate IN PLACE
          d.c.setAttribute('cy', (d.by + amp * Math.cos(t * d.f2 + d.p2)).toFixed(2));
          d.c.setAttribute('fill', heatColor(Ti));
        });
        const lab = $(sp.d.lab), tp = tipOf(sp);
        if (sp.inWater || sp.dragging) { lab.setAttribute('x', tp.x.toFixed(1)); lab.setAttribute('y', (tp.y - 12).toFixed(1)); lab.setAttribute('text-anchor', 'middle'); }
        else { lab.setAttribute('x', ((sp.cur.x + tp.x) / 2).toFixed(1)); lab.setAttribute('y', (sp.cur.y - 13).toFixed(1)); lab.setAttribute('text-anchor', 'middle'); }
      });
      probeEl.setAttribute('transform', `translate(${probe.x.toFixed(1)} ${probe.y.toFixed(1)}) rotate(${probe.rot.toFixed(1)})`);
      let T = 25;
      if (attached) T = spoons[attached].T[N - 1];
      const h = 6 + clamp(T / 110, 0, 1) * 92; merc.setAttribute('y', -h); merc.setAttribute('height', h);
      $('slTime').textContent = fmtTime(elapsed);
      $('slSpeed').textContent = (paused ? 'PAUSED' : '×' + speed);
      $('slProbeName').textContent = attached ? DEF[attached].name + ' handle tip' : 'Put it on a handle tip';
      $('slProbeVal').textContent = attached ? Math.round(T) + '°C' : '—';
      const f = attached ? feel(T) : ['', '#9fb6e8'];
      $('slProbeFeel').textContent = attached ? 'FEELS ' + f[0] : ''; $('slProbeFeel').style.fill = f[1];
    }

    function reset() {
      Object.values(spoons).forEach(sp => { sp.T.fill(25); sp.inWater = false; sp.dragging = false; sp.tIn = 0; sp.cur = { ...sp.d.rest }; sp.tgt = { ...sp.d.rest }; });
      attached = null; probe = { ...DOCK }; probeTgt = { ...DOCK }; probeDrag = false;
      elapsed = 0; minuteSent = false; read.metal = read.wood = read.plastic = false;
      ringSp.style.display = ''; ringProbe.style.display = '';
    }
    return {
      update, render, reset,
      setPaused(b) { paused = b; }, setSpeed(n) { speed = n; }, setGate(b) { gate = b; },
      getSpoon: k => spoons[k], isAllIn: () => Object.values(spoons).every(s => s.inWater),
      showProbeHint() { ringProbe.style.display = ''; }, hideHints() { ringProbe.style.display = 'none'; ringSp.style.display = 'none'; }
    };
  }

  /* ---------------------------------------------- PART 2: RODS */
  function RodLab() {
    const svg = $('svg-rods'), body = $('rodsBody'), pinsG = $('pins'), numsG = $('pinNums');
    const burner = $('burner2'), flame = $('flame2'), core = $('flameCore2'), zone = $('burnerZone'), ring = $('ringBurner');
    const N = 20, CW = 11.8, YR = 230, TH = 22, PIN_CELLS = [3, 7, 11, 15], THR = 60, SRC = 150;
    const SIDE = { x: 500, y: 372 }, CENTRE = { x: 320, y: 372 };
    const rods = {
      iron:   { a: 1.2, T: new Array(N).fill(25), dir: -1, x0: 316, base: '#7c8797', cells: [] },
      copper: { a: 3.6, T: new Array(N).fill(25), dir: 1,  x0: 324, base: '#c97b3a', cells: [] }
    };
    const pins = [];
    let bpos = { ...SIDE }, btgt = { ...SIDE }, bdrag = false, bgrab = 0, placed = false, lit = false;
    let paused = false, speed = 4, time = 0, allSent = false;

    Object.keys(rods).forEach(name => {
      const r = rods[name];
      for (let i = 0; i < N; i++) {
        const x = r.dir < 0 ? r.x0 - (i + 1) * CW : r.x0 + i * CW;
        r.cells.push(mk('rect', { x: x - .2, y: YR - TH / 2, width: CW + .4, height: TH, fill: r.base }, body));
      }
      const xa = r.dir < 0 ? r.x0 - N * CW : r.x0;
      mk('rect', { x: xa, y: YR - TH / 2, width: N * CW, height: TH, rx: 5, fill: 'none', stroke: '#26334a', 'stroke-width': 2.2 }, body);
      PIN_CELLS.forEach((cell, idx) => {
        const x = r.dir < 0 ? r.x0 - (cell + .5) * CW : r.x0 + (cell + .5) * CW;
        const g = mk('g', {}, pinsG), wax = mk('ellipse', { cx: x, cy: YR + TH / 2 + 2, rx: 6, ry: 4.2, fill: '#fff3c4', stroke: '#d9c27a', 'stroke-width': 1 }, g);
        const pg = mk('g', {}, g);
        mk('line', { x1: x, y1: YR + TH / 2 + 3, x2: x, y2: YR + 40, stroke: '#dfe6f2', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, pg);
        mk('circle', { cx: x, cy: YR + 41, r: 3.4, fill: '#9fb0c9', stroke: '#566377', 'stroke-width': 1 }, pg);
        const nb = mk('g', {}, numsG); mk('circle', { cx: x, cy: YR - 22, r: 9, fill: '#0a1a33', stroke: '#fff', 'stroke-width': 1.5 }, nb);
        mk('text', { x, y: YR - 18, 'text-anchor': 'middle', class: 'pin-num' }, nb).textContent = idx + 1;
        pins.push({ rod: name, idx, cell, x, pg, wax, state: 0, dy: 0, vy: 0, rot: 0, t: null });
      });
    });

    function placeBurner() { burner.setAttribute('transform', `translate(${bpos.x.toFixed(1)} ${bpos.y})`); }
    function setPlaced(v) {
      if (v === placed) return; placed = v;
      zone.style.display = v ? 'none' : ''; ring.style.display = 'none';
      burner.setAttribute('aria-label', v ? 'Burner under the rods. Press Enter to move it away' : 'Burner. Drag it under the ends of the rods, or press Enter to move it');
      if (!v && lit) setLit(false);
      cb(v ? 'burner:placed' : 'burner:removed');
    }
    function setLit(v) {
      if (v && !placed) { cb('burner:misplaced'); return false; }
      if (v === lit) return lit;
      lit = v; burner.setAttribute('aria-pressed', String(v)); cb(v ? 'burner:lit' : 'burner:off', { on: v }); return lit;
    }
    Interactions.makeDraggable(burner, svg, {
      onStart(p) { bdrag = true; bgrab = bpos.x - p.x; ring.style.display = 'none'; },
      onMove(p) { bpos.x = clamp(p.x + bgrab, 100, 540); },
      onDrop() { bdrag = false; const near = Math.abs(bpos.x - CENTRE.x) < 46; btgt = near ? { ...CENTRE } : { ...SIDE }; setPlaced(near); },
      onTap() { bdrag = false; const to = !placed; btgt = to ? { ...CENTRE } : { ...SIDE }; setPlaced(to); },
      onCancel() { bdrag = false; btgt = placed ? { ...CENTRE } : { ...SIDE }; }
    });

    function update(dt) {
      if (!bdrag) { const f = Math.min(1, 12 * dt); bpos.x = lerp(bpos.x, btgt.x, f); }
      const ds = paused ? 0 : dt * speed;
      if (ds > 0) {
        Object.values(rods).forEach(r => {
          diffuse(r.T, r.a, 0.01, ds);
          if (lit && placed) for (let i = 0; i < 2; i++) r.T[i] += (SRC - r.T[i]) * Math.min(1, 3 * ds);   // flame heats the ends
        });
        if (lit && placed) time += ds;
        pins.forEach(p => {
          if (p.state === 0 && rods[p.rod].T[p.cell] >= THR) { p.state = 1; p.t = time; cb('pin', { rod: p.rod, idx: p.idx, t: time }); }
        });
        if (!allSent && pins.every(p => p.state >= 1)) { allSent = true; cb('allpins'); }
      }
      pins.forEach(p => {
        if (p.state === 1) {                                   // melted wax: the pin falls
          p.vy += 700 * dt; p.dy += p.vy * dt; p.rot += 160 * dt;
          if (p.dy >= 120) { p.dy = 120; p.state = 2; }
        }
      });
    }

    function render(t) {
      placeBurner();
      Object.values(rods).forEach(r => r.cells.forEach((c, i) => {
        const T = r.T[i]; c.setAttribute('fill', mixHex(r.base, heatColor(T), clamp((T - 25) / 55, 0, .88)));
      }));
      pins.forEach(p => {
        p.pg.setAttribute('transform', `translate(${p.x} ${YR + 41 + p.dy}) rotate(${p.rot.toFixed(0)}) translate(${-p.x} ${-(YR + 41)})`);
        p.wax.setAttribute('opacity', p.state ? 0.25 : 1);
        p.wax.setAttribute('ry', p.state ? 2 : 4.2);
      });
      const on = lit && placed;
      flame.style.opacity = on ? 1 : 0; core.style.opacity = on ? 1 : 0;
      if (on) { const s = 1.25 + 0.1 * Math.sin(t * 22); flame.setAttribute('transform', `translate(0 -76) scale(1 ${s.toFixed(3)}) translate(0 76)`); core.setAttribute('transform', `translate(0 -76) scale(1 ${s.toFixed(3)}) translate(0 76)`); }
      $('rlTime').textContent = fmtTime(time);
      $('rlSpeed').textContent = paused ? 'PAUSED' : '×' + speed;
    }

    function reset() {
      Object.values(rods).forEach(r => r.T.fill(25));
      pins.forEach(p => { p.state = 0; p.dy = 0; p.vy = 0; p.rot = 0; p.t = null; });
      bpos = { ...SIDE }; btgt = { ...SIDE }; bdrag = false; placed = false; lit = false; time = 0; allSent = false;
      burner.setAttribute('aria-pressed', 'false'); zone.style.display = ''; ring.style.display = '';
    }
    return {
      update, render, reset,
      setPaused(b) { paused = b; }, setSpeed(n) { speed = n; },
      setLit, isLit: () => lit, isPlaced: () => placed
    };
  }

  /* ---------------------------------------------- shared loop */
  function init(callback) {
    cb = callback || cb;
    labs.spoons = SpoonLab(); labs.rods = RodLab();
    Object.values(labs).forEach(l => { l.update(0.001); l.render(0); });
  }
  function loop(ts) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; clock += dt;
    Object.values(labs).forEach(l => { l.update(dt); l.render(clock); });
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  return { init, start, stop, labs };
})();


/* ==========================================================
   ConvectionLab  –  Scene 4
   Part 1: heated beaker of water (+ dye crystal)  |  Part 2: sea breeze
   Particles carry a temperature and are carried by a convection flow field
   (warm fluid rises where it is heated, cool fluid sinks where it cools).
   ========================================================== */
const ConvectionLab = (() => {
  const { heatColor, mixHex, mk, clamp, lerp } = StationSims.helpers;
  const $ = id => document.getElementById(id);
  const NS_LABS = {};
  let cb = () => {}, raf = 0, last = 0, running = false, clock = 0;

  /* ---------------------------------------------- Part 1: water */
  function WaterLab() {
    const svg = $('svg-conv2'), layer = $('cv2Parts'), dyeL = $('cv2Dye'), arrows = $('cv2Arrows'), labels = $('cv2Labels');
    const flame = $('flame4'), core = $('flameCore4'), burner = $('burner4'), ring = $('ringBurner4');
    const crystal = $('crystal'), ringC = $('ringCrystal'), tempT = $('cv2Temp'), status = $('cv2Status');
    const tip = $('cv2Tip'), tipA = $('cv2TipA'), tipB = $('cv2TipB');
    const top = $('cv2Top'), bot = $('cv2Bot');
    const X0 = 204, X1 = 436, Y0 = 92, Y1 = 310, W = X1 - X0, H = Y1 - Y0, CX = 320;
    const REST = { x: 96, y: 372 };
    const N = 120;
    const P = [], D = [];
    let on = false, paused = false, waterT = 25, gs = 0, warmSent = false, circSent = false;
    let cr = { state: 'rest', x: REST.x, y: REST.y, emit: 0 };
    let inspected = new Set(), selected = null;

    for (let i = 0; i < N; i++) {
      const c = mk('circle', { r: 4.2, stroke: 'rgba(5,20,50,.55)', 'stroke-width': .9 }, layer);
      c.dataset.i = i; c.style.pointerEvents = 'none';
      P.push({ c, x: X0 + Math.random() * W, y: Y0 + Math.random() * H, T: 25, vy: 0 });
    }
    for (let i = 0; i < 50; i++) {
      const c = mk('circle', { r: 3.4, fill: '#b236ff', opacity: 0 }, dyeL);
      D.push({ c, x: 0, y: 0, a: 0, on: false });
    }

    function setHeater(v) {
      on = !!v;
      burner.setAttribute('aria-pressed', String(on));
      burner.setAttribute('aria-label', on ? 'Burner is on. Click to switch off' : 'Burner is off. Click to switch on');
      ring.style.display = 'none';
      cb('heater', { on });
    }
    Interactions.onActivate(burner, () => setHeater(!on));

    /* ---- crystal drag ---- */
    function place(x, y) { crystal.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); }
    function inBeaker(p) { return p.x > 196 && p.x < 444 && p.y > 40 && p.y < 322; }
    function drop(x) {
      cr = { state: 'sink', x: clamp(x, X0 + 14, X1 - 14), y: Math.max(Y0 + 6, 60), emit: 0 };
      ringC.style.display = 'none';
      cb('crystal', {});
    }
    Interactions.makeDraggable(crystal, svg, {
      onStart() { if (cr.state !== 'rest') return; },
      onMove(p) { if (cr.state === 'rest') place(p.x, p.y); },
      onDrop(p) { if (cr.state !== 'rest') return; inBeaker(p) ? drop(p.x) : (cr.x = REST.x, cr.y = REST.y, place(REST.x, REST.y)); },
      onTap() { if (cr.state === 'rest') cb('crystalHint', {}); },
      onKey() { if (cr.state === 'rest') drop(CX - 40); }
    });
    place(REST.x, REST.y);

    /* ---- inspect particles when paused ---- */
    layer.addEventListener('click', e => {
      if (!paused) { cb('inspectNeedsPause', {}); return; }
      const c = e.target.closest('circle'); if (!c) return;
      select(+c.dataset.i);
    });
    function select(i) {
      selected = i; const p = P[i]; inspected.add(i);
      const dir = p.vy < -2 ? 'Rising ↑' : p.vy > 2 ? 'Sinking ↓' : 'Moving sideways →';
      const feel = p.T >= 55 ? 'hot' : p.T >= 35 ? 'warm' : 'cool';
      tipA.textContent = dir; tipB.textContent = `Temperature: ${Math.round(p.T)}°C (${feel})`;
      const tx = clamp(p.x + 10, 4, 486), ty = clamp(p.y - 56, 4, 360);
      tip.setAttribute('transform', `translate(${tx.toFixed(0)} ${ty.toFixed(0)})`); tip.style.display = '';
      cb('inspect', { n: inspected.size });
    }
    function setPaused(b) {
      paused = b; layer.querySelectorAll('circle').forEach(c => { c.style.pointerEvents = b ? 'auto' : 'none'; c.style.cursor = b ? 'pointer' : ''; });
      if (!b) { tip.style.display = 'none'; selected = null; }
    }

    function velocity(x, y, V) {
      const hx = (x - X0) / W, hh = (Y1 - y) / H;
      return {
        up: -Math.cos(2 * Math.PI * hx) * Math.sin(Math.PI * hh) * V,
        u: (W / (2 * H)) * Math.sin(2 * Math.PI * hx) * Math.cos(Math.PI * hh) * V,
        hx, hh
      };
    }

    function update(dt) {
      if (paused) return;
      waterT += on ? (80 - waterT) * 0.06 * dt : (25 - waterT) * 0.02 * dt;
      gs = clamp((waterT - 25) / 25, 0, 1);
      const V = 46 * gs;
      P.forEach(p => {
        const v = velocity(p.x, p.y, V);
        p.vy = -v.up;
        p.x += (v.u + (Math.random() - .5) * 16) * dt;
        p.y += (-v.up + (Math.random() - .5) * 16) * dt;
        p.x = clamp(p.x, X0, X1); p.y = clamp(p.y, Y0, Y1);
        if (on && p.y > Y1 - 22 && Math.abs(p.x - CX) < 48) p.T += (95 - p.T) * Math.min(1, 1.6 * dt);
        const t = clamp((v.hh - .7) / .3, 0, 1), s = clamp((Math.abs(v.hx - .5) - .35) / .15, 0, 1);
        p.T += (25 - p.T) * (0.01 + 0.09 * t + 0.06 * s) * dt;
      });
      // crystal + dye
      if (cr.state === 'sink') {
        cr.y += 70 * dt;
        if (cr.y >= Y1 - 6) { cr.y = Y1 - 6; cr.state = 'dissolve'; cr.emit = 7; }
        place(cr.x, cr.y);
      }
      if (cr.state === 'dissolve') {
        cr.emit -= dt;
        const p = D.find(q => !q.on);
        if (p && Math.random() < 14 * dt) { p.on = true; p.x = cr.x + (Math.random() - .5) * 8; p.y = cr.y - Math.random() * 5; p.a = 0.85; }
        if (cr.emit <= 0) { cr.state = 'gone'; crystal.style.display = 'none'; }
      }
      D.forEach(p => {
        if (!p.on) return;
        const v = velocity(p.x, p.y, V);
        p.x += (v.u + (Math.random() - .5) * 10) * dt; p.y += (-v.up + (Math.random() - .5) * 10) * dt;
        p.x = clamp(p.x, X0, X1); p.y = clamp(p.y, Y0, Y1);
        p.a -= 0.012 * dt; if (p.a <= 0.05) { p.on = false; p.a = 0; }
      });
      if (!warmSent && on && waterT >= 40) { warmSent = true; cb('warm', {}); }
      if (!circSent && on && gs >= .8) { circSent = true; cb('circ', {}); }
    }

    function render(t) {
      P.forEach(p => { p.c.setAttribute('cx', p.x.toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('fill', heatColor(p.T)); });
      D.forEach(p => { p.c.setAttribute('cx', p.x.toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1)); p.c.setAttribute('opacity', p.on ? p.a.toFixed(2) : 0); });
      const w = clamp((waterT - 25) / 55, 0, 1);
      top.setAttribute('stop-color', mixHex('#8fe3ff', '#ffd9a0', w * .6));
      bot.setAttribute('stop-color', mixHex('#34a9e8', '#ff9a52', w * .6));
      arrows.setAttribute('opacity', gs.toFixed(2));
      labels.setAttribute('opacity', clamp((gs - .4) / .4, 0, 1).toFixed(2));
      const fl = on ? 1 : 0; flame.style.opacity = fl; core.style.opacity = fl;
      if (on) flame.setAttribute('transform', `translate(320 364) scale(1 ${(1 + .1 * Math.sin(t * 20)).toFixed(3)}) translate(-320 -364)`);
      tempT.textContent = Math.round(waterT) + '°C';
      status.textContent = paused ? 'PAUSED – TAP A DOT' : on ? 'HEATER ON' : 'HEATER OFF';
      if (selected !== null && paused) { /* tooltip stays where it was */ }
    }
    function reset() {
      on = false; waterT = 25; gs = 0; warmSent = circSent = false; selected = null; inspected = new Set();
      P.forEach(p => { p.x = X0 + Math.random() * W; p.y = Y0 + Math.random() * H; p.T = 25; p.vy = 0; });
      D.forEach(p => { p.on = false; p.a = 0; });
      cr = { state: 'rest', x: REST.x, y: REST.y, emit: 0 }; crystal.style.display = ''; place(REST.x, REST.y);
      setPaused(false); setHeater(false); ring.style.display = ''; ringC.style.display = 'none';
    }
    return {
      update, render, reset, setHeater, setPaused,
      isOn: () => on, isPaused: () => paused, getT: () => waterT, getGs: () => gs,
      showCrystalHint() { ringC.style.display = ''; }, hideHints() { ring.style.display = 'none'; ringC.style.display = 'none'; },
      showBurnerHint() { ring.style.display = ''; }
    };
  }

  /* ---------------------------------------------- Part 2: sea breeze */
  function BreezeLab() {
    const layer = $('breezeAir'), arrows = $('breezeArrows'), labels = $('breezeLabels');
    const sun = $('sunB'), glow = $('sunGlowB'), rays = $('sunBRays'), ring = $('ringSunB');
    const seaTxt = $('seaT'), landTxt = $('landT');
    const X0 = 40, X1 = 600, Y0 = 70, Y1 = 282, W = X1 - X0, H = Y1 - Y0, SHORE = 320;
    const N = 110, P = [];
    let on = false, paused = false, speed = 4, landT = 25, seaT = 25, gs = 0, diffSent = false, breezeSent = false;

    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      mk('line', { x1: 560 + Math.cos(a) * 32, y1: 52 + Math.sin(a) * 32, x2: 560 + Math.cos(a) * 42, y2: 52 + Math.sin(a) * 42 }, rays);
    }
    for (let i = 0; i < N; i++) {
      const c = mk('circle', { r: 3.4, stroke: 'rgba(5,20,50,.4)', 'stroke-width': .7 }, layer);
      P.push({ c, x: X0 + Math.random() * W, y: Y0 + Math.random() * H, T: 26 });
    }
    function setSun(v) {
      on = !!v;
      sun.setAttribute('aria-pressed', String(on));
      sun.setAttribute('aria-label', on ? 'The Sun is on. Click to switch off' : 'The Sun is off. Click to switch on');
      ring.style.display = 'none'; cb('sun', { on });
    }
    Interactions.onActivate(sun, () => setSun(!on));

    function update(dt) {
      if (paused) return;
      const k = dt * speed;
      if (on) { landT += (46 - landT) * 0.035 * k; seaT += (30 - seaT) * 0.006 * k; }
      else { landT += (25 - landT) * 0.03 * k; seaT += (25 - seaT) * 0.03 * k; }
      gs = clamp((landT - seaT - 2) / 12, 0, 1);
      const V = 24 * gs;
      P.forEach(p => {
        const hx = (p.x - X0) / W, hh = (Y1 - p.y) / H;
        const up = -Math.cos(Math.PI * hx) * Math.sin(Math.PI * hh) * V;
        const u = V * (W / H) * 0.55 * Math.sin(Math.PI * hx) * Math.cos(Math.PI * hh);
        p.x += (u + (Math.random() - .5) * 12) * dt; p.y += (-up + (Math.random() - .5) * 12) * dt;
        if (p.x < X0) p.x = X1 - 2; if (p.x > X1) p.x = X0 + 2;     // wrap sideways
        p.y = clamp(p.y, Y0, Y1);
        const low = hh < .25 ? 1 : 0, ground = p.x > SHORE ? landT : seaT;
        const target = low ? ground : (hh > .75 ? 26 : 26 + (ground - 26) * .25);
        p.T += (target - p.T) * (low ? .8 : .12) * dt;
      });
      if (!diffSent && on && landT - seaT >= 8) { diffSent = true; cb('diff', {}); }
      if (!breezeSent && on && gs >= .8) { breezeSent = true; cb('breeze', {}); }
    }
    function render(t) {
      P.forEach(p => {
        p.c.setAttribute('cx', p.x.toFixed(1)); p.c.setAttribute('cy', p.y.toFixed(1));
        p.c.setAttribute('fill', heatColor(25 + (p.T - 25) * 2.6));
      });
      arrows.setAttribute('opacity', gs.toFixed(2));
      labels.setAttribute('opacity', clamp((gs - .35) / .4, 0, 1).toFixed(2));
      glow.setAttribute('opacity', on ? (0.8 + .2 * Math.sin(t * 3)).toFixed(2) : 0);
      rays.setAttribute('opacity', on ? 1 : .35);
      seaTxt.textContent = Math.round(seaT) + '°C'; landTxt.textContent = Math.round(landT) + '°C';
    }
    function reset() {
      on = false; landT = seaT = 25; gs = 0; diffSent = breezeSent = false;
      P.forEach(p => { p.x = X0 + Math.random() * W; p.y = Y0 + Math.random() * H; p.T = 26; });
      paused = false; setSun(false); ring.style.display = '';
    }
    return {
      update, render, reset, setSun, setPaused(b) { paused = b; }, setSpeed(n) { speed = n; },
      isOn: () => on, getLand: () => landT, getSea: () => seaT, getGs: () => gs, hideHints() { ring.style.display = 'none'; }
    };
  }

  function init(callback) {
    cb = callback || cb;
    NS_LABS.water = WaterLab(); NS_LABS.breeze = BreezeLab();
    Object.values(NS_LABS).forEach(l => { l.update(0.001); l.render(0); });
  }
  function loop(ts) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; clock += dt;
    Object.values(NS_LABS).forEach(l => { l.update(dt); l.render(clock); });
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  return { init, start, stop, labs: NS_LABS };
})();


/* ==========================================================
   RadiationLab  –  Scene 5
   Part 1: Sun -> (empty space) -> Earth + movable object  |  Part 2: black vs shiny can
   ========================================================== */
const RadiationLab = (() => {
  const { heatColor, mk, clamp } = StationSims.helpers;
  const $ = id => document.getElementById(id);
  const labs = {};
  let cb = () => {}, raf = 0, last = 0, running = false, clock = 0;

  /** Wavy polyline from (x1,y1) to (x2,y2): energy travelling as a wave. */
  function wavePath(x1, y1, x2, y2, amp, wl) {
    const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(6, Math.round(L / 6));
    const ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
    let d = '';
    for (let i = 0; i <= n; i++) {
      const s = i / n * L, o = Math.sin(s / wl * Math.PI * 2) * amp;
      d += (i ? 'L' : 'M') + (x1 + ux * s + nx * o).toFixed(1) + ' ' + (y1 + uy * s + ny * o).toFixed(1);
    }
    return d;
  }

  /* ---------------------------------------------- Part 1 */
  function SunLab() {
    const svg = $('svg-sun');
    const sun = $('sun5'), glow = $('sunGlow5'), earthGlow = $('earthGlow5'), ringSun = $('ringSun5'), ringObj = $('ringObj5');
    const raysA = $('raysA'), raysB = $('raysB'), obj = $('obj5'), body = $('objBody5'), objT = $('objT5');
    const energy = $('energy5'), powT = $('power5t'), air = $('air5'), space = $('space5'), space2 = $('space5b');
    const RX0 = 190, RX1 = 500, RY = 362;
    let on = false, paused = false, power = 2, airOn = false, x = 250, T = 25, near = false, far = false, wasOn = false, offSeen = false;
    const A = [];
    const sr = $('sun5Rays');
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; mk('line', { x1: 70 + Math.cos(a) * 44, y1: 170 + Math.sin(a) * 44, x2: 70 + Math.cos(a) * 54, y2: 170 + Math.sin(a) * 54 }, sr); }
    const stars = $('stars5');
    for (let i = 0; i < 70; i++) mk('circle', { cx: (Math.random() * 640).toFixed(0), cy: (Math.random() * 420).toFixed(0), r: (Math.random() * 1.4 + .4).toFixed(1), fill: '#fff', opacity: (Math.random() * .6 + .2).toFixed(2) }, stars);
    [-48, -24, 0, 24, 48].forEach(dy => mk('path', { d: wavePath(112, 170 + dy * .6, 538, 170 + dy * .6, 6, 26), 'stroke-dasharray': '12 9' }, raysA));
    for (let i = 0; i < 3; i++) mk('path', { 'stroke-dasharray': '12 9' }, raysB);
    const dots = [];
    for (let i = 0; i < 60; i++) dots.push({ c: mk('circle', { r: 2.2, fill: '#7fdcff', opacity: 0 }, air), x: 130 + Math.random() * 400, y: 70 + Math.random() * 230 });

    const factor = () => (power / 3) * clamp(1.25 - (x - 70) / 420, .35, 1);
    function buildB() {
      [...raysB.children].forEach((p, i) => { const dy = (i - 1) * 14; p.setAttribute('d', wavePath(104, 190 + i * 6, x + (i - 1) * 16, RY - 66, 5, 22)); });
    }
    function setSun(v) {
      if (!v && on) offSeen = true;
      on = !!v; sun.setAttribute('aria-pressed', String(on));
      sun.setAttribute('aria-label', on ? 'The Sun is on. Click to switch off' : 'The Sun is off. Click to switch on');
      ringSun.style.display = 'none'; cb('sun', { on, again: on && offSeen });
    }
    Interactions.onActivate(sun, () => setSun(!on));
    function setX(nx) {
      x = clamp(nx, RX0, RX1); obj.setAttribute('transform', `translate(${x.toFixed(1)} ${RY})`);
      obj.setAttribute('aria-valuenow', String(Math.round((x - RX0) / (RX1 - RX0) * 100))); buildB();
      ringObj.setAttribute('transform', `translate(${x.toFixed(1)} ${RY - 30})`);
    }
    Interactions.makeDraggable(obj, svg, {
      onMove(p) { setX(p.x); },
      onDrop() { check(); },
      onTap() { cb('objTap', {}); }
    });
    obj.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setX(x + (e.key === 'ArrowLeft' ? -20 : 20)); check(); }
    });
    function check() {
      if (!on) { cb('objNeedsSun', {}); return; }
      if (x <= 270 && !near) { near = true; cb('near', { T }); }
      if (x >= 420 && !far) { far = true; cb('far', { T }); }
    }
    function setAir(v) { airOn = !!v; cb('air', { on: airOn, sunOn: on }); }

    function update(dt) {
      if (paused) return;
      const target = on ? 20 + 55 * factor() : 25;
      T += (target - T) * (on ? 0.1 : 0.04) * dt * 2;
      dots.forEach(d => { d.x += (Math.random() - .5) * 60 * dt; d.y += (Math.random() - .5) * 60 * dt; d.x = clamp(d.x, 125, 535); d.y = clamp(d.y, 66, 300); });
    }
    function render(t) {
      const f = factor();
      raysA.setAttribute('opacity', on ? (.35 + .65 * power / 3).toFixed(2) : 0);
      raysB.setAttribute('opacity', on ? (.3 + .7 * f).toFixed(2) : 0);
      const off = -(t * 45) % 21;
      raysA.querySelectorAll('path').forEach(p => p.setAttribute('stroke-dashoffset', (-off).toFixed(1)));
      raysB.querySelectorAll('path').forEach(p => p.setAttribute('stroke-dashoffset', (-off).toFixed(1)));
      glow.setAttribute('opacity', on ? (.5 + .12 * power + .06 * Math.sin(t * 3)).toFixed(2) : 0);
      earthGlow.setAttribute('opacity', on ? (.15 + .2 * power).toFixed(2) : 0);
      sun.querySelector('#sun5Rays').setAttribute('opacity', on ? 1 : .35);
      body.setAttribute('fill', heatColor(T * 1.0));
      objT.textContent = Math.round(T) + '°C';
      energy.setAttribute('width', on ? (152 * f).toFixed(1) : 0);
      powT.textContent = on ? `SUN: ON • ${['LOW', 'MEDIUM', 'HIGH'][power - 1]}` : 'SUN: OFF';
      dots.forEach(d => { d.c.setAttribute('cx', d.x.toFixed(1)); d.c.setAttribute('cy', d.y.toFixed(1)); d.c.setAttribute('opacity', airOn ? .75 : 0); });
      space.textContent = airOn ? 'AIR ADDED' : 'EMPTY SPACE: NO AIR';
      space2.textContent = airOn ? 'the energy received is the same with or without air' : 'there is nothing here for the heat to travel through';
    }
    function reset() {
      on = false; T = 25; near = far = false; offSeen = false; airOn = false; paused = false; power = 2;
      setX(250); setSun(false); ringSun.style.display = ''; ringObj.style.display = 'none';
    }
    setX(x);
    return {
      update, render, reset, setSun, setAir, setPower(n) { power = n; }, setPaused(b) { paused = b; },
      isOn: () => on, isAir: () => airOn, getT: () => T, getX: () => x,
      showObjHint(v) { ringObj.style.display = v ? '' : 'none'; }, hideHints() { ringSun.style.display = 'none'; ringObj.style.display = 'none'; }
    };
  }

  /* ---------------------------------------------- Part 2 */
  function DarkLab() {
    const lamp = $('lamp5'), glow = $('lampGlow5'), bulb = $('bulb5'), ring = $('ringLamp5'), raysD = $('raysD'), refl = $('refl');
    const cb1 = $('canBlack'), cs1 = $('canShiny'), tB = $('tBlack'), tS = $('tShiny'), camLbl = $('camLabel');
    const nameB = $('blackName'), nameS = $('shinyName');
    let on = false, cam = false, paused = false, speed = 1, TB = 25, TS = 25, sent = false;
    mk('path', { d: wavePath(300, 96, 215, 214, 5, 20), 'stroke-dasharray': '10 8' }, raysD);
    mk('path', { d: wavePath(340, 96, 430, 214, 5, 20), 'stroke-dasharray': '10 8' }, raysD);
    mk('path', { d: wavePath(320, 98, 205, 214, 5, 20), 'stroke-dasharray': '10 8' }, raysD);
    mk('path', { d: wavePath(320, 98, 445, 214, 5, 20), 'stroke-dasharray': '10 8' }, raysD);

    function setLamp(v) {
      on = !!v; lamp.setAttribute('aria-pressed', String(on));
      lamp.setAttribute('aria-label', on ? 'Heat lamp is on. Click to switch off' : 'Heat lamp is off. Click to switch on');
      ring.style.display = 'none'; cb('lamp', { on });
    }
    Interactions.onActivate(lamp, () => setLamp(!on));
    function setCam(v) { cam = !!v; cb('cam', { on: cam }); }

    function update(dt) {
      if (paused) return;
      const k = dt * speed;
      TB += ((on ? 20 + 45 * .9 : 25) - TB) * (on ? .1 : .04) * k;
      TS += ((on ? 20 + 45 * .25 : 25) - TS) * (on ? .1 : .04) * k;
      if (!sent && on && TB >= 45 && TB - TS >= 10) { sent = true; cb('compare', { TB, TS }); }
    }
    function render(t) {
      raysD.setAttribute('opacity', on ? 1 : 0);
      refl.setAttribute('opacity', on ? .9 : 0);
      const off = (t * 40) % 18; raysD.querySelectorAll('path').forEach(p => p.setAttribute('stroke-dashoffset', (-off).toFixed(1)));
      glow.setAttribute('opacity', on ? .85 : 0); bulb.setAttribute('fill', on ? '#ffd9a0' : '#7a5a4a');
      if (cam) { cb1.setAttribute('fill', heatColor(TB)); cs1.setAttribute('fill', heatColor(TS)); nameB.style.fill = nameS.style.fill = '#fff'; }
      else { cb1.setAttribute('fill', 'url(#gBlack)'); cs1.setAttribute('fill', 'url(#gSilver)'); nameB.style.fill = '#fff'; nameS.style.fill = '#1b2740'; }
      camLbl.setAttribute('opacity', cam ? 1 : 0);
      tB.textContent = Math.round(TB) + '°C'; tS.textContent = Math.round(TS) + '°C';
    }
    function reset() { on = false; cam = false; TB = TS = 25; sent = false; paused = false; setLamp(false); ring.style.display = ''; cb('cam', { on: false }); }
    return { update, render, reset, setLamp, setCam, setPaused(b) { paused = b; }, setSpeed(n) { speed = n; }, isOn: () => on, isCam: () => cam, getT: () => [TB, TS] };
  }

  function init(callback) {
    cb = callback || cb;
    labs.sun = SunLab(); labs.dark = DarkLab();
    Object.values(labs).forEach(l => { l.update(0.001); l.render(0); });
  }
  function loop(ts) {
    if (!running) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; clock += dt;
    Object.values(labs).forEach(l => { l.update(dt); l.render(clock); });
    raf = requestAnimationFrame(loop);
  }
  function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(loop); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  return { init, start, stop, labs };
})();
