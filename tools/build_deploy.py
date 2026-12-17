"""Build the deployable static site into public/.

    python3 tools/build_deploy.py            # staging: noindex, review banner kept
    python3 tools/build_deploy.py --live     # live: indexable, review banner and logo notice removed
    python3 tools/build_deploy.py --form-endpoint=https://formspree.io/f/XXXX
                                             # enquiries are posted there instead of opening the email app

Each page gets its own address (/about/, /services/ ...) with its own title and description, so search
engines index every page. The chat widget asks /api/chat (functions/api/chat.js on Cloudflare Pages) and
falls back to its built-in answers on any other host.

The prototype embeds every photo, logo, page scan and the hero video as base64 inside one
HTML file. For deployment each of those is written out to public/assets/media/ under a
content hash, so the HTML drops from ~6 MB to ~0.4 MB and the browser can cache media.
"""
import base64, hashlib, json, pathlib, re, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB = ROOT / "public"
SITE = "https://geoace.co.id"
LIVE = "--live" in sys.argv
FORM = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--form-endpoint=")), "")

TITLE = "PT Geo ACE | Geotechnical, Geophysical and Engineering Consultants Since 1971"
DESC = ("PT Geo ACE, Bandung: engineering consultants since 1971. Survey and investigation, "
        "geotechnical drilling and testing, geophysics, engineering design and construction supervision.")

# old geoace.co.id addresses -> where that content lives now
REDIRECTS = {
    "/soil-investigation/": "/services/#capabilities",
    "/study/": "/services/#stages",
    "/environmental/": "/services/#specialist",
    "/design/": "/services/#stages",
    "/career/": "/",
}

# one address per page: key -> (path, description). Titles come from each page's data-title.
PAGES = {
    "home": ("/", DESC),
    "about": ("/about/", "PT Geo ACE since 1971: history, how the company is organised, leadership, the Bandung head office and professional memberships."),
    "services": ("/services/", "Five project stages from site survey to construction supervision, 23 field and laboratory tests, geophysical surveys and environmental studies by PT Geo ACE."),
    "projects": ("/projects/", "Selected PT Geo ACE projects: hydropower plants, dams, weirs, irrigation and transmission lines from Sumatera to Timor-Leste, with an interactive project map."),
    "equipment": ("/equipment/", "PT Geo ACE drilling rigs from 50 m to 400 m, CPT, geophysical instruments, survey equipment and the soil and rock mechanics laboratory in Bandung."),
    "clients": ("/clients/", "Clients and partners of PT Geo ACE: PLN, ministries, Nippon Koei and 27 international consultants, on projects funded by the World Bank, ADB, OECF and KfW."),
    "contact": ("/contact/", "Request a survey from PT Geo ACE: Jl. Soekarno Hatta No. 544, Bandung. Phone (022) 750 4196, WhatsApp +62 813-9420-2018, info@geoace.co.id."),
}
EXT = {"image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "image/svg+xml": "svg",
       "image/gif": "gif", "video/mp4": "mp4", "font/woff2": "woff2"}


def main():
    subprocess.run([sys.executable, str(ROOT / "build.py")], check=True, cwd=ROOT)
    html = (ROOT / "dist" / "geoace-redesign.html").read_text()

    if PUB.exists():
        shutil.rmtree(PUB)
    media = PUB / "assets" / "media"
    media.mkdir(parents=True)

    # ---- review-only content
    if LIVE:
        html = html.replace('<meta name="robots" content="noindex, nofollow">\n', "")
        html = re.sub(r'<p class="concept" role="note">.*?</p>\n?', "", html, count=1)
        html = re.sub(r'\s*<p class="note oc-pending" role="note">.*?</p>', "", html, count=1)
        html = re.sub(r'<section class="band" aria-labelledby="cband-h">.*?</section>\n?', "", html, count=1, flags=re.S)

    # ---- links: hash routes become real page addresses (#/about -> /about/, #/services/x -> /services/#x)
    def link(m):
        key, sub = m.group(1) or "home", m.group(2)
        path = PAGES.get(key, PAGES["home"])[0]
        return f'href="{path}{"#" + sub if sub else ""}"'
    html = re.sub(r'href="#/([a-z-]*)(?:/([a-z0-9-]+))?"', link, html)

    # ---- contact endpoints read by src/contact.js
    endpoints = '<meta name="geoace-chat" content="/api/chat">\n'
    if FORM:
        endpoints += f'<meta name="geoace-form" content="{FORM}">\n'
    html = html.replace("<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">", endpoints + "<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">", 1)

    # ---- head: canonical, social preview, icons
    head = f"""<link rel="canonical" href="{SITE}/">
<link rel="icon" href="favicon.png" type="image/png" sizes="64x64">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#14191E">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PT Geo ACE">
<meta property="og:title" content="{TITLE}">
<meta property="og:description" content="{DESC}">
<meta property="og:url" content="{SITE}/">
<meta property="og:image" content="{SITE}/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:locale" content="en_US">
<meta property="og:locale:alternate" content="id_ID">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps({"@context": "https://schema.org", "@type": "Organization", "name": "PT Geo ACE", "alternateName": "Associated Consultants and Engineers", "url": SITE + "/", "logo": SITE + "/apple-touch-icon.png", "foundingDate": "1971-07-23", "email": "info@geoace.co.id", "telephone": "+62-22-7504196", "sameAs": ["https://www.linkedin.com/company/ptgeoace/"], "address": {"@type": "PostalAddress", "streetAddress": "Jl. Soekarno Hatta No. 544", "addressLocality": "Bandung", "postalCode": "40286", "addressCountry": "ID"}})}</script>
"""
    html = html.replace("<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">", head + "<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">", 1)

    # ---- pull every embedded file out to assets/media
    seen, saved = {}, 0
    def extract(m):
        nonlocal saved
        mime, b64 = m.group(1), m.group(2)
        if mime not in EXT or len(b64) < 200:
            return m.group(0)
        if b64 not in seen:
            data = base64.b64decode(b64)
            name = f"{hashlib.sha1(data).hexdigest()[:12]}.{EXT[mime]}"
            (media / name).write_bytes(data)
            seen[b64] = "assets/media/" + name
            saved += len(b64)
        return seen[b64]
    html = re.sub(r"data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)", extract, html)
    (PUB / "index.html").write_text(html)
    write_pages(html)
    print(f"index.html {len(html)/1e3:.0f} kB; {len(seen)} media files out of the HTML ({saved/1e6:.1f} MB of base64)")

    # ---- company profile PDF (linked relatively from the About page)
    shutil.copy(ROOT / "assets" / "geoace-company-profile-2021.pdf", PUB / "geoace-company-profile-2021.pdf")

    make_icons()
    make_og()
    # the chat function reads the same company facts as the built-in answers
    kb = json.loads((ROOT / "src" / "kb.json").read_text())
    (ROOT / "functions" / "api" / "_kb.js").write_text("// generated by tools/build_deploy.py from src/kb.json; edit that file instead\nexport default " + json.dumps(kb, ensure_ascii=False, indent=1) + ";\n")

    # ---- redirects: stub pages work on any host; _redirects/vercel.json give true 301s where supported
    for old, new in REDIRECTS.items():
        d = PUB / old.strip("/")
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved | PT Geo ACE</title>'
                                     f'<meta name="robots" content="noindex"><link rel="canonical" href="{SITE}{new}">'
                                     f'<meta http-equiv="refresh" content="0; url={new}"><script>location.replace("{new}")</script></head>'
                                     f'<body><p>This page has moved. <a href="{new}">Continue to PT Geo ACE</a>.</p></body></html>')
    (PUB / "_redirects").write_text("".join(f"{o}  {n}  301!\n{o.rstrip('/')}  {n}  301!\n" for o, n in REDIRECTS.items()))
    (PUB / "_headers").write_text(
        "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n"
        "  X-Frame-Options: SAMEORIGIN\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n"
        + ("" if LIVE else "  X-Robots-Tag: noindex, nofollow\n")
        + "/assets/media/*\n  Cache-Control: public, max-age=31536000, immutable\n"
        "/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n")

    # ---- crawler files and 404
    if LIVE:
        (PUB / "robots.txt").write_text(f"User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n")
        urls = "".join(f'  <url><loc>{SITE}{path}</loc><changefreq>monthly</changefreq><priority>{"1.0" if path == "/" else "0.8"}</priority></url>\n' for path, _ in PAGES.values())
        (PUB / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}'
                                         f'  <url><loc>{SITE}/geoace-company-profile-2021.pdf</loc><changefreq>yearly</changefreq></url>\n</urlset>\n')
    else:
        (PUB / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
    (PUB / "404.html").write_text(NOT_FOUND)
    (PUB / ".nojekyll").write_text("")  # GitHub Pages: serve files as they are
    # Apache / cPanel hosting reads .htaccess instead of _redirects and _headers
    ht = ["ErrorDocument 404 /404.html", "Options -Indexes", "", "<IfModule mod_rewrite.c>", "  RewriteEngine On"]
    # NE keeps the # of the target unescaped; without mod_rewrite the stub pages in each folder still redirect
    ht += [f"  RewriteRule ^{old.strip('/')}/?$ {new} [R=301,NE,L]" for old, new in REDIRECTS.items()]
    ht += ["</IfModule>", "", "<IfModule mod_headers.c>",
           '  Header always set X-Content-Type-Options "nosniff"',
           '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
           '  Header always set X-Frame-Options "SAMEORIGIN"']
    if not LIVE:
        ht.append('  Header always set X-Robots-Tag "noindex, nofollow"')
    ht += ['  <FilesMatch "\\.(webp|jpe?g|png|svg|mp4|woff2?)$">', '    Header set Cache-Control "public, max-age=31536000, immutable"', "  </FilesMatch>", "</IfModule>", ""]
    (PUB / ".htaccess").write_text("\n".join(ht))
    total = sum(f.stat().st_size for f in PUB.rglob("*") if f.is_file())
    print(f"public/ ready ({'LIVE' if LIVE else 'STAGING, noindex'}): {total/1e6:.1f} MB in {sum(1 for f in PUB.rglob('*') if f.is_file())} files")


def write_pages(html):
    """Copy index.html to /<page>/index.html with that page shown and its own title, description and canonical."""
    title_of = dict(re.findall(r'<div class="page" data-page="([a-z-]+)" data-title="([^"]+)"', html))
    for key, (path, desc) in PAGES.items():
        title = title_of.get(key, TITLE)
        page = html
        page = re.sub(r"<title>.*?</title>", f"<title>{title}</title>", page, count=1, flags=re.S)
        page = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + desc, page, count=1)
        page = page.replace(f'<link rel="canonical" href="{SITE}/">', f'<link rel="canonical" href="{SITE}{path}">', 1)
        page = page.replace(f'<meta property="og:url" content="{SITE}/">', f'<meta property="og:url" content="{SITE}{path}">', 1)
        page = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + title, page, count=1)
        page = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + desc, page, count=1)
        # show this page in the HTML itself, so it reads right before any script runs
        page = re.sub(r'(<div class="page" data-page="[a-z-]+" data-title="[^"]*")( hidden)?>', lambda m: m.group(1) + ("" if f'data-page="{key}"' in m.group(1) else " hidden") + ">", page)
        if key == "home":
            (PUB / "index.html").write_text(page)
            continue
        # one folder deeper: relative files move up one level
        page = re.sub(r'(["\'(])(assets/media/|favicon\.png|apple-touch-icon\.png|geoace-company-profile-2021\.pdf)', r"\1../\2", page)
        d = PUB / path.strip("/")
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.html").write_text(page)


def make_icons():
    logo = Image.open(ROOT / "assets" / "logo-dark.png").convert("RGBA")
    mark = logo.crop((0, 0, logo.height, logo.height))
    for size, name, pad in [(64, "favicon.png", 2), (180, "apple-touch-icon.png", 18)]:
        bg = Image.new("RGBA", (size, size), (20, 25, 30, 255))
        m = mark.resize((size - 2 * pad, size - 2 * pad), Image.LANCZOS)
        bg.alpha_composite(m, (pad, pad))
        bg.convert("RGB").save(PUB / name)


def make_og():
    photos = json.loads((ROOT / "src" / "photos.json").read_text())
    import io
    img = Image.open(io.BytesIO(base64.b64decode(photos["full-page"].split(",", 1)[1]))).convert("RGB")
    w, h = img.size
    scale = max(1200 / w, 630 / h)
    img = img.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    left, top = (img.width - 1200) // 2, (img.height - 630) // 2
    img = img.crop((left, top, left + 1200, top + 630))
    # darken the lower part so the logo reads on any photo
    shade = Image.linear_gradient("L").resize((1200, 630)).point(lambda v: int(max(0, v - 70) * 1.25))
    img = Image.composite(Image.new("RGB", (1200, 630), (14, 19, 23)), img, shade)
    logo = Image.open(ROOT / "assets" / "logo-dark.png").convert("RGBA")
    logo = logo.resize((int(logo.width * 1.25), int(logo.height * 1.25)), Image.LANCZOS)
    img.paste(logo, (64, 470), logo)
    img.save(PUB / "og-image.jpg", quality=84)


NOT_FOUND = """<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found | PT Geo ACE</title><meta name="robots" content="noindex"><link rel="icon" href="/favicon.png">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#14191E;color:#E9ECEE;font:16px/1.6 system-ui,sans-serif;padding:24px}
main{max-width:34rem}h1{font-size:2rem;line-height:1.2;margin:0 0 .5rem}p{color:#B6BEC4;margin:0 0 1.5rem}
a{display:inline-block;background:#F6BB29;color:#1F2A33;font-weight:600;padding:12px 20px;border-radius:7px;text-decoration:none}</style></head>
<body><main><h1>This page is not here.</h1><p>The page you followed may have moved when the PT Geo ACE website was rebuilt.</p><a href="/">Go to the home page</a></main></body></html>
"""

if __name__ == "__main__":
    main()
