/* ==================== Dec 4 2026: photos, explorers, interactive About ====================
   Photos come from GeoACE's own Drive folders (compressed to WebP). Photos that show the same
   kind of work but not the named site carry a "Representative" badge. */
const PH = /*@include photos.json*/;
document.querySelectorAll('img[data-photo]').forEach(i => { const s = PH[i.dataset.photo]; if (s) i.src = s; });
document.querySelectorAll('.has-cover[data-cover]').forEach(s => { const u = PH[s.dataset.cover]; if (u) s.style.setProperty('--cover', `url("${u}")`); });

/* small FLIP helper: animate items from where they were to where they are now */
function flip(nodes, mutate) {
  if (Motion.reduce) { mutate(); return; }
  const first = new Map(nodes.filter(n => !n.hidden).map(n => [n, n.getBoundingClientRect()]));
  mutate();
  nodes.forEach(n => {
    if (n.hidden) return;
    const a = first.get(n), b = n.getBoundingClientRect();
    if (!a) { n.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.23,1,.32,1)' }); return; }
    const dx = a.left - b.left, dy = a.top - b.top;
    if (dx || dy) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.32,.72,0,1)' });
  });
}

/* ---------- Project explorer: one menu, five views per project ---------- */
(() => {
  const list = document.getElementById('pxList'), panel = document.getElementById('pxPanel');
  if (!list) return;
  const GAL = {
    poigar: [['aerial-valley', 'Forested river valley, typical of a hydropower study area'], ['surveyor', 'Topographic survey along a river']],
    kuantan: [['aerial-site', 'Drilling site cleared in the forest, seen from above'], ['bh-drill', 'Borehole drilling crew']],
    ira: [['forest-drill', 'Drilling platform built on steep forested ground'], ['sampling', 'Water sampling for the environmental baseline']],
    jatigede: [['swamp-rig', 'Drilling rig working on a lake'], ['barge', 'Drilling from a floating platform']],
    tilong: [['tilong2', 'Soil profile logging in a test pit'], ['core-water', 'Core drilling in the water']],
    benanain: [['benanain2', 'Soil sampling in the field'], ['outcrop', 'Rock outcrop mapping along the river']],
    tiukulit: [['tiukulit2', 'Site briefing for the field team']],
    cisokan: [['tunnel-night', 'Drilling inside the underground gallery'], ['plate-load', 'Plate loading test underground'], ['block-shear', 'In-situ block shear test']],
    kolondom: [['kolondom2', 'Longitudinal section of a hydroelectric power house']],
    sambas: [['sambas2', 'Conductor sagging design profile for a transmission line'], ['substation-cpt', 'Cone penetration test beside a power plant substation']],
  };
  const SECTOR = {
    hydro: ['Hydropower and water', 'Dams, weirs, irrigation schemes and hydropower plants: ground investigation, studies, design and construction supervision.'],
    tl: ['Transmission', 'High-voltage transmission lines and substations: route survey, tower foundations and conductor design.'],
  };
  const STAGES = ['Reconnaissance survey', 'Study and planning', 'Survey and investigation', 'Engineering design', 'Supervision and construction'];
  const STAGE_OF = { 'Study and planning': 1, 'Construction supervision': 4, 'Excavation and grouting': 4, 'Drilling and geophysics': 2, 'Engineering design': 3 };
  const ALLTABS = [['gallery', 'Gallery'], ['sector', 'Sector'], ['services', 'Services delivered'], ['location', 'Location'], ['scope', 'Scope and outcome']];
  /* a tab appears only when the company profile gives us something to put in it */
  const tabsFor = p => ALLTABS.filter(([k]) => (k !== 'location' || p.lo) && (k !== 'scope' || p.client) && (k !== 'gallery' || (GAL[p.id] || []).length));
  const v = s => (String(s).startsWith('<') ? s : esc(s));
  let cur = null, tab = 'gallery';

  const items = projects.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'px-item'; b.setAttribute('role', 'tab'); b.id = 'px-' + p.id;
    b.setAttribute('aria-controls', 'pxPanel'); b.tabIndex = -1;
    const g = GAL[p.id] && GAL[p.id][0];
    b.innerHTML = `<span class="px-thumb">${g ? `<img src="${PH[g[0]]}" alt="">` : ''}</span><span class="px-tx"><span class="px-n">${esc(p.name)}</span><span class="px-s">${esc(p.svc)}</span></span><span class="px-tag">${esc(p.tag)}</span>`;
    b.addEventListener('click', () => select(p.id, true));
    list.append(b);
    return b;
  });
  list.addEventListener('keydown', e => {
    const i = items.indexOf(document.activeElement); if (i < 0) return;
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (k) { e.preventDefault(); const n = items[(i + k + items.length) % items.length]; n.focus(); n.click(); }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); const n = items[e.key === 'Home' ? 0 : items.length - 1]; n.focus(); n.click(); }
  });

  function miniMap(p) {
    const m = map.cloneNode(true);
    m.removeAttribute('id'); m.setAttribute('role', 'img'); m.setAttribute('aria-label', `Map marker for ${p.name}, ${p.loc}`);
    m.querySelectorAll('.marker').forEach(g => { g.removeAttribute('tabindex'); g.removeAttribute('role'); g.removeAttribute('aria-label'); g.classList.add('hidden'); });
    const g = el('g', { class: 'marker k-' + p.k + ' pin' });
    g.append(el('circle', { class: 'ring on', cx: X(p.lo), cy: Y(p.la), r: 14 }), el('circle', { class: 'dot', cx: X(p.lo), cy: Y(p.la), r: 8 }));
    m.append(g);
    const wrap = document.createElement('div'); wrap.className = 'px-map'; wrap.append(m);
    return wrap.outerHTML;
  }
  function body(p, t) {
    if (t === 'gallery') {
      const g = GAL[p.id] || [];
      return `<div class="px-gal"><figure class="px-main"><img src="${PH[g[0][0]]}" alt="${esc(g[0][1])}"><figcaption>${esc(g[0][1])}</figcaption></figure>
        ${g.length > 1 ? `<div class="px-thumbs" role="group" aria-label="Photos">${g.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" aria-label="Photo ${i + 1}: ${esc(x[1])}"><img src="${PH[x[0]]}" alt=""></button>`).join('')}</div>` : ''}</div>`;
    }
    if (t === 'sector') {
      const s = SECTOR[p.k] || [p.tag, ''];
      const same = projects.filter(x => x.k === p.k && x.id !== p.id);
      return `<p class="px-big">${esc(s[0])}</p><p>${esc(s[1])}</p><p class="px-sub">Other ${esc(s[0].toLowerCase())} projects</p><div class="px-chips">${same.map(x => `<button type="button" class="px-chip" data-go="${x.id}">${esc(x.name)}</button>`).join('')}</div>`;
    }
    if (t === 'services') {
      const st = STAGE_OF[p.svc];
      return `<p class="px-big">${esc(p.svc)}</p><p>${esc(p.did)}</p><p class="px-sub">Where this sits in the project lifecycle:</p><ol class="px-stages">${STAGES.map((s, i) => `<li class="${i === st ? 'on' : ''}"><span>${i + 1}</span>${esc(s)}</li>`).join('')}</ol><p class="px-sub"><a href="#/services">See all services and 23 capabilities</a></p>`;
    }
    if (t === 'location') return `<p class="px-big">${v(p.loc)}</p>${miniMap(p)}<p class="note">Regional marker, not the exact site.</p>`;
    return `<p>${esc(p.did)}</p><dl class="px-facts"><div><dt>Client or partner</dt><dd>${v(p.client)}</dd></div></dl>`;
  }
  function render(animate) {
    const p = projects.find(x => x.id === cur);
    const TABS = tabsFor(p);
    if (!TABS.some(([k]) => k === tab)) tab = TABS[0][0];
    panel.setAttribute('aria-labelledby', 'px-' + p.id);
    panel.innerHTML = `<div class="px-head"><div><p class="px-k">${esc(SECTOR[p.k] ? SECTOR[p.k][0] : p.tag)}</p><h3>${esc(p.name)}</h3></div><a class="btn btn-secondary px-cta" href="#/contact">Request similar work</a></div>
      <div class="px-tabs" role="tablist" aria-label="Project details">${TABS.map(([k, l]) => `<button type="button" role="tab" id="pxt-${k}" aria-selected="${k === tab}" tabindex="${k === tab ? 0 : -1}" data-t="${k}">${l}</button>`).join('')}<i class="px-ink" aria-hidden="true"></i></div>
      <div class="px-body" role="tabpanel" aria-labelledby="pxt-${tab}">${body(p, tab)}</div>`;
    wirePanel(p);
    moveInk(false);
    if (animate && !Motion.reduce) panel.querySelector('.px-body').animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  function moveInk(anim) {
    const on = panel.querySelector('.px-tabs [aria-selected="true"]'), ink = panel.querySelector('.px-ink');
    if (!on || !ink) return;
    ink.style.transition = anim && !Motion.reduce ? '' : 'none';
    ink.style.width = on.offsetWidth + 'px'; ink.style.transform = `translateX(${on.offsetLeft}px)`;
  }
  function setTab(t, focus) {
    tab = t;
    const p = projects.find(x => x.id === cur);
    panel.querySelectorAll('.px-tabs [role=tab]').forEach(b => { const on = b.dataset.t === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
    const bd = panel.querySelector('.px-body');
    bd.setAttribute('aria-labelledby', 'pxt-' + t);
    bd.innerHTML = body(p, t); wireBody(p);
    moveInk(true);
    if (!Motion.reduce) bd.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  function wireBody(p) {
    panel.querySelectorAll('.px-thumbs button').forEach(b => b.addEventListener('click', () => {
      const g = GAL[p.id][+b.dataset.i], main = panel.querySelector('.px-main');
      panel.querySelectorAll('.px-thumbs button').forEach(x => x.setAttribute('aria-pressed', x === b));
      main.innerHTML = `<img src="${PH[g[0]]}" alt="${esc(g[1])}"><figcaption>${esc(g[1])}</figcaption>`;
      if (!Motion.reduce) main.querySelector('img').animate([{ opacity: 0, transform: 'scale(1.03)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.23,1,.32,1)' });
    }));
    panel.querySelectorAll('.px-chip').forEach(b => b.addEventListener('click', () => { select(b.dataset.go, true); items.find(x => x.id === 'px-' + b.dataset.go).focus(); }));
  }
  function wirePanel(p) {
    const tabs = [...panel.querySelectorAll('.px-tabs [role=tab]')];
    tabs.forEach(b => b.addEventListener('click', () => setTab(b.dataset.t, false)));
    panel.querySelector('.px-tabs').addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement); if (i < 0) return;
      const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); setTab(tabs[(i + k + tabs.length) % tabs.length].dataset.t, true); }
    });
    wireBody(p);
  }
  function select(id, animate) {
    if (!projects.some(x => x.id === id)) return;
    cur = id;
    items.forEach(b => { const on = b.id === 'px-' + id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    const sel = document.getElementById('px-' + id), lst = sel && sel.parentElement;
    if (lst && lst.scrollWidth > lst.clientWidth) lst.scrollTo({ left: sel.offsetLeft - lst.offsetLeft - 4, behavior: Motion.reduce ? 'auto' : 'smooth' });
    render(animate);
  }
  addEventListener('resize', () => moveInk(false));
  addEventListener('geoace:project', e => { tab = 'gallery'; select(e.detail, false); });
  const m = location.hash.match(/^#\/projects\/([\w-]+)/);
  select(m && projects.some(x => x.id === m[1]) ? m[1] : projects[0].id, false);
})();

/* ---------- Surveys and investigations: the 23 capabilities in full, with the surveys on record ---------- */
(() => {
  const menu = document.getElementById('geoMenu');
  if (!menu) return;
  const CAPS = /*@include caps23.json*/;
  /* which capability each surveyed project from the company profile belongs to */
  const REC = [[/audio-magnetotelluric|magnetotelluric/i, 19], [/micro-earthquake|seismograph/i, 21], [/georadar/i, 14], [/gravity/i, 15], [/resistivity/i, 20], [/exploration/i, 1]];
  const recs = {};
  geo.forEach(([s, c, l]) => { const r = REC.find(([re]) => re.test(s)); if (r) (recs[r[1]] = recs[r[1]] || []).push([s, c, l]); });
  const nodes = CAPS.map(([name, g, d], i) => {
    const n = i + 1, rs = recs[n] || [];
    const li = document.createElement('li'); li.className = 'gm-card';
    li.innerHTML = `<div class="gm-tx"><h4>${esc(name)}</h4><div class="gm-body" id="gmb-${n}"><p class="gm-d">${esc(d)}</p>${rs.length ? `<div class="gm-rec"><p class="gm-rec-h">On record (${rs.length})</p><ul>${rs.map(([s, c, l]) => `<li><b>${esc(c)}</b> · ${esc(l)}<small>${esc(s)}</small></li>`).join('')}</ul></div>` : ''}</div><button type="button" class="gm-more" aria-expanded="false" aria-controls="gmb-${n}" hidden>Show more</button></div>`;
    menu.append(li);
    return { node: li, g };
  });
  /* every card is the same height; long ones open downwards */
  const fitMore = () => nodes.forEach(({ node }) => {
    const body = node.querySelector('.gm-body'), btn = node.querySelector('.gm-more');
    if (node.classList.contains('open')) return;
    btn.hidden = body.scrollHeight <= body.clientHeight + 2;
  });
  menu.addEventListener('click', e => {
    const b = e.target.closest('.gm-more'); if (!b) return;
    const card = b.closest('.gm-card'), open = !card.classList.contains('open');
    card.classList.toggle('open', open); b.setAttribute('aria-expanded', open);
    b.textContent = open ? 'Show less' : 'Show more';
    if (!open) card.scrollIntoView({ block: 'nearest', behavior: Motion.reduce ? 'auto' : 'smooth' });
  });
  addEventListener('resize', fitMore); addEventListener('geoace:lang', () => setTimeout(fitMore, 30));
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(fitMore)).observe(menu);
  requestAnimationFrame(fitMore);
  filterGroup(document.getElementById('geoFilters'), document.getElementById('geoCount'), [['drill', 'Drilling and in-situ testing'], ['geo', 'Geology and geophysics'], ['lab', 'Laboratory and monitoring']], nodes, 'services');
})();

/* ---------- Our story: two pages that slide on a spring ---------- */
(() => {
  const root = document.getElementById('story');
  if (!root) return;
  const track = root.querySelector('.story-track'), pagesEl = [...root.querySelectorAll('.st-page')];
  const dots = [...root.querySelectorAll('.st-dots button')], count = root.querySelector('.st-count');
  const prev = root.querySelector('.st-prev'), next = root.querySelector('.st-next');
  const { S, step } = Motion;
  const pos = S(0, 260, 30);
  let i = 0, drag = null;
  function go(n) {
    i = Math.max(0, Math.min(pagesEl.length - 1, n)); pos.t = i;
    if (Motion.reduce) pos.x = i;
    pagesEl.forEach((pg, k) => { pg.setAttribute('aria-hidden', k !== i); pg.inert = k !== i; });
    dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    count.textContent = `${i + 1} of ${pagesEl.length}`;
    prev.setAttribute('aria-disabled', i === 0); next.setAttribute('aria-disabled', i === pagesEl.length - 1);
  }
  prev.addEventListener('click', () => go(i - 1)); next.addEventListener('click', () => go(i + 1));
  dots.forEach((d, k) => d.addEventListener('click', () => go(k)));
  root.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); });
  const view = root.querySelector('.story-view');
  view.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; drag = { x: e.clientX, y: e.clientY, w: view.clientWidth, on: false }; });
  view.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x;
    if (!drag.on && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) drag.on = true;
    if (drag.on) { pos.t = pos.x = Math.max(-.15, Math.min(pagesEl.length - .85, i - dx / drag.w)); }
  });
  const end = e => { if (!drag) return; const dx = e.clientX - drag.x, on = drag.on; drag = null; if (on) go(Math.abs(dx) > 60 ? i - Math.sign(dx) : i); };
  view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
  Motion.register({ frame(dt) { step(pos, dt); }, render() { track.style.transform = `translate3d(${(-pos.x * 100).toFixed(3)}%,0,0)`; } });
  go(0);
})();

/* ---------- Organisation chart: draws itself in, then each role can be explored ---------- */
(() => {
  const oc = document.querySelector('#organisation .oc');
  if (!oc) return;
  const INFO = {
    sh: ['Shareholders', 'Owners of PT Geo ACE. They appoint the Board of Commissioners.'],
    bc: ['Board of Commissioners', 'Oversees management on behalf of the shareholders and advises the President Director.'],
    pd: ['President Director', 'Leads the company and its three directorates. The HSE Manager reports directly to this role.'],
    hse: ['HSE Manager', 'Sets and checks health, safety and environment practice on every site, reporting straight to the President Director.'],
    d0: ['Financial and General Director', 'Runs general affairs, human resources and finance.'],
    d1: ['Technical Director I: Geological and Planning', 'Leads geological engineering, technical geology, civil and design work.'],
    d2: ['Technical Director II: Geoscience and Survey', 'Leads the geophysics and topographic survey teams.'],
  };
  const gov = oc.querySelectorAll('.oc-gov'), dirs = [...oc.querySelectorAll('.oc-dirs > li')];
  const nodes = { sh: gov[0], bc: gov[1], pd: oc.querySelector('.oc-pd'), hse: oc.querySelector('.oc-staff') };
  dirs.forEach((li, k) => { nodes['d' + k] = li.querySelector('.oc-dir'); li.dataset.k = 'd' + k; });
  const PATH = { sh: ['sh'], bc: ['sh', 'bc'], pd: ['sh', 'bc', 'pd'], hse: ['sh', 'bc', 'pd', 'hse'], d0: ['sh', 'bc', 'pd', 'd0'], d1: ['sh', 'bc', 'pd', 'd1'], d2: ['sh', 'bc', 'pd', 'd2'] };
  const info = document.createElement('div');
  info.className = 'oc-info'; info.setAttribute('aria-live', 'polite');
  info.innerHTML = '<p class="oc-info-k">Select a role</p><p class="oc-info-t">Select any box to see what that role does and who reports to it.</p>';
  oc.after(info);
  let cur = null;
  Object.entries(nodes).forEach(([k, n]) => {
    n.tabIndex = 0; n.setAttribute('role', 'button'); n.setAttribute('aria-pressed', 'false'); n.dataset.k = k;
    const act = () => show(cur === k ? null : k);
    n.addEventListener('click', act);
    n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } });
    n.addEventListener('pointerenter', () => { if (!cur) oc.dataset.hover = k; });
    n.addEventListener('pointerleave', () => { delete oc.dataset.hover; });
  });
  function show(k) {
    cur = k;
    Object.entries(nodes).forEach(([kk, n]) => { n.setAttribute('aria-pressed', kk === k); n.classList.toggle('on-path', !!k && PATH[k].includes(kk)); });
    oc.classList.toggle('focused', !!k);
    dirs.forEach(li => li.classList.toggle('on-path', !!k && (li.dataset.k === k)));
    oc.querySelectorAll('.oc-row').forEach((r, i) => r.classList.toggle('on-path', !!k && PATH[k].length > i + 1 && !(i === 2 && k === 'hse')));
    oc.querySelector('.oc-dirs').classList.toggle('on-path', !!k && /^d/.test(k));
    if (!k) { info.innerHTML = '<p class="oc-info-k">Select a role</p><p class="oc-info-t">Select any box to see what that role does and who reports to it.</p>'; return; }
    const li = dirs.find(x => x.dataset.k === k);
    const deps = li ? [...li.querySelectorAll('.oc-depts li')].map(x => x.textContent) : null;
    info.innerHTML = `<p class="oc-info-k">${esc(INFO[k][0])}</p><p class="oc-info-t">${esc(INFO[k][1])}</p>${deps ? `<p class="oc-info-d">${deps.length} departments: ${deps.map(esc).join(' · ')}</p>` : ''}`;
    if (!Motion.reduce) info.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
  }
  // draw in on first view
  if (Motion.reduce) { oc.classList.add('drawn'); return; }
  oc.classList.add('will-draw');
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { oc.classList.add('drawn'); io.disconnect(); } }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
  io.observe(oc);
})();

/* ---------- Professional organizations: static cards with a plain filter ---------- */
(() => {
  const ul = document.querySelector('.org-list');
  if (!ul) return;
  const INTL = ['ISSMFE', 'ICOLD', 'JSSMFE', 'AGE', 'ASTM', 'BSI'];
  const lis = [...ul.children];
  lis.forEach(li => {
    const ab = li.querySelector('abbr').textContent, name = li.querySelector('b').innerHTML, note = li.querySelector('small') ? li.querySelector('small').innerHTML : '';
    const intl = INTL.includes(ab);
    li.dataset.g = intl ? 'intl' : 'id';
    const main = intl ? name : (note || name), sub = intl ? note : name;
    li.innerHTML = `<div class="og"><abbr class="og-a">${esc(ab)}</abbr><b class="og-n">${main}</b>${sub ? `<small class="og-s">${sub}</small>` : ''}<span class="og-g">${intl ? 'International' : 'Indonesia'}</span></div>`;
  });
  const bar = document.createElement('div'); bar.className = 'filters og-filters'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Filter organizations');
  const groups = [['all', 'All', lis.length], ['id', 'Indonesian', lis.filter(l => l.dataset.g === 'id').length], ['intl', 'International', lis.filter(l => l.dataset.g === 'intl').length]];
  groups.forEach(([k, l, n]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'filter'; b.dataset.f = k; b.setAttribute('aria-pressed', k === 'all'); b.innerHTML = `${l}<span class="n">${n}</span>`; bar.append(b); });
  ul.before(bar);
  bar.addEventListener('click', e => {
    const b = e.target.closest('.filter'); if (!b) return;
    bar.querySelectorAll('.filter').forEach(x => x.setAttribute('aria-pressed', x === b));
    lis.forEach(li => { li.hidden = !(b.dataset.f === 'all' || li.dataset.g === b.dataset.f); });
  });
})();

/* ---------- home contact form: same checks as the full form, sent by geoaceSend (contact.js) ---------- */
(() => {
  const f = document.getElementById('homeEnquiry');
  if (!f) return;
  const ok = document.getElementById('homeOk');
  f.addEventListener('submit', e => {
    e.preventDefault();
    const name = f.elements.name, email = f.elements.email, msg = f.elements.message;
    const checks = [[name, name.value.trim()], [email, /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())], [msg, msg.value.trim()]];
    let first = null;
    checks.forEach(([inp, good]) => { const fld = inp.closest('.field'); fld.classList.toggle('invalid', !good); inp.setAttribute('aria-invalid', !good); if (!good && !first) first = inp; });
    if (first) { first.focus(); return; }
    if (!window.geoaceHuman.pass(f, ok)) return;
    window.geoaceSend({ subject: 'Survey request from ' + name.value.trim(), ok,
      fields: { Name: name.value.trim(), Email: email.value.trim(), Message: msg.value.trim() } }).then(sent => { if (sent) f.reset(); });
  });
})();

/* ---------- Word roll headings stay on one line: the type shrinks to fit the longest word ---------- */
(() => {
  const rolls = [...document.querySelectorAll('.roll[data-roll]')];
  if (!rolls.length) return;
  const cv = document.createElement('canvas').getContext('2d');
  const fit = () => rolls.forEach(h => {
    if (!h.offsetParent) return;
    h.style.fontSize = '';
    const cs = getComputedStyle(h), base = parseFloat(cs.fontSize);
    cv.font = `${cs.fontWeight} ${base}px ${cs.fontFamily}`;
    const lead = h.querySelector('.roll-lead').textContent.trim();
    const need = Math.max(...h.dataset.roll.split('|').map(w => cv.measureText(`${lead} ${w}`).width)) * 1.04;
    const avail = h.clientWidth;
    if (need > avail) h.style.fontSize = (base * avail / need).toFixed(2) + 'px';
  });
  rolls.forEach(h => { h.style.whiteSpace = 'nowrap'; });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fit);
  addEventListener('resize', fit);
  addEventListener('hashchange', () => setTimeout(fit, 60));
})();

/* ---------- Five stages: a light sweep across the stages when they come into view ---------- */
document.querySelectorAll('.life').forEach(life => {
  [...life.children].forEach((li, i) => li.style.setProperty('--i', i));
  if (Motion.reduce || !('IntersectionObserver' in window)) { life.classList.add('lit'); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { life.classList.add('lit'); io.disconnect(); } }), { threshold: 0, rootMargin: '0px 0px -15% 0px' });
  io.observe(life);
});
