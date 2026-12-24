"""Builds index.html, fighter.json and grownup.json, the files the game runs from, out of the files in this folder.

Run it from anywhere:  python3 src/build.py
"""
import base64
import json
from pathlib import Path

SRC = Path(__file__).resolve().parent
OUT = SRC.parent


def b64(name):
    return base64.b64encode((SRC / name).read_bytes()).decode()


def text(name):
    return (SRC / name).read_text(encoding="utf-8")


def model(name):
    """the page loads the 3D models as text, which every host serves without extra settings"""
    return json.dumps({"file": name, "base64": b64(name)})


def write(name, content):
    with open(OUT / name, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)


kid = model("fighter.glb")
grownup = model("grownup.glb")

# what goes where in page.html. The order matters: data.js holds the two BYTES marks
marks = {
    "/*DATA*/\n": text("data.js"),
    "/*TOYS*/\n": text("toys.js"),
    "/*WEAR*/\n": text("wear.js") + text("wear-grownup.js"),
    "/*SHOP*/\n": text("shop.js"),
    "KIDBYTES": str(len(kid)),
    "MANBYTES": str(len(grownup)),
    "FACESTRIP": "data:image/webp;base64," + b64("faces.webp"),
    "SHOPSTRIP": "data:image/webp;base64," + b64("shop.webp"),
}

page = text("page.html")
for mark, content in marks.items():
    if page.count(mark) != 1:
        raise SystemExit(f"{mark.strip()} should appear exactly once in the page, found {page.count(mark)}")
    page = page.replace(mark, content)

write("index.html", page)
write("fighter.json", kid)
write("grownup.json", grownup)
print(f"index.html {len(page):,} characters, fighter.json {len(kid):,}, grownup.json {len(grownup):,}")
