/* ==========================================================
   game.js  –  Core game: scenes, navigation, progress, Scene 1
   Adding a new scene later = Game.register(id, { el, enter(), leave() })
   ========================================================== */
const Game = (() => {
  const $ = id => document.getElementById(id);
  const STORE = 'hta.progress.v1';
  const SCENES = [
    { id: 1, short: 'Welcome',    title: 'Welcome to the Science Lab' },
    { id: 2, short: 'Discover',   title: 'Discover the Three Methods' },
    { id: 3, short: 'Conduction', title: 'Conduction Lab' },
    { id: 4, short: 'Convection', title: 'Convection Lab' },
    { id: 5, short: 'Radiation',  title: 'Radiation Lab' },
    { id: 6, short: 'Challenge',  title: 'The Final Science Challenge' }
  ];
  const reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- progress (saved on this device only) ---------- */
  let progress = { unlocked: 1, completed: [], badges: {}, s2: {} };
  try {
    const p = JSON.parse(localStorage.getItem(STORE));
    if (p && typeof p === 'object') progress = Object.assign(progress, p);
  } catch (e) {}
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(progress)); } catch (e) {} };

  const registry = {};
  let current = 0, busy = false;

  function register(id, scene) { registry[id] = scene; }

  /* ---------- small UI helpers ---------- */
  function icon(name) { return `<svg class="ico" aria-hidden="true"><use href="#i-${name}"/></svg>`; }

  let toastTimer;
  function toast(msg, ico) {
    const t = $('toast');
    t.innerHTML = (ico ? icon(ico) : '') + `<span>${msg}</span>`;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  let typeTimer;
  /** Type text into an element one letter at a time (instant if reduced motion). */
  function typeText(node, text, speed = 16) {
    clearInterval(typeTimer);
    const en = text; node.dataset.en = en;
    if (reduceMotion) { node.textContent = I18n.t(en); return; }
    let i = 0; node.textContent = '';
    typeTimer = setInterval(() => {
      const full = I18n.t(en);                       // follows a language switch mid-typing
      i += 1; node.textContent = full.slice(0, i);
      if (i >= full.length) clearInterval(typeTimer);
    }, speed);
  }

  /* ---------- navigation bar ---------- */
  function buildNav() {
    const nav = $('steps'); nav.innerHTML = '';
    SCENES.forEach(sc => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'step'; b.dataset.id = sc.id;
      b.innerHTML = `<span class="dot"><b>${sc.id}</b>${icon('lock')}${icon('check')}</span><span class="lbl">${sc.short}</span>`;
      b.addEventListener('click', () => goTo(sc.id));
      nav.appendChild(b);
    });
    refreshNav();
  }
  function refreshNav() {
    document.querySelectorAll('.step').forEach(b => {
      const id = +b.dataset.id, sc = SCENES[id - 1];
      const locked = id > progress.unlocked, done = progress.completed.includes(id);
      b.classList.toggle('locked', locked);
      b.classList.toggle('done', done);
      b.classList.toggle('current', id === current);
      b.setAttribute('aria-current', id === current ? 'step' : 'false');
      b.setAttribute('aria-label', `Scene ${id}: ${sc.title}${locked ? ' (locked)' : done ? ' (completed)' : ''}`);
      b.title = sc.title + (locked ? ' – locked' : '');
    });
  }

  function complete(id) {
    if (!progress.completed.includes(id)) progress.completed.push(id);
    progress.unlocked = Math.max(progress.unlocked, Math.min(6, id + 1));
    save(); refreshNav(); if (typeof refreshJourney === 'function') refreshJourney();
  }
  function badge(key, text) {
    if (progress.badges[key]) return;
    progress.badges[key] = true; save();
    GameAudio.play('achievement');
    toast(text, 'star');
  }

  /* ---------- scene switching with a short "wipe" ---------- */
  function goTo(id, opts = {}) {
    if (busy) return;
    if (id > progress.unlocked) {
      GameAudio.play('wrong');
      toast(`Finish Scene ${progress.unlocked} to unlock Scene ${id}.`, 'lock');
      const b = document.querySelector(`.step[data-id="${id}"]`);
      if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
      return;
    }
    if (id === current) return;
    busy = true;
    const wipe = $('wipe');
    if (current) GameAudio.play('transition');
    wipe.classList.add('on');
    setTimeout(() => {
      if (current && registry[current] && registry[current].leave) registry[current].leave();
      document.querySelectorAll('.scene').forEach(s => s.classList.remove('active'));
      current = id;
      const sc = registry[id];
      if (sc) { sc.el.classList.add('active'); sc.enter && sc.enter(opts); }
      else showPending(id);
      refreshNav();
      $('stage').scrollTop = 0;
      setTimeout(() => { wipe.classList.remove('on'); busy = false; }, 120);
    }, current ? 380 : 0);
  }

  function showPending(id) {
    const sc = SCENES[id - 1];
    $('scene-pending').classList.add('active');
    $('pending-eyebrow').textContent = `Mission ${Math.max(1, id - 2)} complete – Scene ${id} unlocked`;
    $('pending-title').textContent = sc.title;
    $('pending-text').textContent = 'This mission is being prepared and will be ready soon.';
  }

  /* ---------- settings (sound + reset) ---------- */
  function setupTools() {
    const btn = $('btn-sound'), vol = $('vol'), menu = $('menu-pop'), mbtn = $('btn-menu');
    const syncSound = () => {
      const m = GameAudio.isMuted() || GameAudio.getVolume() === 0;
      btn.querySelector('use').setAttribute('href', m ? '#i-sound-off' : '#i-sound-on');
      btn.setAttribute('aria-pressed', String(m));
      btn.setAttribute('aria-label', m ? 'Sound off. Click to turn sound on' : 'Sound on. Click to mute');
      vol.value = Math.round(GameAudio.getVolume() * 100);
    };
    GameAudio.onChange(syncSound); syncSound();

    btn.addEventListener('click', () => { const m = GameAudio.toggleMute(); if (!m) GameAudio.play('click'); });
    vol.addEventListener('input', () => GameAudio.setVolume(vol.value / 100));
    vol.addEventListener('change', () => GameAudio.play('click'));

    const toggleMenu = open => { menu.hidden = !open; mbtn.setAttribute('aria-expanded', String(open)); };
    mbtn.addEventListener('click', e => { e.stopPropagation(); toggleMenu(menu.hidden); });
    document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) toggleMenu(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') toggleMenu(false); });

    $('btn-reset-progress').addEventListener('click', () => {
      if (!confirm(I18n.t('Start again from the beginning? Your saved progress will be erased.'))) return;
      progress = { unlocked: 1, completed: [], badges: {}, s2: {}, s3: { attempts: 0, correct: 0 }, s4: {}, s5: {}, s6: {} }; save();
      toggleMenu(false); refreshNav();
      current === 1 ? registry[1].enter() : (current = 0, goTo(1));
      toast('Progress reset. Good luck, scientist!', 'flame');
    });

    $('btn-home').addEventListener('click', () => goTo(1));
    $('btn-pending-back').addEventListener('click', () => goTo(1));
  }

  /* ---------- global: unlock sound on the first interaction + click sounds ---------- */
  function setupAudio() {
    const first = () => GameAudio.unlock();
    document.addEventListener('pointerdown', first, { once: true });
    document.addEventListener('keydown', first, { once: true });
    document.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && !b.hasAttribute('data-silent') && !b.classList.contains('step') && b.id !== 'btn-sound') GameAudio.play('click');
    });
  }

  /* ==========================================================
     REWARD – confetti, journey map (Scene 1) and the certificate
     ========================================================== */
  function confetti(n = 90) {
    if (reduceMotion) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const cols = ['#ff8a1f', '#ffd23f', '#27d3f0', '#4fa6ff', '#6df0b4', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};width:${6 + Math.random() * 6}px;height:${10 + Math.random() * 8}px;animation-delay:${Math.random() * 0.9}s;animation-duration:${2.4 + Math.random() * 1.8}s;--dx:${(Math.random() - .5) * 240}px;--rot:${360 + Math.random() * 720}deg`;
      box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 5200);
  }

  const allDone = () => [2, 3, 4, 5, 6].every(i => progress.completed.includes(i));
  function refreshJourney() {
    const j = $('journey'); if (!j) return;
    j.querySelectorAll('.jn-btn').forEach(b => {
      const s = b.dataset.s, isCert = s === 'report';
      const done = isCert ? allDone() : progress.completed.includes(+s);
      const open = isCert ? allDone() : +s <= progress.unlocked;
      b.classList.toggle('done', done); b.classList.toggle('open', open && !done); b.classList.toggle('locked', !open);
      b.setAttribute('aria-disabled', String(!open));
    });
  }
  function setupJourney() {
    $('journey').querySelectorAll('.jn-btn').forEach(b => b.addEventListener('click', () => {
      const s = b.dataset.s;
      if (s === 'report') { if (allDone()) openReport(); else { GameAudio.play('wrong'); toast('Finish all the missions to unlock your results report.', 'lock'); } }
      else goTo(+s);
    }));
  }

  /* ---------- results report (replaces the certificate) ---------- */
  const TOPIC_ORDER = ['cond', 'conv', 'rad', 'mat'];
  const levelOf = p => p >= 80 ? ['Strong', 'ok'] : p >= 50 ? ['Good', 'mid'] : ['Needs practice', 'low'];

  function openReport() {
    const r = progress.s6 && progress.s6.report;
    if (!r) { toast('Finish the final challenge to see your report.', 'lock'); return; }
    const m = $('report-modal'), body = $('report-body'); body.innerHTML = '';
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const T = S6_DATA.topics, R = S6_DATA.rounds;
    $('report-name').value = progress.name || '';

    // 1. summary
    const sum = el('div', 'rp-sum');
    const nm = el('h4', 'rp-name', progress.name || I18n.t('Student name')); nm.id = 'rp-name-out';
    const lang = I18n.getLang();
    const date = new Date(r.date || Date.now()).toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
    const stars = el('div', 'rp-stars'); for (let i = 0; i < 5; i++) { const s = el('span', i < r.stars ? 'on' : ''); s.textContent = '★'; stars.append(s); }
    const pct = Math.round(r.points / r.total * 100);
    sum.append(nm, el('p', 'rp-date', date), stars,
      el('p', 'rp-rank', r.stars >= 5 ? 'Heat Transfer Master!' : r.stars >= 3 ? 'Heat Detective!' : 'Junior Scientist'),
      el('p', 'rp-score', `Score: ${Math.round(r.points)} / ${r.total} (${pct}%)`));
    body.append(sum);

    // 2. badges
    const bt = el('h4', 'rp-h', 'Badges'); body.append(bt);
    const row = el('div', 'rp-badges');
    [['conduction', 'Conduction Expert'], ['convection', 'Convection Expert'], ['radiation', 'Radiation Expert'], ['graduate', 'Lab Graduate'], ['master', 'Heat Transfer Master']].forEach(([k, label]) => {
      const on = !!progress.badges[k], b = el('div', 'rp-badge ' + (on ? 'on' : 'off') + ' k-' + k);
      b.append(el('span', 'bdg', on ? '★' : '🔒'), el('span', 'bl', label)); row.append(b);
    });
    body.append(row);

    // 3. skills
    body.append(el('h4', 'rp-h', 'Your skills by topic'));
    const skills = el('div', 'rp-skills'), weak = [];
    TOPIC_ORDER.forEach(k => {
      const [ok, tot] = r.topics[k] || [0, 0]; if (!tot) return;
      const p = Math.round(ok / tot * 100), [lvl, cls] = levelOf(p);
      const line = el('div', 'rp-skill ' + cls);
      const head = el('div', 'rp-skill-h'); head.append(el('b', '', T[k].name), el('span', 'lvl', lvl));
      const bar = el('div', 'rp-bar'); const fill = el('i'); fill.style.width = p + '%'; bar.append(fill);
      line.append(head, bar, el('small', '', `${ok} of ${tot} correct on the first try`));
      skills.append(line); if (p < 80) weak.push([k, p]);
    });
    body.append(skills);

    // 4. rounds
    body.append(el('h4', 'rp-h', 'Round by round'));
    const rounds = el('ul', 'rp-rounds');
    R.forEach((rd, i) => {
      const mis = r.rounds[i] || 0, li = el('li', mis <= 1 ? 'ok' : 'low');
      li.append(el('span', 'rn', rd.title), el('span', 'rs', mis === 0 ? 'No mistakes' : mis === 1 ? '1 mistake' : `${mis} mistakes`), el('span', 'rm', mis <= 1 ? '★' : '–'));
      rounds.append(li);
    });
    body.append(rounds);

    // 5. what to practise
    body.append(el('h4', 'rp-h', 'What to practise next'));
    const adv = el('div', 'rp-advice');
    if (!weak.length) {
      adv.append(el('p', 'rp-good', 'Excellent! You are strong in every topic. Challenge yourself to get 5 stars, or explain one experiment to a friend.'));
    } else {
      weak.sort((a, b) => a[1] - b[1]).forEach(([k]) => {
        const c = el('div', 'rp-card'); c.append(el('b', '', T[k].name), el('p', '', T[k].tip));
        const bt = el('button', 'btn', T[k].lab); bt.type = 'button'; bt.dataset.silent = '';
        bt.addEventListener('click', () => { m.hidden = true; goTo(T[k].scene); });
        c.append(bt); adv.append(c);
      });
    }
    body.append(adv);

    m.hidden = false; GameAudio.play('activate'); m._last = document.activeElement;
    setTimeout(() => $('btn-report-done').focus({ preventScroll: true }), 80);
  }
  function setupReport() {
    const m = $('report-modal');
    $('report-name').addEventListener('input', () => {
      const v = $('report-name').value.trim(); progress.name = v; save();
      const o = $('rp-name-out'); if (o) o.textContent = v || I18n.t('Student name');
    });
    const close = () => { m.hidden = true; m._last && m._last.focus && m._last.focus({ preventScroll: true }); };
    $('btn-report-close').addEventListener('click', close); $('btn-report-done').addEventListener('click', close);
    m.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    $('btn-report-print').addEventListener('click', () => window.print());
    $('btn-report-again').addEventListener('click', () => { m.hidden = true; goTo(6); setTimeout(() => $('btn-s6-start').click(), 700); });
  }

  /* ==========================================================
     SCENE 1 – Welcome to the Science Lab
     ========================================================== */
  const T = {
    start:      'Welcome to my lab! Tap the heater to switch it on, then put a spoon in the water.',
    heaterOn:   'The water is warming up. Watch the thermometer climb!',
    heaterOff:  'Heater off. Notice how slowly the water cools down.',
    firstSpoon: 'Now watch the spoon handle. Does it warm up instantly?',
    metalWarm:  'The metal handle is getting warm! Heat is travelling up the spoon, but not instantly.',
    compared:   'Compare the handles: metal is a good thermal conductor, but wood is a thermal insulator!',
    sample:     'Nice curiosity! Good scientists observe everything.',
    ready:      'Ready for real missions? Press START!'
  };
  const PROF_TIPS = [
    'Scientists make a prediction, test it, then learn from the result.',
    'Heat always flows from a hotter object to a cooler one.',
    'Metals are good thermal conductors. Wood and plastic are thermal insulators.',
    'Safety first! In a real lab, always ask your teacher before using a heat source.',
    'Try both spoons in the hot water. What do you notice?'
  ];
  const STUD_TIPS = [
    'I love experiments! Try dragging a spoon into the beaker.',
    'Look at the numbers on the readout. They change in real time!',
    'Tap the green beaker and the blue flask. Cool, right?'
  ];
  let tipIdx = { p: 0, s: 0 }, heaterUsed = false, spoonUsed = false;

  function tip(text, who = 'p') {
    $('tip-avatar').src = who === 'p' ? 'assets/images/professor.webp' : 'assets/images/student.webp';
    typeText($('tip-text'), text);
    $('tip-sr').textContent = text;
  }

  function onLabEvent(name, data) {
    switch (name) {
      case 'heater':
        GameAudio.play(data.on ? 'activate' : 'click');
        tip(data.on ? (spoonUsed ? T.heaterOn : T.heaterOn) : T.heaterOff);
        heaterUsed = true; break;
      case 'spoon':
        GameAudio.play('click');
        if (data.inWater && !spoonUsed) { spoonUsed = true; tip(T.firstSpoon); }
        if (data.inWater && !heaterUsed) tip('The water is still cold. Switch the heater on to see what happens!');
        break;
      case 'metalWarm':
        GameAudio.play('complete');
        tip(T.metalWarm);
        badge('explorer', 'Badge earned: Lab Explorer! You made heat travel up a spoon.');
        break;
      case 'compared':
        tip(T.compared); break;
      case 'sample':
        GameAudio.play('activate'); tip(T.sample); break;
    }
  }

  function setupScene1() {
    const sceneEl = $('scene-1'), svg = $('lab-svg'), brief = $('briefing');
    LabSim.init(svg, onLabEvent);
    setupJourney(); setupReport();

    // choose a tight view on narrow screens so objects stay easy to touch
    const bench = $('bench');
    const fit = () => LabSim.setCompact(bench.clientWidth < 720);
    if (window.ResizeObserver) new ResizeObserver(fit).observe(bench); else window.addEventListener('resize', fit);
    fit();

    // characters talk when clicked
    const talk = (key, list, who, btn) => {
      tip(list[tipIdx[key] % list.length], who); tipIdx[key]++;
      GameAudio.play('click');
      btn.classList.remove('hop'); void btn.offsetWidth; btn.classList.add('hop');
    };
    $('char-prof').addEventListener('click', () => talk('p', PROF_TIPS, 'p', $('char-prof')));
    $('char-stud').addEventListener('click', () => talk('s', STUD_TIPS, 's', $('char-stud')));

    // START -> mission briefing
    let lastFocus = null;
    const openBrief = () => {
      lastFocus = document.activeElement;
      brief.hidden = false;
      GameAudio.play('activate');
      typeText($('brief-text'), "I'm Professor Spark, and this is my assistant Sam. You will run virtual experiments and see how heat really moves. Here is the plan.", 14);
      setTimeout(() => $('btn-go').focus({ preventScroll: true }), 50);
    };
    const closeBrief = () => { brief.hidden = true; clearInterval(typeTimer); lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); };
    $('btn-start').addEventListener('click', openBrief);
    $('btn-brief-back').addEventListener('click', closeBrief);
    brief.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeBrief();
      if (e.key === 'Tab') {                       // keep keyboard focus inside the dialog
        const f = [...brief.querySelectorAll('button')];
        const first = f[0], lastB = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastB.focus(); }
        else if (!e.shiftKey && document.activeElement === lastB) { e.preventDefault(); first.focus(); }
      }
    });
    $('btn-go').addEventListener('click', () => {
      complete(1);
      GameAudio.play('achievement');
      brief.hidden = true; clearInterval(typeTimer);
      goTo(2);
    });

    register(1, {
      el: sceneEl,
      enter() {
        brief.hidden = true; heaterUsed = spoonUsed = false; refreshJourney();
        LabSim.reset(); LabSim.start();
        tip(T.start);
      },
      leave() { LabSim.stop(); }
    });
  }


  /* ==========================================================
     SCENE 2 – Discover the Three Methods
     Three stations; the student must run each experiment once.
     ========================================================== */
  const S2_KEYS = ['cond', 'conv', 'rad'];
  const S2_NAME = { cond: 'Conduction', conv: 'Convection', rad: 'Radiation' };
  const S2_DONE_TIP = {
    cond: 'Conduction! Heat travelled through the solid rod, and the particles stayed in place.',
    conv: 'Convection! Heat travelled by the movement of liquid particles: warm water rises, cool water sinks.',
    rad:  'Radiation! Heat travelled as electromagnetic waves, even through empty space.'
  };
  let s2Quiet = false;

  function s2tip(text) {
    typeText($('s2-tip-text'), text);
    $('s2-tip-sr').textContent = text;
  }
  const s2Done = k => !!progress.s2[k];
  const s2Count = () => S2_KEYS.filter(s2Done).length;

  function refreshScene2() {
    S2_KEYS.forEach(k => {
      const d = s2Done(k);
      $('pg-' + k).classList.toggle('done', d);
      $('st-' + k).classList.toggle('done', d);
      $('badge-' + k).textContent = d ? 'Explored ✓' : 'Try it!';
      document.querySelector(`.stn-tab[data-st="${k}"]`).classList.toggle('done', d);
    });
    const all = s2Count() === 3, b = $('btn-next2');
    b.classList.toggle('locked', !all);
    b.setAttribute('aria-disabled', String(!all));
    $('next2-label').textContent = all ? 'NEXT MISSION' : `Explore all 3 stations (${s2Count()}/3)`;
    b.querySelector('use').setAttribute('href', all ? '#i-play' : '#i-lock');
  }

  function stationExplored(key) {
    if (s2Done(key)) return;
    progress.s2[key] = true; save();
    refreshScene2();
    const all = s2Count() === 3;
    GameAudio.play(all ? 'complete' : 'correct');
    if (all) {
      complete(2);
      s2tip('You discovered all three methods of heat transfer! Your next mission is unlocked.');
      toast('All 3 stations explored! Mission unlocked.', 'star');
      badge('discoverer', 'Badge earned: Heat Detective!');
      setTimeout(() => $('btn-next2').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 400);
    } else {
      s2tip(S2_DONE_TIP[key]);
      toast(`${S2_NAME[key]} station explored (${s2Count()}/3)`, 'check');
    }
  }

  function setupScene2() {
    const sceneEl = $('scene-2');
    if (!progress.s2) progress.s2 = {};
    StationSims.init((name, data) => {
      if (s2Quiet) return;
      switch (name) {
        case 'explored': stationExplored(data); break;
        case 'cond:plate':
          GameAudio.play('activate');
          s2tip('Watch the particles in the rod. They vibrate and pass energy along, but they stay in place!'); break;
        case 'cond:material':
          GameAudio.play('click');
          s2tip(data.mat === 'wood' ? 'Wood is a thermal insulator. Heat spreads along it very slowly.' : 'Metal is a good thermal conductor. Put the rod on the hot plate!'); break;
        case 'cond:woodslow':
          s2tip('Almost no heat reached the far end. Now try the metal rod to compare!'); break;
        case 'conv:on':
          syncToggle('btn-conv', data.on, 'Burner');
          GameAudio.play(data.on ? 'activate' : 'click');
          s2tip(data.on ? 'The water near the flame warms up, becomes less dense and rises. Cooler water sinks. Keep watching!'
                        : 'Burner off. The circulation slows down as the water cools.'); break;
        case 'rad:on':
          syncToggle('btn-rad', data.on, 'Sun');
          GameAudio.play(data.on ? 'activate' : 'click');
          s2tip(data.on ? 'Energy travels from the Sun as electromagnetic waves. Nothing touches the object, and there is no air in space!'
                        : 'Sun off. No more waves, so the object cools down.'); break;
        case 'rad:moved':
          GameAudio.play('click'); s2tip('The closer the object is to the Sun, the more energy it receives.'); break;
      }
    });

    function syncToggle(id, on, label) {
      const b = $(id);
      b.setAttribute('aria-pressed', String(on));
      b.querySelector('span').textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
    }
    document.querySelectorAll('#st-cond .chip').forEach(b => b.addEventListener('click', () => StationSims.sims.cond.setMaterial(b.dataset.mat)));
    $('btn-conv').addEventListener('click', () => StationSims.sims.conv.setHeater(!StationSims.sims.conv.isOn()));
    $('btn-rad').addEventListener('click', () => StationSims.sims.rad.setSun(!StationSims.sims.rad.isOn()));

    // station tabs (small screens)
    function showStation(k) {
      document.querySelectorAll('.stn-tab').forEach(t => { const on = t.dataset.st === k; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      S2_KEYS.forEach(x => $('st-' + x).classList.toggle('active', x === k));
    }
    document.querySelectorAll('.stn-tab').forEach(t => t.addEventListener('click', () => showStation(t.dataset.st)));

    $('btn-next2').addEventListener('click', () => {
      if (s2Count() < 3) {
        GameAudio.play('wrong');
        toast('Explore all 3 stations first. Try the experiment in each one!', 'lock');
        const b = $('btn-next2'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
        return;
      }
      goTo(3);
    });

    register(2, {
      el: sceneEl,
      enter() {
        s2Quiet = true; StationSims.reset(); s2Quiet = false;
        S2_KEYS.forEach(k => { if (s2Done(k)) StationSims.markExplored(k); });
        syncToggle('btn-conv', false, 'Burner'); syncToggle('btn-rad', false, 'Sun');
        showStation('cond'); refreshScene2();
        StationSims.start();
        s2tip(s2Count() === 3 ? 'You already found all three methods. Play with the stations again or continue!' : 'Heat can travel in three ways. Visit each station and try the experiment!');
      },
      leave() { StationSims.stop(); }
    });
  }


  /* ==========================================================
     SCENE 3 – Conduction Lab
     Part 1: spoons in boiling water  |  Part 2: iron vs copper rods
     ========================================================== */
  function setupScene3() {
    const sceneEl = $('scene-3');
    if (!progress.s3) progress.s3 = { attempts: 0, correct: 0 };
    // always read/write the CURRENT progress object (it is replaced when progress is reset)
    const P3 = new Proxy({}, { get: (_, k) => progress.s3[k], set: (_, k, v) => { progress.s3[k] = v; return true; } });
    const st = { part: 1, pred1: null, pred2: null, probed: {}, minute: false, q1: false, q2: false, q3: false, placed: false, lit: false, all: false };

    const tip = text => { $('s3-avatar').src = 'assets/images/professor.webp'; typeText($('s3-tip-text'), text); $('s3-tip-sr').textContent = text; };
    // answer buttons make their own correct/wrong sounds
    sceneEl.querySelectorAll('.qcard button, .predict button').forEach(b => b.setAttribute('data-silent', ''));

    ConductionLab.init(onLabEvent);
    const spoons = ConductionLab.labs.spoons, rods = ConductionLab.labs.rods;

    /* ---- step list helper: marks finished steps and highlights the next one ---- */
    function markSteps(id, flags) {
      const items = [...$(id).children]; let cur = false;
      items.forEach((li, i) => {
        li.classList.toggle('done', !!flags[i]);
        const isCur = !flags[i] && !cur; if (isCur) cur = true;
        li.classList.toggle('current', isCur);
      });
    }
    const steps1 = () => markSteps('steps-1', [!!st.pred1, spoons.isAllIn() || st.minute, st.minute, st.probed.metal && st.probed.wood && st.probed.plastic, st.q1 && st.q2]);
    const steps2 = () => markSteps('steps-2', [!!st.pred2, st.placed, st.all, st.q3]);

    /* ---- shared answer logic ---- */
    function answer(card, ans, right, okText, badText, onOk) {
      P3.attempts++;
      const feed = card.querySelector('.qfeed'), btn = card.querySelector(`[data-ans="${ans}"]`);
      if (ans === right) {
        P3.correct++; save();
        card.querySelectorAll('[data-ans]').forEach(b => { b.disabled = true; });
        btn.classList.add('correct'); feed.textContent = okText; feed.className = 'qfeed ok';
        GameAudio.play('correct'); onOk();
      } else {
        btn.classList.add('wrong'); setTimeout(() => btn.classList.remove('wrong'), 900);
        feed.textContent = badText; feed.className = 'qfeed bad'; GameAudio.play('wrong');
      }
    }
    function setPressed(group, val) { group.querySelectorAll('[data-pred]').forEach(b => { const on = b.dataset.pred === val; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); }

    /* ---- Part 1 ---- */
    spoons.setGate(false); spoons.setSpeed(4);
    $('pred-1').querySelectorAll('[data-pred]').forEach(b => b.addEventListener('click', () => {
      st.pred1 = b.dataset.pred; setPressed($('pred-1'), st.pred1); spoons.setGate(true);
      $('ringSpoons').style.display = ''; GameAudio.play('click');
      tip('Good prediction! Now drag all three spoons into the boiling water.'); steps1();
    }));
    $('q1').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answer($('q1'), b.dataset.ans, 'metal',
      'Excellent! Metal is a good conductor of heat.', 'Not quite! Observe the temperature changes and try again.', () => {
        st.q1 = true; $('q2').hidden = false;
        tip(st.pred1 === 'metal' ? 'Your prediction was right! Now one more question about the particles.' : 'Your prediction was different from the result, and that is how scientists learn! One more question about the particles.');
        steps1();
      })));
    $('q2').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answer($('q2'), b.dataset.ans, 'vib',
      'Well done! In conduction the particles vibrate and pass energy along, but they stay in place.',
      'Think about the particles in the solid spoon. Do they travel along it, or vibrate in place? Try again.', () => {
        st.q2 = true; steps1(); finishPart1(true);
      })));

    function finishPart1(announce) {
      P3.p1 = true; save();
      $('key-1').hidden = false; unlockPart2(); sceneEl.querySelector('.part-tab[data-part="1"]').classList.add('done');
      if (announce) { GameAudio.play('complete'); toast('Part 1 complete! Part 2 is unlocked.', 'star'); tip('Part 1 complete! Metal conducts heat well; wood and plastic are insulators. Try Part 2 next!'); }
    }
    function unlockPart2() { const t = sceneEl.querySelector('.part-tab[data-part="2"]'); t.classList.remove('locked'); t.setAttribute('aria-disabled', 'false'); }

    /* ---- Part 2 ---- */
    $('pred-2').querySelectorAll('[data-pred]').forEach(b => b.addEventListener('click', () => {
      st.pred2 = b.dataset.pred; setPressed($('pred-2'), st.pred2); GameAudio.play('click');
      tip('Good prediction! Drag the burner under the ends of both rods.'); steps2();
    }));
    $('btn-light').addEventListener('click', () => {
      if (!st.pred2) { GameAudio.play('wrong'); toast('Make your prediction first (step 1).', 'lock'); return; }
      rods.setLit(!rods.isLit());
    });
    $('q3').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answer($('q3'), b.dataset.ans, 'copper',
      'Excellent! Copper is a better thermal conductor than iron, so its pins fell first.', 'Not quite! Compare the times in Table (1) and try again.', () => {
        st.q3 = true; steps2(); finishPart2(true);
      })));
    function finishPart2(announce) {
      P3.p2 = true; save(); $('key-2').hidden = false;
      sceneEl.querySelector('.part-tab[data-part="2"]').classList.add('done');
      complete(3); refreshNext3();
      if (announce) { GameAudio.play('complete'); badge('conduction', 'Badge earned: Conduction Expert!'); tip('Mission complete! You discovered how heat is conducted through solids. Your next mission is unlocked.'); setTimeout(() => $('btn-next3').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 500); }
    }

    /* ---- events coming from the simulations ---- */
    function onLabEvent(name, d) {
      switch (name) {
        case 'gated': GameAudio.play('wrong'); toast('Make your prediction first (step 1).', 'lock'); break;
        case 'spoon':
          GameAudio.play('click');
          if (d.inWater && spoons.isAllIn()) tip('All three spoons are in the boiling water. Heat takes time to travel. Watch the handles!');
          else if (d.inWater) tip('Heat is entering the spoon from the hot water. Add the other spoons too.');
          steps1(); break;
        case 'minute':
          GameAudio.play('complete'); tip('One minute has passed! Now put the thermometer on each handle tip. Drag it, or tap it to move it.');
          spoons.showProbeHint(); steps1(); break;
        case 'probe': {
          GameAudio.play('click');
          if (d.name && spoons.getSpoon(d.name).tIn < 30) tip('Heat needs time to travel up the handle. Let more time pass, then measure again.');
          break;
        }
        case 'probeRead': {
          st.probed[d.name] = true; $('ringProbe').style.display = 'none';
          const T = spoons.getSpoon(d.name).T[15];
          tip(d.name === 'metal' ? `The metal handle is ${Math.round(T)}°C. Heat travelled up it quickly, but not instantly.` : `The ${d.name} handle is only ${Math.round(T)}°C. Almost no heat reached the top.`);
          steps1();
          if (st.probed.metal && st.probed.wood && st.probed.plastic && !st.q1) { $('q1').hidden = false; GameAudio.play('activate'); tip('You measured all three handles. Compare the numbers, then answer the question!'); steps1(); }
          break;
        }
        case 'burner:placed': st.placed = true; GameAudio.play('click'); tip('Burner in place under the ends of both rods. Now light it!'); steps2(); break;
        case 'burner:removed': st.placed = false; GameAudio.play('click'); steps2(); syncLight(false); break;
        case 'burner:misplaced': GameAudio.play('wrong'); toast('Place the burner under the ends of both rods first.', 'lock'); break;
        case 'burner:lit': syncLight(true); GameAudio.play('activate'); tip('Heat travels along each rod. When the wax melts, the pin falls. Watch the times!'); steps2(); break;
        case 'burner:off': syncLight(false); GameAudio.play('click'); break;
        case 'pin': {
          const cell = $(`t-${d.rod}-${d.idx + 1}`); cell.textContent = Math.round(d.t); cell.classList.add('filled');
          GameAudio.play('click');
          if (!st.firstPin) { st.firstPin = true; tip('A pin fell! The wax melted because heat travelled along the rod. Keep watching.'); }
          break;
        }
        case 'allpins':
          st.all = true; steps2(); $('q3').hidden = false; GameAudio.play('activate');
          tip('All pins have fallen. Compare the times in Table (1). Which rod was faster?'); break;
      }
    }
    function syncLight(on) { const b = $('btn-light'); b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = `Burner: ${on ? 'ON' : 'OFF'}`; }

    /* ---- control buttons (pause / speed / reset) ---- */
    [['1', spoons], ['2', rods]].forEach(([n, lab]) => {
      const pause = $('btn-pause-' + n), ff = $('btn-ff-' + n);
      pause.addEventListener('click', () => {
        const on = pause.getAttribute('aria-pressed') !== 'true'; lab.setPaused(on);
        pause.setAttribute('aria-pressed', String(on)); pause.querySelector('span').textContent = on ? 'Resume' : 'Pause';
      });
      ff.addEventListener('click', () => {
        const fast = ff.getAttribute('aria-pressed') !== 'true'; lab.setSpeed(fast ? 4 : 1);
        ff.setAttribute('aria-pressed', String(fast)); ff.classList.toggle('on', fast); ff.querySelector('span').textContent = fast ? 'Speed ×4' : 'Speed ×1';
      });
    });
    $('btn-reset-1').addEventListener('click', () => { spoons.reset(); st.probed = {}; st.minute = false; if (!st.pred1) $('ringSpoons').style.display = 'none'; steps1(); tip('Experiment reset. Drag the spoons into the boiling water again!'); });
    $('btn-reset-2').addEventListener('click', () => {
      rods.reset(); st.placed = false; st.all = false; st.firstPin = false; syncLight(false);
      sceneEl.querySelectorAll('.ttable td').forEach(td => { td.textContent = '–'; td.classList.remove('filled'); });
      steps2(); tip('Experiment reset. Place the burner under the rods and light it again!');
    });
    $('btn-to-part2').addEventListener('click', () => showPart(2));

    /* ---- parts / tabs / next ---- */
    function showPart(n) {
      if (n === 2 && !P3.p1) { GameAudio.play('wrong'); toast('Finish Part 1 first to unlock Part 2.', 'lock'); return; }
      st.part = n;
      sceneEl.querySelectorAll('.part-tab').forEach(t => { const on = +t.dataset.part === n; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      $('part-1').classList.toggle('active', n === 1); $('part-2').classList.toggle('active', n === 2);
      GameAudio.play('click');
      tip(n === 1 ? 'Make your prediction, then drag the spoons into the boiling water.' : 'Part 2: which metal conducts heat better, iron or copper? Make a prediction first!');
    }
    sceneEl.querySelectorAll('.part-tab').forEach(t => t.addEventListener('click', () => showPart(+t.dataset.part)));

    function refreshNext3() {
      const ok = !!P3.p2, b = $('btn-next3');
      b.classList.toggle('locked', !ok); b.setAttribute('aria-disabled', String(!ok));
      $('next3-label').textContent = ok ? 'NEXT MISSION' : 'Finish both parts';
      b.querySelector('use').setAttribute('href', ok ? '#i-play' : '#i-lock');
    }
    $('btn-next3').addEventListener('click', () => {
      if (!P3.p2) { GameAudio.play('wrong'); toast('Finish both experiments first.', 'lock'); const b = $('btn-next3'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      goTo(4);
    });

    register(3, {
      el: sceneEl,
      enter() {
        Object.assign(st, { pred1: null, pred2: null, probed: {}, minute: false, q1: false, q2: false, q3: false, placed: false, lit: false, all: false, firstPin: false });
        ConductionLab.labs.spoons.reset(); ConductionLab.labs.rods.reset(); syncLight(false);
        ConductionLab.labs.spoons.hideHints();
        sceneEl.querySelectorAll('.chip.correct, .chip.wrong, .chip.on[data-pred]').forEach(b => b.classList.remove('correct', 'wrong', 'on'));
        sceneEl.querySelectorAll('[data-ans]').forEach(b => { b.disabled = false; });
        sceneEl.querySelectorAll('.qfeed').forEach(f => { f.textContent = ''; f.className = 'qfeed'; });
        sceneEl.querySelectorAll('[data-pred]').forEach(b => b.setAttribute('aria-checked', 'false'));
        sceneEl.querySelectorAll('.ttable td').forEach(td => { td.textContent = '–'; td.classList.remove('filled'); });
        ['q1', 'q2', 'q3', 'key-1', 'key-2'].forEach(id => { $(id).hidden = true; });
        sceneEl.querySelector('.part-tab[data-part="1"]').classList.toggle('done', !!P3.p1);
        sceneEl.querySelector('.part-tab[data-part="2"]').classList.toggle('done', !!P3.p2);
        if (P3.p1) { unlockPart2(); spoons.setGate(true); st.pred1 = 'done'; st.q1 = st.q2 = true; st.minute = true; st.probed = { metal: true, wood: true, plastic: true }; $('key-1').hidden = false; }
        else { spoons.setGate(false); const t = sceneEl.querySelector('.part-tab[data-part="2"]'); t.classList.add('locked'); t.setAttribute('aria-disabled', 'true'); }
        if (P3.p2) { st.pred2 = 'done'; st.q3 = true; st.all = true; st.placed = true; $('key-2').hidden = false; }
        steps1(); steps2(); refreshNext3();
        showPartQuiet(1);
        ConductionLab.start();
        tip(P3.p2 ? 'You already finished this lab. Experiment again or continue!' : 'Welcome to the Conduction Lab! Make your prediction, then drag the spoons into the boiling water.');
      },
      leave() { ConductionLab.stop(); }
    });
    function showPartQuiet(n) {
      st.part = n;
      sceneEl.querySelectorAll('.part-tab').forEach(t => { const on = +t.dataset.part === n; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      $('part-1').classList.toggle('active', n === 1); $('part-2').classList.toggle('active', n === 2);
    }
  }


  /* ---------- shared helpers for Scenes 4-5 ---------- */
  function markStepsGeneric(id, flags) {
    let cur = false;
    [...$(id).children].forEach((li, i) => {
      li.classList.toggle('done', !!flags[i]);
      const isCur = !flags[i] && !cur; if (isCur) cur = true;
      li.classList.toggle('current', isCur);
    });
  }
  function answerCardGeneric(card, ans, right, okText, badText, onOk) {
    const feed = card.querySelector('.qfeed'), btn = card.querySelector(`[data-ans="${ans}"]`);
    if (ans === right) {
      card.querySelectorAll('[data-ans]').forEach(b => { b.disabled = true; });
      btn.classList.add('correct'); feed.textContent = okText; feed.className = 'qfeed ok';
      GameAudio.play('correct'); onOk();
    } else {
      btn.classList.add('wrong'); setTimeout(() => btn.classList.remove('wrong'), 900);
      feed.textContent = badText; feed.className = 'qfeed bad'; GameAudio.play('wrong');
    }
  }
  function setNextButton(btn, labelEl, ok) {
    btn.classList.toggle('locked', !ok); btn.setAttribute('aria-disabled', String(!ok));
    labelEl.textContent = ok ? 'NEXT MISSION' : 'Finish both parts';
    btn.querySelector('use').setAttribute('href', ok ? '#i-play' : '#i-lock');
  }
  function bindPauseButton(btn, setPaused) {
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true'; setPaused(on);
      btn.setAttribute('aria-pressed', String(on)); btn.querySelector('span').textContent = on ? 'Resume' : 'Pause';
    });
  }

  /* ==========================================================
     SCENE 4 – Convection Lab
     Part 1: heating water  |  Part 2: sea breeze
     ========================================================== */
  function setupScene4() {
    const sceneEl = $('scene-4');
    if (!progress.s4) progress.s4 = {};
    const P4 = new Proxy({}, { get: (_, k) => progress.s4[k], set: (_, k, v) => { progress.s4[k] = v; return true; } });
    const st = { on: false, warm: false, crystal: false, inspected: 0, qa: false, sun: false, diff: false, breeze: false, qb: false };
    const tip = text => { $('s4-avatar').src = 'assets/images/professor.webp'; typeText($('s4-tip-text'), text); $('s4-tip-sr').textContent = text; };
    sceneEl.querySelectorAll('.qcard button').forEach(b => b.setAttribute('data-silent', ''));

    ConvectionLab.init(onEvent);
    const water = ConvectionLab.labs.water, breeze = ConvectionLab.labs.breeze;
    const tabs = () => sceneEl.querySelectorAll('.part-tab');
    const tab = n => sceneEl.querySelector(`.part-tab[data-part="${n}"]`);

    const stepsA = () => markStepsGeneric('steps-4a', [st.on, st.warm, st.crystal, st.inspected >= 2, st.qa]);
    const stepsB = () => markStepsGeneric('steps-4b', [st.sun, st.diff, st.breeze, st.qb]);

    function syncStart() {
      const b = $('btn-start-4'); b.setAttribute('aria-pressed', String(st.on)); b.classList.toggle('on', st.on);
      b.querySelector('span').textContent = st.on ? 'Heater: ON' : 'Start';
    }
    function syncSun() {
      const b = $('btn-sun-4'); b.setAttribute('aria-pressed', String(st.sun)); b.classList.toggle('on', st.sun);
      b.querySelector('span').textContent = `Sun: ${st.sun ? 'ON' : 'OFF'}`;
    }

    function onEvent(name, d) {
      switch (name) {
        case 'heater':
          st.on = d.on; syncStart(); GameAudio.play(d.on ? 'activate' : 'click');
          if (d.on) tip('The heater is on! Watch the colours of the particles near the flame.');
          else if (st.warm) tip('The heater is off. The water slowly cools and the movement fades.');
          stepsA(); break;
        case 'warm':
          st.warm = true; stepsA(); GameAudio.play('click');
          tip('The water above the flame is getting warmer (orange). Now drag the purple crystal into the water to track the movement!');
          water.showCrystalHint(); break;
        case 'circ': tip('Look! Warm water rises in the middle and cooler water sinks at the sides. That circulation is a convection current.'); break;
        case 'crystal':
          st.crystal = true; stepsA(); GameAudio.play('click');
          tip(water.isOn() ? 'The purple dye is carried round by the moving water. Pause whenever you like and tap a particle.' : 'With the heater off, the dye hardly moves. Turn the heater on and see the difference!'); break;
        case 'crystalHint': tip('Drag the crystal into the water (or focus it and press Enter).'); break;
        case 'inspectNeedsPause': toast('Press Pause first, then tap a particle.', 'lock'); GameAudio.play('wrong'); break;
        case 'inspect':
          st.inspected = d.n; GameAudio.play('click'); stepsA();
          if (d.n === 2) { tip('Good inspecting! Warm (orange) particles rise and cool (blue) particles sink. Now answer the question.'); $('q4a').hidden = false; GameAudio.play('activate'); }
          else if (d.n < 2) tip('Now tap another particle and compare its temperature and direction.');
          break;
        case 'sun':
          st.sun = d.on; syncSun(); GameAudio.play(d.on ? 'activate' : 'click');
          if (d.on) tip('The Sun is shining. Compare the land and the sea temperatures!');
          stepsB(); break;
        case 'diff':
          st.diff = true; stepsB(); GameAudio.play('click');
          tip('The land warms up faster than the sea. The air above the hot land warms too. What will it do?'); break;
        case 'breeze':
          st.breeze = true; stepsB(); $('q4b').hidden = false; GameAudio.play('activate');
          tip('Warm air rises over the land, and cooler air from the sea flows in near the ground. Answer the question!'); break;
      }
      if (name === 'sun' || name === 'diff' || name === 'breeze') stepsB();
    }

    $('btn-start-4').addEventListener('click', () => water.setHeater(!water.isOn()));
    bindPauseButton($('btn-pause-4'), b => water.setPaused(b));
    $('btn-reset-4').addEventListener('click', () => {
      water.reset(); Object.assign(st, { on: false, warm: false, crystal: false, inspected: 0 });
      const pb = $('btn-pause-4'); pb.setAttribute('aria-pressed', 'false'); pb.querySelector('span').textContent = 'Pause';
      if (!P4.pa) { $('q4a').hidden = true; } syncStart(); stepsA(); water.showBurnerHint();
      tip('Experiment reset. Press Start to heat the water again!');
    });
    bindPauseButton($('btn-pause-4b'), b => breeze.setPaused(b));
    $('btn-sun-4').addEventListener('click', () => breeze.setSun(!breeze.isOn()));
    $('btn-ff-4b').addEventListener('click', () => {
      const b = $('btn-ff-4b'), fast = b.getAttribute('aria-pressed') !== 'true'; breeze.setSpeed(fast ? 4 : 1);
      b.setAttribute('aria-pressed', String(fast)); b.classList.toggle('on', fast); b.querySelector('span').textContent = fast ? 'Speed ×4' : 'Speed ×1';
    });
    $('btn-reset-4b').addEventListener('click', () => {
      breeze.reset(); Object.assign(st, { sun: false, diff: false, breeze: false }); syncSun();
      const pb = $('btn-pause-4b'); pb.setAttribute('aria-pressed', 'false'); pb.querySelector('span').textContent = 'Pause';
      if (!P4.pb) $('q4b').hidden = true; stepsB();
      tip('Reset. Switch the Sun on and compare the land and the sea.');
    });

    /* ---- questions ---- */
    $('q4a').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answerCardGeneric($('q4a'), b.dataset.ans, 'up',
      'Well done! Warmer water rises while cooler water moves down.', 'Try again! Watch the movement of water near the heater.', () => {
        st.qa = true; P4.pa = true; save(); stepsA(); $('key-4a').hidden = false; tab(1).classList.add('done');
        tab(2).classList.remove('locked'); tab(2).setAttribute('aria-disabled', 'false');
        GameAudio.play('complete'); toast('Part 1 complete! Part 2 is unlocked.', 'star');
        tip('Part 1 complete! Convection happens in liquids and gases. Next: convection in the air.');
      })));
    $('q4b').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answerCardGeneric($('q4b'), b.dataset.ans, 'sea',
      'Well done! Cool air from the sea moves in to replace the warm air rising over the land: a sea breeze.', 'Try again! Watch the air near the ground.', () => {
        st.qb = true; P4.pb = true; save(); stepsB(); $('key-4b').hidden = false; tab(2).classList.add('done');
        complete(4); refreshNext(); GameAudio.play('complete'); badge('convection', 'Badge earned: Convection Expert!');
        tip('Mission complete! You discovered how heat moves by convection in liquids and gases.');
        setTimeout(() => $('btn-next4').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 500);
      })));

    /* ---- parts ---- */
    function showPart(n, quiet) {
      if (n === 2 && !P4.pa) { GameAudio.play('wrong'); toast('Finish Part 1 first to unlock Part 2.', 'lock'); return; }
      tabs().forEach(t => { const on = +t.dataset.part === n; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      $('part-4a').classList.toggle('active', n === 1); $('part-4b').classList.toggle('active', n === 2);
      if (!quiet) { GameAudio.play('click'); tip(n === 1 ? 'Press Start to heat the water!' : 'Part 2: the Sun shines on a beach. Switch it on and watch the air!'); }
    }
    tabs().forEach(t => t.addEventListener('click', () => showPart(+t.dataset.part)));
    $('btn-to-part4b').addEventListener('click', () => showPart(2));

    function refreshNext() { setNextButton($('btn-next4'), $('next4-label'), !!P4.pb); }
    $('btn-next4').addEventListener('click', () => {
      if (!P4.pb) { GameAudio.play('wrong'); toast('Finish both experiments first.', 'lock'); const b = $('btn-next4'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      goTo(5);
    });

    register(4, {
      el: sceneEl,
      enter() {
        water.reset(); breeze.reset();
        Object.assign(st, { on: false, warm: false, crystal: false, inspected: 0, qa: !!P4.pa, sun: false, diff: false, breeze: false, qb: !!P4.pb });
        sceneEl.querySelectorAll('.chip.correct, .chip.wrong').forEach(b => b.classList.remove('correct', 'wrong'));
        sceneEl.querySelectorAll('[data-ans]').forEach(b => { b.disabled = false; });
        sceneEl.querySelectorAll('.qfeed').forEach(f => { f.textContent = ''; f.className = 'qfeed'; });
        ['q4a', 'q4b', 'key-4a', 'key-4b'].forEach(id => { $(id).hidden = true; });
        ['btn-pause-4', 'btn-pause-4b'].forEach(id => { const b = $(id); b.setAttribute('aria-pressed', 'false'); b.querySelector('span').textContent = 'Pause'; });
        tab(1).classList.toggle('done', !!P4.pa); tab(2).classList.toggle('done', !!P4.pb);
        const t2 = tab(2); t2.classList.toggle('locked', !P4.pa); t2.setAttribute('aria-disabled', String(!P4.pa));
        if (P4.pa) $('key-4a').hidden = false;
        if (P4.pb) $('key-4b').hidden = false;
        syncStart(); syncSun(); stepsA(); stepsB(); refreshNext(); showPart(1, true);
        ConvectionLab.start();
        tip(P4.pb ? 'You already finished this lab. Experiment again or continue!' : 'Welcome to the Convection Lab! Press Start to heat the water.');
      },
      leave() { ConvectionLab.stop(); }
    });
  }

  /* ==========================================================
     SCENE 5 – Radiation Lab
     Part 1: Sun, space and Earth (+ card challenge)  |  Part 2: dark vs shiny
     ========================================================== */
  function setupScene5() {
    const sceneEl = $('scene-5');
    if (!progress.s5) progress.s5 = {};
    const P5 = new Proxy({}, { get: (_, k) => progress.s5[k], set: (_, k, v) => { progress.s5[k] = v; return true; } });
    const st = { sun: false, near: false, far: false, again: false, air: false, ch: false, lamp: false, cmp: false, cam: false, q: false };
    const tip = text => { $('s5-avatar').src = 'assets/images/professor.webp'; typeText($('s5-tip-text'), text); $('s5-tip-sr').textContent = text; };
    sceneEl.querySelectorAll('.qcard button').forEach(b => b.setAttribute('data-silent', ''));
    RadiationLab.init(onEvent);
    const sunLab = RadiationLab.labs.sun, dark = RadiationLab.labs.dark;
    const tab = n => sceneEl.querySelector(`.part-tab[data-part="${n}"]`);
    const tabs = () => sceneEl.querySelectorAll('.part-tab');

    const stepsA = () => {
      markStepsGeneric('steps-5a', [st.sun, st.near && st.far, st.again, st.air, st.ch]);
      const ready = st.sun && st.near && st.far && st.again && st.air;
      if (ready && !st.ch && $('ch5').hidden) { $('ch5').hidden = false; GameAudio.play('activate'); tip('Now you can solve the challenge! Drag the correct card into the space between the Sun and the Earth.'); }
      sunLab.showObjHint(st.sun && !(st.near && st.far));
    };
    const stepsB = () => markStepsGeneric('steps-5b', [st.lamp, st.cmp, st.cam, st.q]);
    const syncBtn = (id, label, on) => { const b = $(id); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('on', on); b.querySelector('span').textContent = label; };

    function onEvent(name, d) {
      switch (name) {
        case 'sun':
          st.sun = st.sun || d.on; syncBtn('btn-sun-5', `Sun: ${d.on ? 'ON' : 'OFF'}`, d.on); GameAudio.play(d.on ? 'activate' : 'click');
          if (d.on && d.again) { st.again = true; tip('The Sun is back on and the energy waves travel across empty space again.'); }
          else if (d.on) tip('The Sun is on! Energy waves travel through empty space to the Earth and to the object.');
          else tip('The Sun is off. No waves, and the object slowly cools down.');
          stepsA(); break;
        case 'objNeedsSun': toast('Switch the Sun on first.', 'lock'); GameAudio.play('wrong'); break;
        case 'objTap': tip('Drag the object left or right along the rail (or use the arrow keys).'); break;
        case 'near': st.near = true; GameAudio.play('click'); tip('Close to the Sun the object receives more energy, so it gets hotter. Now try the far end!'); stepsA(); break;
        case 'far': st.far = true; GameAudio.play('click'); tip('Far from the Sun the object receives less energy, so it stays cooler.'); stepsA(); break;
        case 'air':
          if (d.on && d.sunOn) { st.air = true; tip('Even with air around, the object receives the same energy. Radiation does not need air!'); }
          else if (d.on) tip('Now switch the Sun on and watch what the air changes.');
          syncBtn('btn-air-5', `Air: ${d.on ? 'ON' : 'OFF'}`, d.on); GameAudio.play('click'); stepsA(); break;
        case 'lamp':
          st.lamp = st.lamp || d.on; syncBtn('btn-lamp-5', `Lamp: ${d.on ? 'ON' : 'OFF'}`, d.on); GameAudio.play(d.on ? 'activate' : 'click');
          if (d.on) tip('The lamp sends out heat radiation. Watch both cans. Which one heats up faster?');
          stepsB(); break;
        case 'compare':
          st.cmp = true; GameAudio.play('activate'); stepsB();
          tip('The black can is much hotter than the shiny one! Switch on the thermal camera to see the heat.'); break;
        case 'cam':
          if (d.on) { st.cam = true; if (!st.cmp) tip('The camera shows temperature as colours. Let the lamp run a little longer to compare.'); }
          syncBtn('btn-cam-5', `Thermal camera: ${d.on ? 'ON' : 'OFF'}`, d.on);
          if (d.on) { GameAudio.play('click'); }
          if (d.on && st.cmp && !st.q) { $('q5b').hidden = false; tip('Red means hotter and blue means cooler. Now answer the question!'); }
          stepsB(); break;
      }
    }

    $('btn-sun-5').addEventListener('click', () => sunLab.setSun(!sunLab.isOn()));
    $('btn-air-5').addEventListener('click', () => sunLab.setAir(!sunLab.isAir()));
    $('pow-5').addEventListener('input', e => {
      const n = +e.target.value; sunLab.setPower(n); $('pow-5-t').textContent = ['Low', 'Medium', 'High'][n - 1]; GameAudio.play('click');
    });
    bindPauseButton($('btn-pause-5a'), b => sunLab.setPaused(b));
    $('btn-reset-5a').addEventListener('click', () => {
      sunLab.reset(); Object.assign(st, { sun: false, near: false, far: false, again: false, air: false });
      syncBtn('btn-sun-5', 'Sun: OFF', false); syncBtn('btn-air-5', 'Air: OFF', false);
      $('pow-5').value = 2; $('pow-5-t').textContent = 'Medium';
      const pb = $('btn-pause-5a'); pb.setAttribute('aria-pressed', 'false'); pb.querySelector('span').textContent = 'Pause';
      if (!P5.pa) $('ch5').hidden = true; stepsA(); tip('Reset. Switch the Sun on and explore again!');
    });
    $('btn-lamp-5').addEventListener('click', () => dark.setLamp(!dark.isOn()));
    $('btn-cam-5').addEventListener('click', () => dark.setCam(!dark.isCam()));
    bindPauseButton($('btn-pause-5b'), b => dark.setPaused(b));
    $('btn-ff-5').addEventListener('click', () => {
      const b = $('btn-ff-5'), fast = b.getAttribute('aria-pressed') !== 'true'; dark.setSpeed(fast ? 4 : 1);
      b.setAttribute('aria-pressed', String(fast)); b.classList.toggle('on', fast); b.querySelector('span').textContent = fast ? 'Speed ×4' : 'Speed ×1';
    });
    $('btn-reset-5b').addEventListener('click', () => {
      dark.reset(); Object.assign(st, { lamp: false, cmp: false, cam: false });
      syncBtn('btn-lamp-5', 'Lamp: OFF', false); syncBtn('btn-cam-5', 'Thermal camera: OFF', false);
      const pb = $('btn-pause-5b'); pb.setAttribute('aria-pressed', 'false'); pb.querySelector('span').textContent = 'Pause';
      if (!P5.pb) $('q5b').hidden = true; stepsB(); tip('Reset. Switch on the heat lamp again.');
    });

    /* ---- card challenge: drag (or tap, then tap the box) ---- */
    const zone = $('zone5'); let picked = null;
    const cards = [...sceneEl.querySelectorAll('.rcard')];
    function select(c) { picked = c; cards.forEach(x => x.classList.toggle('sel', x === c)); zone.classList.toggle('ready', !!c); if (c) GameAudio.play('click'); }
    function place(c) {
      if (st.ch) return;
      const right = c.dataset.m === 'radiation', feed = $('ch5').querySelector('.qfeed');
      if (right) {
        st.ch = true; P5.pa = true; save(); GameAudio.play('correct');
        c.classList.add('correct'); zone.classList.add('ok'); $('zone5t').textContent = 'Radiation';
        feed.textContent = 'Excellent! Heat from the Sun reaches Earth through radiation.'; feed.className = 'qfeed ok';
        cards.forEach(x => { x.disabled = true; });
        $('key-5a').hidden = false; tab(1).classList.add('done'); tab(2).classList.remove('locked'); tab(2).setAttribute('aria-disabled', 'false');
        stepsA(); toast('Part 1 complete! Part 2 is unlocked.', 'star');
        tip('Part 1 complete! Radiation needs no material, so it crosses empty space.');
      } else {
        GameAudio.play('wrong'); c.classList.add('wrong'); setTimeout(() => c.classList.remove('wrong'), 900);
        zone.classList.add('bad'); setTimeout(() => zone.classList.remove('bad'), 700);
        feed.textContent = 'Think about how energy travels through empty space.'; feed.className = 'qfeed bad';
      }
      select(null);
    }
    cards.forEach(c => {
      c.addEventListener('click', () => { if (!c.disabled && !c._dragged) select(picked === c ? null : c); c._dragged = false; });
      c.addEventListener('pointerdown', e => {
        if (c.disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const sx = e.clientX, sy = e.clientY; let ghost = null;
        const mv = ev => {
          if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
            ghost = c.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); c._dragged = true; c.classList.add('lifted'); zone.classList.add('ready');
          }
          if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; zone.classList.toggle('hover', inside(ev)); ev.preventDefault(); }
        };
        const inside = ev => { const r = zone.getBoundingClientRect(); return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; };
        const up = ev => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
          if (ghost) { ghost.remove(); c.classList.remove('lifted'); zone.classList.remove('hover'); if (ev.type === 'pointerup' && inside(ev)) place(c); else zone.classList.toggle('ready', !!picked); setTimeout(() => { c._dragged = false; }, 0); }
        };
        window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      });
    });
    const zoneGo = () => { if (picked) place(picked); else { toast('Choose a card first: drag it here, or tap it.', 'hand'); GameAudio.play('wrong'); } };
    zone.addEventListener('click', zoneGo);
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoneGo(); } });

    $('q5b').querySelectorAll('[data-ans]').forEach(b => b.addEventListener('click', () => answerCardGeneric($('q5b'), b.dataset.ans, 'black',
      'Excellent! Dark, dull surfaces absorb more radiation. Shiny surfaces reflect it.', 'Not quite! Compare the temperatures of the two objects and try again.', () => {
        st.q = true; P5.pb = true; save(); stepsB(); $('key-5b').hidden = false; tab(2).classList.add('done');
        complete(5); refreshNext(); GameAudio.play('complete'); badge('radiation', 'Badge earned: Radiation Expert!');
        tip('Mission complete! You discovered how heat travels by radiation. Your next mission is unlocked.');
        setTimeout(() => $('btn-next5').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 500);
      })));

    function showPart(n, quiet) {
      if (n === 2 && !P5.pa) { GameAudio.play('wrong'); toast('Finish Part 1 first to unlock Part 2.', 'lock'); return; }
      tabs().forEach(t => { const on = +t.dataset.part === n; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
      $('part-5a').classList.toggle('active', n === 1); $('part-5b').classList.toggle('active', n === 2);
      if (!quiet) { GameAudio.play('click'); tip(n === 1 ? 'Switch the Sun on!' : 'Part 2: switch on the heat lamp and compare the two cans.'); }
    }
    tabs().forEach(t => t.addEventListener('click', () => showPart(+t.dataset.part)));
    $('btn-to-part5b').addEventListener('click', () => showPart(2));
    function refreshNext() { setNextButton($('btn-next5'), $('next5-label'), !!P5.pb); }
    $('btn-next5').addEventListener('click', () => {
      if (!P5.pb) { GameAudio.play('wrong'); toast('Finish both experiments first.', 'lock'); const b = $('btn-next5'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      goTo(6);
    });

    register(5, {
      el: sceneEl,
      enter() {
        sunLab.reset(); dark.reset(); picked = null;
        Object.assign(st, { sun: false, near: false, far: false, again: false, air: false, ch: !!P5.pa, lamp: false, cmp: false, cam: false, q: !!P5.pb });
        sceneEl.querySelectorAll('.chip.correct, .chip.wrong, .rcard').forEach(b => b.classList.remove('correct', 'wrong', 'sel', 'lifted'));
        sceneEl.querySelectorAll('[data-ans], .rcard').forEach(b => { b.disabled = false; });
        zone.classList.remove('ok', 'bad', 'ready', 'hover'); $('zone5t').textContent = 'Space between the Sun and the Earth';
        sceneEl.querySelectorAll('.qfeed').forEach(f => { f.textContent = ''; f.className = 'qfeed'; });
        ['ch5', 'q5b', 'key-5a', 'key-5b'].forEach(id => { $(id).hidden = true; });
        ['btn-pause-5a', 'btn-pause-5b'].forEach(id => { const b = $(id); b.setAttribute('aria-pressed', 'false'); b.querySelector('span').textContent = 'Pause'; });
        syncBtn('btn-sun-5', 'Sun: OFF', false); syncBtn('btn-air-5', 'Air: OFF', false); syncBtn('btn-lamp-5', 'Lamp: OFF', false); syncBtn('btn-cam-5', 'Thermal camera: OFF', false);
        $('pow-5').value = 2; $('pow-5-t').textContent = 'Medium';
        tab(1).classList.toggle('done', !!P5.pa); tab(2).classList.toggle('done', !!P5.pb);
        const t2 = tab(2); t2.classList.toggle('locked', !P5.pa); t2.setAttribute('aria-disabled', String(!P5.pa));
        if (P5.pa) $('key-5a').hidden = false; if (P5.pb) $('key-5b').hidden = false;
        stepsA(); stepsB(); refreshNext(); showPart(1, true); RadiationLab.start();
        tip(P5.pb ? 'You already finished this lab. Experiment again or continue!' : 'Welcome to the Radiation Lab! Switch the Sun on and watch the energy travel.');
      },
      leave() { RadiationLab.stop(); }
    });
  }

  /* ==========================================================
     SCENE 6 – Final Science Challenge
     5 rounds: 2 sorting rounds (drag / tap) + 3 multiple-choice rounds
     ========================================================== */
  function setupScene6() {
    const sceneEl = $('scene-6');
    if (!progress.s6) progress.s6 = {};
    const tip = text => { typeText($('s6-tip-text'), text); $('s6-tip-sr').textContent = text; };
    const R = S6_DATA.rounds;
    const st = { r: 0, q: 0, mistakes: [], stars: 0, points: 0, max: 0, busy: false, topics: {} };
    const rec = (t, ok) => { const a = st.topics[t] || (st.topics[t] = [0, 0]); a[1]++; if (ok) a[0]++; };
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const feed = (txt, ok) => { const f = $('s6-feed'); f.textContent = txt || ''; f.className = 'qfeed' + (txt ? (ok ? ' ok' : ' bad') : ''); };
    const ptsPerItem = r => R[r].type === 'sort' ? R[r].items.length : R[r].qs.length;

    function show(which) { ['s6-intro', 's6-play', 's6-result'].forEach(id => { $(id).hidden = id !== which; }); }
    function drawDots() {
      [...$('s6-dots').children].forEach((d, i) => { d.className = i < st.r ? 'done' : (i === st.r && !$('s6-play').hidden ? 'cur' : ''); });
      $('s6-stars').textContent = st.stars;
    }

    /* ---- generic drag-or-tap helper for the sorting rounds ---- */
    function enableSort(pool, bins, place) {
      let picked = null;
      const items = () => [...pool.querySelectorAll('.s6-item')];
      const select = c => { picked = c; items().forEach(x => x.classList.toggle('sel', x === c)); bins.forEach(b => b.classList.toggle('ready', !!c)); if (c) GameAudio.play('click'); };
      const binAt = ev => bins.find(b => { const r = b.getBoundingClientRect(); return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; });
      const bind = c => {
        c.addEventListener('click', () => { if (!c._dragged) select(picked === c ? null : c); c._dragged = false; });
        c.addEventListener('pointerdown', e => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const sx = e.clientX, sy = e.clientY; let ghost = null;
          const mv = ev => {
            if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { ghost = c.cloneNode(true); ghost.classList.add('ghost'); document.body.appendChild(ghost); c._dragged = true; c.classList.add('lifted'); bins.forEach(b => b.classList.add('ready')); }
            if (ghost) { ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px'; const hb = binAt(ev); bins.forEach(b => b.classList.toggle('hover', b === hb)); ev.preventDefault(); }
          };
          const up = ev => {
            window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
            if (ghost) { ghost.remove(); c.classList.remove('lifted'); bins.forEach(b => b.classList.remove('hover')); const hb = ev.type === 'pointerup' ? binAt(ev) : null; if (hb) place(c, hb); else bins.forEach(b => b.classList.toggle('ready', !!picked)); setTimeout(() => { c._dragged = false; }, 0); }
          };
          window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
        });
      };
      items().forEach(bind);
      bins.forEach(b => {
        const go = () => { if (picked) { const c = picked; select(null); place(c, b); } else { toast('Choose a card first: drag it here, or tap it.', 'hand'); GameAudio.play('wrong'); } };
        b.addEventListener('click', go);
        b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
      return { clear: () => select(null) };
    }

    function renderSort(rd) {
      const body = $('s6-body'); body.innerHTML = '';
      const pool = el('div', 's6-pool'); const binsWrap = el('div', 's6-bins'); binsWrap.style.setProperty('--n', rd.bins.length);
      const binEls = rd.bins.map(b => {
        const d = el('div', 's6-bin'); d.dataset.bin = b.id; d.tabIndex = 0; d.setAttribute('role', 'button');
        d.append(el('b', '', b.label), el('ul')); binsWrap.append(d); return d;
      });
      shuffle(rd.items).forEach(it => { const c = el('button', 's6-item', it.t); c.type = 'button'; c.dataset.b = it.b; c.dataset.silent = ''; c._it = it; pool.append(c); });
      body.append(pool, binsWrap);
      const ctl = enableSort(pool, binEls, (card, bin) => {
        if (st.busy) return;
        const it = card._it;
        if (it.b === bin.dataset.bin) {
          GameAudio.play('correct'); st.points += (card._miss ? 0.5 : 1); rec(rd.topicOf[it.b], !card._miss); card.remove();
          bin.querySelector('ul').append(el('li', '', it.t)); feed(it.why, true); tip(it.why);
          binEls.forEach(b => b.classList.remove('ready'));
          if (!pool.querySelector('.s6-item')) roundDone();
        } else {
          GameAudio.play('wrong'); st.mistakes[st.r]++; card._miss = true;
          card.classList.add('wrong'); setTimeout(() => card.classList.remove('wrong'), 900);
          bin.classList.add('bad'); setTimeout(() => bin.classList.remove('bad'), 700); feed(rd.bad, false);
        }
      });
    }

    function renderQ(rd) {
      const q = rd.qs[st.q], body = $('s6-body'); body.innerHTML = '';
      body.append(el('p', 's6-count', `Question ${st.q + 1} of ${rd.qs.length}`), el('p', 's6-q', q.q));
      const opts = el('div', 'opts col');
      let missed = false;
      q.o.forEach((txt, i) => {
        const b = el('button', 'chip', txt); b.type = 'button'; b.dataset.silent = '';
        b.addEventListener('click', () => {
          if (b.disabled) return;
          if (i === q.a) {
            GameAudio.play('correct'); b.classList.add('correct'); opts.querySelectorAll('button').forEach(x => { x.disabled = true; });
            st.points += missed ? 0.5 : 1; rec(q.t, !missed); feed(q.ok, true); tip(q.ok);
            if (st.q + 1 < rd.qs.length) showNext('Next question', () => { st.q++; renderRound(false); });
            else roundDone();
          } else {
            GameAudio.play('wrong'); missed = true; st.mistakes[st.r]++; b.classList.add('wrong'); b.disabled = true; feed(q.bad, false);
          }
        });
        opts.append(b);
      });
      body.append(opts);
    }

    function showNext(label, fn) {
      const b = $('btn-s6-next'); $('s6-next-label').textContent = label; b.hidden = false; b._fn = fn;
      setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 150);
    }
    $('btn-s6-next').addEventListener('click', () => { const f = $('btn-s6-next')._fn; $('btn-s6-next').hidden = true; if (f) f(); });

    function renderRound(fresh) {
      const rd = R[st.r];
      if (fresh) { st.q = 0; st.mistakes[st.r] = 0; }
      $('s6-rtitle').textContent = rd.title; $('s6-rdesc').textContent = rd.desc;
      feed(''); $('btn-s6-next').hidden = true; drawDots();
      rd.type === 'sort' ? renderSort(rd) : renderQ(rd);
      if (fresh) tip(rd.type === 'sort' ? 'Drag each card into the correct box. You can also tap a card, then tap a box.' : 'Read carefully and choose the best answer.');
    }
    function roundDone() {
      const gained = st.mistakes[st.r] <= 1;
      if (gained) st.stars++;
      GameAudio.play('complete'); drawDots();
      const last = st.r === R.length - 1;
      tip(gained ? 'Round complete! You earned a star.' : 'Round complete! A few mistakes this time, but you are learning.');
      if (gained) toast('Star earned!', 'star');
      showNext(last ? 'See my results' : 'Next round', () => { if (last) finish(); else { st.r++; renderRound(true); } });
    }

    function finish() {
      const total = R.reduce((s, r, i) => s + ptsPerItem(i), 0);
      const rank = st.stars >= 5 ? 'Heat Transfer Master!' : st.stars >= 3 ? 'Heat Detective!' : 'Junior Scientist';
      $('s6-rank').textContent = rank;
      $('s6-resline').textContent = `You earned ${st.stars} of 5 stars.`;
      $('s6-score').textContent = `Score: ${Math.round(st.points)} / ${total}`;
      [...$('s6-starrow').children].forEach((s, i) => s.classList.toggle('on', i < st.stars));
      progress.s6.best = Math.max(progress.s6.best || 0, st.stars); progress.s6.done = true;
      progress.s6.report = { stars: st.stars, points: st.points, total, topics: JSON.parse(JSON.stringify(st.topics)), rounds: st.mistakes.slice(), date: Date.now() }; save();
      complete(6); show('s6-result'); r6dots(); GameAudio.play('achievement'); confetti(st.stars >= 3 ? 120 : 60);
      badge('graduate', 'Badge earned: Lab Graduate!');
      if (st.stars >= 5) setTimeout(() => badge('master', 'Badge earned: Heat Transfer Master!'), 2800);
      tip(st.stars >= 3 ? 'Fantastic work, scientist! You understand how heat moves.' : 'Good effort! Play again to earn more stars.');
      $('stage').scrollTop = 0;
    }
    const r6dots = () => { [...$('s6-dots').children].forEach(d => { d.className = 'done'; }); $('s6-stars').textContent = st.stars; };

    function start() {
      Object.assign(st, { r: 0, q: 0, mistakes: [0, 0, 0, 0, 0], stars: 0, points: 0, topics: {} });
      show('s6-play'); renderRound(true);
    }
    $('btn-s6-start').addEventListener('click', () => { GameAudio.play('activate'); start(); });
    $('btn-s6-again').addEventListener('click', () => { GameAudio.play('activate'); start(); $('stage').scrollTop = 0; });
    $('btn-s6-home').addEventListener('click', () => goTo(1));
    $('btn-s6-cert').addEventListener('click', () => openReport());

    register(6, {
      el: sceneEl,
      enter() {
        Object.assign(st, { r: 0, q: 0, mistakes: [0, 0, 0, 0, 0], stars: 0, points: 0 });
        show('s6-intro'); drawDots(); $('s6-stars').textContent = progress.s6.best || 0;
        tip(progress.s6.done ? 'Welcome back! Can you beat your best score?' : 'Welcome to the final challenge! Five rounds, up to five stars. Press START!');
      }
    });
  }

  /* pause the simulation when the tab is hidden */
  document.addEventListener('visibilitychange', () => {
    if (current === 1) document.hidden ? LabSim.stop() : LabSim.start();
    if (current === 2) document.hidden ? StationSims.stop() : StationSims.start();
    if (current === 3) document.hidden ? ConductionLab.stop() : ConductionLab.start();
    if (current === 4) document.hidden ? ConvectionLab.stop() : ConvectionLab.start();
    if (current === 5) document.hidden ? RadiationLab.stop() : RadiationLab.start();
  });

  function init() {
    setupAudio(); setupTools(); buildNav(); setupScene1(); setupScene2(); setupScene3(); setupScene4(); setupScene5(); setupScene6();
    goTo(1);
    I18n.init();
  }

  window.addEventListener('DOMContentLoaded', init);
  return { register, goTo, complete, toast, tip, progress: () => progress };
})();
