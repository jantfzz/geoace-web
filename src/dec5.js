/* ==================== Dec 4 2026, round 3: home highlights and project overview ==================== */

/* ---------- Highlight projects: auto-advancing carousel (5 s), select a slide for its description ---------- */
(() => {
  const root = document.getElementById('hl'), track = document.getElementById('hlTrack');
  if (!root) return;
  const SLIDES = [
    ['hl-hydro', 'Energy', 'Hydropower and geothermal developments', 'Studies, investigation, design and construction support', 'From reconnaissance and feasibility studies to drilling, geophysics and supervision, we support hydropower and geothermal projects at every stage, including PLTA Poigar, PLTA Kuantan and PLTA Ira Lalaro, and geothermal surveys for PLN.'],
    ['hl-coal', 'Power', 'Coal-fired and geothermal power plants', 'Design services for electric power plants and geothermal energy', 'Engineering design for coal-fired power plants and geothermal energy, backed by our own site investigation and underground testing in galleries and tunnels.'],
    ['hl-geoeng', 'Design', 'Geoengineering design', 'Numerical analysis of foundations, slopes and ground response', 'Field and laboratory results feed engineering models of foundations, slopes and ground response, so each design rests on measured parameters rather than assumed ones.'],
    ['hl-water', 'Water', 'Water-resource infrastructure', 'Water supply, irrigation, drainage and reclamation', 'Investigation, design and construction supervision for dams, weirs, tunnels and irrigation schemes, such as Tilong Dam, Benanain Weir and the Jatigede irrigation project.'],
    ['hl-terrain', 'Field work', 'Complex terrain, critical infrastructure', 'Drilling where access is hardest', 'Our crews take rigs to swamps, rivers, forests and steep slopes, and keep investigation programmes for critical infrastructure on schedule.'],
    ['hl-env', 'Environment', 'Environmental study', 'Baseline sampling and impact assessment', 'Water and soil sampling, baseline surveys and environmental impact assessment (AMDAL) for projects that affect natural and social environments.'],
  ];
  const N = SLIDES.length, DUR = 5000;
  const dots = root.querySelector('.hl-dots'), count = root.querySelector('.hl-count');
  SLIDES.forEach(([ph, k, t, sub, d], i) => {
    const li = document.createElement('li'); li.className = 'hl-slide'; li.setAttribute('aria-roledescription', 'slide'); li.setAttribute('aria-label', `${i + 1} of ${N}`);
    li.innerHTML = `<button type="button" class="hl-hit" aria-expanded="false" aria-controls="hld-${i}">
        <span class="hl-media"><span class="hl-bg" style="background-image:url('${PH[ph]}')"></span><img src="${PH[ph]}" alt="${esc(t)}"></span>
        <span class="hl-cap"><span class="hl-k">${esc(k)}</span><span class="hl-t">${esc(t)}</span><span class="hl-s">${esc(sub)}</span><span class="hl-more"><span class="hl-more-l">Read more</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span>
      </button>
      <div class="hl-d" id="hld-${i}"><p>${esc(d)}</p></div>`;
    track.append(li);
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Highlight ${i + 1}: ${t}`); b.innerHTML = '<i></i>';
    b.addEventListener('click', () => { go(i); restart(); }); dots.append(b);
  });
  const slides = [...track.children], dotBtns = [...dots.children];
  let cur = 0, timer = 0, open = false, hover = false;
  const { S, step } = Motion;
  const pos = S(0, 220, 28);
  Motion.register({ frame(dt) { step(pos, dt); }, render() { track.style.transform = `translate3d(${(-pos.x * 100).toFixed(3)}%,0,0)`; } });
  function go(i, instant) {
    cur = (i + N) % N;
    if (open) toggle(false);
    pos.t = cur; if (instant || Motion.reduce) { pos.x = cur; pos.v = 0; }
    slides.forEach((s, j) => { s.inert = j !== cur; s.setAttribute('aria-hidden', j !== cur); });
    dotBtns.forEach((d, j) => d.setAttribute('aria-current', j === cur ? 'true' : 'false'));
    count.textContent = `${cur + 1} / ${N}`;
  }
  function toggle(on) {
    open = on;
    const s = slides[cur], hit = s.querySelector('.hl-hit');
    hit.setAttribute('aria-expanded', on); s.classList.toggle('open', on);
    s.querySelector('.hl-more-l').textContent = on ? 'Show less' : 'Read more';
  }
  const tick = () => { if (!open && !hover && !document.hidden && root.offsetParent) go(cur + 1); };
  function restart() { clearInterval(timer); root.style.setProperty('--hl-dur', DUR + 'ms'); dots.classList.remove('run'); void dots.offsetWidth; dots.classList.add('run'); timer = setInterval(() => { tick(); dots.classList.remove('run'); void dots.offsetWidth; dots.classList.add('run'); }, DUR); }
  slides.forEach(s => s.querySelector('.hl-hit').addEventListener('click', () => toggle(!open)));
  root.querySelector('.hl-prev').addEventListener('click', () => { go(cur - 1); restart(); });
  root.querySelector('.hl-next').addEventListener('click', () => { go(cur + 1); restart(); });
  root.addEventListener('pointerenter', () => { hover = true; root.classList.add('held'); });
  root.addEventListener('pointerleave', () => { hover = false; root.classList.remove('held'); });
  root.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { go(cur - 1); restart(); } if (e.key === 'ArrowRight') { go(cur + 1); restart(); } });
  // swipe
  let sx = null;
  track.addEventListener('pointerdown', e => { sx = e.clientX; });
  track.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) { go(cur + (e.clientX < sx ? 1 : -1)); restart(); } sx = null; });
  go(0, true); restart();
})();

/* ---------- Project overview: beaming points, one site at a time ---------- */
(() => {
  const host = document.getElementById('ovMap'), root = document.getElementById('ov');
  if (!host || !map) return;
  const stops = projects.filter(p => p.lo).sort((a, b) => a.lo - b.lo);
  const m = map.cloneNode(true);
  m.removeAttribute('id'); m.setAttribute('role', 'img'); m.setAttribute('aria-label', 'Map of Indonesia showing GeoACE project sites');
  m.querySelectorAll('.marker,.lbl,.ring').forEach(n => n.remove());
  const layer = el('g', { class: 'ov-route' }); m.append(layer);
  const pins = stops.map((p, i) => {
    const x = X(p.lo), y = Y(p.la), g = el('g', { class: 'ov-pin', 'data-i': i });
    g.append(el('circle', { class: 'ov-beam ov-beam-a', cx: x, cy: y, r: 9 }), el('circle', { class: 'ov-beam ov-beam-b', cx: x, cy: y, r: 9 }), el('circle', { class: 'ov-dot', cx: x, cy: y, r: 6 }));
    g.style.setProperty('--d', `${(i * 0.37) % 2.4}s`);
    g.addEventListener('click', () => { show(i); restart(); });
    layer.append(g); return g;
  });
  host.append(m);
  const card = root.querySelector('.ov-card'), list = root.querySelector('.ov-stops');
  const btns = stops.map((p, i) => {
    const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button';
    b.innerHTML = `<span class="ov-n">${String(i + 1).padStart(2, '0')}</span>${esc(p.name)}`;
    b.addEventListener('click', () => { show(i); restart(); });
    li.append(b); list.append(li); return b;
  });
  let cur = 0, timer = 0;
  function show(i) {
    cur = (i + stops.length) % stops.length; const p = stops[cur];
    card.querySelector('.ov-step').textContent = `Stop ${cur + 1} of ${stops.length}`;
    card.querySelector('.ov-name').textContent = p.name;
    card.querySelector('.ov-loc').textContent = p.loc;
    card.querySelector('.ov-did').textContent = p.did;
    card.querySelector('.ov-svc').textContent = p.svc;
    card.querySelector('.ov-go').href = '#/projects/' + p.id;
    pins.forEach((g, j) => g.classList.toggle('on', j === cur));
    btns.forEach((b, j) => b.setAttribute('aria-current', j === cur ? 'step' : 'false'));
    if (!Motion.reduce) card.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  const next = () => { if (root.offsetParent && !document.hidden) show(cur + 1); };
  function restart() { clearInterval(timer); timer = setInterval(next, 4500); }
  show(0);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) restart(); else clearInterval(timer); }), { threshold: .25 }).observe(root);
  else restart();
})();

/* ---------- Full-width photo band: fades with scroll, two photos cross-fade every 6 s ---------- */
(() => {
  const band = document.querySelector('.fullbleed');
  if (!band) return;
  const imgs = [...band.querySelectorAll('img')];
  let k = 0;
  if (imgs.length > 1 && !Motion.reduce) setInterval(() => {
    if (!band.offsetParent || document.hidden) return;
    imgs[k].classList.remove('on'); k = (k + 1) % imgs.length; imgs[k].classList.add('on');
  }, 6000);
  if (Motion.reduce) return;
  const fade = () => {
    if (!band.offsetParent) return;
    const r = band.getBoundingClientRect(), vh = innerHeight;
    const vis = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / Math.min(r.height, vh);
    band.style.setProperty('--fade', Math.min(1, vis * 1.35).toFixed(3));
  };
  addEventListener('scroll', fade, { passive: true }); addEventListener('resize', fade); addEventListener('hashchange', () => setTimeout(fade, 80)); fade();
})();
