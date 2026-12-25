# Bear Hoodie Brawl

A 3D fighting game that runs in the browser, built with Next.js, React and three.js. Pick a fighter, the kid in the bear hoodie or the grown-up in half-rim glasses, and take on three wind-up toy robots. Wins earn credits for new gear and outfits. It is slapstick only: stars, feathers and splashes.

## Run it on your computer

You need Node.js 20.9 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000.

## Put it on Vercel

1. In Vercel, choose **Add New**, then **Project**, and import this repository.
2. Vercel recognises Next.js by itself. Leave every setting as it is. There are no environment variables to fill in.
3. Press **Deploy**. After that, every push to `main` goes live on its own.

The site is a single static page. It needs no database and no server code, and it loads nothing from other websites.

## Fighters

|            | Kid                                                                     | Grown-up                                                                            |
| ---------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Gear       | Pillow, pool noodle, squeaky hammer, yo-yo, water balloons, bubble wand | Frying pan, baseball bat, sledgehammer, tape measure, paint cans, fire extinguisher |
| Outfits    | Seven, from bear hoodie to pillow king                                  | Seven, from white tee to ring champion                                              |
| Super move | Bear whirl                                                              | Whirlwind                                                                           |

Each fighter has his own gear and outfits. Both spend from the same credits.

## Controls

| Key                | Move                                      |
| ------------------ | ----------------------------------------- |
| A, D or arrow keys | Walk                                      |
| W                  | Jump                                      |
| S                  | Duck                                      |
| J (or Z)           | Punch, or use the toy or tool in his hand |
| K (or X)           | Kick                                      |
| S + K              | Leg sweep, beats a guard                  |
| W, then J or K     | Jump attacks                              |
| L (or C), held     | Block                                     |
| Space (or V)       | Super move, when the honey bar is full    |
| Q, or 1 to 4       | Swap toys or tools                        |
| P or Esc           | Pause                                     |
| M                  | Sound on or off                           |

Phones and tablets get on-screen buttons.

Credits, gear and outfits are saved in the browser, separately for each web address the game runs on.

## Where things are

| Folder                       | What it holds                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------- |
| `src/app`                    | The page, its title and icon, and the fonts                                      |
| `src/components/screens`     | The menus: start, fighter, shop, pause, results and controls                     |
| `src/components/hud`         | What you see during a fight: health, gear, keys, touch buttons and the big words |
| `src/components/foam`, `ui`  | The parts that all screens are built from: mat panels, letter tiles, buttons     |
| `src/styles`                 | Colours, type and spacing, in `tokens.css`                                       |
| `src/assets`                 | The two 3D fighters, the portraits and the shop pictures                         |
| `src/game/sim`               | The fight itself, without any drawing or sound                                   |
| `src/game/data`              | All the numbers: moves, gear, outfits, robots, difficulty levels, prices         |
| `src/game/fighter`, `robots` | How the fighters and the robots look and move                                    |
| `src/game/gear`, `outfits`   | How the toys, the tools and the clothes look                                     |
| `src/game/scene`, `effects`  | The playroom, light and camera, and the stars, splashes and shadows              |

`src/game/sim/match.ts` is the fight, sixty steps a second. With the same seed and the same keys it always goes the same way. `src/game/game.ts` is everything around it: it draws the match, plays its sounds, and tells the interface what to show through the small store in `src/game/ui-state.ts`. The React components read that store, and call the game when a button is pressed.

To change how something plays, start in `src/game/data`. A new price, a stronger kick or a slower robot is one number there. To change how the menus look, start in `src/styles/tokens.css`.

## Commands

| Command             | What it does                                |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Starts the game and reloads it as you edit  |
| `npm run build`     | Builds the finished site, as Vercel does    |
| `npm start`         | Serves the finished site from your computer |
| `npm run lint`      | Looks for mistakes                          |
| `npm run typecheck` | Checks the types                            |
| `npm run format`    | Tidies the code with Prettier               |

With `NEXT_PUBLIC_DEBUG=1` set, the running game is available as `game` in the browser's console. `game.fight(2)`, for example, goes straight to Big Clunk.

## Fonts and icons

Rubik and Rubik Mono One come with the project under the SIL Open Font License. Their licences are next to them in `src/app/fonts`. The icons are from [Phosphor](https://phosphoricons.com), under the MIT licence.
