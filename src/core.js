/* GeoACE motion core: spring engine + Morph Tooltip, Spring Select, Expand List.
   Rebuilt in plain JS from designbookmark.com/motion (same spring maths, same
   stiffness/damping values). No autoplay: everything moves only when a visitor acts. */
window.Motion = (() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = (x, k = 400, c = 30) => ({ x, v: 0, t: x, k, c });
  const tune = (s, k, c) => { s.k = k; s.c = c; };
  // reduced motion: springs jump straight to their target, nothing slides
  const step = (s, dt) => {
    if (reduce) { s.x = s.t; s.v = 0; return; }
    const a = -s.k * (s.x - s.t) - s.c * s.v; s.v += a * dt; s.x += s.v * dt;
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const token = (n, f = '') => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || f;
  const num = (n, f) => parseFloat(token(n, String(f)));
  const spring = (n, f) => token(n, f).split(/\s+/).map(Number);

  const timers = [];
  const after = (sec, fn) => { const t = { t: sec, fn }; timers.push(t); return t; };
  const cancel = t => { const i = timers.indexOf(t); if (i > -1) timers.splice(i, 1); };

  const comps = [];
  let last = performance.now();
  function loop(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
    for (let i = timers.length - 1; i >= 0; i--) if ((timers[i].t -= dt) <= 0) timers.splice(i, 1)[0].fn();
    for (let k = 0; k < 4; k++) comps.forEach(c => c.frame(dt / 4));
    comps.forEach(c => c.render());
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  return { reduce, S, tune, step, clamp, token, num, spring, after, cancel, register: c => comps.push(c) };
})();

/* ---------- Morph Tooltip ----------
   One tooltip serves a set of anchors. First hover pops it in place; after that it
   travels: the edge facing the new anchor is stiff (lead), the other soft (trail),
   so it stretches across and settles at the new label's width. Labels slide out
   the way they came, the tail follows on its own spring. Leaving waits 0.14 s so
   crossing a gap never flickers.
   opts: { box, tip, tail, labels[], anchors[] (fn -> {x,y} in box px), hl?, hlRect? } */
function morphTooltip(opts) {
  const { S, tune, step, clamp, after, cancel, spring } = Motion;
  const { box, tip, tail } = opts;
  const LEAD = spring('--spring-lead', '620 36'), TRAIL = spring('--spring-trail', '190 19');
  const labs = opts.labels.map(el => ({ el, o: S(0, ...spring('--spring-fade', '420 32')), dir: 0, w: 96 }));
  const TL = S(0, ...LEAD), TR = S(0, ...LEAD), TX = S(0, 300, 22), TY = S(0, 300, 22);
  const HL = S(0, ...LEAD), HR = S(0, ...LEAD);
  const A = S(0, 420, 24);
  let cur = -1, hideT = null;

  function place(i, snap) {
    const a = opts.anchors[i](), half = labs[i].w / 2;
    const to = [[TL, a.x - half], [TR, a.x + half], [TX, a.x], [TY, a.y]];
    if (opts.hlRect) { const r = opts.hlRect(i); to.push([HL, r.l], [HR, r.r]); }
    to.forEach(([s, v]) => { s.t = v; if (snap) { s.x = v; s.v = 0; } });
  }
  const measure = () => { labs.forEach(l => { l.w = l.el.offsetWidth || l.w; }); if (cur > -1) place(cur, false); };
  measure();
  if (document.fonts) document.fonts.ready.then(measure);
  addEventListener('resize', measure);

  function point(i) {
    if (hideT) { cancel(hideT); hideT = null; }
    if (i === cur) { A.t = 1; return; }
    const dir = cur < 0 ? 0 : Math.sign(opts.anchors[i]().x - opts.anchors[cur]().x) || 1;
    if (A.x < .3) {
      place(i, true);
      labs.forEach((l, k) => { l.o.x = l.o.t = k === i ? 1 : 0; l.o.v = 0; l.dir = 0; });
    } else {
      const right = dir >= 0;
      [TR, HR].forEach(s => tune(s, ...(right ? LEAD : TRAIL)));
      [TL, HL].forEach(s => tune(s, ...(right ? TRAIL : LEAD)));
      place(i, false);
      labs.forEach((l, k) => {
        if (k === i) { l.dir = dir; l.o.t = 1; }
        else if (l.o.t === 1) { l.dir = -dir; l.o.t = 0; }
      });
    }
    cur = i; A.t = 1;
  }
  function leave(now) {
    if (hideT) cancel(hideT);
    const hide = () => { hideT = null; A.t = 0; cur = -1; };
    if (now) hide(); else hideT = after(.14, hide);
  }

  Motion.register({
    frame(dt) { [TL, TR, TX, TY, HL, HR, A].forEach(s => step(s, dt)); labs.forEach(l => step(l.o, dt)); },
    render() {
      const a = clamp(A.x, 0, 1.15), op = clamp(A.x, 0, 1), bw = box.clientWidth;
      const l0 = Math.min(TL.x, TR.x - 30), w = TR.x - l0;
      const l = clamp(l0, 4, Math.max(4, bw - 4 - w));      // stay inside the box
      const top = TY.x - (opts.gap || 14) - 34;
      tip.style.width = w.toFixed(2) + 'px';
      tip.style.opacity = op.toFixed(3);
      tip.style.visibility = op < .01 ? 'hidden' : 'visible';
      tip.style.transform = `translate(${l.toFixed(2)}px,${(top + (1 - a) * 6).toFixed(2)}px) scale(${(.72 + .28 * a).toFixed(4)})`;
      const tx = clamp(TX.x, l + 12, l + w - 12);
      tail.style.opacity = op.toFixed(3);
      tail.style.transform = `translate(${(tx - 6).toFixed(2)}px,${(top + 28 + (1 - a) * 8).toFixed(2)}px) rotate(45deg) scale(${a.toFixed(3)})`;
      if (opts.hl) {
        const hx = Math.min(HL.x, HR.x - 20), hr = Math.max(HR.x, hx + 20);
        opts.hl.style.opacity = op.toFixed(3);
        opts.hl.style.width = (hr - hx).toFixed(2) + 'px';
        opts.hl.style.transform = `translateX(${hx.toFixed(2)}px)`;
      }
      labs.forEach(lb => {
        const o = clamp(lb.o.x, 0, 1);
        lb.el.style.opacity = o.toFixed(3);
        lb.el.style.transform = `translateX(calc(-50% + ${(lb.dir * (1 - o) * 14).toFixed(2)}px))`;
        lb.el.style.filter = o > .02 && o < .98 ? `blur(${((1 - o) * 3).toFixed(2)}px)` : 'none';
      });
    },
  });
  return { point, leave, get current() { return cur; } };
}

/* ---------- Spring Select ----------
   A form select. The menu's height is a spring, so it drops with a small
   overshoot; rows fall in one after another; the hover highlight has a stiff
   leading edge and a soft trailing edge, so it stretches between rows. Picking a
   row draws its check, rolls the new value up into the trigger and folds the
   menu away. Keys: Enter/Space/arrows open, arrows move, Enter picks, Esc closes,
   Tab closes and moves on. The value lives in a hidden input so the form reads it. */
function springSelect(root, { onChange } = {}) {
  const { S, tune, step, clamp, after } = Motion;
  const trig = root.querySelector('.ss-trig'), menu = root.querySelector('.ss-menu'), hl = root.querySelector('.ss-hl');
  const chev = root.querySelector('.ss-chev'), input = root.querySelector('input[type=hidden]');
  const slots = [...root.querySelectorAll('.ss-slot')];
  const opts = [...root.querySelectorAll('.ss-opt')].map((el, i) => ({
    el, i, name: el.querySelector('b').textContent, num: el.querySelector('.ss-num').textContent,
    tick: el.querySelector('.ss-tick path'), s: S(0, 300, 24), k: S(0, 260, 26),
  }));
  const ROW = 44, PAD = 6, MH = PAD * 2 + ROW * opts.length;
  const H = S(0, 300, 23), C = S(0, 300, 18), O = S(0, 400, 34), TS = S(1, 500, 18), R = S(1, 340, 26);
  const HT = S(PAD, 620, 36), HB = S(PAD + ROW, 620, 36), HO = S(0, 400, 32);
  let open = false, sel = -1, hov = -1, front = 0;

  function hover(i, snap) {
    if (i === hov || i < 0 || i >= opts.length) return;
    const top = PAD + i * ROW;
    if (snap || hov < 0) { HT.x = HT.t = top; HB.x = HB.t = top + ROW; HT.v = HB.v = 0; }
    else { const down = i > hov; tune(down ? HB : HT, 620, 36); tune(down ? HT : HB, 200, 20); HT.t = top; HB.t = top + ROW; }
    opts.forEach(p => p.el.classList.toggle('active', p.i === i));
    hov = i; HO.t = 1;
    trig.setAttribute('aria-activedescendant', opts[i].el.id);
  }
  function setOpen(o) {
    if (open === o) return;
    open = o; root.classList.toggle('open', o);
    trig.setAttribute('aria-expanded', o);
    H.t = o ? MH : 0; C.t = o ? 1 : 0; O.t = o ? 1 : 0;
    const n = opts.length;
    opts.forEach((p, i) => after(o ? .05 + i * Motion.num('--stagger', 45) / 1000 : (n - 1 - i) * .02, () => { p.s.t = open ? 1 : 0; }));
    if (o) hover(Math.max(sel, 0), true);
    else { hov = -1; HO.t = 0; trig.removeAttribute('aria-activedescendant'); opts.forEach(p => p.el.classList.remove('active')); }
  }
  function select(i) {
    if (i !== sel) {
      sel = i; front ^= 1;
      const s = slots[front];
      s.querySelector('.ss-num').textContent = opts[i].num;
      s.querySelector('b').textContent = opts[i].name;
      s.classList.remove('ph');
      R.x = 0; R.v = 0; R.t = 1;
      input.value = opts[i].name;
      onChange && onChange(opts[i].name);
    }
    opts.forEach(p => { p.k.t = p.i === sel ? 1 : 0; p.el.setAttribute('aria-selected', p.i === sel); });
    TS.x = .955;
    after(.24, () => setOpen(false));
  }
  trig.addEventListener('click', () => { TS.x = .965; setOpen(!open); });
  opts.forEach(p => {
    p.el.addEventListener('pointermove', () => { if (open) hover(p.i); });
    p.el.addEventListener('click', () => { if (open) select(p.i); });
  });
  addEventListener('pointerdown', e => { if (open && !e.composedPath().includes(root)) setOpen(false); });
  trig.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (!open) setOpen(true); else hover(hov + (k === 'ArrowDown' ? 1 : -1)); }
    else if (k === 'Home' && open) { e.preventDefault(); hover(0); }
    else if (k === 'End' && open) { e.preventDefault(); hover(opts.length - 1); }
    else if ((k === 'Enter' || k === ' ') && open && hov > -1) { e.preventDefault(); select(hov); }
    else if (k === 'Escape' && open) { e.preventDefault(); setOpen(false); }
    else if (k === 'Tab' && open) setOpen(false);
  });

  Motion.register({
    frame(dt) { [H, C, O, TS, R, HT, HB, HO].forEach(s => step(s, dt)); opts.forEach(p => { step(p.s, dt); step(p.k, dt); }); },
    render() {
      trig.style.transform = `scale(${TS.x.toFixed(4)})`;
      chev.style.transform = `rotate(${(180 * C.x).toFixed(2)}deg)`;
      const h = Math.max(0, H.x), o = clamp(O.x, 0, 1);
      menu.style.height = h.toFixed(2) + 'px';
      menu.style.opacity = o.toFixed(3);
      menu.style.visibility = h < 1 ? 'hidden' : 'visible';
      menu.style.pointerEvents = open ? 'auto' : 'none';
      menu.style.transform = `scaleX(${(.9 + .1 * clamp(H.x / MH, 0, 1.06)).toFixed(4)})`;
      opts.forEach(p => {
        p.el.style.opacity = clamp(p.s.x, 0, 1).toFixed(3);
        p.el.style.transform = `translateY(${((p.s.x - 1) * 14).toFixed(2)}px)`;
        p.tick.style.strokeDashoffset = (22 * (1 - clamp(p.k.x, 0, 1))).toFixed(2);
      });
      hl.style.opacity = (clamp(HO.x, 0, 1) * o).toFixed(3);
      const ht = clamp(Math.min(HT.x, HB.x - 16), PAD, MH - PAD - 16), hb = clamp(HB.x, ht + 16, MH - PAD);
      hl.style.height = (hb - ht).toFixed(2) + 'px';
      hl.style.transform = `translateY(${ht.toFixed(2)}px)`;
      const r = R.x, a = slots[front], b = slots[front ^ 1];
      a.style.opacity = clamp(r, 0, 1).toFixed(3);
      a.style.transform = `translateY(${((1 - r) * 20).toFixed(2)}px)`;
      b.style.opacity = clamp(1 - r, 0, 1).toFixed(3);
      b.style.transform = `translateY(${(-r * 20).toFixed(2)}px)`;
    },
  });
  return { get value() { return input.value; }, focus: () => trig.focus() };
}

/* ---------- Expand List ----------
   Rows that open into a detail card. One progress spring per row drives height,
   art size and corner, title and tag position. The chosen row rides up to the top
   while the others sink and fade; click again (or Esc) to fold it back. */
function expandList(list) {
  const { S, step, clamp, after } = Motion;
  const els = [...list.querySelectorAll('.ex')];
  const ROW = 72, GAP = 8, LIST_H = els.length * ROW + (els.length - 1) * GAP;
  const rows = els.map((el, i) => ({
    el, i, btn: el.querySelector('.ex-hit'),
    art: el.querySelector('.ex-art'), head: el.querySelector('.ex-head'),
    tag: el.querySelector('.ex-tag'), more: el.querySelector('.ex-more'),
    p: S(0, 240, 21), a: S(0, 260, 28), y: S(i * (ROW + GAP), 300, 26), o: S(1, 300, 30), s: S(1, 300, 26),
  }));
  const LH = S(LIST_H, 240, 21);
  let open = -1;
  const full = r => 176 + r.more.offsetHeight + 16;

  function show(i) {
    open = i;
    rows.forEach(r => {
      const home = r.i * (ROW + GAP);
      r.btn.setAttribute('aria-expanded', r.i === i);
      r.el.inert = i >= 0 && r.i !== i;
      r.more.inert = r.i !== i;
      if (i < 0) { r.p.t = 0; r.a.t = 0; r.y.t = home; r.o.t = 1; r.s.t = 1; return; }
      if (r.i === i) { r.p.t = 1; r.y.t = 0; r.o.t = 1; r.s.t = 1; after(.16, () => { if (open === i) r.a.t = 1; }); r.el.style.zIndex = 2; }
      else { r.a.t = 0; r.p.t = 0; r.o.t = 0; r.s.t = .94; r.y.t = home + (r.i < i ? -24 : 24); r.el.style.zIndex = 1; }
    });
    LH.t = i < 0 ? LIST_H : Math.max(LIST_H, full(rows[i]));
  }
  rows.forEach(r => { r.more.inert = true; r.btn.addEventListener('click', () => show(open === r.i ? -1 : r.i)); });
  list.addEventListener('keydown', e => { if (e.key === 'Escape' && open > -1) { const r = rows[open]; show(-1); r.btn.focus(); } });

  Motion.register({
    frame(dt) { step(LH, dt); rows.forEach(r => [r.p, r.a, r.y, r.o, r.s].forEach(s => step(s, dt))); },
    render() {
      const W = list.offsetWidth;
      list.style.height = LH.x.toFixed(2) + 'px';
      rows.forEach(r => {
        const p = r.p.x, q = clamp(p, 0, 1);
        r.el.style.height = (ROW + p * (full(r) - ROW)).toFixed(2) + 'px';
        r.el.style.transform = `translateY(${r.y.x.toFixed(2)}px) scale(${r.s.x.toFixed(4)})`;
        r.el.style.opacity = clamp(r.o.x, 0, 1).toFixed(3);
        r.el.style.pointerEvents = r.o.t > .5 ? 'auto' : 'none';
        r.art.style.width = (48 + q * (W - 24 - 48)).toFixed(2) + 'px';
        r.art.style.height = Math.max(48, 48 + p * 56).toFixed(2) + 'px';
        r.head.style.transform = `translate(${(72 - 56 * q).toFixed(2)}px,${(16 + 112 * p).toFixed(2)}px)`;
        // closed: leave room for the tag on the right; open: the tag drops below, so the title can use the full width
        r.head.style.width = (W - (72 - 56 * q) - (16 + 64 * (1 - q))).toFixed(2) + 'px';
        r.tag.style.transform = `translateY(${(26 + 106 * p).toFixed(2)}px)`;
        const a = clamp(r.a.x, 0, 1);
        r.more.style.opacity = a.toFixed(3);
        r.more.style.transform = `translateY(${((1 - r.a.x) * 10).toFixed(2)}px)`;
      });
    },
  });
  return { show };
}

/* ---------- Contour art (identity motif: survey contour lines) ---------- */
function contourArt(svg, w, h, seed, levels, accent) {
  const NS = 'http://www.w3.org/2000/svg';
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const cx = w * (.35 + r() * .3), cy = h * (.35 + r() * .3);
  const f = [1 + Math.floor(r() * 3), 2 + Math.floor(r() * 3), 3 + Math.floor(r() * 2)], ph = [r() * 6.28, r() * 6.28, r() * 6.28];
  const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'contour');
  for (let i = levels; i >= 1; i--) {
    const base = Math.min(w, h) * .62 * i / levels; let d = '';
    for (let k = 0; k <= 96; k++) {
      const t = k / 96 * Math.PI * 2;
      const rad = base * (1 + .16 * Math.sin(f[0] * t + ph[0]) + .08 * Math.sin(f[1] * t + ph[1] + i * .2) + .05 * Math.sin(f[2] * t + ph[2]));
      d += (k ? 'L' : 'M') + (cx + Math.cos(t) * rad * (w / Math.min(w, h)) * .9).toFixed(1) + ' ' + (cy + Math.sin(t) * rad * .82).toFixed(1);
    }
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d + 'Z');
    p.setAttribute('class', i === accent ? 'accent' : i % 4 === 0 ? 'major' : '');
    g.appendChild(p);
  }
  svg.appendChild(g);
  return { cx, cy, g };
}
