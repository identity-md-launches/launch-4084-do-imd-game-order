# Design of Dragon Egg

## Overview

A quick round for many players of all ages. The one visual idea: it is night on a mountain, and **the egg is the only light**. As the clock runs down the light
grows, so the picture tells how close the end is before anyone reads the number. Storybook drawing with soft shapes and coloured outlines. The page has one job, so
it is one screen: words at the top, the nest in the middle, two big buttons at the bottom.

The page (`index.html`, `style.css`) holds all text and controls. The canvas (`world.js`, `art.js`) fills the window behind it and holds only the picture and the name tags.

## Colors

Tokens are in `:root` of `style.css`, in hex. Rules use the `--color-*` roles, never the primitives.

| Role | Value | Use |
|---|---|---|
| `--color-bg` | `#0d2730` | the page behind the canvas |
| `--color-text` | `#fff6e0` | title, who has the egg, what to do |
| `--color-text-soft` | `#d5e5e1` | players, unit, the line next to Swap |
| `--color-time` | `#ffd58a` | the seconds only |
| `--color-action`, `-hover`, `-edge` | `#ff8f63`, `#ffa27c`, `#a83f22` | the two moves. Coral always means you: also your dragon, your name tag and "You won!" |
| `--color-on-action` | `#35110a` | text on coral |
| `--color-rest`, `--color-on-rest` | `#35565d`, `#dbe7e4` | a move that rests |
| `--color-control`, `-hover` | `#17404a`, `#20525d` | Swap, and the speaker under a pointer |
| `--color-focus` | `#fff6e0` | the focus ring |

The picture has its own colours in `art.js`: `YOU` (coral, never given to somebody else), eight `LOOKS` for other players and four `EGGS`. `World.light()` multiplies
the whole picture with a night blue (`#5d7f95`) that fades to white at the egg, then adds an ember glow and a dark veil behind the words. Measured against the real pixels
behind it, text on the picture had at least 4.4:1 in every run, and about 6 to 8:1 in most (`tests/play.mjs layout`). The lowest is always the large headline, at the
moment when the egg hatches. The test asks for 4.5:1, and 3:1 for the two large sizes. With forced colours the moves, Swap and the speaker get `ButtonFace`, `ButtonText` and a 2px border, and a resting move gets `GrayText`.

## Typography

Two local families: **Caprasimo** 400 (`fonts/caprasimo.woff2`, fallback Georgia) for the title, the seconds and the headline, and **Nunito** variable
(`fonts/nunito.woff2`, fallback Trebuchet MS) at 700 and 800 for the rest.

| Token | Size | Use |
|---|---|---|
| `--type-time` | 72px, line 0.95 (56px on a small phone on its side) | the seconds |
| `--type-big` | 36 to 44px, line 1.05 (32px on a small phone on its side, 26px up to 340px high) | the headline after a round |
| `--type-title` | 26px, line 1.1 | the name of the game |
| `--type-lead` | 20px, weight 800 | who has the egg, the two moves |
| `--type-body` | 16px, line 1.4 | what to do now |
| `--type-note` | 14px | players, unit, the "0 seconds left" after a round, Swap and its line. Name tags on the canvas are also 14px |

Changing numbers use `tabular-nums`. Headline and lines use `text-wrap: balance`, and long names may break anywhere. Letter spacing is -0.02em at display sizes and normal elsewhere.

## Layout

`#game` is a grid of five rows: `top`, `status`, `stage`, `moves`, `shop`. `stage` is empty and takes the free height (at least 170px). `World.size()` reads its
box and puts the nest there, so the picture never needs its own breakpoints. Spacing tokens are 8, 12 and 16px. The edge is 16px or the safe area of the phone.

- `.status` keeps a height of 10.25rem, so the nest does not move when the words change.
- Up to 400px wide the two moves get tighter inside, and their words wrap to two lines.
- Windows up to 540px high and at least 560px wide (a phone on its side): words at the left, one move in each lower corner, Swap above the right one, the nest between them in
  a column of at least 160px. Up to 800px wide the seconds, the headline and the moves (64px high) are smaller. Up to 340px high the headline and the holder line are smaller again.
- The moves are never wider than 760px together.
- In a wide stage the perches stand in two steps beside the nest (six when there is room). In a narrow one they stand in two rows at the edges.

Checked from 320x568 and 568x320 to 2560x1440. A window lower than 320px on its side, or lower than about 550px upright, scrolls.

## Elevation & Depth

Only the two moves have height: a hard 6px edge in `--color-action-edge`. Pressed or resting they sit 4px lower with a 2px edge. Nothing else on the page has a shadow or a
border. Depth in the picture comes from haze between the layers and from the egg's light.

## Shapes

`--radius-move` 22px for the moves, `--radius-small` 14px for Swap and the speaker, full rounds for name tags.

## Components

- **Move** (`.move`, `#left`, `#right`): icon and words, at least 76px high (68px on a phone on its side, 64px on a small one). States: ready, hover (pointer only), down (`.down`, also for keys), resting. Resting is
  `aria-disabled="true"`, not `disabled`, so the keyboard focus stays. `press()` in `game.js` blocks the move.
- **Small button** (`#swap`): 44px high, quiet. Lives in `#shop` next to its one line, and both are hidden outside the arcade.
- **Icon button** (`.icon`, `#sound`): 44px square, one inline SVG, `aria-pressed` switches the waves and the cross.
  The first real click or tap anywhere starts the sound machine (`game.js`), arrow keys do not.
- **Status** (`.status`): seconds and unit, which shrink to one small line (`#clock.done`) above the headline `#big` after a round, then who has the egg, then what to do. `words.js` writes every line.
  Before the first state the HTML says "Waiting for the round" with dashes for the numbers, and the picture shows the empty nest. `#say` tells screen
  readers who has the egg and who won, and does not read the seconds.
- **Dragon** (`dragon()` in `art.js`): one drawing. The pose has `turn`, `wing`, `flap`, `arms`, `mood`, `tilt`, `squash`, and `baby` for the friend.
- **Name tag** (`World.tags()`): coral with dark text for you, dark with cream text for others. 24px high. The newest thief keeps the usual place,
  and a name that would cover another moves in steps of 28px, or sideways when the edge is full, inside the stage.

Every button has the same ring: 3px `--color-focus`, 3px away. With `prefers-reduced-motion` the picture stands still: dragons change places without flying, and there is no confetti.

## Do's and Don'ts

- Do keep coral for this player and the two moves. Another player or a new control gets another colour.
- Do put new changing text in `words.js`, short enough for one line at 360px, so the status keeps its height.
- Do draw new things in `world.js` before `light()`, so the egg lights them. Only name tags and sparks come after it.
- Don't add a second light, a card or a panel over the picture.
- Don't show token amounts, and don't say that a swap wins, earns or pays.
- One more screen: start from `#game`, reuse `.top` and `.status`, put the picture's free part in `#stage`, and use one `.move` for the main action.
