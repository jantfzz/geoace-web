"""Checks for the deployed build in public/: page addresses, language menu, chat widget, form sending.

    python3 tools/build_deploy.py --form-endpoint=https://forms.example.test/f/demo
    python3 -m http.server 8790 -d public &
    GEOACE_URL=http://localhost:8790/ python3 tests/test_deploy.py
"""
import json, os, sys
from playwright.sync_api import sync_playwright

URL = os.environ.get("GEOACE_URL", "http://localhost:8790/").rstrip("/")
results = []
def ok(name, cond):
    results.append(cond); print(("PASS  " if cond else "FAIL  ") + name)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1440, "height": 900})
    errors, missing = [], []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("response", lambda r: missing.append(r.url) if r.status >= 400 and "/api/chat" not in r.url else None)

    # every page has its own address, title and canonical
    for key, path in [("about", "/about/"), ("services", "/services/"), ("projects", "/projects/"), ("equipment", "/equipment/"), ("clients", "/clients/"), ("contact", "/contact/")]:
        pg.goto(URL + path); pg.wait_for_timeout(500)
        shown = pg.evaluate("document.querySelector('.page:not([hidden])').dataset.page")
        canon = pg.evaluate("document.querySelector('link[rel=canonical]').getAttribute('href')")
        broken = pg.evaluate("[...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.offsetParent).length")
        ok(f"{path} shows its page, own title and canonical, no broken images", shown == key and canon.endswith(path) and key.split('-')[0] in pg.title().lower() and broken == 0)
    raw = open(os.path.join(os.path.dirname(__file__), "..", "public", "about", "index.html")).read()
    import re
    tags = dict(re.findall(r'<div class="page" data-page="([a-z-]+)"[^>]*?( hidden)?>', raw))
    ok("about page is visible in the HTML before scripts run", tags.get("about") == "" and tags.get("home") == " hidden")
    ok("menu links are real addresses", pg.locator('#navLinks a[href="/projects/"]').count() == 1)

    pg.goto(URL + "/about/"); pg.wait_for_timeout(400)
    pg.click('#navLinks a[data-nav="projects"]'); pg.wait_for_timeout(600)
    ok("menu click changes the address without reloading", pg.url.endswith("/projects/") and pg.title().startswith("Projects"))
    pg.go_back(); pg.wait_for_timeout(500)
    ok("back button returns to the previous page", pg.url.endswith("/about/") and pg.evaluate("document.querySelector('.page:not([hidden])').dataset.page") == "about")
    pg.goto(URL + "/#/services/capabilities"); pg.wait_for_timeout(600)
    ok("old hash links still open the right page", pg.evaluate("document.querySelector('.page:not([hidden])').dataset.page") == "services")
    pg.goto(URL + "/soil-investigation/"); pg.wait_for_timeout(800)
    ok("old site address redirects to the new page", "/services/" in pg.url)

    # language menu
    pg.goto(URL + "/"); pg.wait_for_timeout(400)
    pg.evaluate("localStorage.removeItem('geoace-lang')")
    pg.click("#langBtn"); pg.wait_for_timeout(150)
    ok("language menu opens and focuses the current language", pg.evaluate("!document.getElementById('langList').hidden && document.activeElement.dataset.lang === 'en'"))
    pg.keyboard.press("Escape")
    ok("Escape closes the menu and returns focus", pg.evaluate("document.getElementById('langList').hidden && document.activeElement.id === 'langBtn'"))
    pg.click("#langBtn"); pg.keyboard.press("ArrowDown"); pg.keyboard.press("Enter"); pg.wait_for_timeout(400)
    ok("choosing ID translates the site and updates the button", pg.evaluate("document.documentElement.lang") == "id" and pg.locator(".lang-cur").inner_text() == "ID" and pg.get_attribute(".lang-btn[data-lang=id]", "aria-checked") == "true")
    pg.mouse.click(5, 300)

    # chat widget, with the AI endpoint absent (built-in answers)
    pg.click(".cw-launch"); pg.wait_for_timeout(300)
    ok("chat opens with a greeting and quick questions", pg.locator(".cw-msg.bot").count() == 1 and pg.locator(".cw-chip").count() == 4)
    pg.fill("#cwInput", "berapa harga sondir?"); pg.keyboard.press("Enter"); pg.wait_for_timeout(800)
    last = pg.locator(".cw-msg.bot p").last.inner_text()
    ok("price question is answered without a price and offers WhatsApp", "engineer" in last and pg.locator(".cw-msg.bot").last.locator("a[href^='https://wa.me/']").count() == 1)
    pg.route("**/api/chat", lambda r: r.fulfill(status=200, content_type="application/json", body=json.dumps({"reply": "Jawaban dari model AI."})))
    pg.fill("#cwInput", "apa itu MT survey?"); pg.keyboard.press("Enter"); pg.wait_for_timeout(600)
    ok("AI endpoint reply is shown when the function is available", pg.locator(".cw-msg.bot p").last.inner_text() == "Jawaban dari model AI.")
    pg.click("#cwTabTpl"); pg.click(".cw-tpl-btn >> nth=0"); pg.wait_for_timeout(200)
    pg.fill("#cwt0-txt", "Halo, uji template")
    ok("template edits flow into the WhatsApp link", "uji%20template" in pg.get_attribute(".cw-tpl .cw-wa", "href"))
    pg.keyboard.press("Escape")
    ok("Escape closes the chat and returns focus to the launcher", pg.evaluate("document.getElementById('cwPanel').hidden && document.activeElement.classList.contains('cw-launch')"))

    # form sends to the configured endpoint
    endpoint = pg.evaluate("(document.querySelector('meta[name=geoace-form]') || {}).content || ''")
    if endpoint:
        got = []
        pg.route(endpoint, lambda r: (got.append(r.request.post_data), r.fulfill(status=200, content_type="application/json", body='{"ok":true}')))
        pg.goto(URL + "/"); pg.wait_for_timeout(400)
        pg.fill("#hf-name", "Uji"); pg.fill("#hf-email", "uji@example.com"); pg.fill("#hf-msg", "Bendungan di Garut")
        pg.click("#homeEnquiry button[type=submit]"); pg.wait_for_timeout(300)
        ok("home form waits for the spam-check answer", not got and pg.evaluate("document.activeElement.id") == "hf-check")
        pg.wait_for_timeout(3000)
        ans = sum(int(n) for n in __import__("re").findall(r"\d+", pg.locator("#homeEnquiry .hq").inner_text()))
        pg.fill("#hf-check", str(ans))
        pg.click("#homeEnquiry button[type=submit]"); pg.wait_for_timeout(800)
        ok("home form posts to the endpoint and confirms on the page", got and "Garut" in got[0] and pg.locator("#homeOk").is_visible() and pg.url.startswith(URL))
        pg.goto(URL + "/"); pg.wait_for_timeout(400); got.clear()
        pg.fill("#hf-name", "Bot"); pg.fill("#hf-email", "bot@example.com"); pg.fill("#hf-msg", "spam")
        pg.evaluate("document.getElementById('hf-web').value = 'http://spam.example'"); pg.wait_for_timeout(3100)
        ans = sum(int(n) for n in __import__("re").findall(r"\d+", pg.locator("#homeEnquiry .hq").inner_text()))
        pg.fill("#hf-check", str(ans)); pg.click("#homeEnquiry button[type=submit]"); pg.wait_for_timeout(600)
        ok("a filled hidden field (robot) sends nothing", not got)
    else:
        print("SKIP  form endpoint not set in this build")
    ok("no script errors", not errors)
    ok("no missing files", not missing)
    b.close()

print(f"\n{sum(results)}/{len(results)} passed")
sys.exit(0 if all(results) else 1)
