"""Write the copy boxes for the pinned FR1-FR8 packets.
Usage: python3 r100-fable/fr_boxes.py <packets dir> <audit-packets commit> <RC SHA> <out .md>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fr_jobs import JOBS
DIR, COMMIT, PIN, OUT = sys.argv[1:5]
REPO = "nikahanghojjati-oss/fifa17-career-showdown2"
out = [f"# Fable final check FR1-FR8: copy boxes for Nik\n",
       f"Packets pinned to gameplay/r100 `{PIN}` (3.0.0 release candidate), on audit-packets `{COMMIT}`.",
       "Each packet is one Playground run on **Fable 5.2, effort MAX**: open the link, select all, copy, paste as the user message, run, and paste the report back in the lead thread. About $10-11 each, about $85 for all 8.\n"]
for job in JOBS:
    name = f"{job['code']}_{job['slug']}.md"
    kb = os.path.getsize(os.path.join(DIR, name)) // 1024
    out.append(f"## {job['code']}: {job['title']} ({kb} KB)\n```\n{job['code']} · Fable 5.2 · effort MAX · paste the whole page below as the user message\n"
               f"https://raw.githubusercontent.com/{REPO}/{COMMIT}/r100-fable/{name}\n```\n"
               f"On GitHub: https://github.com/{REPO}/blob/{COMMIT}/r100-fable/{name}\n")
open(OUT, "w", encoding="utf-8").write("\n".join(out))
print("wrote", OUT)
