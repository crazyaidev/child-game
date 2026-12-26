# Eight Masters

A 3D fighting game that runs in the browser, built with Next.js, React and three.js. Pick a fighter, learn his techniques and challenge eight great names of Chinese martial arts, one after the other. Or meet a friend online.

The eight masters come from history, folk tales and the novel _Water Margin_. Their faces and movements were made for this game. They aren't portraits of anybody.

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

The page itself is static. A few small functions in `src/app/api` help two players find each other and play, and need no setting up. If you ever want more, see [Settings for online play](#settings-for-online-play).

## The eight masters

| Master               | Style                   | Specialty                                       | Techniques, and the super move                                                                    |
| -------------------- | ----------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Yan Qing 燕青        | Wrestling 相撲          | Throws that beat any guard                      | Under the arm, Leg reap, Hip throw, and Pigeon spin                                               |
| Fong Sai-yuk 方世玉  | Southern Shaolin 少林拳 | The highest leaps and flying kicks              | Rush, Flying kick, Somersault kick, and Seven flying kicks                                        |
| Wang Lang 王朗       | Praying Mantis 螳螂拳   | Hooks that pull a guard open                    | The mantis catches the cicada, Eight steps after the cicada, Turning wheel, and Seven stars       |
| Fang Qiniang 方七娘  | White Crane 白鶴拳      | Keeps everybody at a distance                   | The crane spreads its wings, The crane takes flight, Wing gust, and A thousand cranes             |
| Yim Wing-chun 嚴詠春 | Wing Chun 詠春拳        | The fastest hands of all                        | Chain punches, Thrust kick, Pulling hand, and Hundred fists                                       |
| Hung Hei-gun 洪熙官  | Hung Ga 洪拳            | The hardest blows, and one hit doesn’t stop him | Black tiger steals the heart, Hungry tiger catches the lamb, Tiger tail kick, and Tiger and crane |
| Wu Song 武松         | Drunken fist 醉拳       | Sways out of the way, then kicks twice          | Stagger and strike, Mandarin duck kicks, Tumble and kick up, and Tiger tamer                      |
| Zhang Sanfeng 張三豐 | Tai chi 太極拳          | Catches an attack and sends it back             | Part the wild horse's mane, Lotus kick, Grasp the sparrow's tail, and Cloud hands                 |

Each of them has the build he is known for. Height, reach, stride and weight come from the body you see, so a tall fighter really does reach further.

Everybody can be played, and so can two people from today:

- **The challenger**: 24, in half-rim glasses. A good boxer without a master. Against the wooden men he uses whatever he has at hand: frying pan, baseball bat, sledgehammer, tape measure, paint cans or fire extinguisher.
- **The boy**: he has just joined the children's class, and trains with what beginners train with: short stick, practice staff, kick shield, rope ball, throwing bags and practice fan, all of them padded. Whoever meets him picks up the same gear for a practice bout, without punches, kicks or throws.

## Ways to play

- **Challenge the eight**: a match against each master, first to win two rounds. Whoever loses to you gives you his seal. Zhang Sanfeng only fights those who carry the other seven.
- **Play a friend online**: against each other, or side by side against the wooden men.
- **Train**: a wooden man who only stands there.
- **Fight the wooden men**: three of them, each one tougher.

Wins earn credits for clothes and gear. Credits, seals and clothes are saved in the browser, separately for each web address the game runs on.

## Controls

They follow the usual layout of fighting games: hold back to guard, two punches and two kicks, throws, commands with the stick, and a bar that fills up for the super move.

| Keyboard           | Controller   | What it does                                 |
| ------------------ | ------------ | -------------------------------------------- |
| A, D or arrow keys | Stick        | Walk. Twice in a row is a dash               |
| W                  | Up           | Jump                                         |
| S                  | Down         | Duck                                         |
| Away from him      | Away         | Guard. Hold down as well against low hits    |
| U and I            | X and Y      | Light and heavy punch                        |
| J and K            | A and B      | Light and heavy kick                         |
| L                  | RB           | Technique. With ahead or down, the other two |
| O, or U + J        | LB, or X + A | Throw. Gets through any guard                |
| Space              | RT           | Super move, once the bar has turned gold     |
| Q, or its number   | LT           | Take out other gear                          |
| P or Esc           | Start        | Pause                                        |
| M                  |              | Sound on or off                              |

Every technique also has a command, such as down, down and ahead, ahead and punch. The game lists them for each fighter under **Controls**, when you choose a fighter, and in the pause menu. With the arrow keys, the attacks are on Z, X, C, V, F and G.

A light hit can go straight on into a heavy one, that into a technique, and that into the super move. Hits from the air have to be guarded standing, sweeps ducking.

Phones and tablets get a stick and buttons on the screen.

## Playing with a friend

1. One of you chooses **Play a friend online**, then **Open a room**, and sends the other one the link. Or read out the five letters of the code.
2. The other one opens the link, or enters the code under **Play a friend online**.
3. You both pick a fighter, and press **I'm ready**. Whoever opened the room decides what you play.

It works between computers, phones and tablets. To try it alone, open the game in two windows next to each other.

## Where things are

| Folder                       | What it holds                                                                                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/app`                    | The page, its title and icon, and the fonts                                                     |
| `src/components/screens`     | The menus: start, fighters, the eight masters, shop, pause, results and controls                |
| `src/components/hud`         | What you see during a fight: health, power, keys, touch buttons and the big words               |
| `src/components/moves`       | What a fighter is good at, and the lists of his techniques                                      |
| `src/components/cloth`, `ui` | The parts that all screens are built from: banners, scrolls, seals, buttons                     |
| `src/components/friend`      | The screens for playing with a friend                                                           |
| `src/styles`                 | Colours, type and spacing, in `tokens.css`                                                      |
| `src/assets`                 | The ten 3D fighters, the portraits and the shop pictures                                        |
| `src/game/sim`               | The fight itself, without any drawing or sound                                                  |
| `src/game/sim/rival.ts`      | How the computer plays a master                                                                 |
| `src/game/data`              | All the numbers: fighters, moves, gear, clothes, wooden men, difficulty, prices                 |
| `src/game/data/skills`       | Every attack of every fighter                                                                   |
| `src/game/fighter`, `robots` | How the fighters and the wooden men look and move                                               |
| `src/game/gear`, `outfits`   | How the gear and the clothes look                                                               |
| `src/game/scene`, `effects`  | The temple courtyard, the bamboo grove and the training hall, light and camera, sparks and dust |
| `src/game/online`            | Everything between two browsers: finding each other, and playing one match                      |
| `src/app/api`, `src/server`  | The rooms in which two players meet, and the way round for those without a direct line          |
| `tests`                      | Checks for the rules, online matches, rooms and messages                                        |

`src/game/sim/match.ts` is the fight, sixty steps a second. With the same seed and the same keys it always goes the same way. `src/game/game.ts` is everything around it: it draws the match, plays its sounds, and tells the interface what to show through the small store in `src/game/ui-state.ts`. The React components read that store, and call the game when a button is pressed.

To change how something plays, start in `src/game/data`. A new price, a stronger kick or a slower wooden man is one number there. To change how the menus look, start in `src/styles/tokens.css`.

## How online play works

The two browsers talk directly to each other over WebRTC. The server only passes on the first hello, and sees nothing of the match.

Some networks don't allow a direct line: offices, schools, VPNs and a few mobile networks. Then both browsers open a WebSocket to `/api/relay`, and your own site passes the match on. That happens by itself after a few seconds, also when a direct line breaks in the middle of a match. It needs no setting up on Vercel. On another host, it needs one that lets functions answer WebSockets.

Both browsers work out the whole fight themselves, and only send each other the keys that are pressed. Until your friend's keys arrive, your browser takes him to hold the same ones as before. When that turns out wrong, it goes back to that step and plays the fight again from there, before the next picture (this is called rollback). So your own fighter answers at once, even when your friend is far away. The code for this is in `src/game/online/rollback.ts`.

This only works if both browsers get exactly the same result for every step. So the code in `src/game/sim` has a few rules:

- No `Math.random`, no clock, and nothing from the screen. Chance comes from the match's own `random`.
- No `Math.sin`, `Math.pow`, `**` or other functions that browsers may round differently. Use `sway` and `ease` from `src/game/math.ts`.
- Anything that changes during a fight belongs in a field of the match, a player, the wooden man or the shots, so that it is saved and loaded with them.

`npm test` plays online matches over simulated good and bad connections, and fails when the two sides differ. If you change how the fight works, raise `VERSION` in `src/game/sim/rules.ts`. Players with an old version still open are then asked to reload.

### Settings for online play

None of these are needed to get started. Add them in Vercel under **Settings**, then **Environment Variables**, and deploy again.

| Variables                                                 | What they are for                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_TURN_KEY_ID`, `CLOUDFLARE_TURN_KEY_API_TOKEN` | A faster way round for players whose networks don't allow a direct line. Without it, the match goes through your own site. Create a TURN key in the Cloudflare dashboard under Realtime. [Cloudflare's documentation](https://developers.cloudflare.com/realtime/turn/) has the details and prices. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`                    | A Redis database to keep the open rooms in. Vercel fills them in when you add Upstash Redis from its marketplace. Without it, rooms are kept in Vercel's Runtime Cache, which is enough as long as your functions run in one region.                                                                |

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

With `NEXT_PUBLIC_DEBUG=1` set, the running game is available as `game` in the browser's console. `game.challenge("wusong")`, for example, goes straight to Wu Song.

## Fonts and icons

Archivo and Yuji Boku come with the project under the SIL Open Font License. Their licences are next to them in `src/app/fonts`. Yuji Boku only holds the characters that the game uses. The icons are from [Phosphor](https://phosphoricons.com), under the MIT licence.
