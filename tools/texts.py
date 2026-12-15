# Takes what the app already says in every language, its pictures and tinyasr's models into this site:
#   python tools/texts.py <voila-speech> <folder with captures "<code>-<scene>.png">
# Writes src/i18n/app.json, src/data/models.json (needs the GitHub command line) and src/assets/shots.
import glob
import json
import os
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

app, captures = sys.argv[1:3]
COMMIT = "25cfa0b2a486b4f72b5fd59fdd8c86367a8870b6"
CODE = {"iw": "he", "in": "id", "nb": "no", "zh-CN": "zh", "zh-HK": "yue", "b+yue": "yue"}
STRINGS = ["start_listening", "speak_now", "done", "cancel", "downloaded", "downloading", "installing", "status_error",
           "status_no_permission", "onb_mic_title", "onb_mic_body", "onb_lang_title", "onb_lang_body", "onb_kb_title", "languages"]


def code(folder):
    return CODE.get(folder) or CODE.get(folder.split("-")[0]) or folder.split("-")[0]


def text(el):
    return re.sub(r"\\(['\"@?])", r"\1", "".join(el.itertext()).strip()).replace("\\n", "\n").strip('"')


strings = {}
for path in glob.glob(f"{app}/app/src/main/res/values*/strings.xml"):
    folder = os.path.basename(os.path.dirname(path)).removeprefix("values").removeprefix("-")
    root = ET.parse(path).getroot()
    strings[code(folder or "en")] = {e.get("name"): text(e) for e in root.iter("string")}
samples = {code(k): v["text"] for k, v in json.load(open(f"{app}/store-listing/capture/languages.json")).items()}

out = {}
for path in sorted(glob.glob(f"{app}/store-listing/*/copy.json")):
    folder = os.path.basename(os.path.dirname(path))
    c = code(folder)
    store = json.load(open(path))
    listing = json.load(open(f"{os.path.dirname(path)}/listing.json"))
    s = strings[c]
    speak, _, write = store["keyboard"]["title"].partition("\n")
    flat = lambda t: t.replace("*", "").replace("\n", "" if c in ("ja", "zh", "yue") else " ")
    out[c] = {
        "speak": speak, "write": write, "summary": listing["shortDescription"], "sample": samples[c],
        **{k: {"title": flat(store[k]["title"]), "body": store[k]["body"]} for k in ("languages", "emoji", "everywhere", "private")},
        "keyboard": {"title": s["setup_keyboard"], "body": s["setup_keyboard_body"]},
        "app": {k: s[k] for k in STRINGS},
    }
assert len(out) == 65, len(out)
json.dump(out, open("src/i18n/app.json", "w"), ensure_ascii=False, indent=1, sort_keys=True)

tree = json.loads(subprocess.check_output(["gh", "api", f"repos/dkaraush/tinyasr/git/trees/{COMMIT}?recursive=1"]))["tree"]
packs = {}
for f in tree:
    if m := re.fullmatch(r"models/(.+)\.tzf\.gz", f["path"]):
        packs[m[1]] = {"bytes": f["size"], "sha1": f["sha"], "languages": ["kmr", "ckb"] if m[1] == "ku" else m[1].split("-")}
# a language in several packs: the pack made for it alone, else the one the app suggests first
best = {"en": "en-es-it-pt"}
for name, p in sorted(packs.items(), key=lambda x: -len(x[1]["languages"])):
    for l in p["languages"]:
        if l not in best or len(p["languages"]) == 1:
            best[l] = name
models = {"commit": COMMIT, "packs": {n: {k: p[k] for k in ("bytes", "sha1")} for n, p in sorted(packs.items()) if n in best.values()},
          "languages": dict(sorted(best.items()))}
assert not set(out) - set(best), set(out) - set(best)
json.dump(models, open("src/data/models.json", "w"), indent=1)
print(len(out), "texts;", len(models["packs"]), "packs for", len(best), "languages")

have = {re.sub("^iw$|^in$|^nb$", lambda m: CODE[m[0]], os.path.basename(p)[: -len("-keyboard.png")]): p for p in glob.glob(f"{captures}/*-keyboard.png")}
have = {CODE.get(k, k): v for k, v in have.items()}
print("no captures:", sorted(set(out) - set(have)))
json.dump({c: have[c][: -len("keyboard.png")] for c in out if c in have}, open(sys.argv[3], "w")) if len(sys.argv) > 3 else None
