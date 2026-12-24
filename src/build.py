"""Builds index.html and fighter.json, the two files the game runs from, out of the files in this folder.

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


def write(name, content):
    with open(OUT / name, "w", encoding="utf-8", newline="\n") as f:
        f.write(content)


# the page loads the 3D model as text, which every host serves without extra settings
model = json.dumps({"file": "fighter.glb", "base64": b64("fighter.glb")})

# what goes where in page.html
marks = {
    "/*DATA*/\n": text("data.js"),
    "/*TOYS*/\n": text("toys.js"),
    "/*WEAR*/\n": text("wear.js"),
    "/*SHOP*/\n": text("shop.js"),
    "FACESTRIP": "data:image/webp;base64," + b64("faces.webp"),
    "FILEBYTES": str(len(model)),
    "SHOPSTRIP": "data:image/webp;base64," + b64("shop.webp"),
}

page = text("page.html")
for mark, content in marks.items():
    if page.count(mark) != 1:
        raise SystemExit(f"{mark.strip()} should appear exactly once in page.html, found {page.count(mark)}")
    page = page.replace(mark, content)

write("index.html", page)
write("fighter.json", model)
print(f"index.html {len(page):,} characters, fighter.json {len(model):,} characters")
