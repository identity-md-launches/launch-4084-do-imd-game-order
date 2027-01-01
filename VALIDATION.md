# Validation of Dragon Egg

2027-01-01, the final build in `dist/`. This is the worker's own report.

## Scope and assumptions

One page, all its states: loading, waiting, running (egg with nobody, with you, with another player), resting, over (you won, another player won, one player alone as seen by that player and by others), next round,
practice and arcade. The arcade itself was not available: its side was played by a stand-in for `window.GameSwap` that sends states as README.md describes them.
`scenes.js` and the other kinds of game were removed. `engine.js` and `arcade.js` are unchanged.

There is no lockfile: the assignment does not allow a `package.json` or a lockfile to be added, and the site has no packages.

## Commands and results

| Command | Result |
|---|---|
| `node build.mjs` | passed, 13 entries. It also checks the settings, relative paths, missing files and outside addresses |
| `tsc -p .` (TypeScript 5, strict, the five files written for this game) | 0 errors |
| `node tests/play.mjs rounds` | passed: four practice rounds played to the end by touch, keys and mouse, 3 won and 1 lost, then the next round |
| `node tests/play.mjs arcade` | passed: words of each state, moves sent, resting buttons, Swap, mute, sounds of other players, tab order, focus ring, reduced motion, settings in the address, the page before the first state, silence before the first click, repeated equal moves, name tags of moves at the same moment in four window sizes, forced colours |
| `node tests/play.mjs layout` | passed at 320x568, 568x320, 360x640, 580x360, 599x360, 640x360, 390x844, 600x700, 740x360, 844x390, 768x1024, 1280x800, 1440x900, 2560x1440 |
| `taste.mjs` (taste@1) on `dist/` | 16 of 16 |

The play test runs Chromium headless against `dist/` under `/preview/`. It saw no script errors, no missing files and no request to another host. No sound machine exists
before the first click or tap. In the round before this revision the game was also opened inside an iframe that fills its window: one move worked, without errors. That was not repeated.
It ran with Playwright 1.64.1. The probe's 390 wide picture was looked at: the product, the clock and both moves are on the first screen.

## Better Interface review

| Domain | Status | Evidence |
|---|---|---|
| Accessibility | Checked | native buttons, names, tab order, ring, 44px targets, live region, reduced motion, emulated forced colours, in the browser |
| Layout | Checked | fourteen window sizes in six states: no overflow, no overlap, the nest does not move. Screenshots looked at |
| Writing | Checked | verbs on buttons, one word for one thing (steal, egg, friend), no promise about swaps |
| Typography | Checked | six sizes, two families, three weights, wrapping looked at from 360px |
| Colors | Checked | text measured against the canvas pixels behind it, 98th percentile: normally 6 to 8:1. The lowest in all runs was 4.45:1, the large headline at 1280x800 while the egg hatched (large text needs 3:1) |
| UI | Checked | ready, hover, down, resting and focus states; only named properties move |

Dialogs, forms, themes, translation and right-to-left: not applicable, the game has none.

### Findings, all fixed and checked again

| Severity | Where now | Was | Fix |
|---|---|---|---|
| High | `style.css:61` | Swap was below the window on a phone on its side | its own place above the right move |
| High | `style.css:28` | longer words pushed the nest down | the status has a fixed least height, and the lines are shorter |
| Medium | `world.js:279` | contrast 3.7:1 to 4.5:1 when the egg glowed most | the veil behind the words grows with the light |
| Medium | `world.js:88` | of several moves at the same moment, only the last was seen | each thief finishes its flight |
| Medium | `world.js:291` | confetti flew over the words | it fades above the stage |
| Medium | `world.js:201` | the light still moved with reduced motion | it changes at once |
| Medium | `style.css:12` | a long winner's name ran into the player count at 320px | the headline gets smaller there |
| Low | `style.css:10` | hover colours had no token | two role tokens |

### Findings of the second review

An independent reviewer reported ten defects. Each one was first reproduced with a new test in `tests/play.mjs` that failed on the old build, and passes now.

| Severity | Where now | Was | Fix |
|---|---|---|---|
| High | `style.css:61`, `style.css:71` | both moves below a 580x360 window | the layout for a phone on its side starts at 560px, with smaller words up to 800px. 568x320 and a long winner's name at 640x360 fit too |
| High | `index.html:25` | `?kind=` and `?size=` changed the rules | both are taken out of the address before `arcade.js` reads it |
| High | `words.js:34` | a lone player was "the winner" for others | "It hatched! A win needs two players." for everybody |
| High | `words.js:16` | the ninth equal move of a player had no dragon and no sound | a clock that starts or goes up counts as a new move by the holder |
| High | `world.js:299` | names of moves at the same moment covered each other | each name has its own place |
| High | `game.js:29` | the seconds went away after a round | "0 seconds left" stays above the headline |
| High | `game.js:47` | an arrow key started the sound | only a real click or tap does |
| Medium | `index.html:42` | the loading page asked for a move | it says that it waits, with the empty nest |
| Medium | `words.js:30` | practice had no label | "Practice · 5 players" |
| Medium | `style.css:77` | the speaker could not be seen in forced colours | button colours and a border. A resting move is `GrayText` |
| Medium | `world.js:291` | found on the way: confetti behind the words on a phone on its side | it fades beside the stage |

## Limits

- When all eight moves in the feed are equal and the clock does not go up either (near the 60 second end of a round), nothing in the state shows another move by the same player. Only an id for each move from the arcade would.
- A keyboard player who never clicks hears nothing. Enter or Space on any button counts as a click.

- **Safari (WebKit): not tested.** Playwright's WebKit could not start here because system libraries are missing. Firefox was not tested either. The first-click rule for sound was therefore only checked in Chromium.
- Real phones, screen readers, and 200% browser zoom: not tested. Touch and forced colours were emulated.
- Sounds were counted, not listened to.
- Frame time was measured without a graphics card on a busy machine: median 50.0 ms at 1280x800 in the final run. Runs went from 33 to 217 ms, and the old build also had 217 ms. An earlier,
  quieter run had 16.7 ms.
- At 320x568, at 568x320 and larger everything fits. A window lower than 320px on its side, or lower than about 550px upright, scrolls.
- The arcade names this player `You`, as the working page expected. Another name would show this player as an ordinary dragon.

Result: complete for the stated scope, with the limits above.
