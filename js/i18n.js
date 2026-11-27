/* ==========================================================
   i18n.js  –  English / Arabic switch (no libraries)
   - Every visible text is looked up in the dictionary (lang-ar.js), keyed by its English text.
   - Static page text is translated in place and restored when switching back.
   - Text written later by the game (tips, feedback, readouts) is translated by a MutationObserver.
   - Arabic switches the page to right-to-left; the simulation drawings stay left-to-right.
   ========================================================== */
const I18n = (() => {
  const KEY = 'hta.lang.v1';
  const dict = {};
  const INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'BR']);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'SYMBOL', 'DEFS', 'TITLE']);
  const ATTRS = ['aria-label', 'alt', 'title', 'placeholder'];
  const origHTML = new Map(), outHTML = new Map(), origText = new Map(), origAttr = new Map();
  let lang = 'en', observer = null;
  const listeners = [];

  const norm = s => s.replace(/\s+/g, ' ').trim();
  const hasWords = s => /[A-Za-z]{2}/.test(s);
  function addDict(o) { Object.assign(dict, o); }

  /** Find the Arabic text for an English string (or null). */
  function lookup(s) {
    const k = norm(s);
    if (!k || !hasWords(k)) return null;
    if (dict[k] !== undefined) return dict[k];
    const nums = [];
    const nk = k.replace(/\d+(?:\.\d+)?/g, m => { nums.push(m); return '#'; });
    if (nk !== k && dict[nk] !== undefined) { let i = 0; return dict[nk].replace(/#/g, () => (nums[i] !== undefined ? nums[i++] : '#')); }
    let m = k.match(/^Scene (\d+): (.+?)(?: \((locked|completed)\))?$/);
    if (m) {
      const t = dict[m[2]];
      if (t) return `المشهد ${m[1]}: ${t}${m[3] === 'locked' ? ' (مقفل)' : m[3] === 'completed' ? ' (مكتمل)' : ''}`;
    }
    return null;
  }
  const t = s => (lang === 'ar' ? (lookup(s) ?? s) : s);

  /* ---- translate one element / subtree ---- */
  function isLeaf(el) { for (const c of el.children) if (!INLINE.has(c.tagName)) return false; return true; }

  function translateElement(el, fromMutation) {
    if (!(el instanceof Element) || SKIP.has(el.tagName.toUpperCase()) || el.dataset.en !== undefined) return;
    translateAttrs(el);
    if (isLeaf(el)) {
      if (!el.childNodes.length) return;
      const cur = el.innerHTML, tr = lookup(cur);
      if (tr !== null) {
        if (tr !== cur) { origHTML.set(el, cur); outHTML.set(el, tr); el.innerHTML = tr; }
      } else if (fromMutation && origHTML.has(el) && outHTML.get(el) !== cur) { origHTML.delete(el); outHTML.delete(el); }
      return;
    }
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) {
        const raw = n.data, tr = lookup(raw);
        if (tr !== null) { const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0]; origText.set(n, raw); n.data = lead + tr + trail; }
      } else if (n.nodeType === 1) translateElement(n, fromMutation);
    });
  }
  function translateAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute(a); if (!v) continue;
      const tr = lookup(v);
      if (tr !== null && tr !== v) { let rec = origAttr.get(el); if (!rec) origAttr.set(el, rec = {}); rec[a] = v; el.setAttribute(a, tr); }
    }
  }

  function observe() {
    if (observer || typeof MutationObserver === 'undefined') return;
    observer = new MutationObserver(records => {
      if (lang !== 'ar') return;
      const els = new Set(); let attrs = [];
      records.forEach(r => {
        if (r.type === 'characterData') { if (r.target.parentElement) els.add(r.target.parentElement); }
        else if (r.type === 'childList') { els.add(r.target); }
        else if (r.type === 'attributes') attrs.push(r.target);
      });
      els.forEach(e => { if (e.isConnected) translateElement(e, true); });
      attrs.forEach(translateAttrs);
      observer.takeRecords();            // ignore the changes we just made
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  const stopObserve = () => { if (observer) { observer.disconnect(); observer = null; } };

  /* ---- switching ---- */
  function restore() {
    origHTML.forEach((h, el) => { if (el.isConnected) el.innerHTML = h; });
    origText.forEach((d, n) => { n.data = d; });
    origAttr.forEach((rec, el) => { for (const a in rec) el.setAttribute(a, rec[a]); });
    origHTML.clear(); outHTML.clear(); origText.clear(); origAttr.clear();
  }
  function setLang(l, silent) {
    lang = l === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    stopObserve(); restore();
    const root = document.documentElement;
    root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (lang === 'ar') {
      translateElement(document.body, false);
      document.title = lookup('Heat Transfer Adventure') || document.title;
      observe();
    } else document.title = 'Heat Transfer Adventure';
    document.querySelectorAll('[data-en]').forEach(n => { n.textContent = lang === 'ar' ? (lookup(n.dataset.en) ?? n.dataset.en) : n.dataset.en; });
    const b = document.getElementById('btn-lang');
    if (b) { b.querySelector('span').textContent = lang === 'ar' ? 'EN' : 'عربي'; b.setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'); }
    if (!silent) listeners.forEach(f => f(lang));
  }
  function init() {
    let saved = 'en'; try { saved = localStorage.getItem(KEY) || 'en'; } catch (e) {}
    const b = document.getElementById('btn-lang');
    if (b) b.addEventListener('click', () => { setLang(lang === 'ar' ? 'en' : 'ar'); if (window.GameAudio) GameAudio.play('click'); });
    setLang(saved, true);
  }
  return { addDict, t, init, setLang, getLang: () => lang, onChange: f => listeners.push(f) };
})();
