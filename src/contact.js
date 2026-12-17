/* ==================== contact: years count, direct form sending, chat widget ====================
   Form: when <meta name="geoace-form"> holds an endpoint (Formspree or similar), enquiries are posted there
   and the sender stays on the page; without one, the email app opens as before.
   Chat: when <meta name="geoace-chat"> holds an endpoint (the Cloudflare function in functions/api/chat.js),
   questions go to the AI model; without one, or when it fails, a built-in answer list replies. */
(() => {
  const KB = /*@include kb.json*/;
  const meta = n => { const m = document.querySelector(`meta[name="${n}"]`); return m ? m.content.trim() : ''; };
  const isID = () => document.documentElement.lang === 'id';
  const T = (en, id) => (isID() ? id : en);
  const waLink = text => `https://wa.me/${KB.contact.whatsapp}?text=${encodeURIComponent(text)}`;
  const mailLink = (subject, body) => `mailto:${KB.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  /* ---------- years in the field, counted from 23 July 1971 ---------- */
  const y = document.getElementById('pfYears');
  if (y) { const d = new Date(), n = d.getFullYear() - 1971 - ((d.getMonth() < 6 || (d.getMonth() === 6 && d.getDate() < 23)) ? 1 : 0); y.dataset.count = n; y.textContent = n; }

  /* ---------- enquiry sending, shared by both forms ---------- */
  const FORM = meta('geoace-form');
  window.geoaceSend = async ({ subject, fields, ok }) => {
    const body = Object.entries(fields).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    const say = (en, id) => { ok.textContent = T(en, id); ok.classList.add('show'); ok.focus(); };
    if (FORM) {
      say('Sending your enquiry…', 'Mengirim permintaan Anda…');
      try {
        const r = await fetch(FORM, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ _subject: subject, ...fields }) });
        if (!r.ok) throw new Error(r.status);
        say(`Thank you. Your enquiry has reached our team at ${KB.contact.email}, and an engineer will reply by email.`, `Terima kasih. Permintaan Anda sudah diterima tim kami di ${KB.contact.email}, dan engineer kami akan membalas lewat email.`);
        return true;
      } catch (e) {
        say(`We could not send the form just now, so your email app is opening instead. You can also reach us on WhatsApp ${KB.contact.whatsappLabel}.`, `Formulir belum bisa terkirim, jadi aplikasi email Anda dibuka sebagai gantinya. Anda juga bisa menghubungi WhatsApp ${KB.contact.whatsappLabel}.`);
      }
    } else {
      say(`Your email app is opening with the enquiry addressed to ${KB.contact.email}. If it does not open, email us at that address or call the office.`, `Aplikasi email Anda terbuka dengan permintaan untuk ${KB.contact.email}. Jika tidak terbuka, kirim email ke alamat itu atau telepon kantor kami.`);
    }
    location.href = mailLink(subject, body);
    return false;
  };

  /* ---------- spam check before sending: a small sum, a hidden field robots fill in, and a minimum fill time ---------- */
  const human = new WeakMap();
  const newSum = form => {
    const st = human.get(form), a = 2 + Math.floor(Math.random() * 8), b = 1 + Math.floor(Math.random() * 9);
    st.answer = a + b; st.a = a; st.b = b;
    st.q.textContent = T(`What is ${a} plus ${b}?`, `Berapa ${a} tambah ${b}?`);
    st.input.value = '';
  };
  document.querySelectorAll('form').forEach(form => {
    const box = form.querySelector('[data-human]'); if (!box) return;
    const st = { box, q: box.querySelector('.hq'), input: box.querySelector('input'), trap: form.querySelector('.hp input'), start: 0 };
    human.set(form, st); newSum(form);
    form.addEventListener('input', () => { if (!st.start) st.start = Date.now(); }, { once: true });
    st.input.addEventListener('input', () => { if (box.classList.contains('invalid') && st.input.value.trim()) { box.classList.remove('invalid'); st.input.removeAttribute('aria-invalid'); } });
  });
  addEventListener('geoace:lang', () => document.querySelectorAll('form').forEach(f => { const st = human.get(f); if (st) st.q.textContent = T(`What is ${st.a} plus ${st.b}?`, `Berapa ${st.a} tambah ${st.b}?`); }));
  window.geoaceHuman = {
    // true when the sender passed; false keeps the form on screen with the reason shown
    pass(form, ok) {
      const st = human.get(form); if (!st) return true;
      if (st.trap && st.trap.value) {            // a robot filled the hidden field: look sent, send nothing
        ok.textContent = T('Thank you. Your enquiry has been sent.', 'Terima kasih. Permintaan Anda sudah terkirim.'); ok.classList.add('show');
        return false;
      }
      const right = parseInt(st.input.value.trim(), 10) === st.answer;
      const tooFast = st.start && Date.now() - st.start < 3000;
      if (!right || tooFast) {
        newSum(form); st.box.classList.add('invalid'); st.input.setAttribute('aria-invalid', 'true');
        st.box.querySelector('.err').textContent = !right
          ? T('That answer is not right. Please answer the new question.', 'Jawaban belum tepat. Silakan jawab pertanyaan yang baru.')
          : T('That was very quick. Please answer the new question to confirm you are not a robot.', 'Pengisian terlalu cepat. Jawab pertanyaan baru untuk memastikan Anda bukan robot.');
        st.input.focus();
        return false;
      }
      st.box.classList.remove('invalid'); st.input.removeAttribute('aria-invalid');
      setTimeout(() => newSum(form), 0);           // each answer works once
      return true;
    }
  };

  /* ---------- chat widget ---------- */
  const root = document.getElementById('chatWidget');
  if (!root) return;
  const launch = root.querySelector('.cw-launch'), panel = root.querySelector('.cw-panel');
  const tabs = [...root.querySelectorAll('[role="tab"]')], panes = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  const log = root.querySelector('.cw-log'), form = root.querySelector('.cw-form'), input = form.querySelector('textarea');
  const quick = root.querySelector('.cw-quick'), tplList = root.querySelector('.cw-tpls');
  const CHAT = meta('geoace-chat');
  const history = [];

  const setOpen = on => {
    panel.hidden = !on; launch.setAttribute('aria-expanded', on); root.classList.toggle('open', on);
    if (on) { if (!log.children.length) greet(); (tabs[0].getAttribute('aria-selected') === 'true' ? input : tabs[1]).focus(); }
    else launch.focus();
  };
  launch.addEventListener('click', () => setOpen(panel.hidden));
  root.querySelector('.cw-close').addEventListener('click', () => setOpen(false));
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } });
  document.querySelectorAll('[data-open-chat]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setOpen(true); }));

  const select = i => tabs.forEach((t, j) => { const on = i === j; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; panes[j].hidden = !on; });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; select(n); tabs[n].focus();
    });
  });

  /* messages */
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const linkify = s => esc(s).replace(/\n/g, '<br>');
  function add(who, text, actions = []) {
    const li = document.createElement('li'); li.className = 'cw-msg ' + who;
    li.innerHTML = `<span class="sr-only">${who === 'me' ? T('You:', 'Anda:') : T('Assistant:', 'Asisten:')} </span><p>${linkify(text)}</p>`;
    if (actions.length) {
      const a = document.createElement('div'); a.className = 'cw-acts';
      actions.forEach(([label, href, ext]) => { const x = document.createElement('a'); x.href = href; x.textContent = label; if (ext) { x.target = '_blank'; x.rel = 'noopener'; } a.append(x); });
      li.append(a);
    }
    log.append(li); log.scrollTop = log.scrollHeight; return li;
  }
  const waAct = () => [T('Continue on WhatsApp', 'Lanjut ke WhatsApp'), waLink(T('Hello PT Geo ACE, ', 'Halo PT Geo ACE, ') + (history.filter(m => m.role === 'user').map(m => m.content).slice(-1)[0] || '')), true];
  function greet() {
    add('bot', T("Hi, I'm the Geo ACE assistant. Ask me about our services, field equipment, projects or how to request a survey. For a quote, I'll connect you with our engineers.", 'Halo, saya asisten Geo ACE. Tanyakan tentang layanan, peralatan lapangan, proyek, atau cara meminta survei. Untuk penawaran harga, saya akan menghubungkan Anda dengan engineer kami.'));
    renderQuick();
  }
  const QUICK = [
    ['What services do you offer?', 'Layanan apa saja yang tersedia?'],
    ['How do I request a survey?', 'Bagaimana cara meminta survei?'],
    ['Which projects have you done?', 'Proyek apa saja yang pernah dikerjakan?'],
    ['Where is your office?', 'Di mana kantor GeoACE?']
  ];
  function renderQuick() {
    quick.innerHTML = '';
    QUICK.forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cw-chip'; b.textContent = T(q[0], q[1]); b.addEventListener('click', () => ask(b.textContent)); quick.append(b); });
  }
  addEventListener('geoace:lang', () => { renderQuick(); renderTpls(); });

  /* built-in answers: used when no AI endpoint is set or it fails */
  const FAQ = [
    { k: /price|cost|quote|quotation|harga|biaya|penawaran|tarif|rab/i, en: 'Prices depend on the site, depth and number of tests, so our engineers prepare each quote. Send the location, structure type and scope on WhatsApp or through the form, and the team will reply with an approach and a quote.', id: 'Harga bergantung pada lokasi, kedalaman, dan jumlah pengujian, jadi setiap penawaran disusun oleh engineer kami. Kirim lokasi, jenis struktur, dan lingkup pekerjaan lewat WhatsApp atau formulir, dan tim akan membalas dengan pendekatan serta penawaran.', act: 'wa' },
    { k: /request|order|survey|survei|minta|pesan|request a|ajukan|start/i, en: 'Share four things: project location, structure type (dam, building, transmission line…), the scope you need and when you want to start. Use the "Request a survey" template in the Templates tab, the contact form, or WhatsApp.', id: 'Kirim empat hal: lokasi proyek, jenis struktur (bendungan, gedung, jalur transmisi…), lingkup yang dibutuhkan, dan rencana waktu mulai. Gunakan template "Minta survei" di tab Template, formulir kontak, atau WhatsApp.', act: 'tpl' },
    { k: /service|layanan|jasa|offer|do you do|kerjakan|scope/i, en: 'We cover the whole project lifecycle in five stages: reconnaissance and site survey, investigation, feasibility study, engineering design and construction supervision. Specialist work includes geophysical surveys (MT, AMT, resistivity, seismic, gravity, magnetic), environmental studies and mining surveys.', id: 'Kami menangani seluruh siklus proyek dalam lima tahap: survei pendahuluan, investigasi, studi kelayakan, desain teknik, dan supervisi konstruksi. Layanan spesialis mencakup survei geofisika (MT, AMT, resistivitas, seismik, gravitasi, magnetik), studi lingkungan, dan survei tambang.', go: ['#/services', 'Services', 'Layanan'] },
    { k: /test|uji|lab|cpt|sondir|spt|drill|bor|rig|equipment|alat|depth|kedalaman|lugeon/i, en: 'Our crews run 23 field and laboratory tests, including core drilling, SPT, CPT (sondir), permeability and Lugeon tests, and soil and rock mechanics tests in our Bandung laboratory. Our rigs drill from 50 m with the portable YBM-05 up to 400 m.', id: 'Tim kami mengerjakan 23 jenis uji lapangan dan laboratorium, termasuk bor inti, SPT, CPT (sondir), uji permeabilitas dan Lugeon, serta uji mekanika tanah dan batuan di laboratorium Bandung. Mesin bor kami menjangkau 50 m dengan YBM-05 yang portabel hingga 400 m.', go: ['#/equipment', 'Equipment', 'Peralatan'] },
    { k: /project|proyek|experience|pengalaman|plta|dam|bendungan|hydro|portfolio|client|klien/i, en: 'Selected projects include PLTA Kuantan, Upper Cisokan Pumped Storage, Jatigede Irrigation, the Singkawang–Sambas 150 kV line, Tilong Dam, PLTA Poigar 2 & 3, Benanain Weir and PLTA Ira Lalaro in Timor-Leste. In 2026 we are doing drilling and CPT for the 500 MW Sumatera Pumped Storage site investigation.', id: 'Proyek pilihan antara lain PLTA Kuantan, PLTA Upper Cisokan Pumped Storage, Irigasi Jatigede, jalur transmisi 150 kV Singkawang–Sambas, Bendungan Tilong, PLTA Poigar 2 & 3, Bendung Benanain, dan PLTA Ira Lalaro di Timor-Leste. Pada 2026 kami mengerjakan pengeboran dan CPT untuk investigasi lokasi PLTA Sumatera Pumped Storage 500 MW.', go: ['#/projects', 'Projects', 'Proyek'] },
    { k: /office|kantor|address|alamat|where|lokasi kantor|bandung|visit|kunjung|phone|telp|telepon|email|contact|kontak|hubungi/i, en: `Our only office is the head office at ${KB.contact.address}, with our laboratory. Phone ${KB.contact.phone}, WhatsApp ${KB.contact.whatsappLabel}, email ${KB.contact.email}.`, id: `Kantor kami hanya satu, yaitu kantor pusat di ${KB.contact.address}, termasuk laboratorium. Telepon ${KB.contact.phone}, WhatsApp ${KB.contact.whatsappLabel}, email ${KB.contact.email}.`, act: 'wa' },
    { k: /profile|profil|pdf|brochure|company|history|sejarah|since|berdiri|1971/i, en: 'Geo ACE (Associated Consultants and Engineers) has worked since 23 July 1971 and became PT Geo ACE in 1976. You can download the 2021 company profile (PDF, 8 MB) from the About or Contact page.', id: 'Geo ACE (Associated Consultants and Engineers) berdiri sejak 23 Juli 1971 dan menjadi PT Geo ACE pada 1976. Profil perusahaan 2021 (PDF, 8 MB) bisa diunduh di halaman Tentang atau Kontak.', go: ['#/contact', 'Contact page', 'Halaman Kontak'] },
    { k: /job|career|karir|karier|lowongan|vacanc|intern|magang/i, en: 'The website has no job listings at the moment. Please send your CV to our email and mention the position you are interested in.', id: 'Saat ini situs belum memuat lowongan kerja. Silakan kirim CV ke email kami dan sebutkan posisi yang diminati.', act: 'mail' }
  ];
  function local(q) {
    const hit = FAQ.find(f => f.k.test(q));
    if (!hit) return { text: T("I don't have that answer here, but our team can help directly. Send your question on WhatsApp or by email.", 'Saya belum punya jawabannya di sini, tetapi tim kami bisa membantu langsung. Kirim pertanyaan lewat WhatsApp atau email.'), acts: [waAct(), [T('Email us', 'Kirim email'), mailLink('Question from the website', q)]] };
    const acts = [];
    if (hit.go) acts.push([T('Open ' + hit.go[1], 'Buka ' + hit.go[2]), hit.go[0]]);
    if (hit.act === 'wa') acts.push(waAct());
    if (hit.act === 'mail') acts.push([T('Email us', 'Kirim email'), mailLink('Career enquiry', '')]);
    if (hit.act === 'tpl') acts.push([T('Open templates', 'Buka template'), '#cw-tpl']);
    return { text: T(hit.en, hit.id), acts };
  }

  let busy = false;
  async function ask(q) {
    q = q.trim().slice(0, 600); if (!q || busy) return;
    busy = true; quick.hidden = true;
    add('me', q); history.push({ role: 'user', content: q });
    const wait = add('bot typing', T('Typing…', 'Mengetik…'));
    let reply = null;
    if (CHAT) {
      try {
        const r = await fetch(CHAT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-12), lang: isID() ? 'id' : 'en' }) });
        if (r.ok) { const d = await r.json(); if (d && d.reply) reply = { text: d.reply, acts: [waAct()] }; }
      } catch (e) { /* fall back to the built-in answers */ }
    }
    if (!reply) reply = local(q);
    wait.remove();
    add('bot', reply.text, reply.acts); history.push({ role: 'assistant', content: reply.text });
    busy = false;
  }
  form.addEventListener('submit', e => { e.preventDefault(); const q = input.value; input.value = ''; ask(q); input.focus(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  log.addEventListener('click', e => {
    const a = e.target.closest('a'); if (!a) return;
    if (a.getAttribute('href') === '#cw-tpl') { e.preventDefault(); select(1); tabs[1].focus(); }
    else if (a.getAttribute('href').startsWith('#/')) setOpen(false);
  });

  /* message templates: fill the blanks, then send on WhatsApp or by email */
  const TPLS = [
    { t: ['Request a survey', 'Minta survei'], s: 'Survey request', b: ['Hello PT Geo ACE, I would like to request a survey.\nProject: \nLocation (city, province): \nStructure type: \nScope (drilling, CPT, lab tests, geophysics…): \nPlanned start: \nName and company: ', 'Halo PT Geo ACE, saya ingin meminta survei.\nProyek: \nLokasi (kota, provinsi): \nJenis struktur: \nLingkup (bor, CPT, uji lab, geofisika…): \nRencana mulai: \nNama dan perusahaan: '] },
    { t: ['Ask for a quotation', 'Minta penawaran harga'], s: 'Quotation request', b: ['Hello PT Geo ACE, please send a quotation for:\nService: \nLocation: \nNumber of points / depth: \nDeadline for the quote: \nName and company: ', 'Halo PT Geo ACE, mohon kirimkan penawaran harga untuk:\nLayanan: \nLokasi: \nJumlah titik / kedalaman: \nBatas waktu penawaran: \nNama dan perusahaan: '] },
    { t: ['Request the company profile or pre-qualification documents', 'Minta profil perusahaan atau dokumen prakualifikasi'], s: 'Document request', b: ['Hello PT Geo ACE, for a tender or pre-qualification we need:\n- Company profile\n- SBU and certificates\n- Project experience list\nTender or project name: \nName and company: ', 'Halo PT Geo ACE, untuk tender atau prakualifikasi kami membutuhkan:\n- Profil perusahaan\n- SBU dan sertifikat\n- Daftar pengalaman proyek\nNama tender atau proyek: \nNama dan perusahaan: '] },
    { t: ['Arrange a meeting or office visit', 'Atur pertemuan atau kunjungan kantor'], s: 'Meeting request', b: ['Hello PT Geo ACE, I would like to arrange a meeting.\nTopic: \nPreferred date and time: \nIn person (Bandung office) or online: \nName and company: ', 'Halo PT Geo ACE, saya ingin mengatur pertemuan.\nTopik: \nTanggal dan jam yang diinginkan: \nTatap muka (kantor Bandung) atau daring: \nNama dan perusahaan: '] },
    { t: ['Partnership or subcontract', 'Kemitraan atau subkontrak'], s: 'Partnership enquiry', b: ['Hello PT Geo ACE, we are looking for a local partner for:\nProject and client: \nScope for Geo ACE: \nTimeline: \nName, company and country: ', 'Halo PT Geo ACE, kami mencari mitra lokal untuk:\nProyek dan klien: \nLingkup untuk Geo ACE: \nJadwal: \nNama, perusahaan, dan negara: '] }
  ];
  function renderTpls() {
    tplList.innerHTML = '';
    TPLS.forEach((tp, i) => {
      const li = document.createElement('li'); li.className = 'cw-tpl';
      const id = 'cwt' + i;
      li.innerHTML = `<button type="button" class="cw-tpl-btn" aria-expanded="false" aria-controls="${id}">${esc(T(...tp.t))}</button>
        <div class="cw-tpl-body" id="${id}" hidden>
          <label for="${id}-txt" class="sr-only">${esc(T('Message, edit before sending', 'Pesan, ubah sebelum dikirim'))}</label>
          <textarea id="${id}-txt" rows="7">${esc(T(...tp.b))}</textarea>
          <div class="cw-acts"><a class="cw-wa" href="#" target="_blank" rel="noopener">${esc(T('Send on WhatsApp', 'Kirim lewat WhatsApp'))}</a><a href="#">${esc(T('Send by email', 'Kirim lewat email'))}</a></div>
        </div>`;
      const btn = li.querySelector('.cw-tpl-btn'), body = li.querySelector('.cw-tpl-body'), ta = li.querySelector('textarea'), [wa, mail] = li.querySelectorAll('.cw-acts a');
      btn.addEventListener('click', () => { const on = body.hidden; body.hidden = !on; btn.setAttribute('aria-expanded', on); if (on) ta.focus(); });
      const sync = () => { wa.href = waLink(ta.value); mail.href = mailLink(tp.s, ta.value); };
      ta.addEventListener('input', sync); sync();
      tplList.append(li);
    });
  }
  renderTpls();
})();
