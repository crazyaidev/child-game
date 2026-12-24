# Bear Hoodie Brawl

A 3D fighting game that runs in the browser. A boy in a bear hoodie takes on three wind-up toy robots with punches, kicks and playroom toys. Wins earn credits for new toys and outfits. It is slapstick only: stars, feathers and splashes.

## Play it on your computer

The game has to come from a small web server, because browsers won't load the model file when you open `index.html` by double-clicking it.

```
python3 -m http.server 8000
```

Then open http://localhost:8000. You need an internet connection, since three.js and the fonts load from the web.

## Controls

| Key | Move |
|---|---|
| A, D or arrow keys | Walk |
| W | Jump |
| S | Duck |
| J (or Z) | Punch, or use the toy in his hand |
| K (or X) | Kick |
| S + K | Leg sweep, beats a guard |
| W, then J or K | Jump attacks |
| L (or C), held | Block |
| Space (or V) | Bear whirl, when the honey bar is full |
| Q, or 1 to 4 | Swap toys |
| P or Esc | Pause |
| M | Sound on or off |

Phones and tablets get on-screen buttons.

Credits, toys and outfits are saved in the browser.

## Files

| File | What it holds |
|---|---|
| `index.html`, `fighter.json` | The finished game. Both are built, so change the files in `src` instead |
| `src/page.html` | Page, menus, fight rules, robots, room, sound and controls |
| `src/data.js` | Toys, their moves and the four difficulty levels |
| `src/toys.js` | How the toys look and move |
| `src/wear.js` | Outfits |
| `src/shop.js` | Credits, shop and saving |
| `src/fighter.glb` | The boy, with his skeleton, faces and animations |
| `src/faces.webp`, `src/shop.webp` | Portraits and shop pictures |

After changing anything in `src`, rebuild with Python 3:

```
python3 src/build.py
```
