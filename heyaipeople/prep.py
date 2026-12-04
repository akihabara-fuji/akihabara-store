"""Convert Blender renders to web images and build download zips."""
import json, os, shutil, zipfile
from PIL import Image
OUT = "/home/claude/hap/out"; SITE = "/home/claude/hap/site"; ZIPS = os.path.join(OUT, "zips")
cfg = json.load(open(os.path.join(SITE, "packs.json")))
LIC = open(os.path.join(SITE, "LICENSE.txt")).read()
os.makedirs(ZIPS, exist_ok=True)

def readme(title, man):
    lines = [title, "=" * len(title), "", "Made by Hey AI People (heyaipeople.site).",
             "AI-assisted: models were generated with AI-assisted procedural scripts and cleaned in Blender.", "",
             "Formats: GLB (glTF 2.0), FBX, and one .blend file with every model.",
             "Scale: 1 unit = 1 meter. Pivot: bottom center. Materials: flat colors, no texture maps.", "",
             "Contents (triangles, size in meters W x D x H):"]
    lines += [f"- {i['name']}: {i['tris']} tris, {i['size_m'][0]} x {i['size_m'][1]} x {i['size_m'][2]}" for i in man["items"]]
    lines += ["", "License: see LICENSE.txt"]
    return "\n".join(lines) + "\n"

def pack(src, slug, title, dest_zip, imgdir):
    base = os.path.join(OUT, src); man = json.load(open(os.path.join(base, "manifest.json")))
    os.makedirs(imgdir, exist_ok=True)
    imgs = []
    for f in sorted(os.listdir(os.path.join(base, "previews"))):
        im = Image.open(os.path.join(base, "previews", f)).convert("RGB"); stem = f[:-4]
        if stem == "og":
            im.resize((1200, 630)).save(os.path.join(imgdir, "og.jpg"), quality=84, optimize=True); continue
        if stem == "pin":
            im.save(os.path.join(imgdir, "pin.webp"), quality=80); imgs.append("pin.webp"); continue
        im.thumbnail((1200, 900)); im.save(os.path.join(imgdir, stem + ".webp"), quality=80)
        t = im.copy(); t.thumbnail((320, 240)); t.save(os.path.join(imgdir, stem + "-t.webp"), quality=75)
        imgs.append(stem + ".webp")
    with zipfile.ZipFile(dest_zip, "w", zipfile.ZIP_DEFLATED) as z:
        root = slug + "/"
        z.writestr(root + "README.txt", readme(title, man)); z.writestr(root + "LICENSE.txt", LIC)
        z.write(os.path.join(base, src + ".blend"), root + slug + ".blend")
        for sub in ("GLB", "FBX"):
            for f in sorted(os.listdir(os.path.join(base, sub))): z.write(os.path.join(base, sub, f), root + sub + "/" + f)
        z.write(os.path.join(base, "previews", "01-overview.png"), root + "preview.png")
    man["images"] = imgs; man["zipBytes"] = os.path.getsize(dest_zip)
    json.dump(man, open(os.path.join(SITE, "data", slug + ".json"), "w"), indent=1)
    print(slug, len(imgs), "imgs", man["zipBytes"] // 1024, "KB")

os.makedirs(os.path.join(SITE, "data"), exist_ok=True)
for p in cfg["packs"]:
    pack(p["src"], p["slug"], p["title"], os.path.join(ZIPS, p["slug"] + ".zip"), os.path.join(SITE, "static", "img", p["slug"]))
f = cfg["free"]
os.makedirs(os.path.join(SITE, "static", "downloads"), exist_ok=True)
pack(f["src"], f["slug"], f["title"], os.path.join(SITE, "static", "downloads", "heyaipeople-free-low-poly-starter-pack.zip"), os.path.join(SITE, "static", "img", f["slug"]))
