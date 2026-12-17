"""Write src/id.json from tools/id_dict.py (English -> Indonesian)."""
import json, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from id_dict import D, ROLL
D.update({"PT. Geo ACE grew significantly through the 1980s, and competition became very tight in the 1990s. The political and economic crisis that struck Indonesia in the mid-1990s caused many Indonesian engineering consultancies to collapse, and it affected our performance too.":"PT. Geo ACE tumbuh pesat sepanjang 1980-an, dan persaingan menjadi sangat ketat pada 1990-an. Krisis politik dan ekonomi yang melanda Indonesia pada pertengahan 1990-an membuat banyak konsultan teknik Indonesia gulung tikar, dan turut memengaruhi kinerja kami.",
"PT Geo ACE on LinkedIn":"PT Geo ACE di LinkedIn","Language":"Bahasa","Switch the site to English":"Ganti bahasa situs ke Inggris","Switch the site to Indonesian":"Ganti bahasa situs ke Indonesia"})
out = pathlib.Path(__file__).parent.parent / "src" / "id.json"
json.dump({"t": D, "roll": ROLL}, open(out, "w"), ensure_ascii=False)
print("id.json", len(D))
