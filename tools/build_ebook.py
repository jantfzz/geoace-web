"""Company profile e-book in the website's design: A4 landscape PDF.

    python3 tools/build_ebook.py      ->  assets/geoace-company-profile-2026.pdf (+ dist/ebook.html for review)

Content comes from the 2021 company profile as rewritten for the website (src/site.html, caps23.json,
photos.json). The Jakarta, Pekanbaru and Makassar offices are closed and are left out. Client and partner
names are text only: logos need written permission before they appear in a document that is handed out.
"""
import base64, html, io, json, pathlib, re, sys

import segno
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
OUT_HTML = ROOT / "dist" / "ebook.html"
OUT_PDF = ROOT / "assets" / "geoace-company-profile-2026.pdf"
SITE = "https://geoace.co.id"

PH = json.loads((SRC / "photos.json").read_text())
CAPS = json.loads((SRC / "caps23.json").read_text())
LOGO_LIGHT = (SRC / "logo-light.b64").read_text().strip()   # light ink, for dark pages
LOGO_DARK = (SRC / "logo-dark.b64").read_text().strip()
e = html.escape


_JPG = {}
def ph(key):
    """Photos as JPEG: Chromium keeps JPEG data as is in the PDF, while other formats are stored uncompressed-ish."""
    if key not in _JPG:
        from PIL import Image
        raw = base64.b64decode(PH[key].split(",", 1)[1])
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        if im.width > 1600:
            im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, "JPEG", quality=82, optimize=True, progressive=True)
        _JPG[key] = "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()
    return _JPG[key]


def logo(on_dark=True):
    b = LOGO_DARK if on_dark else LOGO_LIGHT
    # the site names files by the background they sit on; pick whichever reads, checked visually
    return f'<img class="logo" src="data:image/png;base64,{b}" alt="PT Geo ACE">'


def first_sentence(s):
    return re.split(r"(?<=\.)\s", s)[0]


PROJECTS = [
    # id, name, place, sector, service, what we did, partner, photo, caption
    ("kuantan", "PLTA Kuantan", "Riau, Sumatera", "Hydropower", "Study and planning", "Assessed hydropower potential on the Kuantan River, with preliminary design and economic analysis.", "", "aerial-site", "Drilling site cleared in the forest"),
    ("cisokan", "Upper Cisokan Pumped Storage HEPP", "West Java", "Hydropower", "Drilling and geophysics", "Drilling for the hydropower site, plus in-situ tests in the underground gallery and a resistivity survey for the access road.", "With Sinotech (access road survey)", "tunnel-night", "Drilling inside the underground gallery"),
    ("jatigede", "Jatigede Irrigation Project", "Sumedang, West Java", "Water", "Study and planning", "Studied the water resources potential and prepared preliminary design for the irrigation scheme.", "", "swamp-rig", "Drilling rig working on the lake"),
    ("sambas", "Singkawang–Sambas transmission line", "West Kalimantan", "Transmission", "Engineering design", "Produced the conductor sagging design for the 150 kV line.", "", "sambas", "Transmission line route"),
    ("tilong", "Tilong Dam", "Kupang, East Nusa Tenggara", "Water", "Construction supervision", "Supervised construction of the dam for irrigation and water supply.", "In association with Nippon Koei Co., Ltd.", "tilong", "Tilong Dam"),
    ("poigar", "PLTA Poigar 2 & 3", "North Sulawesi", "Hydropower", "Study and planning", "Assessed the site potential for hydropower units 2 and 3, with preliminary design and economic analysis.", "", "aerial-valley", "Forested river valley, typical of the study area"),
    ("benanain", "Benanain Weir", "East Nusa Tenggara", "Water", "Construction supervision", "Supervised construction of the weir for irrigation.", "In association with Nippon Koei Co., Ltd.", "benanain", "Benanain Weir"),
    ("ira", "PLTA Ira Lalaro", "Timor-Leste", "Hydropower", "Study and planning", "Assessed hydropower potential at Lake Ira Lalaro, with preliminary design and economic analysis.", "", "forest-drill", "Drilling platform on steep forested ground"),
    ("tiukulit", "Tiu Kulit Dam", "Nusa Tenggara", "Water", "Excavation and grouting", "Carried out excavation and grouting works for the dam foundation.", "", "tiukulit", "Tiu Kulit Dam foundation works"),
    ("kolondom", "Kolondom Hydroelectric Power Project", "", "Hydropower", "Engineering design", "Prepared the layout and cross-sections of the powerhouse.", "", "kolondom", "Powerhouse layout"),
]

MAP_PTS = [  # name, lon, lat, kind
    ("PLTA Poigar 2 & 3", 124.2, 0.9, "p"), ("PLTA Kuantan", 101.6, -0.6, "p"), ("PLTA Ira Lalaro", 127.1, -8.6, "p"),
    ("Jatigede", 108.1, -6.85, "p"), ("Tilong Dam", 123.75, -10.05, "p"), ("Benanain Weir", 124.9, -9.45, "p"),
    ("Upper Cisokan", 107.2, -6.95, "p"), ("Singkawang–Sambas", 109.1, 1.1, "p"), ("Sumatera Pumped Storage", 99.0, 2.95, "p"),
    ("MT, Ambon", 128.18, -3.69, "g"), ("Geophysics, Batu", 112.52, -7.87, "g"), ("Geothermal, NTT", 121.0, -8.6, "g"),
    ("Micro-earthquake, Batang Toru", 99.07, 1.5, "g"), ("Georadar, Patuha", 107.4, -7.16, "g"), ("Seismograph, Pasaman", 100.1, .2, "g"),
    ("AMT, Batu Hijau", 116.87, -8.97, "g"), ("Gravity, Palembang", 104.75, -2.98, "g"), ("MT, Southeast Aceh", 97.8, 3.4, "g"),
    ("Micro-earthquake, Cipanas", 108.0, -6.75, "g"), ("AMT, Matenggeng", 108.85, -7.33, "g"), ("Seismograph, Nokan", 102.3, -3.8, "g"),
    ("MT, Ungaran", 110.35, -7.15, "g"), ("Head office, Bandung", 107.6, -6.9, "o"),
]

PARTNERS = ["JICA", "NEWJEC", "Nippon Koei", "Pacific Consultants International", "TEPSCO", "Euroconsult", "Motor Columbus",
            "Agricultural Development Corporation", "CECI", "Bechtel International", "Binnie & Partners", "Engineering Consultants Inc.",
            "Ewbank Preece", "Halcrow", "LG Mouchel & Partners", "Scott & Murphy Consulting Group", "Sir M. MacDonald & Partners",
            "Agrar- und Hydrotechnik", "Hochtief AG", "Hochtief International", "Lahmeyer International", "Coyne et Bellier",
            "ELC Electroconsult", "SMEC", "Dansk Geoteknik", "Lavalin International", "Crippen Consultants"]

CLIENTS = [
    ("Energy and resources", ["PLN Geothermal (now PLN Indonesia Geothermal)", "PLN Enjiniring", "PLN UIP SBU", "PT North Sumatera Hydro Energy", "PT Lubu Hydro Energy", "PT TBU", "PT Noras Nusantara", "PT Recsalog", "PLN Nusantara Power", "PT Synkrona Enjiniring Nusantara", "PT Arkora Hydro – PT Endorshine Energy Solution", "WPD Indonesia Energy", "AKUO Energy (France)"]),
    ("Contractors and consultants", ["Nippon Koei Co., Ltd.", "Sinotech Engineering Consultants", "Takenaka Doboku Indonesia", "Hyundai", "Norconsult (Norway)", "PT LAPI ITB"]),
    ("Government and agencies", ["Ministry of Energy and Mineral Resources", "Directorate General of Oil and Gas", "Lemigas", "Ministry of Public Works", "BBWS Cirebon", "Ministry of Agriculture", "Ministry of Forestry", "Ministry of Transmigration", "National Land Agency (ATR/BPN)", "Regional planning agencies (BAPPEDA)", "Timor GAP, E.P. (Timor-Leste)", "MPRM, Timor-Leste"]),
    ("Universities", ["Institut Teknologi Bandung", "IPB University", "Universitas Padjadjaran"]),
]

MEMBERS = [("KADIN", "Indonesian Chamber of Commerce and Industry"), ("INKINDO", "National Association of Indonesian Consultants"),
           ("PII", "The Institution of Engineers Indonesia"), ("IAGI", "Indonesian Association of Geologists"),
           ("HAKI", "Indonesian Society of Civil and Structural Engineers"), ("HATTI", "Indonesian Society for Geotechnical Engineering"),
           ("ISI", "Indonesian Surveyors Association"), ("HATHI", "Indonesian Association of Hydraulic Engineers"),
           ("HAGI", "Indonesian Association of Geophysicists"), ("ISSMGE", "International Society for Soil Mechanics and Geotechnical Engineering"),
           ("ICOLD", "International Commission on Large Dams"), ("JGS", "Japanese Geotechnical Society"),
           ("AGE", "Asian Geotechnical Engineering"), ("ASTM", "ASTM International"), ("BSI", "British Standards Institution")]

STAGES = [
    ("Reconnaissance survey", "Preliminary field investigation and data collection, assessment of development options, project identification and planning of further surveys.", "st-recon"),
    ("Study and planning", "Review of data and reports, development potential, socio-economic studies, pre-feasibility and feasibility studies.", "st-study"),
    ("Survey and investigation", "Topographic, photogrammetric, hydrological, geological, hydrographic and environmental surveys, soil investigation and laboratory tests.", "st-survey"),
    ("Engineering design", "Feasibility and preliminary design, review of existing designs, detailed design, cost estimates, tender documents and specifications.", "st-design"),
    ("Supervision", "Tender evaluation, fabrication and construction supervision, project management, engineering advice and inspection.", "st-super"),
]

RIGS = [("YBM-05", "50 m", "m-ybm05", "Compact rig, light enough to carry to remote and steep sites"), ("YSO-01", "150 m", "m-yso01", "Routine soil investigation and sampling boreholes"),
        ("YBM-3E", "250 m", "m-ybm3e", "Rock coring at dam and hydropower sites"), ("YBM-3ES", "300 m", "m-ybm3es", "Deep core drilling and in-hole testing")]
RIG_TABLE = [("YBM-05", "50 m"), ("YSO-01", "150 m"), ("Rotary drilling machine, 12 HP", "200 m"), ("YBM-3E", "250 m"), ("YBM-3ES", "300 m"), ("Rotary drilling machine, 20 HP", "400 m")]
INSTRUMENTS = [("Metronix MT ADU-07e", "Magnetotelluric survey"), ("Geometrics magnetometer G-856AX", "Geomagnetic survey"), ("Scintrex gravimeter CG-5", "Gravity survey"),
               ("McSeis SX-24 seismograph", "Seismic refraction"), ("GF Instruments resistivity meter", "Resistivity survey"), ("Thermal logger, 200 °C, 300 m", "Thermal gradient"),
               ("Leica Viva GNSS, total station", "Topographic and GNSS survey")]


def qr_svg(url):
    q = segno.make(url, error="m")
    b = io.BytesIO(); q.save(b, kind="svg", scale=4, dark="#11171C", light="#F7F6F3", border=2, xmldecl=False, svgns=True, omitsize=True)
    return b.getvalue().decode()


def map_svg():
    W, H = 1000, 420
    lo0, lo1, la0, la1 = 94.5, 141.5, 6.5, -11.5
    X = lambda lo: (lo - lo0) / (lo1 - lo0) * W
    Y = lambda la: (la0 - la) / (la0 - la1) * H
    g = []
    for lo in range(95, 142, 5):
        g.append(f'<line x1="{X(lo):.1f}" y1="0" x2="{X(lo):.1f}" y2="{H}" class="gr"/><text x="{X(lo)+3:.1f}" y="{H-6}" class="ax">{lo}°E</text>')
    for la in (5, 0, -5, -10):
        g.append(f'<line x1="0" y1="{Y(la):.1f}" x2="{W}" y2="{Y(la):.1f}" class="gr"/><text x="4" y="{Y(la)-4:.1f}" class="ax">{abs(la)}°{"N" if la > 0 else "S" if la < 0 else ""}</text>')
    for n, lo, la in [("Sumatera", 100.5, -3.2), ("Jawa", 110.5, -9.2), ("Kalimantan", 114, 1.8), ("Sulawesi", 121.5, -2.2), ("Papua", 137, -4.4), ("Nusa Tenggara", 118.5, -10.9), ("Timor-Leste", 127.2, -7.6)]:
        g.append(f'<text x="{X(lo):.1f}" y="{Y(la):.1f}" class="isl">{n}</text>')
    for n, lo, la, k in MAP_PTS:
        if k == "o":
            g.append(f'<rect x="{X(lo)-7:.1f}" y="{Y(la)-7:.1f}" width="14" height="14" class="pt-o" transform="rotate(45 {X(lo):.1f} {Y(la):.1f})"/>')
        else:
            g.append(f'<circle cx="{X(lo):.1f}" cy="{Y(la):.1f}" r="{8 if k == "p" else 6}" class="pt-{k}"/>')
    return f'<svg viewBox="0 0 {W} {H}" class="map" role="img" aria-label="Map of project and survey locations">{"".join(g)}</svg>'


def page(body, cls="", n=None, dark=False):
    foot = "" if n is None else f'<footer class="pf"><span>PT Geo ACE · Company profile 2026</span><span class="pn">{n:02d}</span></footer>'
    return f'<section class="pg {"dk " if dark else ""}{cls}">{body}{foot}</section>'


def build_html():
    P = []
    # 1 cover
    P.append(page(f'''
      <div class="cover-photo" style="background-image:url('{ph("full-page")}')"></div>
      <div class="cover-shade"></div>
      <div class="cover-tx">
        {logo(True)}
        <p class="kick">Company profile 2026</p>
        <h1>We always make effort<br>with full dedication<br>and responsibility.</h1>
        <p class="sub">Geological, geotechnical and geophysical investigation, engineering design and construction supervision across Indonesia and Timor-Leste, <span class="hl">since 1971</span>.</p>
      </div>
      <p class="cover-foot">Associated Consultants and Engineers · Bandung, Indonesia</p>''', "cover", dark=True))

    # 2 contents + letter
    toc = [("About Geo ACE", 3), ("Geo ACE in numbers", 4), ("Organisation", 5), ("Our leadership", 6), ("Five project stages", 7), ("Specialist services", 8),
           ("Field and laboratory capabilities", 9), ("Equipment", 11), ("Selected projects", 12), ("Where we have worked", 14),
           ("Clients and partners", 15), ("Professional memberships", 16), ("Contact", 17)]
    P.append(page(f'''
      <div class="two">
        <div>
          <p class="kick">Contents</p>
          <ol class="toc">{"".join(f'<li><span>{e(t)}</span><b>{p:02d}</b></li>' for t, p in toc)}</ol>
        </div>
        <div class="letter">
          <p class="kick">Foreword</p>
          <h2>Quality is the keyword in every job we finish.</h2>
          <p>For more than five decades, Geo ACE has helped owners, engineers and contractors understand the ground before they build on it. Our crews drill, test and survey with our own equipment, our laboratory in Bandung tests the samples, and our engineers turn the data into designs and supervision on site.</p>
          <p>This profile introduces who we are, how we work, the equipment we use and the projects we have delivered, from hydropower and dams to irrigation schemes, transmission lines and geothermal exploration.</p>
          <p class="sig">PT Geo ACE</p>
        </div>
      </div>''', "", 2))

    # 3 about
    P.append(page(f'''
      <div class="two w55">
        <div>
          <p class="kick">01 · About Geo ACE</p>
          <h2>Associated Consultants and Engineers, since 1971.</h2>
          <p>In the early 1970s Indonesia was beginning to need engineering consultants. Anticipating that, CV. ACE was established on 23 July 1971. As the field grew larger and more complex, it needed more reliable management, and on 23 July 1976 CV. ACE became PT. Geo ACE.</p>
          <p>Geo ACE grew significantly through the 1980s. The crisis of the mid-1990s caused many Indonesian consultancies to collapse; we came through it by making our permanent staff work more effectively and forming reliable working groups.</p>
          <p>Today our scope covers geological and geotechnical survey, topographic survey, civil design and planning, environmental impact assessment, and mineral and mining survey. We own our field equipment and a complete soil mechanics laboratory, so we finish every job quickly and precisely under tight quality control.</p>
          <ol class="tl">
            <li><b>1971</b><span>CV. ACE founded on 23 July</span></li>
            <li><b>1976</b><span>Becomes PT Geo ACE on 23 July</span></li>
            <li><b>1980s</b><span>Growth and work with international consultants</span></li>
            <li><b>1990s</b><span>Permanent staff and reliable working groups</span></li>
            <li><b>Today</b><span>Head office and laboratory in Bandung</span></li>
          </ol>
        </div>
        <figure class="ph tall"><img src="{ph("geo-crew")}" alt=""><figcaption>Our crew setting up a geophysical station in the field</figcaption></figure>
      </div>''', "", 3))

    # 4 numbers (dark)
    stats = [("55", "", "years in the field, since 23 July 1971"), ("27", "", "international consultants we have worked with"),
             ("4", "", "international funders on our projects: World Bank, ADB, OECF and KfW"), ("23", "", "field and laboratory tests done by our own crews"),
             ("400", "m", "drilling depth reached by our own rigs"), ("2", "", "countries: Indonesia and Timor-Leste")]
    P.append(page(f'''
      <p class="kick">02 · Geo ACE in numbers</p>
      <h2>Five decades of ground truth.</h2>
      <ul class="stats">{"".join(f'<li><span class="ast">*</span><b>{n}<small>{u}</small></b><span>{e(l)}</span></li>' for n, u, l in stats)}</ul>
      <ul class="strip">{"".join(f'<li><img src="{ph(k)}" alt=""></li>' for k in ("bh-drill", "mt-crew", "core-water", "sampling"))}</ul>
      <div class="quality"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7 12.5l3.2 3.2L17 9"/></svg>
        <p><b>Quality: Lloyd's Register Quality Assurance mark with UKAS accreditation,</b> as shown in the 2021 company profile.</p></div>''', "", 4, dark=True))

    # 5 organisation
    P.append(page(f'''
      <p class="kick">03 · Organisation</p>
      <h2>How we are organised.</h2>
      <div class="org">
        <div class="oc-top">Shareholders</div><div class="oc-v"></div>
        <div class="oc-top">Board of Commissioners</div><div class="oc-v"></div>
        <div class="oc-pdrow"><div class="oc-pd">President Director</div><div class="oc-hse">HSE Manager<small>Reports to the President Director</small></div></div>
        <div class="oc-v"></div>
        <div class="oc-dirs">
          <div><b>Finance and General</b><span>Financial and General Director</span><ul><li>General</li><li>Human Resources</li><li>Finance</li></ul></div>
          <div><b>Technical I</b><span>Geological and Planning</span><ul><li>Geological Engineering</li><li>Technical Geology</li><li>Civil</li><li>Design</li></ul></div>
          <div><b>Technical II</b><span>Geoscience and Survey</span><ul><li>Geophysics</li><li>Topographic Survey</li></ul></div>
        </div>
      </div>
      ''', "orgpg", 5))

    # 6 leadership
    BOC = [("bod-bc1", "Ir. Johnny Rachmawan, M.M.", "President Commissioner"), ("bod-bc2", "Iman Son Nadi, S.H.", "Commissioner")]
    BOD = [("bod-pd", "Dr. Tonny Lesmana, S.T., M.T.", "President Director"), ("bod-d0", "Ir. Vidia Geani Noorhajati", "Finance Director"),
           ("bod-d1", "Mulkanul Hikmi, S.T., M.T.", "Technical Director I, Geological and Planning"), ("bod-d2", "R. Rudy Mulranto, S.T., M.T.", "Technical Director II, Geoscience and Survey")]
    card = lambda k, n, r: f'<li><img src="{ph(k)}" alt=""><b>{e(n)}</b><span>{e(r)}</span></li>'
    P.append(page(f"""
      <p class="kick">04 · Our leadership</p>
      <h2>The people who lead Geo ACE.</h2>
      <div class="lead6">
        <div>
          <p class="grp">Board of Commissioners</p><ul class="ppl">{"".join(card(*x) for x in BOC)}</ul>
          <p class="grp">Board of Directors</p><ul class="ppl">{"".join(card(*x) for x in BOD)}</ul>
        </div>
        <figure class="ph team"><img src="{ph("lead-team")}" alt=""><figcaption>The Boards of Commissioners and Directors of PT Geo ACE together</figcaption></figure>
      </div>""", "", 6))

    # 6 stages
    P.append(page(f'''
      <p class="kick">05 · Services</p>
      <h2>One team for the whole project lifecycle.</h2>
      <p class="lead">Most projects move through these five stages. We can take on one stage or all of them, so ground data, design and supervision stay consistent.</p>
      <ol class="stages">{"".join(f'<li><figure><img src="{ph(k)}" alt=""></figure><p class="no">Stage {i+1}</p><h3>{e(t)}</h3><p>{e(d)}</p></li>' for i, (t, d, k) in enumerate(STAGES))}</ol>''', "", 7))

    # 7 specialist
    chips = lambda xs: "".join(f"<li>{e(x)}</li>" for x in xs)
    P.append(page(f'''
      <p class="kick">06 · Specialist services</p>
      <h2>Beyond the five stages.</h2>
      <div class="spec">
        <div><figure class="ph"><img src="{ph("spec-geo")}" alt=""></figure><h3>Geoscience for energy and resources</h3>
          <p>Geoscience and mapping for geothermal, mining, oil and gas, and geotechnical studies, supported by topographic survey, aerial photogrammetry and satellite imagery analysis.</p>
          <ul class="chips">{chips(["Geology and volcano stratigraphy", "Geochemistry", "Thermal gradient", "Magnetotelluric", "Resistivity", "Seismic refraction and downhole", "Gravity", "Geomagnetic"])}</ul></div>
        <div><figure class="ph"><img src="{ph("spec-water")}" alt=""></figure><h3>Water resources and environment</h3>
          <p>Water supply, irrigation, drainage, reclamation and agricultural development, plus environmental impact assessment for projects that affect natural and social environments.</p>
          <ul class="chips">{chips(["Water supply", "Irrigation", "Drainage", "Reclamation", "Environmental impact assessment (AMDAL)"])}</ul></div>
      </div>
      <p class="note">Engineering design also covers hydroelectric power plants and transmission lines, coal-fired power plants and geothermal energy.</p>''', "", 8))

    # 8-9 capabilities
    caps = [(c[0], first_sentence(c[2])) for c in CAPS]
    for part, (a, b) in enumerate([(0, 12), (12, 23)]):
        head = '<p class="kick">07 · Field and laboratory capabilities</p><h2>23 tests and surveys, done by our own crews.</h2>' if part == 0 else '<p class="kick">07 · Field and laboratory capabilities, continued</p>'
        P.append(page(f'''{head}
          <ol class="caps" start="{a+1}">{"".join(f'<li><b><span>{i+1:02d}</span>{e(t)}</b><p>{e(d)}</p></li>' for i, (t, d) in enumerate(caps[a:b], a))}</ol>''', "cappg" + (" cont" if part else ""), 9 + part))

    # 10 equipment
    P.append(page(f'''
      <p class="kick">08 · Equipment</p>
      <h2>Our own rigs, instruments and laboratory.</h2>
      <div class="equip">
        <ul class="rigs">{"".join(f'<li><figure><img src="{ph(k)}" alt=""></figure><b>{e(n)}</b><span class="dep">up to {d}</span><p>{e(t)}</p></li>' for n, d, k, t in RIGS)}</ul>
        <div class="tables">
          <table><caption>Drilling rigs</caption><thead><tr><th>Rig</th><th class="r">Depth</th></tr></thead><tbody>{"".join(f'<tr><td>{e(a)}</td><td class="r">{b}</td></tr>' for a, b in RIG_TABLE)}</tbody></table>
          <table><caption>Geoscience and survey instruments</caption><thead><tr><th>Instrument</th><th>Used for</th></tr></thead><tbody>{"".join(f'<tr><td>{e(a)}</td><td>{e(b)}</td></tr>' for a, b in INSTRUMENTS)}</tbody></table>
        </div>
      </div>''', "", 11))

    # 11-12 projects
    for part, chunk in enumerate([PROJECTS[:5], PROJECTS[5:]]):
        head = '<p class="kick">09 · Selected projects</p><h2>Dams, weirs, hydropower and transmission.</h2>' if part == 0 else '<p class="kick">09 · Selected projects, continued</p>'
        cards = "".join(f'''<li><figure><img src="{ph(k)}" alt=""></figure><p class="tag">{e(sec)} · {e(svc)}</p><h3>{e(n)}</h3>
            {f'<p class="loc">{e(loc)}</p>' if loc else ''}<p>{e(did)}</p>{f'<p class="by">{e(by)}</p>' if by else ''}</li>''' for _, n, loc, sec, svc, did, by, k, _c in chunk)
        P.append(page(f'{head}<ul class="projs">{cards}</ul>', "projpg" + (" cont" if part else ""), 12 + part))

    # 13 map + current work
    P.append(page(f'''
      <p class="kick">10 · Where we have worked</p>
      <h2>From Sumatera to Timor, one team on the move.</h2>
      <div class="mapwrap">{map_svg()}
        <ul class="legend"><li><i class="p"></i>Projects</li><li><i class="g"></i>Geophysical surveys</li><li><i class="o"></i>Head office, Bandung</li></ul></div>
      <div class="now"><p class="tag">Current work · 2026</p>
        <p><b>Sumatera Pumped Storage, 500 MW, Simalungun, North Sumatra.</b> Implementing partner for drilling and CPT in the feasibility-stage site investigation for PLN UIP SBU, including points inside protected forest.</p></div>''', "", 14))

    # 14 clients
    P.append(page(f'''
      <p class="kick">11 · Clients and partners</p>
      <h2>Trusted by utilities, ministries and international engineers.</h2>
      <div class="clients">
        {"".join(f'<div><h3>{e(t)}</h3><ul>{"".join(f"<li>{e(x)}</li>" for x in xs)}</ul></div>' for t, xs in CLIENTS)}
      </div>
      <div class="partners"><h3>27 international consultants we have worked with</h3>
        <p>{" · ".join(e(x) for x in PARTNERS)}</p>
        <p class="note">Projects financed by the World Bank, the Asian Development Bank, and bilateral aid through OECF and KfW.</p></div>''', "", 15))

    # 15 memberships
    P.append(page(f'''
      <p class="kick">12 · Professional memberships</p>
      <h2>15 professional organisations.</h2>
      <ul class="members">{"".join(f'<li><b>{e(a)}</b><span>{e(n)}</span></li>' for a, n in MEMBERS)}</ul>
      <p class="note">As listed in the 2021 company profile. ISSMFE is now ISSMGE, and JSSMFE is now the Japanese Geotechnical Society.</p>''', "", 16))

    # 16 contact (dark)
    P.append(page(f'''
      <div class="contact">
        <div>
          <p class="kick">Contact</p>
          <h2>Tell us about your site.</h2>
          <p class="lead">Share the location and scope, and our engineers will reply with an approach and next steps.</p>
          <dl>
            <dt>Head office and laboratory</dt><dd>Jl. Soekarno Hatta No. 544, Bandung 40286, Indonesia</dd>
            <dt>Office phone</dt><dd>(022) 750 4196 · (022) 750 4202</dd>
            <dt>WhatsApp</dt><dd>+62 813-9420-2018</dd>
            <dt>Email</dt><dd>info@geoace.co.id</dd>
            <dt>LinkedIn</dt><dd>linkedin.com/company/ptgeoace</dd>
          </dl>
        </div>
        <div class="qr"><div class="qrbox">{qr_svg(SITE)}</div><p>Scan to visit<br><b>geoace.co.id</b></p>{logo(True)}</div>
      </div>''', "", 17, dark=True))
    return "\n".join(P)


CSS = r"""
@page{size:297mm 210mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:"IBM Plex Sans",sans-serif;color:#1F2A33;font-size:10pt;line-height:1.5;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pg{position:relative;width:297mm;height:210mm;padding:16mm 18mm 18mm;overflow:hidden;page-break-after:always;background:#F7F6F3}
.pg.dk{background:#11171C;color:#ECE9E3}
h1,h2,h3{font-family:"Plus Jakarta Sans",sans-serif;font-weight:700;margin:0;letter-spacing:-.02em;text-wrap:balance}
h2{font-size:24pt;line-height:1.12;margin:0 0 6mm;max-width:200mm}
h3{font-size:11pt;line-height:1.25;letter-spacing:-.01em}
p{margin:0 0 3mm;text-wrap:pretty}
.kick{font-family:"IBM Plex Mono",monospace;font-size:8pt;letter-spacing:.08em;text-transform:uppercase;color:#00706E;margin-bottom:3mm}
.dk .kick{color:#5FE0DE}
.lead{font-size:11pt;color:#3A4752;max-width:190mm;margin-bottom:6mm}
.dk .lead{color:#C5CBD0}
.note{font-size:8.5pt;color:#66727C;margin-top:4mm}
.pf{position:absolute;left:18mm;right:18mm;bottom:8mm;display:flex;justify-content:space-between;font-family:"IBM Plex Mono",monospace;font-size:7.5pt;letter-spacing:.04em;color:#66727C;border-top:.3mm solid #DCE0E2;padding-top:2.5mm}
.dk .pf{color:#9AA4AC;border-color:#2E3942}
.pn{color:#875D00;font-weight:500}.dk .pn{color:#F6BB29}
.logo{height:13mm;width:auto;display:block}
.ph{margin:0}.ph img{display:block;width:100%;height:100%;object-fit:cover;border-radius:2.5mm}
.ph figcaption{font-size:7.5pt;color:#66727C;margin-top:1.5mm}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14mm;height:100%}
.two.w55{grid-template-columns:1.15fr 1fr}
.ph.tall{height:162mm;display:flex;flex-direction:column}.ph.tall img{flex:1;min-height:0}
/* cover */
.cover{padding:0}
.cover-photo{position:absolute;inset:0;background-size:cover;background-position:center}
.cover-shade{position:absolute;inset:0;background:linear-gradient(90deg,rgba(17,23,28,.96) 0%,rgba(17,23,28,.88) 42%,rgba(17,23,28,.25) 75%,rgba(17,23,28,.1) 100%)}
.cover-tx{position:absolute;left:20mm;top:20mm;width:150mm}
.cover-tx .logo{height:16mm;margin-bottom:26mm}
.cover h1{font-size:34pt;line-height:1.06;margin:3mm 0 8mm}
.cover .sub{font-size:12pt;color:#C5CBD0;max-width:130mm}
.hl{background:linear-gradient(transparent 55%,rgba(246,187,41,.55) 55%);color:#fff}
.cover-foot{position:absolute;left:20mm;bottom:14mm;font-family:"IBM Plex Mono",monospace;font-size:8pt;letter-spacing:.08em;text-transform:uppercase;color:#F6BB29;margin:0}
/* contents */
.toc{list-style:none;margin:2mm 0 0;padding:0}
.toc li{display:flex;justify-content:space-between;align-items:baseline;padding:2.6mm 0;border-bottom:.3mm solid #DCE0E2;font-size:11.5pt}
.toc b{font-family:"IBM Plex Mono",monospace;font-weight:500;color:#875D00}
.letter{background:#11171C;color:#ECE9E3;border-radius:3mm;padding:12mm;align-self:start}
.letter .kick{color:#5FE0DE}.letter h2{font-size:18pt;color:#fff}.letter p{color:#C5CBD0;font-size:10pt}
.letter .sig{font-family:"Plus Jakarta Sans";font-weight:700;color:#F6BB29;margin-top:6mm}
/* timeline */
.tl{list-style:none;margin:6mm 0 0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:3mm;border-top:.6mm solid #F6BB29}
.tl li{padding-top:3mm}.tl b{display:block;font-family:"Plus Jakarta Sans";font-size:13pt}.tl span{font-size:8pt;color:#3A4752;line-height:1.35;display:block}
/* stats */
.stats{list-style:none;margin:6mm 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12mm 14mm}
.stats li{display:grid;grid-template-columns:auto auto 1fr;align-items:center;gap:3mm}
.stats .ast{color:#F6BB29;font-size:20pt;align-self:start;line-height:1}
.stats b{font-family:"Plus Jakarta Sans";font-size:40pt;line-height:1;letter-spacing:-.03em;color:#fff}
.stats b small{font-size:.45em;margin-left:.5mm}
.stats span:last-child{font-size:9.5pt;color:#C5CBD0;line-height:1.4}
.strip{list-style:none;margin:10mm 0 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:4mm}.strip img{width:100%;height:40mm;object-fit:cover;border-radius:2mm;display:block}
.quality{position:absolute;left:18mm;right:18mm;bottom:22mm;display:flex;gap:4mm;align-items:center;border-top:.3mm solid #2E3942;padding-top:6mm}
.quality svg{width:9mm;height:9mm;fill:none;stroke:#2ED8D6;stroke-width:1.6;flex:none}.quality p{margin:0;color:#C5CBD0}.quality b{color:#ECE9E3}
/* org */
.org{display:flex;flex-direction:column;align-items:center;width:190mm;margin:4mm auto 0;zoom:1.25}
.oc-top{border:.35mm solid #B9C0C5;border-radius:2mm;padding:2mm 6mm;font-size:8pt;font-weight:700;letter-spacing:.08em;text-transform:uppercase;background:#fff;min-width:70mm;text-align:center}
.oc-v{width:.6mm;height:5mm;background:#E5A814}
.oc-pdrow{display:flex;align-items:center;gap:6mm}
.oc-pd{background:#F6BB29;color:#1F2A33;font-family:"Plus Jakarta Sans";font-weight:700;padding:3mm 8mm;border-radius:2mm;font-size:11pt}
.oc-hse{border:.35mm dashed #B9C0C5;border-radius:2mm;padding:1.5mm 4mm;font-weight:700;font-size:9pt}.oc-hse small{display:block;font-weight:400;color:#66727C;font-size:7.5pt}
.oc-dirs{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm;width:100%;border-top:.6mm solid #E5A814;padding-top:4mm}
.oc-dirs>div{background:#fff;border:.35mm solid #DCE0E2;border-top:1mm solid #F6BB29;border-radius:2mm;padding:3mm}
.oc-dirs b{display:block;font-family:"IBM Plex Mono";font-weight:500;font-size:7.5pt;letter-spacing:.08em;text-transform:uppercase;color:#00706E}
.oc-dirs span{display:block;font-weight:700;font-size:9.5pt;margin:.5mm 0 2mm}
.oc-dirs ul{margin:0;padding-left:4mm;font-size:8.5pt;color:#3A4752}
.ph.team{align-self:start}.ph.team img{height:auto;aspect-ratio:1280/791}
/* leadership */
.lead6{display:grid;grid-template-columns:1.55fr 1fr;gap:10mm;align-items:start}
.grp{font-family:"IBM Plex Mono";font-size:7.5pt;letter-spacing:.08em;text-transform:uppercase;color:#00706E;margin:0 0 3mm;border-top:.8mm solid #F6BB29;padding-top:2.5mm}
.ppl{list-style:none;margin:0 0 5mm;padding:0;display:grid;gap:4mm;grid-template-columns:repeat(4,1fr)}
.ppl img{width:100%;aspect-ratio:1/1;object-fit:cover;object-position:50% 10%;border-radius:2mm;display:block;margin-bottom:2mm}
.ppl b{display:block;font-family:"Plus Jakarta Sans";font-size:9.5pt;line-height:1.25;margin-bottom:.8mm}
.lead6 .team{margin-top:6.5mm}
.ppl span{display:block;font-size:8.5pt;color:#3A4752;line-height:1.35}
/* stages */
.stages{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:5mm}
.stages figure{margin:0 0 3mm}.stages img{width:100%;aspect-ratio:4/5;object-fit:cover;border-radius:2mm;display:block}
.stages .no{font-family:"IBM Plex Mono";font-size:7.5pt;letter-spacing:.08em;text-transform:uppercase;color:#875D00;margin:0 0 1mm}
.stages h3{margin-bottom:2mm}.stages li p:last-child{font-size:8.5pt;color:#3A4752;line-height:1.45}
.stages li{border-top:.8mm solid #F6BB29;padding-top:3mm}
/* specialist */
.spec{display:grid;grid-template-columns:1fr 1fr;gap:12mm}
.spec .ph img{height:78mm}.spec h3{font-size:13pt;margin:4mm 0 2mm}.spec p{font-size:9.5pt;color:#3A4752}
.chips{list-style:none;margin:2mm 0 0;padding:0;display:flex;flex-wrap:wrap;gap:1.8mm}
.chips li{border:.3mm solid #00ADAB;border-radius:10mm;padding:.8mm 3mm;font-size:8pt}
/* capabilities */
.caps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:4.5mm 9mm}
.cappg.cont .caps{margin-top:2mm}
.caps li{border-top:.3mm solid #B9C0C5;padding-top:2.5mm}
.caps b{display:flex;gap:2.5mm;font-family:"Plus Jakarta Sans";font-size:10.5pt;line-height:1.25;margin-bottom:1.2mm}
.caps b span{font-family:"IBM Plex Mono";font-weight:500;font-size:8pt;color:#875D00;padding-top:.6mm}
.caps p{font-size:8.5pt;color:#3A4752;line-height:1.42;margin:0}
/* equipment */
.equip{display:grid;grid-template-columns:1.2fr 1fr;gap:10mm}
.rigs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.rigs img{width:100%;height:42mm;object-fit:cover;border-radius:2mm;display:block;margin-bottom:2mm}
.rigs figure{margin:0}.rigs b{font-family:"Plus Jakarta Sans";font-size:11pt;margin-right:2mm}.rigs .dep{font-family:"IBM Plex Mono";font-size:8pt;color:#875D00}
.rigs p{font-size:8.5pt;color:#3A4752;margin:.8mm 0 0}
table{width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:6mm}
caption{text-align:left;font-family:"Plus Jakarta Sans";font-weight:700;font-size:10.5pt;margin-bottom:2mm}
th{text-align:left;font-family:"IBM Plex Mono";font-weight:500;font-size:7.5pt;letter-spacing:.06em;text-transform:uppercase;color:#66727C;border-bottom:.4mm solid #1F2A33;padding:1.5mm 0}
td{border-bottom:.25mm solid #DCE0E2;padding:1.6mm 0}.r{text-align:right;font-variant-numeric:tabular-nums}
/* projects */
.projs{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:5mm}
.projpg.cont .projs{margin-top:4mm}
.projs img{width:100%;aspect-ratio:3/4;object-fit:cover;border-radius:2mm;display:block;margin-bottom:3mm}
.projpg.cont .projs img{aspect-ratio:4/5}
.projs figure{margin:0}
.tag{font-family:"IBM Plex Mono";font-size:7pt;letter-spacing:.06em;text-transform:uppercase;color:#00706E;margin:0 0 1.2mm}
.projs h3{font-size:10.5pt;margin-bottom:1mm}.projs .loc{font-size:8pt;color:#66727C;margin-bottom:1.5mm}
.projs p{font-size:8.3pt;line-height:1.42;color:#3A4752}.projs .by{font-size:7.8pt;color:#875D00}
/* map */
.mapwrap{background:#11171C;border-radius:3mm;padding:5mm 6mm 4mm}
.map{width:100%;height:auto;display:block}
.map .gr{stroke:#2E3942;stroke-width:1}.map .ax{fill:#66727C;font:10px "IBM Plex Mono"}.map .isl{fill:#9AA4AC;font:13px "IBM Plex Sans";text-anchor:middle;letter-spacing:.04em}
.map .pt-p{fill:#F6BB29;stroke:#11171C;stroke-width:2}.map .pt-g{fill:#00CAC8;stroke:#11171C;stroke-width:2}.map .pt-o{fill:#ECE9E3}
.legend{list-style:none;margin:2mm 0 0;padding:0;display:flex;gap:8mm;font-size:8.5pt;color:#C5CBD0}
.legend i{display:inline-block;width:3mm;height:3mm;border-radius:50%;margin-right:2mm;vertical-align:-.3mm}
.legend .p{background:#F6BB29}.legend .g{background:#00CAC8}.legend .o{background:#ECE9E3;border-radius:0;transform:rotate(45deg) scale(.85)}
.now{margin-top:5mm;border-left:1mm solid #F6BB29;padding-left:5mm;max-width:210mm}.now p:last-child{font-size:9.5pt;margin:0}
/* clients */
.clients{display:grid;grid-template-columns:repeat(4,1fr);gap:7mm;margin-bottom:6mm}
.clients h3{font-size:10pt;border-top:.8mm solid #F6BB29;padding-top:2mm;margin-bottom:2mm}
.clients ul{margin:0;padding-left:4mm;font-size:8.5pt;color:#3A4752;line-height:1.5}
.partners{background:#fff;border:.3mm solid #DCE0E2;border-radius:3mm;padding:5mm 6mm}
.partners h3{margin-bottom:2mm}.partners p{font-size:9pt;color:#3A4752;line-height:1.6;margin:0}.partners .note{margin-top:2mm}
/* members */
.members{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(5,1fr);gap:4mm}
.members li{background:#fff;border:.3mm solid #DCE0E2;border-radius:2mm;padding:4mm;min-height:27mm}
.members b{display:block;font-family:"Plus Jakarta Sans";font-size:15pt;color:#1F2A33;margin-bottom:1mm}.members span{font-size:8pt;color:#3A4752;line-height:1.35;display:block}
/* contact */
.contact{display:grid;grid-template-columns:1.4fr 1fr;gap:16mm;height:100%;align-items:center}
.contact h2{font-size:30pt;color:#fff}
.contact dl{margin:6mm 0 0;display:grid;grid-template-columns:auto 1fr;gap:2.5mm 8mm;font-size:11pt}
.contact dt{font-family:"IBM Plex Mono";font-size:8pt;letter-spacing:.06em;text-transform:uppercase;color:#F6BB29;padding-top:1mm}
.contact dd{margin:0;color:#ECE9E3}
.qr{display:flex;flex-direction:column;align-items:center;gap:5mm;text-align:center;color:#C5CBD0}
.qrbox{background:#F7F6F3;border-radius:3mm;padding:2mm;width:52mm;height:52mm}.qrbox svg{width:100%;height:auto;display:block}
.qr b{color:#fff;font-family:"Plus Jakarta Sans";font-size:13pt}.qr .logo{height:11mm;margin-top:6mm}
"""


def main():
    body = build_html()
    doc = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>PT Geo ACE · Company profile 2026</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700&family=IBM+Plex+Sans:wght@400;500;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>{body}</body></html>"""
    OUT_HTML.parent.mkdir(exist_ok=True)
    OUT_HTML.write_text(doc)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(OUT_HTML.as_uri()); pg.wait_for_load_state("networkidle"); pg.evaluate("document.fonts.ready")
        pg.wait_for_timeout(500)
        pg.pdf(path=str(OUT_PDF), width="297mm", height="210mm", print_background=True, prefer_css_page_size=True)
        if "--png" in sys.argv:
            pg.set_viewport_size({"width": 1123, "height": 794})
            n = pg.evaluate("document.querySelectorAll('.pg').length")
            for i in range(n):
                pg.locator(".pg").nth(i).screenshot(path=f"/tmp/eb_{i+1:02d}.png")
        b.close()
    print(f"{OUT_PDF.relative_to(ROOT)}: {OUT_PDF.stat().st_size/1e6:.1f} MB")


if __name__ == "__main__":
    main()
