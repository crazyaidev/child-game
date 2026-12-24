# Bear Hoodie Brawl

A 3D fighting game that runs in the browser. Pick a fighter, the kid in the bear hoodie or the grown-up in half-rim glasses, and take on three wind-up toy robots. Wins earn credits for new gear and outfits. It is slapstick only: stars, feathers and splashes.

## Play it on your computer

The game has to come from a small web server, because browsers won't load the model files when you open `index.html` by double-clicking it.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. You need an internet connection, since three.js and the fonts load from the web.

## Fighters

| | Kid | Grown-up |
|---|---|---|
| Gear | Pillow, pool noodle, squeaky hammer, yo-yo, water balloons, bubble wand | Frying pan, baseball bat, sledgehammer, tape measure, paint cans, fire extinguisher |
| Outfits | Seven, from bear hoodie to pillow king | Seven, from white tee to ring champion |
| Super move | Bear whirl | Whirlwind |

Each fighter has his own gear and outfits. Both spend from the same credits.

## Controls

| Key | Move |
|---|---|
| A, D or arrow keys | Walk |
| W | Jump |
| S | Duck |
| J (or Z) | Punch, or use the toy or tool in his hand |
| K (or X) | Kick |
| S + K | Leg sweep, beats a guard |
| W, then J or K | Jump attacks |
| L (or C), held | Block |
| Space (or V) | Super move, when the honey bar is full |
| Q, or 1 to 4 | Swap toys or tools |
| P or Esc | Pause |
| M | Sound on or off |

Phones and tablets get on-screen buttons.

Credits, gear and outfits are saved in the browser.

## Files

| File | What it holds |
|---|---|
| `index.html`, `fighter.json`, `grownup.json` | The finished game. All three are built, so change the files in `src` instead |
| `src/page.html` | Page, menus, fight rules, robots, room, sound and controls |
| `src/data.js` | The two fighters, their gear and moves, and the four difficulty levels |
| `src/toys.js` | How the toys and tools look and move |
| `src/wear.js` | The outfit list, the kid's outfits and the cloth for capes |
| `src/wear-grownup.js` | The grown-up's outfits |
| `src/shop.js` | Credits, shop and saving |
| `src/fighter.glb`, `src/grownup.glb` | The two fighters, each with his skeleton, faces and animations |
| `src/faces.webp`, `src/shop.webp` | Portraits and shop pictures |

After changing anything in `src`, rebuild with Python 3:

```
python3 src/build.py
```
