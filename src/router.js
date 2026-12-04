  /* ---------- home: logo strip, featured projects, map teaser ---------- */
  const feat = document.getElementById('featList');
  ['poigar', 'tilong', 'benanain', 'cisokan', 'sambas'].forEach(id => {
    const p = projects.find(x => x.id === id);
    const li = document.createElement('li');
    li.innerHTML = `<a href="#/projects/${p.id}"><span class="f-t">${esc(p.name)}</span><span class="f-s">${esc(p.svc)}</span><span class="f-tag">${esc(p.tag)}</span></a>`;
    feat.append(li);
  });
  const teaser = map.cloneNode(true);
  teaser.removeAttribute('id'); teaser.setAttribute('aria-hidden', 'true'); teaser.removeAttribute('role'); teaser.removeAttribute('aria-label');
  teaser.querySelectorAll('[tabindex]').forEach(n => { n.removeAttribute('tabindex'); n.removeAttribute('role'); n.removeAttribute('aria-label'); });
  document.getElementById('mapTeaser').append(teaser);

  const sector = { hydro: 'Hydropower and water', tl: 'Transmission' };

  /* ---------- router: #/page, #/page/section, #/projects/<id> ---------- */
  const pages = [...document.querySelectorAll('.page')];
  const navA = [...document.querySelectorAll('#navLinks a')];
  let first = true;
  function route(h = location.hash) {
    if (h && !h.startsWith('#/')) return;               // skip link and other in-page anchors
    const [name = '', sub = ''] = h.replace(/^#\/?/, '').split('/');
    let key = name || 'home', target = null;
    if (key === 'projects' && sub && projects.some(x => x.id === sub)) {
      // a project link opens the explorer on the projects page with that project selected
      dispatchEvent(new CustomEvent('geoace:project', { detail: sub }));
      target = document.getElementById('projExplorer');
    } else if (sub) target = document.getElementById(sub);
    if (!pages.some(pg => pg.dataset.page === key)) key = 'home';
    pages.forEach(pg => { pg.hidden = pg.dataset.page !== key; });
    const page = pages.find(pg => pg.dataset.page === key);
    document.title = page.dataset.title;
    const navKey = (key === 'services' && sub === 'capabilities' ? 'capabilities' : key);
    navA.forEach(a => { const on = a.dataset.nav === navKey; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    dispatchEvent(new Event('resize'));
    if (target) { target.scrollIntoView({ behavior: reduce || first ? 'auto' : 'smooth', block: 'start' }); }
    else window.scrollTo(0, 0);
    if (!first) { const h1 = page.querySelector('h1'); if (h1 && !target) h1.focus({ preventScroll: true }); }
    first = false;
    if (parent !== window) parent.postMessage({ geoace: 'route', route: h.replace(/^#\/?/, '') }, '*');
  }
  addEventListener('hashchange', () => route());
  addEventListener('popstate', () => route());
  // route in-page links ourselves so the site also works where hash navigation is blocked (e.g. framed previews)
  function nav(h) { try { if (location.hash !== h) history.pushState(null, '', h); } catch (e) { /* history blocked: still route */ } route(h); }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); nav(a.getAttribute('href'));
  });
  route();

  /* ---------- theme: dark by default, light on request, remembered per browser ---------- */
  const root = document.documentElement, tbtn = document.getElementById('themeBtn');
  const syncTheme = () => { const dark = root.dataset.theme === 'dark'; tbtn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); tbtn.title = tbtn.getAttribute('aria-label'); };
  tbtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('geoace-theme', root.dataset.theme); } catch (e) { /* storage blocked: theme still switches for this visit */ }
    syncTheme();
  });
  syncTheme();

  /* prototype preview: the frame page can switch route and theme; the site reports back */
  tbtn.addEventListener('click', () => { if (parent !== window) parent.postMessage({ geoace: 'theme', theme: root.dataset.theme }, '*'); });
  addEventListener('message', e => {
    const d = e.data || {};
    if (d.geoace === 'go' && typeof d.route === 'string' && /^[a-z0-9/-]*$/.test(d.route)) nav('#/' + d.route);
    if (d.geoace === 'theme') { root.dataset.theme = d.theme === 'light' ? 'light' : 'dark'; syncTheme(); }
  });
