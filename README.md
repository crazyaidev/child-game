# Bear Hoodie Brawl

A 3D fighting game that runs in the browser, built with Next.js, React and three.js. Pick a fighter, the kid in the bear hoodie or the grown-up in half-rim glasses, and take on three wind-up toy robots, alone or online with a friend. Wins earn credits for new gear and outfits. It is slapstick only: stars, feathers and splashes.

## Run it on your computer

You need Node.js 22.12 or newer.

```
npm install
npm run dev
```

Then open http://localhost:3000.

## Put it on Vercel

1. In Vercel, choose **Add New**, then **Project**, and import this repository.
2. Vercel recognises Next.js by itself. Leave every setting as it is. There are no environment variables to fill in.
3. Press **Deploy**. After that, every push to `main` goes live on its own.

The page itself is static. A few small functions in `src/app/api/rooms` help two players find each other, and need no setting up. If you ever want more, see [Settings for online play](#settings-for-online-play).

## Playing with a friend

1. One of you chooses **Play with a friend**, then **Open a room**, and sends the other one the link. Or read out the five letters of the code.
2. The other one opens the link, or enters the code under **Play with a friend**.
3. You both pick a fighter and an outfit, and press **I'm ready**. Whoever opened the room decides what you play:
   - **Each other**: a toy fight, first to win two rounds. Both have the same five soft toys, whatever is in their bags. There are no punches, kicks or tools between friends.
   - **The robots**: side by side against all three, with your own gear. Whoever runs out of puff is back after seven seconds, as long as the other one stays on his feet.

It works between computers, phones and tablets. To try it alone, open the game in two windows next to each other.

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
| Q, or its number   | Swap toys or tools                        |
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
| `src/components/friend`      | The screens for playing with a friend                                            |
| `src/game/online`            | Everything between two browsers: finding each other, and playing one match       |
| `src/app/api`, `src/server`  | The rooms in which two players meet                                              |
| `tests`                      | Checks for the rules, online matches, rooms and messages                         |

`src/game/sim/match.ts` is the fight, sixty steps a second. With the same seed and the same keys it always goes the same way. `src/game/game.ts` is everything around it: it draws the match, plays its sounds, and tells the interface what to show through the small store in `src/game/ui-state.ts`. The React components read that store, and call the game when a button is pressed.

To change how something plays, start in `src/game/data`. A new price, a stronger kick or a slower robot is one number there. To change how the menus look, start in `src/styles/tokens.css`.

## How online play works

The two browsers talk directly to each other over WebRTC. The server only passes on the first hello, and sees nothing of the match.

Both browsers work out the whole fight themselves, and only send each other the keys that are pressed. Until your friend's keys arrive, your browser takes him to hold the same ones as before. When that turns out wrong, it goes back to that step and plays the fight again from there, before the next picture (this is called rollback). So your own fighter answers at once, even when your friend is far away. The code for this is in `src/game/online/rollback.ts`.

This only works if both browsers get exactly the same result for every step. So the code in `src/game/sim` has a few rules:

- No `Math.random`, no clock, and nothing from the screen. Chance comes from the match's own `random`.
- No `Math.sin`, `Math.pow`, `**` or other functions that browsers may round differently. Use `sway` and `ease` from `src/game/math.ts`.
- Anything that changes during a fight belongs in a field of the match, a player, the robot or the shots, so that it is saved and loaded with them.

`npm test` plays online matches over simulated good and bad connections, and fails when the two sides differ. If you change how the fight works, raise `VERSION` in `src/game/sim/rules.ts`. Players with an old version still open are then asked to reload.

### Settings for online play

None of these are needed to get started. Add them in Vercel under **Settings**, then **Environment Variables**, and deploy again.

| Variables                                                 | What they are for                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_KEY_API_TOKEN` | A relay for players whose networks don't allow a direct connection, as in some offices, schools and mobile networks. Without it they read "Your two networks don't let you connect". Create a TURN key in the Cloudflare dashboard under Realtime. [Cloudflare's documentation](https://developers.cloudflare.com/realtime/turn/) has the details and prices. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`                    | A Redis database to keep the open rooms in. Vercel fills them in when you add Upstash Redis from its marketplace. Without it, rooms are kept in Vercel's Runtime Cache, which is enough as long as your functions run in one region.                                                                                                                          |

In a direct connection, each player's browser learns the internet address of the other one. Play with people you know.

## Commands

| Command             | What it does                                |
| ------------------- | ------------------------------------------- |
| `npm run dev`       | Starts the game and reloads it as you edit  |
| `npm run build`     | Builds the finished site, as Vercel does    |
| `npm start`         | Serves the finished site from your computer |
| `npm test`          | Runs the checks in `tests`                  |
| `npm run lint`      | Looks for mistakes                          |
| `npm run typecheck` | Checks the types                            |
| `npm run format`    | Tidies the code with Prettier               |

With `NEXT_PUBLIC_DEBUG=1` set, the running game is available as `game` in the browser's console. `game.fight(2)`, for example, goes straight to Big Clunk.

## Fonts and icons

Rubik and Rubik Mono One come with the project under the SIL Open Font License. Their licences are next to them in `src/app/fonts`. The icons are from [Phosphor](https://phosphoricons.com), under the MIT licence.
