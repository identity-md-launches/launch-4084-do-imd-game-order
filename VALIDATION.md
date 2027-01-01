# Validation of Dragon Egg

2027-01-01, the final build in `dist/`. This is the worker's own report.

## Scope and assumptions

One page, all its states: waiting, running (egg with nobody, with you, with another player), resting, over (you won, another player won, you were alone), next round,
practice and arcade. The arcade itself was not available: its side was played by a stand-in for `window.GameSwap` that sends states as README.md describes them.
`scenes.js` and the other kinds of game were removed. `engine.js` and `arcade.js` are unchanged.

There is no lockfile: the assignment does not allow a `package.json` or a lockfile to be added, and the site has no packages.

## Commands and results

| Command | Result |
|---|---|
| `node build.mjs` | passed, 13 entries. It also checks the settings, relative paths, missing files and outside addresses |
| `tsc -p .` (TypeScript 5, strict, the five files written for this game) | 0 errors |
| `node tests/play.mjs rounds` | passed: four practice rounds played to the end by touch, keys and mouse, 1 won and 3 lost (3 won and 1 lost in the run before), then the next round |
| `node tests/play.mjs arcade` | passed: words of each state, moves sent, resting buttons, Swap, mute, sounds of other players, tab order, focus ring, reduced motion |
| `node tests/play.mjs layout` | passed at 320x568, 360x640, 390x844, 600x700, 740x360, 844x390, 768x1024, 1280x800, 1440x900, 2560x1440 |
| `taste.mjs` (taste@1) on `dist/` | 16 of 16 |

The play test runs Chromium headless against `dist/` under `/preview/`. It saw no script errors, no missing files and no request to another host. No sound machine exists
before the first click or key. The game was also opened inside an iframe that fills its window: one move worked, without errors.

## Better Interface review

| Domain | Status | Evidence |
|---|---|---|
| Accessibility | Checked | native buttons, names, tab order, ring, 44px targets, live region, reduced motion, in the browser |
| Layout | Checked | ten window sizes in six states: no overflow, no overlap, the nest does not move. Screenshots looked at |
| Writing | Checked | verbs on buttons, one word for one thing (steal, egg, friend), no promise about swaps |
| Typography | Checked | six sizes, two families, three weights, wrapping looked at from 360px |
| Colors | Checked | text measured against the canvas pixels behind it, 98th percentile: lowest 6.4:1 |
| UI | Checked | ready, hover, down, resting and focus states; only named properties move |

Dialogs, forms, themes, translation and right-to-left: not applicable, the game has none.

### Findings, all fixed and checked again

| Severity | Where now | Was | Fix |
|---|---|---|---|
| High | `style.css:60` | Swap was below the window on a phone on its side | its own place above the right move |
| High | `style.css:28` | longer words pushed the nest down | the status has a fixed least height, and the lines are shorter |
| Medium | `world.js:276` | contrast 3.7:1 to 4.5:1 when the egg glowed most | the veil behind the words grows with the light |
| Medium | `world.js:88` | of several moves at the same moment, only the last was seen | each thief finishes its flight |
| Medium | `world.js:288` | confetti flew over the words | it fades above the stage |
| Medium | `world.js:199` | the light still moved with reduced motion | it changes at once |
| Medium | `style.css:12` | a long winner's name ran into the player count at 320px | the headline gets smaller there |
| Low | `style.css:10` | hover colours had no token | two role tokens |

## Limits

- **Safari (WebKit): not tested.** Playwright's WebKit could not start here because system libraries are missing. Firefox was not tested either.
- Real phones, screen readers, 200% browser zoom and forced colours: not tested. Touch was emulated.
- Sounds were counted, not listened to.
- Frame time was measured without a graphics card: median 16.7 ms at 1280x800.
- At 320x568 and larger everything fits. A window lower than 320px on its side, or lower than about 550px upright, scrolls.
- The arcade names this player `You`, as the working page expected. Another name would show this player as an ordinary dragon.

Result: complete for the stated scope, with the limits above.
