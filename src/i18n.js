/* ==================== EN / ID language switch ====================
   English is the source text. Indonesian comes from id.json, keyed by the English string.
   Text nodes and a few attributes are swapped in place; the originals are kept so English
   can be restored, and new content rendered by scripts is translated as it appears. */
(() => {
  const I = /*@include id.json*/, T = I.t;
  const ATTRS = ['aria-label', 'placeholder', 'alt', 'title'];
  const orig = new WeakMap(), shown = new WeakMap();
  let lang = 'en';
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const RULES = [
    [/^Stop (\d+) of (\d+)$/, (m, a, b) => `Pemberhentian ${a} dari ${b}`],
    [/^(\d+) of (\d+)$/, (m, a, b) => `${a} dari ${b}`],
    [/^(\d+) of (\d+): (.+)$/, (m, a, b, c) => `${a} dari ${b}: ${tr(c)}`],
    [/^(\d+) \/ (\d+)$/, m => m],
    [/^Stage (\d+)$/, (m, a) => `Tahap ${a}`],
    [/^Service (\d+)$/, (m, a) => `Layanan ${a}`],
    [/^On record \((\d+)\)$/, (m, a) => `Tercatat (${a})`],
    [/^(\d+) surveys?$/, (m, a) => `${a} survei`],
    [/^(\d+) engagements?$/, (m, a) => `${a} pekerjaan`],
    [/^Showing all (\d+) (services|capabilities|organizations)\.$/, (m, a, b) => `Menampilkan semua ${a} ${{ services: 'layanan', capabilities: 'kemampuan', organizations: 'organisasi' }[b]}.`],
    [/^Showing (\d+) of (\d+) (services|capabilities): (.+)\.$/, (m, a, b, c, d) => `Menampilkan ${a} dari ${b} ${c === 'services' ? 'layanan' : 'kemampuan'}: ${tr(d[0].toUpperCase() + d.slice(1)).toLowerCase()}.`],
    [/^Photo (\d+): (.+)$/, (m, a, b) => `Foto ${a}: ${tr(b)}`],
    [/^Highlight (\d+): (.+)$/, (m, a, b) => `Sorotan ${a}: ${tr(b)}`],
    [/^Map marker for (.+)$/, (m, a) => `Penanda peta untuk ${tr(a)}`],
    [/^· (.+)$/, (m, a) => `· ${tr(a)}`],
    [/^(\d+) departments: (.+)$/, (m, a, b) => `${a} departemen: ${b.split(' · ').map(tr).join(' · ')}`],
  ];
  function tr(s) {
    const k = norm(s);
    if (!k) return s;
    if (T[k] !== undefined) return T[k];
    for (const [re, f] of RULES) { const m = k.match(re); if (m) return f(...m); }
    if (k.includes(', ')) { const parts = k.split(', '); if (parts.some(p => T[p] !== undefined)) return parts.map(p => T[p] !== undefined ? T[p] : p).join(', '); }
    return s;
  }
  const keepWs = (src, out) => src.match(/^\s*/)[0] + out + src.match(/\s*$/)[0];
  const skip = n => { const p = n.parentNode; return !p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.nodeName) || p.closest('.roll-slot,[data-no-i18n]'); };
  function doText(n) {
    if (skip(n)) return;
    const cur = n.nodeValue;
    if (shown.get(n) !== cur) orig.set(n, cur);      // the script changed it: the new value is the source
    const src = orig.get(n);
    const out = lang === 'id' ? keepWs(src, tr(src)) : src;
    if (out !== cur) n.nodeValue = out;
    shown.set(n, out);
  }
  function doAttrs(e) {
    if (!e.getAttribute) return;
    const store = e._i18n || (e._i18n = {});
    ATTRS.forEach(a => {
      const v = e.getAttribute(a); if (v == null || v.startsWith('data:')) return;
      if (!store[a] || store[a].shown !== v) store[a] = { src: v };
      const out = lang === 'id' ? tr(store[a].src) : store[a].src;
      if (out !== v) e.setAttribute(a, out);
      store[a].shown = out;
    });
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) n.nodeType === 3 ? doText(n) : doAttrs(n);
  }
  let busy = false;
  const mo = new MutationObserver(list => {
    if (busy || lang === 'en') return;
    busy = true;
    list.forEach(m => {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doAttrs(m.target);
      else m.addedNodes.forEach(walk);
    });
    busy = false;
  });
  /* word roll headings: swap the rolling words too */
  const rolls = [...document.querySelectorAll('.roll[data-roll]')];
  rolls.forEach(r => { r._en = r.dataset.roll; });
  function setRolls() {
    rolls.forEach(r => {
      const words = (lang === 'id' ? I.roll : r._en).split('|');
      r.dataset.roll = words.join('|');
      if (r._words) r._words.splice(0, r._words.length, ...words);
      if (r._next) r._next(); else { const s = r.querySelector('.roll-slot'); if (s) s.textContent = words[words.length - 1]; }
    });
    dispatchEvent(new Event('resize'));
  }
  const btns = [...document.querySelectorAll('.lang-btn')], trig = document.getElementById('langBtn');
  function set(l, save) {
    lang = l;
    document.documentElement.lang = l;
    busy = true; walk(document.body); busy = false;
    btns.forEach(b => b.setAttribute('aria-checked', b.dataset.lang === l));
    if (trig) { trig.querySelector('.lang-cur').textContent = l.toUpperCase(); trig.setAttribute('aria-label', l === 'id' ? 'Pilih bahasa, saat ini Bahasa Indonesia' : 'Choose language, currently English'); }
    setRolls();
    if (save) try { localStorage.setItem('geoace-lang', l); } catch (e) {}
    dispatchEvent(new CustomEvent('geoace:lang', { detail: l }));
  }
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  /* menu button: opens a two-item menu (EN, ID); arrows move, Esc closes and returns focus */
  const list = document.getElementById('langList');
  const open = (focusIdx) => {
    list.hidden = false; trig.setAttribute('aria-expanded', 'true');
    const i = focusIdx != null ? focusIdx : Math.max(0, btns.findIndex(b => b.dataset.lang === lang));
    btns[(i + btns.length) % btns.length].focus();
  };
  const close = (refocus) => { if (list.hidden) return; list.hidden = true; trig.setAttribute('aria-expanded', 'false'); if (refocus) trig.focus(); };
  if (trig && list) {
    trig.addEventListener('click', () => (list.hidden ? open() : close(false)));
    trig.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); open(0); }
      if (e.key === 'ArrowUp') { e.preventDefault(); open(btns.length - 1); }
    });
    list.addEventListener('keydown', e => {
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
      else if (e.key === 'Home') { e.preventDefault(); btns[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); btns[btns.length - 1].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); close(true); }
      else if (e.key === 'Tab') close(false);
    });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#langMenu')) close(false); });
  }
  btns.forEach(b => b.addEventListener('click', () => { if (b.dataset.lang !== lang) set(b.dataset.lang, true); close(true); }));
  let saved = 'en'; try { saved = localStorage.getItem('geoace-lang') || 'en'; } catch (e) {}
  if (saved === 'id') set('id', false);
})();
