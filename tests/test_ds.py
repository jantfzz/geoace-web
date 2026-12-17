import pathlib
"""Click-through of every component on the design system page."""
from playwright.sync_api import sync_playwright

URL = (pathlib.Path(__file__).resolve().parent.parent / "dist" / "geoace-design-system.html").as_uri()
log = []
def ok(name, cond, extra=""):
    log.append(("PASS" if cond else "FAIL") + f"  {name} {extra}")

def shot(pg, sel, path):
    pg.locator(sel).scroll_into_view_if_needed(); pg.screenshot(path=path, clip=pg.locator(sel).bounding_box())

with sync_playwright() as p:
    b = p.chromium.launch()
    for w, h in [(1280, 900), (390, 844)]:
        tag = f"[{w}]"
        ctx = b.new_context(viewport={"width": w, "height": h}, permissions=["clipboard-read", "clipboard-write"])
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(URL); pg.wait_for_timeout(700)
        ok(f"{tag} no horizontal overflow", pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), pg.evaluate("document.documentElement.scrollWidth"))
        ok(f"{tag} spring table filled from tokens", pg.evaluate("document.querySelectorAll('#springTable tr').length") == 17 and "620 / 36" in pg.text_content("#springTable") and "420 / 26" in pg.text_content("#springTable"))
        pg.locator(".sw").first.click(); pg.wait_for_timeout(200)
        ok(f"{tag} swatch copy shows toast", "Copied" in pg.text_content("#toast"))
        pg.locator("#filterDemo .filter").nth(1).click()
        ok(f"{tag} filter toggles", pg.locator("#filterDemo .filter").nth(1).get_attribute("aria-pressed") == "true")

        # 1 tooltip toolbar
        tools = pg.locator("#toolBar .tool")
        tools.nth(0).scroll_into_view_if_needed(); tools.nth(0).hover(); pg.wait_for_timeout(450)
        tools.nth(4).hover(); pg.wait_for_timeout(90)
        shot(pg, "#c1 >> xpath=../..", f"/tmp/ds-{w}-tooltip-mid.png")
        pg.wait_for_timeout(600)
        lab = pg.evaluate("[...document.querySelectorAll('#toolTip .mt-lab')].find(l=>+l.style.opacity>.9)?.textContent")
        ok(f"{tag} tooltip moves to tool 5", lab and "Environmental" in lab, lab)
        tools.nth(4).click(); pg.wait_for_timeout(300)
        ok(f"{tag} tool select", "Environmental" in pg.text_content("#toolPicked"))
        shot(pg, "#c1 >> xpath=../..", f"/tmp/ds-{w}-tooltip.png")
        tools.nth(1).focus(); pg.keyboard.press("Tab"); pg.wait_for_timeout(500)
        lab = pg.evaluate("[...document.querySelectorAll('#toolTip .mt-lab')].find(l=>+l.style.opacity>.9)?.textContent")
        ok(f"{tag} tooltip follows keyboard", lab and "Geophysical" in lab, lab)

        # 2 dropdown
        pg.click("#ds-svc"); pg.wait_for_timeout(700)
        shot(pg, "#c2 >> xpath=../..", f"/tmp/ds-{w}-dropdown.png")
        pg.click("#ds-o1"); pg.wait_for_timeout(600)
        ok(f"{tag} dropdown pick", pg.input_value("#dsSelect input[type=hidden]") == "Survey & mapping")

        # 3 expand
        rows = pg.locator("#dsList .ex-hit"); rows.nth(2).click(); pg.wait_for_timeout(900)
        ok(f"{tag} expand opens", rows.nth(2).get_attribute("aria-expanded") == "true")
        shot(pg, "#c3 >> xpath=../..", f"/tmp/ds-{w}-expand.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
        ok(f"{tag} expand closes on Esc", rows.nth(2).get_attribute("aria-expanded") == "false")

        # 4 dock
        tabs = pg.locator("#dock .rd-base button")
        tabs.nth(2).scroll_into_view_if_needed(); tabs.nth(2).click(); pg.wait_for_timeout(80)
        shot(pg, "#dock", f"/tmp/ds-{w}-dock-stretch.png")
        pg.wait_for_timeout(600)
        ok(f"{tag} dock tab select", tabs.nth(2).get_attribute("aria-selected") == "true")
        tabs.nth(2).click(); pg.wait_for_timeout(1200)
        ok(f"{tag} dock opens card", pg.evaluate("document.getElementById('dock').classList.contains('expanded')") and pg.evaluate("document.querySelector('#dock .rd').offsetHeight") > 200)
        shot(pg, "#dock", f"/tmp/ds-{w}-dock-open.png")
        tabs.nth(3).click(); pg.wait_for_timeout(900)
        ok(f"{tag} dock switches panel while open", pg.evaluate("document.querySelectorAll('#dock .rd-panel')[3].classList.contains('on')"))
        pg.keyboard.press("Escape"); pg.wait_for_timeout(900)
        ok(f"{tag} dock closes on Esc", not pg.evaluate("document.getElementById('dock').classList.contains('expanded')"))
        bb = pg.locator("#dock .rd-ind").bounding_box()
        pg.mouse.move(bb["x"] + 28, bb["y"] + 28); pg.mouse.down(); pg.mouse.move(bb["x"] - 120, bb["y"] + 28, steps=8); pg.mouse.up(); pg.wait_for_timeout(700)
        ok(f"{tag} dock drag scrubs to a tab", tabs.nth(1).get_attribute("aria-selected") == "true" or tabs.nth(0).get_attribute("aria-selected") == "true")

        # 5 fan
        pg.locator("#fan").scroll_into_view_if_needed(); pg.locator("#fan .fc").nth(2).hover(force=True); pg.wait_for_timeout(700)
        ok(f"{tag} fan spreads", pg.get_attribute("#fan", "aria-expanded") == "true")
        shot(pg, "#c5 >> xpath=../..", f"/tmp/ds-{w}-fan.png")
        pg.mouse.move(2, 2); pg.wait_for_timeout(500)
        ok(f"{tag} fan closes on leave", pg.get_attribute("#fan", "aria-expanded") == "false")
        pg.focus("#fan"); pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(300)
        ok(f"{tag} fan keyboard", pg.get_attribute("#fan", "aria-expanded") == "true")

        # 6 goo
        pg.click("#gooBtn"); pg.wait_for_timeout(1000)
        ok(f"{tag} goo thinking state", pg.is_disabled("#gooBtn") and "Checking" in pg.get_attribute("#goo .gt", "aria-label"))
        shot(pg, "#c6 >> xpath=../..", f"/tmp/ds-{w}-goo-think.png")
        pg.wait_for_timeout(2600)
        ok(f"{tag} goo shows message", "Enquiry ready" in pg.text_content("#goo .gt-answer") and not pg.is_disabled("#gooBtn"))
        shot(pg, "#c6 >> xpath=../..", f"/tmp/ds-{w}-goo-done.png")

        # 7 stat
        before = pg.text_content("#stat .sc-big")
        pg.locator("#stat .sc-seg button").nth(2).click(); pg.wait_for_timeout(1500)
        ok(f"{tag} stat range change", pg.text_content("#stat .sc-big") == "260" and before == "24", f"{before} -> {pg.text_content('#stat .sc-big')}")
        shot(pg, "#c7 >> xpath=../..", f"/tmp/ds-{w}-stat.png")

        # 8 pager
        pg.locator("#pager .pd-dots button").nth(3).click(); pg.wait_for_timeout(1500)
        ok(f"{tag} pager moves", "-300" in pg.evaluate("document.querySelector('#pager .pd-strip').style.transform"))
        pg.keyboard.press("ArrowRight"); pg.wait_for_timeout(900)
        ok(f"{tag} pager keyboard", pg.locator("#pager .pd-dots button").nth(4).get_attribute("aria-selected") == "true")
        shot(pg, "#c8 >> xpath=../..", f"/tmp/ds-{w}-pager.png")

        # 9 stack
        title = lambda: pg.evaluate("[...document.querySelectorAll('#stack .sp-title')].pop().textContent")
        pg.locator("#stack [data-row=geo]").scroll_into_view_if_needed(); pg.click("#stack [data-row=geo]"); pg.wait_for_timeout(120)
        shot(pg, "#c9 >> xpath=../..", f"/tmp/ds-{w}-stack-mid.png")
        pg.wait_for_timeout(600)
        ok(f"{tag} stack push", title() == "Geological & geotechnical" and pg.is_visible("#stack .sp-back"))
        pg.click("#stack .sp-page.top [data-row=drill]"); pg.wait_for_timeout(700)
        ok(f"{tag} stack push 2 levels", title() == "Core drilling" and pg.text_content("#stack .sp-back span") == "Geological & geotechnical")
        shot(pg, "#c9 >> xpath=../..", f"/tmp/ds-{w}-stack.png")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(700)
        ok(f"{tag} stack Esc back, focus returns to row", title() == "Geological & geotechnical" and pg.evaluate("document.activeElement.dataset.row") == "drill")
        pg.click("#stack .sp-back"); pg.wait_for_timeout(700)
        ok(f"{tag} stack back button", title() == "Services" and pg.is_hidden("#stack .sp-back"))
        pg.click("#stack [data-row=lang]"); pg.wait_for_timeout(700)
        pg.click("#stack .sp-page.top [data-row='l-Both']"); pg.wait_for_timeout(200)
        ok(f"{tag} stack selection", pg.get_attribute("#stack .sp-page.top [data-row='l-Both']", "aria-pressed") == "true")
        bb = pg.locator("#stack .sp-body").bounding_box()
        pg.mouse.move(bb["x"] + 40, bb["y"] + 40); pg.mouse.down(); pg.mouse.move(bb["x"] + 40 + bb["width"] * .6, bb["y"] + 44, steps=10); pg.mouse.up(); pg.wait_for_timeout(800)
        ok(f"{tag} stack swipe back", title() == "Services" and "Both" in pg.text_content("#stack .sp-page.top"))

        ok(f"{tag} no console errors", not errs, str(errs[:3]))
        pg.screenshot(path=f"/tmp/ds-{w}-full.png", full_page=True)
        ctx.close()

    ctx = b.new_context(reduced_motion="reduce"); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(400)
    pg.click("#stack [data-row=geo]"); pg.wait_for_timeout(150)
    ok("[reduced] stack push instant", pg.evaluate("[...document.querySelectorAll('#stack .sp-title')].pop().textContent") == "Geological & geotechnical")
    ok("[reduced] no errors", not errs, str(errs))
    b.close()
print("\n".join(log))
