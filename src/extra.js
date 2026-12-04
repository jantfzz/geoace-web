/* GeoACE motion, design-system-only components: Rubber Dock, Fan Cards,
   Goo Thinking, Stat Card, Pagination Dots (designbookmark.com/motion, same
   springs) and Stack Panel (Kokonut UI, MIT, rebuilt without React/Motion).
   Needs core.js (window.Motion). The reference demos autoplay; these do not:
   they move only when the visitor acts. */

/* ---------- Rubber Dock ----------
   The pill's two edges are separate springs: the leading edge stiff, the trailing
   edge lazy, so moving between tabs stretches it like rubber. Pressing the active
   tab morphs the whole dock into a card. Drag the pill to scrub between tabs. */
function rubberDock(root) {
  const { S, tune, step, clamp, spring, num } = Motion;
  const dock = root.querySelector('.rd'), tabs = root.querySelector('.rd-tabs'), ind = root.querySelector('.rd-ind');
  const btns = [...root.querySelectorAll('.rd-base button')], tops = [...root.querySelectorAll('.rd-top > *')];
  const topIcons = root.querySelector('.rd-top'), panels = [...root.querySelectorAll('.rd-panel')];
  const T = {
    lead: spring('--dock-lead', '640 38'), trail: spring('--dock-trail', '150 16'),
    dragLead: spring('--dock-drag-lead', '1100 56'), dragTrail: spring('--dock-drag-trail', '320 26'),
    openW: spring('--dock-open-w', '340 21'), openH: spring('--dock-open-h', '230 21'),
    close: spring('--dock-close', '420 30'), pop: spring('--dock-pop', '520 16'), expW: num('--dock-expanded-w', 340),
  };
  const TAB = 56, GAP = 4, N = btns.length, TW = N * TAB + (N - 1) * GAP;
  const cx = i => TAB / 2 + i * (TAB + GAP);
  const COL = { W: TW + 12, H: TAB + 12 }, PANEL_H = 300;
  let panelH = [];
  const measure = () => { panelH = panels.map(p => Math.min(PANEL_H, p.offsetHeight)); };
  const expW = () => Math.min(T.expW, root.clientWidth - 24);
  const L = S(cx(0) - TAB / 2), R = S(cx(0) + TAB / 2), W = S(COL.W, 260, 20), H = S(COL.H, 400, 34), nudge = S(0, 300, 18);
  const pops = btns.map(() => S(1, ...T.pop));
  const all = [L, R, W, H, nudge, ...pops];
  let active = 0, expanded = false;

  function moveTo(center, dir, drag) {
    const lead = drag ? T.dragLead : T.lead, trail = drag ? T.dragTrail : T.trail;
    if (dir === 0) { tune(L, 600, 44); tune(R, 600, 44); }
    else { const [l, r] = dir > 0 ? [trail, lead] : [lead, trail]; tune(L, ...l); tune(R, ...r); }
    L.t = center - TAB / 2; R.t = center + TAB / 2;
  }
  function setActive(i, dirHint) {
    i = clamp(i, 0, N - 1);
    const dir = dirHint ?? Math.sign(cx(i) - (L.x + R.x) / 2);
    moveTo(cx(i), dir);
    const prev = active; active = i; pops[i].v -= 3.2;
    btns.forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
    if (expanded && prev !== i) { hidePanel(prev, Math.sign(i - prev)); showPanel(i, Math.sign(i - prev), false); tune(H, 260, 20); H.t = COL.H + panelH[i]; }
  }
  function setExpanded(v) {
    if (v === expanded) return;
    expanded = v; root.classList.toggle('expanded', v);
    btns.forEach(b => b.setAttribute('aria-expanded', v));
    if (v) { measure(); W.t = expW(); H.t = COL.H + panelH[active]; tune(W, ...T.openW); tune(H, ...T.openH); showPanel(active, 0, true); }
    else { W.t = COL.W; H.t = COL.H; tune(W, T.close[0] * .72, T.close[1] * .66); tune(H, ...T.close); hidePanel(active, 0); }
    pops[active].v -= 2.4;
  }
  function showPanel(i, dir, fromClosed) {
    const p = panels[i];
    p.classList.add('prep'); p.style.setProperty('--x', dir * 28 + 'px'); p.style.setProperty('--y', (fromClosed ? 14 : 0) + 'px');
    void p.offsetWidth; p.classList.remove('prep');
    requestAnimationFrame(() => { p.classList.add('on'); p.inert = false; });
  }
  function hidePanel(i, dir) {
    const p = panels[i]; p.inert = true;
    p.style.setProperty('--x', -dir * 28 + 'px'); p.style.setProperty('--y', dir ? '0px' : '6px'); p.classList.remove('on');
  }
  panels.forEach(p => { p.inert = true; });

  let drag = null, suppress = false;
  const rubber = (x, min, max, d = 46) => x < min ? min - (1 - 1 / ((min - x) * .55 / d + 1)) * d : x > max ? max + (1 - 1 / ((x - max) * .55 / d + 1)) * d : x;
  const localX = e => { const r = dock.getBoundingClientRect(); return e.clientX - (r.left + r.width / 2 - nudge.x) + TW / 2; };
  tabs.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x0: e.clientX, last: localX(e), live: false, dir: 0 }; });
  tabs.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.live && Math.abs(e.clientX - drag.x0) > 4) { drag.live = true; tabs.setPointerCapture(e.pointerId); tabs.classList.add('dragging'); }
    if (!drag.live) return;
    const raw = localX(e), d = raw - drag.last; drag.last = raw;
    if (Math.abs(d) > .5) drag.dir = Math.sign(d);
    const c = rubber(raw, cx(0), cx(N - 1));
    moveTo(c, drag.dir, true); nudge.t = (c - clamp(c, cx(0), cx(N - 1))) * .35;
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.live) {
      const c = (L.t + R.t) / 2; nudge.t = 0;
      setActive(Math.round((c - cx(0)) / (TAB + GAP) + drag.dir * .18), drag.dir || 0);
      suppress = true; setTimeout(() => suppress = false, 0); tabs.classList.remove('dragging');
    }
    drag = null;
  };
  tabs.addEventListener('pointerup', endDrag); tabs.addEventListener('pointercancel', endDrag);
  btns.forEach((b, i) => b.addEventListener('click', e => { e.stopPropagation(); if (suppress) return; if (i === active) setExpanded(!expanded); else setActive(i); }));
  document.addEventListener('click', e => { if (expanded && !dock.contains(e.target)) setExpanded(false); });
  tabs.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setActive(active + 1); btns[active].focus(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setActive(active - 1); btns[active].focus(); }
  });
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && expanded) { setExpanded(false); btns[active].focus(); } });
  addEventListener('resize', () => { if (expanded) W.t = expW(); });

  Motion.register({
    frame: dt => all.forEach(s => step(s, dt)),
    render() {
      const w = W.x, h = Math.max(H.x, 40), open = clamp((h - COL.H) / PANEL_H, 0, 1);
      const give = clamp(-H.v / 9000, -.04, .04);
      dock.style.width = w * (1 + give) + 'px';
      dock.style.height = h + 'px';
      dock.style.borderRadius = Math.min(h / 2, 34 - 28 * open) + 'px';
      dock.style.transform = `translate(calc(-50% + ${nudge.x}px),0)`;
      let l = L.x, r = R.x; if (r < l) [l, r] = [r, l];
      const iw = Math.max(r - l, 24), ih = TAB * clamp(1 / Math.sqrt(iw / TAB), .66, 1.1), top = (TAB - ih) / 2;
      ind.style.width = iw + 'px'; ind.style.height = ih + 'px'; ind.style.borderRadius = ih / 2 + 'px';
      ind.style.transform = `translate3d(${l}px,${top}px,0)`;
      topIcons.style.clipPath = `inset(${top}px ${TW - l - iw}px ${TAB - top - ih}px ${l}px round ${ih / 2}px)`;
      pops.forEach((p, i) => { const t = `scale(${p.x})`; btns[i].firstElementChild.style.transform = t; tops[i].firstElementChild.style.transform = t; });
    },
  });
  setActive(0, 0);
}

/* ---------- Fan Cards ----------
   One fan spring spreads the stack (offset + rotation around the bottom edge);
   each card has its own lift and scale spring. Hover or focus the stack to fan
   it; the card under the pointer (or picked with the arrow keys) lifts. */
function fanCards(fan) {
  const { S, step } = Motion;
  const cards = [...fan.querySelectorAll('.fc')].map((el, i) => ({ el, i, lift: S(0, 420, 20), sc: S(1, 420, 22) }));
  const f = S(0, 220, 18);
  let hot = -1;
  function setHot(i) {
    hot = i;
    cards.forEach(c => { c.lift.t = c.i === hot ? -22 : 0; c.sc.t = c.i === hot ? 1.06 : 1; c.el.style.zIndex = c.i === hot ? 5 : c.i === 1 ? 3 : 2; });
  }
  setHot(-1);
  const openFan = () => { f.t = 1; fan.setAttribute('aria-expanded', 'true'); };
  const closeFan = () => { f.t = 0; setHot(-1); fan.setAttribute('aria-expanded', 'false'); };
  fan.addEventListener('pointerenter', openFan);
  fan.addEventListener('pointerleave', () => { if (document.activeElement !== fan) closeFan(); });
  fan.addEventListener('focus', () => { openFan(); setHot(0); });
  fan.addEventListener('blur', closeFan);
  fan.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setHot((Math.max(hot, 0) + (e.key === 'ArrowRight' ? 1 : 2)) % 3); }
    if (e.key === 'Escape') fan.blur();
  });
  cards.forEach(c => {
    c.el.addEventListener('pointerenter', () => setHot(c.i));
    c.el.addEventListener('click', () => { setHot(c.i); c.lift.v = -260; });
  });
  Motion.register({
    frame(dt) { step(f, dt); cards.forEach(c => { step(c.lift, dt); step(c.sc, dt); }); },
    render() {
      const room = fan.parentElement.clientWidth;
      fan.style.transform = `scale(${Math.min(1, (room - 24) / 400).toFixed(4)})`;
      cards.forEach(c => {
        const d = c.i - 1, x = d * (6 + f.x * 72), r = d * (3 + f.x * 9), y = Math.abs(d) * f.x * 12 + c.lift.x;
        c.el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg) scale(${c.sc.x.toFixed(4)})`;
      });
    },
  });
}

/* ---------- Goo Thinking ----------
   Loading state. Three dots hop through a goo filter so they stretch toward each
   other; when the result is ready they run into one drop, the drop sinks, and
   the pill springs open into the message. Runs once per request, never loops. */
function gooThinking(root, { trigger, message }) {
  const { S, step, clamp, after, cancel } = Motion;
  const bubble = root.querySelector('.gt'), answer = root.querySelector('.gt-answer');
  const dots = [...root.querySelectorAll('.gt-goo i')].map((el, i) => ({ el, i, x: S(19 + i * 13, 300, 22), y: S(0, 420, 14) }));
  const W = S(64, 240, 24), H = S(40, 240, 24), drop = S(1, 300, 26), A = S(0, 260, 28), big = S(1, 300, 24);
  let phase = 'idle', hop = .3, k = 0, timers = [];
  const later = (s, f) => { const t = after(s, () => { timers = timers.filter(x => x !== t); f(); }); timers.push(t); };
  function think() {
    timers.forEach(cancel); timers = [];
    phase = 'think'; A.t = 0; trigger.disabled = true;
    bubble.setAttribute('aria-label', 'Checking your enquiry');
    later(.25, () => { W.t = 64; H.t = 40; dots.forEach(d => { d.x.t = 19 + d.i * 13; }); drop.t = 1; big.t = 1; });
    later(2.4, reply);
  }
  function reply() {
    phase = 'merge';
    dots.forEach(d => { d.x.t = 27.5; d.y.t = 0; }); big.t = 1.45;
    later(.45, () => { drop.t = 0; });
    later(.6, () => {
      phase = 'answer'; answer.textContent = message();
      bubble.setAttribute('aria-label', answer.textContent);
      W.t = root.offsetWidth; H.t = answer.offsetHeight + 22;
      later(.12, () => { A.t = 1; trigger.disabled = false; });
    });
  }
  trigger.addEventListener('click', think);
  Motion.register({
    frame(dt) {
      if (phase === 'think' && (hop -= dt) <= 0) { dots[k % 3].y.v = -95; k++; hop = k % 3 ? .16 : .46; }
      [W, H, drop, A, big].forEach(s => step(s, dt)); dots.forEach(d => { step(d.x, dt); step(d.y, dt); });
    },
    render() {
      bubble.style.width = W.x.toFixed(2) + 'px'; bubble.style.height = H.x.toFixed(2) + 'px';
      const s = clamp(drop.x, 0, 1.2) * big.x;
      dots.forEach(d => { d.el.style.transform = `translate(${d.x.x.toFixed(2)}px,${(15.5 + d.y.x).toFixed(2)}px) scale(${s.toFixed(3)})`; });
      answer.style.opacity = clamp(A.x, 0, 1).toFixed(3);
      answer.style.transform = `translateY(${((1 - A.x) * 8).toFixed(2)}px)`;
    },
  });
}

/* ---------- Stat Card ----------
   Twelve springs, one per chart point. A range change retargets them left to
   right (30 ms apart), the total and change chip roll, the pill slides. */
function statCard(root, ranges, fmt) {
  const { S, step, clamp, after } = Motion;
  const chart = root.querySelector('.sc-chart'), line = root.querySelector('.sc-line'), fill = root.querySelector('.sc-fill');
  const dot = root.querySelector('.sc-dot'), big = root.querySelector('.sc-big'), delta = root.querySelector('.sc-delta'), pill = root.querySelector('.sc-pill');
  const btns = [...root.querySelectorAll('.sc-seg button')];
  const pts = ranges[0].pts.map(() => S(0, 200, 17));
  const val = S(0, 160, 22), dv = S(0, 160, 22), px = S(0, 380, 30), pw = S(0, 380, 30);
  let r = -1;
  function pick(i) {
    r = i;
    btns.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); });
    px.t = btns[i].offsetLeft; pw.t = btns[i].offsetWidth;
    if (!pw.x) { px.x = px.t; pw.x = pw.t; }
    val.t = ranges[i].v; dv.t = ranges[i].d;
    pts.forEach((p, k) => after(k * .03, () => { if (r === i) p.t = ranges[i].pts[k]; }));
  }
  btns.forEach((b, i) => b.addEventListener('click', () => pick(i)));
  requestAnimationFrame(() => pick(1));
  Motion.register({
    frame(dt) { pts.forEach(p => step(p, dt)); [val, dv, px, pw].forEach(s => step(s, dt)); },
    render() {
      const W = chart.clientWidth, H = 96, n = pts.length;
      if (!W) return;
      chart.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const xy = pts.map((p, i) => [4 + i / (n - 1) * (W - 8), 8 + (1 - clamp(p.x, -.05, 1.05)) * (H - 16)]);
      let d = `M${xy[0][0].toFixed(2)} ${xy[0][1].toFixed(2)}`;
      for (let i = 0; i < n - 1; i++) {
        const p0 = xy[i - 1] || xy[i], p1 = xy[i], p2 = xy[i + 1], p3 = xy[i + 2] || p2;
        d += ` C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(2)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(2)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(2)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`;
      }
      line.setAttribute('d', d);
      fill.setAttribute('d', `${d} L${xy[n - 1][0].toFixed(2)} ${H} L${xy[0][0].toFixed(2)} ${H} Z`);
      const [lx, ly] = xy[n - 1];
      dot.style.transform = `translate(${(lx - 4.5).toFixed(2)}px,${(ly - 4.5).toFixed(2)}px)`;
      big.textContent = fmt(Math.max(0, val.x));
      delta.textContent = '+' + Math.max(0, dv.x).toFixed(1) + '%';
      pill.style.transform = `translateX(${px.x.toFixed(2)}px)`; pill.style.width = pw.x.toFixed(2) + 'px';
    },
  });
}

/* ---------- Pagination Dots ----------
   The strip slides on one spring. The active pill has two edge springs: the edge
   facing the move is stiff, the other soft, so it stretches across the gap and
   gathers on the new dot. Arrow keys move between slides. */
function pagerDots(root) {
  const { S, step, tune } = Motion;
  const strip = root.querySelector('.pd-strip'), dots = root.querySelector('.pd-dots'), act = root.querySelector('.pd-act');
  const slides = [...strip.children], n = slides.length;
  const btns = slides.map((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', `Slide ${i + 1} of ${n}: ${s.querySelector('b').textContent}`); dots.appendChild(b); return b;
  });
  const P = S(0, 170, 22), A = S(0), B = S(0);
  let cur = 0, ready = false;
  function go(i, focus) {
    i = (i + n) % n; const dir = i > cur ? 1 : -1; cur = i;
    btns.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
    slides.forEach((s, k) => { s.setAttribute('aria-hidden', k !== i); });
    P.t = i;
    const b = btns[i], w = 20, c = b.offsetLeft + b.offsetWidth / 2;
    A.t = c - w / 2; B.t = c + w / 2;
    if (dir > 0) { tune(B, 520, 34); tune(A, 140, 18); } else { tune(A, 520, 34); tune(B, 140, 18); }
    if (focus) b.focus();
  }
  btns.forEach((b, i) => b.addEventListener('click', () => go(i)));
  dots.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, true); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, true); }
  });
  Motion.register({
    frame(dt) { if (!ready && btns[0].offsetWidth) { go(0); A.x = A.t; B.x = B.t; ready = true; } [P, A, B].forEach(s => step(s, dt)); },
    render() {
      strip.style.transform = `translateX(${(-P.x * 100).toFixed(3)}%)`;
      act.style.transform = `translateX(${A.x.toFixed(2)}px)`;
      act.style.width = Math.max(8, B.x - A.x).toFixed(2) + 'px';
    },
  });
}

/* ---------- Stack Panel ----------
   Drills into pages like settings on a phone. The tapped row's label flies up
   into the title; the page underneath moves a third as far (parallax) under a
   light shade. Back, Escape, or a swipe right returns.
   Kokonut UI timing kept: push = spring 0.42 s no bounce, pop 0.34 s, height
   0.38 s, title fade 0.28 s / exit 0.18 s, pop past 35% width or 500 px/s.
   A no-bounce spring of duration d is critically damped with w = 6.6/d, so
   push = 247/31.4, pop = 377/38.8, height = 302/34.7 (stiffness/damping). */
function stackPanel(panel, pages, rootId) {
  const { S, tune, step, clamp } = Motion;
  const head = panel.querySelector('.sp-head'), body = panel.querySelector('.sp-body'), backBtn = panel.querySelector('.sp-back');
  const backLabel = backBtn.querySelector('span');
  const PUSH = [247, 31.4], POP = [377, 38.8], PARALLAX = .3;
  const X = S(0, ...PUSH), HT = S(0, 302, 34.7), TT = S(1, ...PUSH);
  let stack = [], busy = false, done = null, width = 360, titleEl = null, flyFrom = null;
  const openers = [];

  function renderPage(id) {
    const page = pages[id], wrap = document.createElement('div');
    wrap.className = 'sp-page';
    page.sections.forEach(sec => {
      const s = document.createElement('section');
      if (sec.title) { const h = document.createElement('h4'); h.textContent = sec.title; s.appendChild(h); }
      const ul = document.createElement('ul');
      sec.rows.forEach(row => {
        const li = document.createElement('li');
        const interactive = row.to || row.onSelect;
        const el = document.createElement(interactive ? 'button' : 'div');
        el.className = 'sp-row' + (interactive ? ' act' : '');
        if (interactive) { el.type = 'button'; el.dataset.row = row.id; }
        if (row.selected !== undefined) el.setAttribute('aria-pressed', row.selected());
        el.innerHTML = `<span class="sp-label"></span>${row.detail ? '<span class="sp-detail"></span>' : ''}` +
          (row.selected !== undefined ? `<svg class="sp-check${row.selected() ? '' : ' off'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>` : '') +
          (row.to ? '<svg class="sp-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' : '');
        el.querySelector('.sp-label').textContent = row.label;
        if (row.detail) el.querySelector('.sp-detail').textContent = typeof row.detail === 'function' ? row.detail() : row.detail;
        if (interactive) el.addEventListener('click', () => {
          if (row.onSelect) { row.onSelect(); refresh(); }
          if (row.to) push(row, el.querySelector('.sp-label'));
        });
        li.appendChild(el); ul.appendChild(li);
      });
      s.appendChild(ul);
      if (sec.footer) { const p = document.createElement('p'); p.textContent = sec.footer; s.appendChild(p); }
      wrap.appendChild(s);
    });
    const shade = document.createElement('i'); shade.className = 'sp-shade'; wrap.appendChild(shade);
    return wrap;
  }
  // re-render the page on top in place (selection or detail changed)
  function refresh() {
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.row : null;
    const swap = (item, inert) => {
      const f = renderPage(item.id); f.className = item.el.className; f.style.transform = item.el.style.transform; f.inert = inert;
      body.replaceChild(f, item.el); item.el = f;
    };
    swap(stack[stack.length - 1], false);
    if (stack.length > 1) swap(stack[stack.length - 2], true);
    if (focused) { const r = stack[stack.length - 1].el.querySelector(`[data-row="${CSS.escape(focused)}"]`); r && r.focus({ preventScroll: true }); }
  }
  function setTitle(text, dir, origin) {
    if (titleEl) {
      const old = titleEl;
      old.style.transition = 'opacity .18s cubic-bezier(.23,1,.32,1), transform .18s cubic-bezier(.23,1,.32,1)';
      old.style.opacity = '0'; old.style.transform = `translate(calc(-50% + ${dir * -40}px),-50%)`;
      setTimeout(() => old.remove(), 200);
    }
    const t = document.createElement('span'); t.className = 'sp-title'; t.textContent = text;
    head.appendChild(t); titleEl = t;
    if (origin && !Motion.reduce) {
      const box = panel.getBoundingClientRect(), own = t.getBoundingClientRect();
      const scale = origin.fontSize / parseFloat(getComputedStyle(t).fontSize);
      flyFrom = { dx: origin.left - (own.left - box.left), dy: origin.top + origin.height / 2 - (own.top - box.top + own.height / 2), scale };
      TT.x = 0; TT.v = 0; TT.t = 1;
      // placed at the row before the first frame, so it never flashes in the header
      t.style.transform = `translate(calc(-50% + ${flyFrom.dx}px), calc(-50% + ${flyFrom.dy}px)) scale(${scale})`;
    } else {
      flyFrom = null;
      t.animate([{ opacity: 0, transform: `translate(calc(-50% + ${dir * 24}px),-50%)` }, { opacity: 1, transform: 'translate(-50%,-50%)' }],
        { duration: Motion.reduce ? 0 : 280, easing: 'cubic-bezier(.23,1,.32,1)' });
    }
  }
  function setBack() {
    const parent = stack[stack.length - 2];
    backBtn.hidden = !parent;
    if (parent) backLabel.textContent = pages[parent.id].title;
  }
  function measure() { const top = stack[stack.length - 1]; HT.t = top.el.offsetHeight; }
  new ResizeObserver(() => { width = body.clientWidth || width; if (stack.length) measure(); }).observe(body);

  function push(row, label) {
    if (busy || !pages[row.to]) return;
    const box = panel.getBoundingClientRect(), rect = label.getBoundingClientRect();
    const origin = { left: rect.left - box.left, top: rect.top - box.top, height: rect.height, fontSize: parseFloat(getComputedStyle(label).fontSize) };
    busy = true; openers.push(row.id);
    const prev = stack[stack.length - 1]; prev.el.inert = true; prev.el.classList.add('under');
    const el = renderPage(row.to); el.classList.add('top'); body.appendChild(el);
    stack.push({ id: row.to, el });
    tune(X, ...PUSH); X.x = width; X.v = 0; X.t = 0; done = () => { busy = false; };
    setTitle(pages[row.to].title, 1, origin); setBack(); measure();
    backBtn.focus({ preventScroll: true });
  }
  function pop() {
    if (stack.length < 2 || busy) return;
    busy = true;
    const hadFocus = panel.contains(document.activeElement), opener = openers.pop();
    tune(X, ...POP); X.t = width;
    setTitle(pages[stack[stack.length - 2].id].title, -1, null);
    done = () => {
      const gone = stack.pop(); gone.el.remove(); X.x = X.t = 0; X.v = 0;
      const top = stack[stack.length - 1]; top.el.inert = false; top.el.classList.remove('under'); top.el.style.transform = '';
      top.el.querySelector('.sp-shade').style.opacity = 0;
      setBack(); measure(); busy = false;
      if (hadFocus && opener) { const r = top.el.querySelector(`[data-row="${CSS.escape(opener)}"]`); (r || panel).focus({ preventScroll: true }); }
    };
  }
  backBtn.addEventListener('click', pop);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length > 1) { e.preventDefault(); pop(); } });

  // swipe right on the top page to go back
  let drag = null;
  body.addEventListener('pointerdown', e => { if (stack.length > 1 && !busy) drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, live: false, lx: e.clientX, lt: performance.now(), vx: 0 }; });
  body.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.live) { if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { drag.live = true; body.setPointerCapture(e.pointerId); } else if (Math.abs(dy) > 6) { drag = null; return; } else return; }
    const now = performance.now(); drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.lt) * 1000; drag.lx = e.clientX; drag.lt = now;
    X.x = X.t = Math.max(0, dx); X.v = 0;
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const live = drag.live, vx = drag.vx; drag = null;
    if (!live) return;
    if (X.x > width * .35 || vx > 500) pop(); else { tune(X, ...PUSH); X.t = 0; }
  };
  body.addEventListener('pointerup', end); body.addEventListener('pointercancel', end);

  const first = renderPage(rootId); first.classList.add('top'); body.appendChild(first);
  stack.push({ id: rootId, el: first });
  setTitle(pages[rootId].title, 1, null); setBack();
  requestAnimationFrame(() => { width = body.clientWidth || 360; measure(); HT.x = HT.t; });

  Motion.register({
    frame(dt) { [X, HT, TT].forEach(s => step(s, dt)); },
    render() {
      body.style.height = Math.max(0, HT.x).toFixed(2) + 'px';
      const top = stack[stack.length - 1], under = stack[stack.length - 2];
      if (under) {
        top.el.style.transform = `translateX(${X.x.toFixed(2)}px)`;
        top.el.style.boxShadow = '-8px 0 24px -12px rgba(31,42,51,.18)';
        under.el.style.transform = `translateX(${(-PARALLAX * (width - X.x)).toFixed(2)}px)`;
        under.el.querySelector('.sp-shade').style.opacity = (.06 * (1 - clamp(X.x / width, 0, 1))).toFixed(3);
      } else if (top) { top.el.style.boxShadow = ''; }
      if (titleEl && flyFrom) {
        const k = 1 - TT.x;
        titleEl.style.transform = `translate(calc(-50% + ${(flyFrom.dx * k).toFixed(2)}px), calc(-50% + ${(flyFrom.dy * k).toFixed(2)}px)) scale(${(1 + (flyFrom.scale - 1) * k).toFixed(4)})`;
      }
      if (done && Math.abs(X.x - X.t) < .5 && Math.abs(X.v) < 5) { X.x = X.t; const d = done; done = null; d(); }
    },
  });
}
