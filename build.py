"""Assemble self-contained pages: each /*@include name*/ marker is replaced by the
contents of src/name, so both pages share one copy of tokens, styles and springs."""
import pathlib, re

SRC = pathlib.Path(__file__).parent / "src"
OUT = pathlib.Path(__file__).parent / "dist"
OUT.mkdir(exist_ok=True)

for page, name in [("site.html", "geoace-redesign.html"), ("ds.html", "geoace-design-system.html")]:
    html = (SRC / page).read_text()
    for _ in range(3):  # includes may contain includes (motion2.js pulls in profile_pages.json)
        html = re.sub(r"/\*@include ([\w.-]+)\*/", lambda m: (SRC / m.group(1)).read_text(), html)
    (OUT / name).write_text(html)
    print("built", name, len(html))

# the About page links the company profile relatively
import shutil
shutil.copy(SRC.parent / "assets" / "geoace-company-profile-2021.pdf", OUT / "geoace-company-profile-2021.pdf")
