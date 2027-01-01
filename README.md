# Dragon Egg

Little dragons steal a warm egg from each other. Who holds it when it hatches gets a friend.

It is a browser game for the arcade Do It For IMD, made for many players in one round. Every move, left or right, steals the egg and starts the clock again. The one
who has the egg when the time runs out wins. The egg is the only light in the picture: it glows and cracks more with every second.

## Play

- Two buttons, **Steal from the left** and **Steal from the right**, or the left and right arrow keys. Your dragon flies in from that side.
- After a move the wings rest for two seconds. The buttons are flat and grey until then.
- You are always the coral dragon. Another move while you have the egg starts the clock again.
- The speaker button turns the sound off. There is no sound before the first click or tap. Arrow keys play from the start, but they are
  silent until then.

Without the arcade around it the game runs a practice round with four computer players. The player count then says "Practice". `kind` and `size` in the address do nothing:
`index.html` takes them out before `arcade.js` reads them, because this page is only this one game.

## Preview, build and check

Nothing has to be installed: the site has no packages, so there is no `package.json` and no lockfile. Node 20 or newer builds it.

```sh
python3 -m http.server          # preview the source, then open http://localhost:8000
node build.mjs                  # check the source and write the finished site to dist/
python3 -m http.server -d dist  # preview the finished site
```

`dist/` is the whole website. Every path in it is relative, so it works in any folder of any static host.

The checks need two tools. Install them outside this repository:

```sh
npm install --prefix ~/egg-tools typescript@5 playwright@1
~/egg-tools/node_modules/.bin/playwright install chromium
~/egg-tools/node_modules/.bin/tsc -p .
PLAYWRIGHT=~/egg-tools/node_modules/playwright/index.mjs node tests/play.mjs
```

`tests/play.mjs` plays `dist/` in Chromium. Add `rounds`, `arcade` or `layout` to run one part. Results on 2027-01-01 with the final build: `tsc` 0 errors,
the play test all passed (14 window sizes from 320x568 to 2560x1440), the design probe taste@1 16 of 16. Safari (WebKit), real phones and screen readers were not tested. `VALIDATION.md` has the details.

## Files

| File | What it is |
|---|---|
| `index.html` | the page and the settings (`kind: "last"`, `size: 0`) |
| `style.css` | tokens and layout, explained in `DESIGN.md` |
| `game.js` | takes the state, and gives it to the words, the sounds and the world. Sends the moves |
| `words.js` | every line of text that changes, and which moves in the feed are new |
| `world.js` | the night, the nest, who sits and flies where, and the light |
| `art.js` | the drawings: the dragon with its poses, the egg, the shells |
| `sound.js` | all sounds, made in code |
| `arcade.js`, `engine.js` | the arcade's own files: the connection, and the rules. Keep them as they are |
| `cover.webp` | 1280x800, the game in play |
| `fonts/` | Caprasimo and Nunito, both under the SIL Open Font License (see the two `OFL.txt` files) |
| `build.mjs`, `tsconfig.json`, `types.d.ts`, `tests/` | build and checks |

## The state

`arcade.js` gives it through `subscribe(fn)`, about four times a second and after every move. `move("left")` and `move("right")` send a move, and `swap()` opens the
arcade's swap window. The page never counts moves, time or winners itself.

| Field | Meaning, and where the game shows it |
|---|---|
| `phase` | `waiting` (the first move starts the round), `running`, or `over` for six seconds |
| `round`, `players` | the number of the round (it picks the egg's pattern), and how many people moved in it |
| `ready` | this player may move now. There are two seconds between two moves |
| `seconds` | until the egg hatches, or null. While the round waits, the page shows the full clock from `engine.js`, and after a round a small "0 seconds left" |
| `holder` | the name of the one who has the egg, `You` for this player |
| `won` | after a round: `last` |
| `youWon`, `yourMoves` | this player's part in the round. A player who was alone does not win |
| `feed` | the last eight moves, newest first: `who`, `side`, and `real` when it was a swap with own coins. Each new one is a dragon that flies in. When all eight are equal, a clock that starts or goes up shows that there was one more |
| `arcade` | false in practice. Then the Swap button is hidden, and the player count says "Practice" |
| `left`, `right`, `aim`, `moves`, `yourSide`, `score`, `pot` | the arcade sends them too. This game does not use them |

MIT, see `LICENSE`. The fonts have their own license.
