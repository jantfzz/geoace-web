/* ==================== Dec 2026 motion components ====================
   Word Roll and Magnetic Button: rebuilt from designbookmark.com/motion with the
   same springs (stiffness damping, see tokens.css). Marker Text, Notification
   Stack and Page Flip: rebuilt in plain JS from Kokonut UI (MIT, @dorianbaffier)
   with the same timing curves and gesture thresholds. Logo Marquee: the parallax
   client strip asked for on the home wireframe. Everything respects reduced motion. */
const finePointer = matchMedia('(hover:hover) and (pointer:fine)').matches;

/* ---------- client highlight logos (home) ---------- */
document.querySelectorAll('.cl-logo[data-logo]').forEach(el => {
  const lg = LOGOS[el.dataset.logo];
  if (!lg) { el.remove(); return; }
  el.innerHTML = `<span><img src="${lg.src}" alt="" loading="lazy" decoding="async"></span>`;
});

/* ---------- Logo Marquee: two rows drift in opposite directions; scrolling the
   page pushes them along (parallax), hovering slows them to a stop ---------- */
(() => {
  const root = document.getElementById('homeLogos');
  if (!root) return;
  const { S, step } = Motion;
  const pick = names => names.filter(([, k]) => LOGOS[k]);
  const rowsData = [
    pick([['PLN group', 'pln'], ['PT North Sumatera Hydro Energy', 'nshe'], ['PT Lubu Hydro Energy', 'lubu'], ['PT TBU', 'tbu'], ['PT Noras Nusantara', 'noras'], ['Ministry of Energy and Mineral Resources', 'esdm'], ['Lemigas', 'lemigas'], ['Ministry of Public Works', 'pu'], ['Ministry of Agriculture', 'pertanian'], ['Ministry of Forestry', 'kehutanan'], ['National Land Agency', 'atrbpn'], ['Institut Teknologi Bandung', 'itb'], ['IPB University', 'ipb'], ['Universitas Padjadjaran', 'unpad']]),
    pick([['Nippon Koei', 'nippon-koei'], ['JICA', 'jica'], ['NEWJEC', 'newjec'], ['TEPSCO', 'tepsco'], ['Sinotech', 'sinotech'], ['Takenaka', 'takenaka'], ['Hyundai', 'hyundai'], ['Bechtel', 'bechtel'], ['HOCHTIEF', 'hochtief'], ['ELC Electroconsult', 'elc'], ['SMEC', 'smec']]),
  ];
  const rows = [...root.querySelectorAll('.lm-row')].map((ul, r) => {
    const make = (clone) => rowsData[r].forEach(([name, key]) => {
      const li = document.createElement('li');
      li.className = 'lm-item' + (LOGOS[key].dark ? ' dark' : '');
      li.innerHTML = `<img src="${LOGOS[key].src}" alt="${clone ? '' : esc(name)}" loading="lazy" decoding="async">`;
      if (clone) li.setAttribute('aria-hidden', 'true');
      ul.append(li);
    });
    make(false); make(true);
    return { ul, dir: +ul.dataset.dir, x: 0, half: 0 };
  });
  if (Motion.reduce) { root.classList.add('still'); return; }
  const speed = S(1, 120, 22);         // 1 = cruising, 0 = held under the pointer
  const push = S(0, 60, 14);           // extra drift from scrolling
  let lastY = scrollY;
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') speed.t = 0; });
  root.addEventListener('pointerleave', () => { speed.t = 1; });
  root.addEventListener('focusin', () => { speed.t = 0; });
  root.addEventListener('focusout', () => { speed.t = 1; });
  const measure = () => rows.forEach(r => { r.half = r.ul.scrollWidth / 2; });
  addEventListener('resize', measure);
  if (document.fonts) document.fonts.ready.then(measure);
  Motion.register({
    frame(dt) {
      const dy = scrollY - lastY; lastY = scrollY;
      if (dy) push.v += Math.max(-4000, Math.min(4000, dy * 60));
      step(speed, dt); step(push, dt);
      if (!root.offsetParent) return;
      if (!rows[0].half) measure();
      rows.forEach(r => {
        if (!r.half) return;
        r.x -= r.dir * (32 * speed.x + push.x * 0.9 + push.v * 0.02) * dt;
        r.x = ((r.x % r.half) + r.half) % r.half;
      });
    },
    render() { rows.forEach(r => { r.ul.style.transform = `translate3d(${(-r.x).toFixed(2)}px,0,0)`; }); },
  });
})();

/* ---------- Word Roll: the last word rolls up and out letter by letter while the
   next rolls in from below; the slot stretches to the new width on a spring.
   Springs: letters 420 26, width 320 30. Turns every 2.4 s; click to turn now. ---------- */
document.querySelectorAll('.roll[data-roll]').forEach(roll => {
  const { S, step, clamp, after, cancel } = Motion;
  const words = roll._words = roll.dataset.roll.split('|');
  const lead = roll.querySelector('.roll-lead').textContent.trim();
  const slot = roll.querySelector('.roll-slot');
  const [lk, lc] = Motion.spring('--roll-letter', '420 26'), [wk, wc] = Motion.spring('--roll-width', '320 30');
  const width = S(0, wk, wc);
  let live = [], i = 0, timer = null, seen = false;
  if (Motion.reduce) { slot.textContent = words[words.length - 1]; roll.setAttribute('aria-label', `${lead} ${words[words.length - 1]}`); return; }
  roll.tabIndex = 0; roll.setAttribute('role', 'button');
  function make(word) {
    const el = document.createElement('span'); el.className = 'roll-word';
    const letters = [...word].map(ch => { const l = document.createElement('span'); l.className = 'roll-ch'; l.textContent = ch; el.append(l); return { el: l, s: S(1, lk, lc) }; });
    slot.append(el); return { el, letters, out: false };
  }
  function show(word, first) {
    live.forEach(w => {
      if (w.out) return; w.out = true;
      w.letters.forEach((l, k) => after(k * .022, () => { l.s.t = -1; }));
      after(1, () => { w.el.remove(); live = live.filter(x => x !== w); });
    });
    const w = make(word);
    w.letters.forEach((l, k) => { if (first) l.s.x = l.s.t = 0; else after(.06 + k * .028, () => { l.s.t = 0; }); });
    live.push(w);
    width.t = w.el.offsetWidth; if (first) width.x = width.t;
    roll.setAttribute('aria-label', `${lead} ${word}`);
  }
  const schedule = () => { if (timer) cancel(timer); timer = after(2.4, next); };
  function next() { if (!roll.offsetParent) { schedule(); return; } i = (i + 1) % words.length; show(words[i]); schedule(); }
  roll._next = () => { clearTimeout(roll._t); next(); };
  roll.addEventListener('click', next);
  roll.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } });
  show(words[0], true); schedule();
  const remeasure = () => { const w = live[live.length - 1]; if (w && w.el.offsetWidth) { width.t = w.el.offsetWidth; if (!seen) { width.x = width.t; seen = true; } } };
  addEventListener('resize', remeasure);
  if (document.fonts) document.fonts.ready.then(remeasure);
  Motion.register({
    frame(dt) { step(width, dt); live.forEach(w => w.letters.forEach(l => step(l.s, dt))); },
    render() {
      slot.style.width = width.x + 'px';
      live.forEach(w => w.letters.forEach(l => { const y = l.s.x; l.el.style.transform = `translateY(${y * 105}%)`; l.el.style.opacity = clamp(1 - Math.abs(y) * .9, 0, 1); }));
    },
  });
});

/* ---------- Magnetic Button: inside a 130 px pull radius the button moves a share
   of the way toward the cursor and its label a little more, then both spring home.
   Springs: button 170 13, label 220 15, press 400 18. Mouse only. ---------- */
if (finePointer && !Motion.reduce) document.querySelectorAll('.mag-btn').forEach(mag => {
  const { S, step } = Motion;
  const lbl = mag.querySelector('.mag-lbl');
  const R = 130;
  const [bk, bc] = Motion.spring('--mag-btn', '170 13'), [lk, lc] = Motion.spring('--mag-lbl', '220 15'), [pk, pc] = Motion.spring('--mag-press', '400 18');
  const bx = S(0, bk, bc), by = S(0, bk, bc), lx = S(0, lk, lc), ly = S(0, lk, lc), sc = S(1, pk, pc);
  let px = null, py = null, cx = 0, cy = 0;
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX; py = e.clientY; } }, { passive: true });
  document.addEventListener('pointerleave', () => { px = null; });
  mag.addEventListener('pointerdown', () => { sc.t = .94; });
  mag.addEventListener('pointerup', () => { sc.t = 1; sc.v = 3; });
  Motion.register({
    frame(dt) {
      if (!mag.offsetParent) { bx.t = by.t = lx.t = ly.t = 0; }
      else {
        const r = mag.getBoundingClientRect();
        cx = r.left + r.width / 2 - bx.x; cy = r.top + r.height / 2 - by.x;
        const dx = px === null ? 1e9 : px - cx, dy = py === null ? 1e9 : py - cy, d = Math.hypot(dx, dy);
        const pull = d < R ? 1 - d / R * .35 : 0;
        bx.t = pull ? dx * .32 * pull : 0; by.t = pull ? dy * .38 * pull : 0;
        lx.t = pull ? dx * .14 * pull : 0; ly.t = pull ? dy * .18 * pull : 0;
        if (sc.t >= 1) sc.t = 1 + .06 * pull;
      }
      [bx, by, lx, ly, sc].forEach(s => step(s, dt));
    },
    render() {
      mag.style.transform = `translate(${bx.x.toFixed(2)}px,${by.x.toFixed(2)}px) scale(${sc.x.toFixed(4)})`;
      lbl.style.transform = `translate(${lx.x.toFixed(2)}px,${ly.x.toFixed(2)}px)`;
    },
  });
});

/* ---------- Marker Text: phrases get a hand-drawn highlight, underline, circle,
   box or strike, drawn in reading order once the text is 60% on screen.
   Same pen speeds, durations and easing as the Kokonut UI original. ---------- */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const PEN_SPEED = .9, HIGHLIGHT_SPEED = 1.15, MIN_MS = 260, MAX_MS = 820, LINE_GAP = 60, GAP = 140;
  const PEN_EASE = 'cubic-bezier(0.45, 0.05, 0.25, 1)', SPAN = 20000;
  const COLOR = { highlight: 'var(--mk-highlight)', underline: 'var(--mk-pen)', circle: 'var(--mk-pen)', box: 'var(--mk-pen)', strike: 'var(--danger)' };
  const random = seed => { let n = seed; return () => { n += 1; const x = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453; return x - Math.floor(x); }; };
  const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + (ch.codePointAt(0) || 0)) % 1000003; return h; };
  const r1 = n => Math.round(n * 10) / 10;
  const polyline = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`).join('');
  const lengthOf = pts => { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; };
  function outline(pts, ws) {
    const L = [], Rr = [], last = pts.length - 1;
    for (let i = 0; i <= last; i++) {
      const p = pts[Math.max(0, i - 1)], n = pts[Math.min(last, i + 1)];
      const dx = n[0] - p[0], dy = n[1] - p[1], len = Math.hypot(dx, dy) || 1, h = ws[i] / 2;
      const nx = -dy / len * h, ny = dx / len * h;
      L.push([pts[i][0] + nx, pts[i][1] + ny]); Rr.push([pts[i][0] - nx, pts[i][1] - ny]);
    }
    const ec = r1(ws[last] / 2), sc = r1(ws[0] / 2), back = Rr.reverse();
    return `${polyline(L)}A${ec} ${ec} 0 0 0 ${r1(back[0][0])} ${r1(back[0][1])}${polyline(back).replace('M', 'L')}A${sc} ${sc} 0 0 0 ${r1(L[0][0])} ${r1(L[0][1])}Z`;
  }
  const pressure = (t, b) => { const land = Math.min(1, t / .1), lift = Math.min(1, (1 - t) / .18); return b * (.45 + .55 * Math.sin(land * Math.PI / 2)) * (.55 + .45 * lift); };
  const wobble = (rand, amp) => { const p1 = rand() * Math.PI * 2, p2 = rand() * Math.PI * 2, f1 = 1 + rand() * 1.5, f2 = 3 + rand() * 3; return t => amp * (.7 * Math.sin(t * f1 * Math.PI + p1) + .3 * Math.sin(t * f2 * Math.PI + p2)); };
  const sample = (n, at) => { const o = []; for (let i = 0; i <= n; i++) o.push(at(i / n)); return o; };
  const pen = (pts, w, color) => ({ shape: outline(pts, pts.map((_, i) => pressure(i / (pts.length - 1), w))), pen: polyline(pts), penWidth: w * 4, length: lengthOf(pts), color, under: false, alpha: 1 });
  function strokesFor(type, lines, seed) {
    const rand = random(seed), color = COLOR[type], lh = lines[0].bottom - lines[0].top;
    const w = Math.min(4.5, Math.max(1.6, lh * .085));
    if (type === 'highlight') return lines.map(l => {
      const h = l.bottom - l.top, top = wobble(rand, .9), bot = wobble(rand, .9), chisel = h * .2, tilt = (rand() - .5) * Math.min(3, h * .08);
      const x0 = l.left - 3 - rand() * 2, x1 = l.right + 3 + rand() * 3, y0 = l.top + h * .08, y1 = l.bottom - h * .02;
      const steps = Math.max(6, Math.round((x1 - x0) / 14));
      const edge = (y, wv, dx) => sample(steps, t => [x0 + dx + (x1 - x0) * t, y + wv(t) + tilt * (t - .5)]);
      const up = edge(y0, top, chisel * .5), lo = edge(y1, bot, -chisel * .5).reverse(), mid = (y0 + y1) / 2;
      const p = [[x0 - chisel, mid], [x1 + chisel, mid + tilt * .5]];
      return { shape: `${polyline(up)}${polyline(lo).replace('M', 'L')}Z`, pen: polyline(p), penWidth: h * 1.8, length: lengthOf(p), color, under: true, alpha: .42 };
    });
    if (type === 'underline' || type === 'strike') return lines.map(l => {
      const h = l.bottom - l.top, bow = (rand() - .5) * 3, slope = (rand() - .5) * (type === 'strike' ? 4 : 2.4), wv = wobble(rand, .5);
      const x0 = l.left - 2 - rand() * 3, x1 = l.right + 2 + rand() * 4, y = type === 'strike' ? l.top + h * .56 : l.bottom + Math.max(1, h * .04);
      const steps = Math.max(8, Math.round((x1 - x0) / 6));
      return pen(sample(steps, t => [x0 + (x1 - x0) * t, y + Math.sin(t * Math.PI) * bow + slope * (t - .5) + wv(t)]), w, color);
    });
    return lines.map(b => {
      if (type === 'circle') {
        const cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2, rx = (b.right - b.left) / 2 + 8, ry = (b.bottom - b.top) / 2 + 4;
        const tilt = (rand() - .5) * 6 * Math.PI / 180, start = -Math.PI * (.62 + rand() * .12), sweep = Math.PI * 2 + .45 + rand() * .2, drift = .05 + rand() * .04, wv = wobble(rand, .025);
        return pen(sample(Math.max(48, Math.round((rx + ry) / 3)), t => { const a = start + sweep * t, g = 1 - drift / 2 + drift * t + wv(t), x = Math.cos(a) * rx * g, y = Math.sin(a) * ry * g; return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]; }), w, color);
      }
      const c = [[b.left - 5 - rand() * 2, b.top - 3 + (rand() - .5) * 2], [b.right + 5 + rand() * 2, b.top - 3 + (rand() - .5) * 2], [b.right + 5 + (rand() - .5) * 2, b.bottom + 3 + rand() * 2], [b.left - 5 + (rand() - .5) * 2, b.bottom + 3 + rand() * 2]];
      const pts = [];
      for (let s = 0; s < 4; s++) {
        const a = c[s], e = c[(s + 1) % 4], bow = (rand() - .5) * 3, len = Math.hypot(e[0] - a[0], e[1] - a[1]), nx = -(e[1] - a[1]) / len, ny = (e[0] - a[0]) / len, steps = Math.max(6, Math.round(len / 8));
        for (let k = s ? 1 : 0; k <= steps; k++) { const t = k / steps, lift = Math.sin(t * Math.PI) * bow; pts.push([a[0] + (e[0] - a[0]) * t + nx * lift, a[1] + (e[1] - a[1]) * t + ny * lift]); }
      }
      const over = 14 / Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]);
      pts.push([c[0][0] + (c[1][0] - c[0][0]) * over, c[0][1] + (c[1][1] - c[0][1]) * over + 1.5]);
      return pen(pts, w, color);
    });
  }
  let uid = 0;
  document.querySelectorAll('[data-marker]').forEach(root => {
    const id = 'mk' + (++uid);
    const layer = under => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('width', 1); s.setAttribute('height', 1); s.classList.add('mk-layer', under ? 'under' : 'over'); return s; };
    const under = layer(true), over = layer(false);
    root.prepend(under); root.append(over);
    let drawn = false;
    function measure(animate) {
      if (!root.offsetParent) return;
      const o = root.getBoundingClientRect();
      under.replaceChildren(); over.replaceChildren();
      let clock = 0;
      [...root.querySelectorAll('[data-mark]')].forEach((el, idx) => {
        const lines = [...el.getClientRects()].filter(r => r.width > 1).map(r => ({ left: r.left - o.left, top: r.top - o.top, right: r.right - o.left, bottom: r.bottom - o.top }));
        if (!lines.length) return;
        const type = el.dataset.mark, made = strokesFor(type, lines, hash(el.textContent + idx)), speed = type === 'highlight' ? HIGHLIGHT_SPEED : PEN_SPEED;
        made.forEach((s, i) => {
          const dur = Math.min(MAX_MS, Math.max(MIN_MS, s.length / speed));
          const g = document.createElementNS(NS, 'g'), m = document.createElementNS(NS, 'mask'), mp = document.createElementNS(NS, 'path'), ink = document.createElementNS(NS, 'path');
          const mid = `${id}-${idx}-${i}`;
          Object.entries({ id: mid, maskUnits: 'userSpaceOnUse', x: -SPAN / 2, y: -SPAN / 2, width: SPAN, height: SPAN }).forEach(([k, v]) => m.setAttribute(k, v));
          Object.entries({ d: s.pen, fill: 'none', stroke: 'white', 'stroke-dasharray': s.length + 1, 'stroke-dashoffset': animate ? s.length + 1 : 0, 'stroke-linecap': s.under ? 'butt' : 'round', 'stroke-linejoin': 'round', 'stroke-width': s.penWidth }).forEach(([k, v]) => mp.setAttribute(k, v));
          ink.setAttribute('d', s.shape); ink.setAttribute('fill-opacity', s.alpha); ink.style.fill = s.color; ink.setAttribute('mask', `url(#${mid})`);
          m.append(mp); g.append(m, ink); (s.under ? under : over).append(g);
          if (animate) {
            const delay = clock;
            requestAnimationFrame(() => requestAnimationFrame(() => { mp.style.transition = `stroke-dashoffset ${dur}ms ${PEN_EASE} ${delay}ms`; mp.setAttribute('stroke-dashoffset', 0); }));
          }
          clock += dur + (i < made.length - 1 ? LINE_GAP : 0);
        });
        clock += GAP;
      });
    }
    // hidden until seen: draw once, the first time the text is mostly on screen
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !drawn) { drawn = true; measure(!Motion.reduce); io.disconnect(); } }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
    io.observe(root);
    new ResizeObserver(() => { if (drawn) measure(false); }).observe(root);
    if (document.fonts) document.fonts.ready.then(() => { if (drawn) measure(false); });
  });
})();

/* ---------- Notification Stack: survey highlights stacked like notifications.
   Hover, focus or "Show all" fans them out; swipe a card sideways (or press Delete)
   to put it away. Snap-back spring 520 with critical damping; flight >= 1400 px/s. ---------- */
(() => {
  const root = document.getElementById('survStack');
  if (!root) return;
  const PEEK = 10, BEHIND = 2, GAP = 8, DIST = 100, VEL = .11, LOCK = 6, K = 520, C = 2 * Math.sqrt(520), MINV = 1400, ACC = 4200, EXIT = 200;
  const reduce = Motion.reduce;
  const icon = { mt: 'MT', seis: 'SE', oth: 'GE' };
  const data = [0, 4, 8, 9, 10, 13].map(i => { const [s, c, l, g] = geo[i]; return { id: 's' + i, app: mname[g] === 'Other' ? 'Geophysics' : mname[g], title: c, body: `${s}, ${l}`, time: `#${String(i + 1).padStart(2, '0')}`, g }; });
  root.innerHTML = `<div class="ns-head"><p>Survey highlights <span class="ns-n"></span></p><button type="button" class="ns-toggle" aria-expanded="false">Show all</button></div><ol class="ns-list" aria-label="Survey highlights" tabindex="-1"></ol><button type="button" class="ns-reset" hidden>Show the surveys again</button>`;
  const list = root.querySelector('.ns-list'), toggle = root.querySelector('.ns-toggle'), reset = root.querySelector('.ns-reset'), nEl = root.querySelector('.ns-n');
  let items = [], hovered = false, focused = false, pinned = false;
  function build() {
    list.replaceChildren();
    items = data.map(d => {
      const li = document.createElement('li'); li.className = 'ns-item'; li.dataset.id = d.id;
      li.innerHTML = `<div class="ns-swipe"><article class="ns-card" tabindex="0" aria-label="${esc(d.app)}: ${esc(d.title)}. ${esc(d.body)}"><span class="ns-ic ns-${d.g}" aria-hidden="true">${icon[d.g]}</span><div class="ns-tx"><p class="ns-top"><span>${esc(d.app)}</span><span>${d.time}</span></p><p class="ns-title">${esc(d.title)}</p><p class="ns-body">${esc(d.body)}</p></div><button type="button" class="ns-x" aria-label="Put away ${esc(d.title)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></article></div>`;
      list.append(li);
      return { ...d, li, sw: li.firstChild, x: 0, leaving: false, raf: 0 };
    });
    items.forEach(it => wire(it));
    reset.hidden = true; layout();
  }
  const laid = () => items.filter(i => !i.leaving);
  const expanded = () => (hovered || focused || pinned) && laid().length > 1;
  function layout() {
    const L = laid(), ex = expanded(), hs = L.map(i => i.li.offsetHeight || 76);
    let off = 0; const offs = hs.map(h => { const o = off; off += h + GAP; return o; });
    const front = hs[0] || 0;
    list.style.height = (L.length ? (ex ? off - GAP : front + Math.min(L.length - 1, BEHIND) * PEEK) : 0) + 'px';
    items.forEach(it => {
      const d = L.indexOf(it);
      if (d < 0) return;
      const sc = ex ? 1 : 1 - d * .05, y = ex ? offs[d] : front + d * PEEK - hs[d] * sc, hid = !(ex || d <= BEHIND);
      it.y = y;
      it.li.style.transform = `translateY(${y}px) scale(${sc})`;
      it.li.style.opacity = hid ? 0 : 1; it.li.style.zIndex = items.length - d; it.li.style.pointerEvents = hid ? 'none' : '';
      it.li.querySelector('.ns-card').classList.toggle('front', !ex && d === 0 && L.length > 1);
      it.li.querySelector('.ns-card').tabIndex = hid ? -1 : 0;
      it.li.querySelector('.ns-x').tabIndex = hid ? -1 : 0;
    });
    nEl.textContent = L.length;
    toggle.hidden = L.length < 2; toggle.textContent = ex ? 'Show less' : 'Show all'; toggle.setAttribute('aria-expanded', ex);
    if (!L.length) reset.hidden = false;
  }
  const paint = (it, x) => { it.x = x; it.sw.style.transform = x ? `translateX(${x}px)` : ''; it.sw.style.opacity = x ? Math.max(1 - Math.abs(x) / 240, .3) : ''; };
  const run = (it, stepFn, done) => { cancelAnimationFrame(it.raf); let last = performance.now(); const tick = now => { const dt = Math.min((now - last) / 1000, 1 / 30); last = now; if (stepFn(dt)) { done && done(); } else it.raf = requestAnimationFrame(tick); }; it.raf = requestAnimationFrame(tick); };
  function snapBack(it, v0) {
    if (reduce) { paint(it, 0); return; }
    let x = it.x, v = v0 * 1000;
    run(it, dt => { v += (-K * x - C * v) * dt; x += v * dt; if (Math.abs(x) < .5 && Math.abs(v) < 10) { paint(it, 0); return true; } paint(it, x); return false; });
  }
  function dismiss(it, dir, vel = 0) {
    if (it.leaving) return;
    const L = laid(), at = L.indexOf(it);
    it.leaving = true;
    if (it.li.contains(document.activeElement)) { const n = L[at + 1] || L[at - 1]; (n ? n.li.querySelector('.ns-card') : list).focus(); }
    layout();
    const finish = () => { it.li.remove(); items = items.filter(i => i !== it); layout(); };
    if (reduce) { it.sw.style.transition = `opacity ${EXIT}ms`; it.sw.style.opacity = 0; setTimeout(finish, EXIT); return; }
    const dist = it.sw.offsetWidth * 1.1; let x = it.x, sp = Math.max(Math.abs(vel) * 1000, MINV);
    run(it, dt => { sp += ACC * dt; x += dir * sp * dt; const done = Math.abs(x) >= dist; paint(it, done ? dir * dist : x); it.sw.style.opacity = Math.max(1 - Math.abs(x) / dist, 0); return done; }, finish);
  }
  function wire(it) {
    let drag = null, suppress = false;
    it.sw.addEventListener('pointerdown', e => {
      const L = laid();
      if (drag || it.leaving || (!expanded() && L.indexOf(it) > 0) || (e.pointerType === 'mouse' && e.button) || e.target.closest('button')) return;
      cancelAnimationFrame(it.raf); suppress = false;
      drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: it.x, dx: 0, axis: null, samples: [] };
    });
    it.sw.addEventListener('pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.axis) { if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return; drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (drag.axis === 'x') it.sw.setPointerCapture(e.pointerId); }
      if (drag.axis !== 'x') return;
      drag.dx = drag.ox + dx; drag.samples.push({ t: e.timeStamp, x: drag.dx }); if (drag.samples.length > 12) drag.samples.shift();
      paint(it, drag.dx);
    });
    const up = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag; drag = null;
      if (d.axis !== 'x') { if (it.x) snapBack(it, 0); return; }
      suppress = true;
      const s = d.samples, last = s[s.length - 1]; let first = last;
      for (let i = s.length - 1; i >= 0; i--) { if (last.t - s[i].t > 80) break; first = s[i]; }
      const v = last && last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0;
      const flick = Math.abs(v) > VEL && Math.sign(v) === Math.sign(d.dx);
      if (Math.abs(d.dx) < DIST && !flick) { snapBack(it, v); return; }
      const dir = (d.dx === 0 ? v : d.dx) > 0 ? 1 : -1;
      dismiss(it, dir, Math.sign(v) === dir ? v : 0);
    };
    it.sw.addEventListener('pointerup', up); it.sw.addEventListener('pointercancel', up);
    const card = it.li.querySelector('.ns-card');
    card.addEventListener('click', () => { if (suppress) { suppress = false; return; } if (!expanded()) { pinned = true; layout(); } });
    card.addEventListener('keydown', e => { if ((e.key === 'Delete' || e.key === 'Backspace') && !e.repeat) { e.preventDefault(); dismiss(it, 1); } });
    it.li.querySelector('.ns-x').addEventListener('click', () => dismiss(it, 1));
  }
  root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; layout(); } });
  root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = false; layout(); } });
  root.addEventListener('focusin', () => { focused = true; layout(); });
  root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) { focused = false; layout(); } });
  toggle.addEventListener('click', () => { pinned = !expanded(); if (!pinned) { hovered = false; } layout(); });
  reset.addEventListener('click', () => { pinned = false; build(); list.querySelector('.ns-card')?.focus(); });
  addEventListener('resize', layout);
  build();
})();

/* ---------- Page Flip: the 2021 company profile as a book. Drag a corner, tap a
   page, or use the arrows. Turn 0.6 s cubic-bezier(.32,.72,0,1), settle 0.32 s
   cubic-bezier(.23,1,.32,1), same fold geometry as the Kokonut UI original. ---------- */
(() => {
  const frame = document.getElementById('pflip');
  if (!frame) return;
  const pages = /*@include profile_pages.json*/;
  const book = frame.querySelector('.pf-book'), stage = frame.querySelector('.pf-stage');
  const prevB = frame.querySelector('.pf-prev'), nextB = frame.querySelector('.pf-next'), countEl = frame.querySelector('.pf-count');
  const SINGLE_BELOW = 520, PEEK_ZONE = 64, PEEK_MAX = 34, SLOP = 4;
  const bez = (x1, y1, x2, y2) => t => { // cubic-bezier easing, solved by bisection
    const f = (a, b, s) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
    let lo = 0, hi = 1, s = t; for (let i = 0; i < 24; i++) { s = (lo + hi) / 2; if (f(x1, x2, s) < t) lo = s; else hi = s; } return f(y1, y2, s);
  };
  const TURN = { d: .6, e: bez(.32, .72, 0, 1) }, SETTLE = { d: .32, e: bez(.23, 1, .32, 1) };
  const reduce = Motion.reduce;
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), dot = (a, b) => a.x * b.x + a.y * b.y, len = a => Math.hypot(a.x, a.y), lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const within = (p, c, r) => { const d = sub(p, c), l = len(d); return l <= r ? p : { x: c.x + d.x / l * r, y: c.y + d.y / l * r }; };
  function clip(poly, m, n, neg) {
    const side = p => { const d = dot(sub(p, m), n); return neg ? -d : d; }, out = [];
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = side(a), db = side(b); if (da >= 0) out.push(a); if ((da >= 0) !== (db >= 0)) out.push(lerp(a, b, da / (da - db))); }
    return out;
  }
  const poly = (pts, dx) => pts.length ? `polygon(${pts.map(p => `${(p.x - dx).toFixed(2)}px ${p.y.toFixed(2)}px`).join(',')})` : 'polygon(0 0)';
  function fold(turn, w, h) {
    const x0 = turn.dir === 1 ? w : 0, page = [{ x: x0, y: 0 }, { x: x0 + w, y: 0 }, { x: x0 + w, y: h }, { x: x0, y: h }];
    const d = sub(turn.at, turn.corner), l = len(d); if (l < .5) return null;
    const n = { x: d.x / l, y: d.y / l }, m = lerp(turn.corner, turn.at, .5);
    const a = 1 - 2 * n.x * n.x, bc = -2 * n.x * n.y, dd = 1 - 2 * n.y * n.y, k = 2 * dot(m, n);
    return { front: poly(clip(page, m, n, false), x0), flap: poly(clip(page, m, n, true), x0), matrix: `matrix(${a},${bc},${bc},${dd},${a * x0 + k * n.x - x0},${bc * x0 + k * n.y})`, progress: Math.min(1, l / (2 * w)) };
  }
  let single = false, spread = 0, turn = null, size = { w: 0, h: 0 }, anim = null, committing = false, press = null;
  const spreads = () => single ? pages.length : Math.floor(pages.length / 2) + 1;
  const img = i => i === undefined || i === null || !pages[i] ? null : pages[i];
  function layers(dir) {
    if (single) {
      if (dir === 1) return { right: spread + 1, turning: spread, back: 'blank' };
      if (dir === -1) return { right: spread, back: spread - 1 };
      return { right: spread };
    }
    const L = s => s > 0 ? 2 * s - 1 : undefined, R = s => 2 * s < pages.length ? 2 * s : undefined;
    if (!dir) return { left: L(spread), right: R(spread) };
    const t = spread + dir;
    return dir === 1 ? { left: L(spread), right: R(t), turning: R(spread), back: L(t) } : { left: L(t), right: R(spread), turning: L(spread), back: R(t) };
  }
  const paper = (side, i, back) => {
    const d = document.createElement('div'); d.className = `pf-paper ${side}${back ? ' back' : ''}`;
    const src = i === 'blank' ? null : img(i);
    d.innerHTML = `<div class="pf-in">${src ? `<img src="${src}" alt="" draggable="false">` : ''}</div><span class="pf-gutter"></span>`;
    return d;
  };
  function render() {
    const ly = layers(turn && turn.dir);
    stage.replaceChildren();
    if (ly.left !== undefined) stage.append(paper('left', ly.left));
    if (ly.right !== undefined) stage.append(paper('right', ly.right));
    const f = turn && size.w ? fold(turn, size.w, size.h) : null;
    const tside = turn && turn.dir === 1 ? 'right' : 'left';
    if (turn && ly.turning !== undefined) { const p = paper(tside, ly.turning); if (f) p.style.clipPath = f.front; stage.append(p); }
    if (turn && f && ly.back !== undefined && (ly.back === 'blank' || img(ly.back))) {
      const wrap = document.createElement('div'); wrap.className = 'pf-flapwrap';
      wrap.style.filter = `drop-shadow(0 ${2 + f.progress * 6}px ${6 + f.progress * 10}px rgb(0 0 0 / ${.12 + (1 - f.progress) * .1}))`;
      const p = paper(tside, ly.back, true); p.style.clipPath = f.flap; p.style.transform = f.matrix; wrap.append(p); stage.append(wrap);
    }
    // a closed book sits centered: the cover alone, or the back alone
    let shift = 0;
    if (single) shift = -50; else { const c = layers(); shift = c.left === undefined ? -25 : c.right === undefined ? 25 : 0; }
    book.style.transform = `translateX(${shift}%)`;
    book.classList.toggle('single', single);
    const first = single ? spread + 1 : Math.max(1, 2 * spread), last = single ? spread + 1 : Math.min(pages.length, 2 * spread + 1);
    countEl.textContent = `${first === last ? first : `${first}–${last}`} of ${pages.length}`;
    prevB.setAttribute('aria-disabled', spread === 0); nextB.setAttribute('aria-disabled', spread === spreads() - 1);
  }
  function measure() {
    const narrow = frame.clientWidth < SINGLE_BELOW;
    if (narrow !== single) { single = narrow; spread = narrow ? Math.max(0, 2 * spread - 1) : Math.ceil(spread / 2); }
    size = { w: stage.clientWidth / 2, h: stage.clientHeight }; render();
  }
  new ResizeObserver(measure).observe(frame);
  const stop = () => { if (anim) anim.stop = true; anim = null; };
  const cornerFor = (dir, y) => ({ x: dir === 1 ? 2 * size.w : 0, y: y < size.h / 2 ? 0 : size.h });
  const reach = (p, c) => within(within(p, { x: size.w, y: c.y }, size.w), { x: size.w, y: c.y === 0 ? size.h : 0 }, Math.hypot(size.w, size.h));
  function run(from, to, complete) {
    stop();
    const start = from.at, lift = complete ? size.h * .14 * (from.corner.y === 0 ? 1 : -1) : 0, cfg = complete ? TURN : SETTLE, next = spread + from.dir;
    committing = complete;
    const a = anim = { stop: false }; let t0 = null;
    const tick = now => {
      if (a.stop) return; if (t0 === null) t0 = now;
      const p = Math.min(1, (now - t0) / 1000 / cfg.d), t = cfg.e(p), q = lerp(start, to, t);
      turn = { ...from, at: { x: q.x, y: q.y + Math.sin(Math.PI * t) * lift } }; render();
      if (p < 1) requestAnimationFrame(tick);
      else { anim = null; committing = false; turn = null; if (complete) spread = next; render(); }
    };
    requestAnimationFrame(tick);
  }
  const can = dir => dir === 1 ? spread < spreads() - 1 : spread > 0;
  function go(dir) {
    if (!can(dir) || !size.w || committing) return;
    if (reduce) { spread += dir; render(); return; }
    const c = cornerFor(dir, size.h);
    run({ dir, corner: c, at: { x: c.x - dir, y: c.y - 1 } }, { x: c.x - dir * 2 * size.w, y: c.y }, true);
  }
  const local = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  stage.addEventListener('pointerdown', e => {
    if (e.button || !size.w || committing) return;
    const p = local(e), backZone = single && p.x < size.w * 1.3, dir = p.x >= size.w && !backZone ? 1 : -1;
    if (!can(dir)) return;
    if (reduce) { go(dir); return; }
    stop(); stage.setPointerCapture(e.pointerId);
    if (single && dir === -1) { press = { start: p, dragging: false, back: true }; return; }
    press = { start: p, dragging: false };
    const c = turn && turn.dir === dir ? turn.corner : cornerFor(dir, p.y);
    turn = { dir, corner: c, at: turn && turn.dir === dir ? turn.at : c }; render();
  });
  stage.addEventListener('pointermove', e => {
    const p = local(e);
    if (press && press.back) { press.dragging = press.dragging || len(sub(p, press.start)) >= SLOP; return; }
    if (press && turn) { if (!press.dragging && len(sub(p, press.start)) < SLOP) return; press.dragging = true; turn = { ...turn, at: reach(p, turn.corner) }; render(); return; }
    if (e.pointerType === 'mouse' && !anim && !reduce && size.w) {
      const dir = p.x >= size.w ? 1 : -1, c = cornerFor(dir, p.y), near = can(dir) && len(sub(p, c)) < PEEK_ZONE;
      if (!near) { if (turn) run(turn, turn.corner, false); return; }
      const tw = sub(p, c), l = Math.max(1, len(tw)), lift = Math.min(PEEK_MAX, l * .6 + 14);
      turn = { dir, corner: c, at: reach({ x: c.x + tw.x / l * lift, y: c.y + tw.y / l * lift }, c) }; render();
    }
  });
  const up = () => {
    const pr = press; press = null;
    if (pr && pr.back) { if (!pr.dragging) go(-1); return; }
    if (!(pr && turn)) return;
    const crossed = turn.dir === 1 ? turn.at.x < size.w : turn.at.x > size.w, complete = pr.dragging ? crossed : true;
    run(turn, complete ? { x: turn.corner.x - turn.dir * 2 * size.w, y: turn.corner.y } : turn.corner, complete);
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
  stage.addEventListener('pointerleave', () => { if (!press && turn && !anim) run(turn, turn.corner, false); });
  const key = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); } };
  prevB.addEventListener('click', () => go(-1)); nextB.addEventListener('click', () => go(1));
  prevB.addEventListener('keydown', key); nextB.addEventListener('keydown', key);
  addEventListener('resize', measure);
  measure();
})();
