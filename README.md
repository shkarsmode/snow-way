# Snow Way

A tiny pixel platformer that lies to you.

![Seven worlds of Snow Way](public/og.png)

Carry the snowball to the snowman. The floor gives way, spikes come out of nowhere, the snowman
runs off, gravity changes its mind and the level-clear screen is not always telling the truth.
Thirty-five levels across seven worlds, each one meaner than the last.

**Play:** https://snow-way.vercel.app

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Move | Arrows or A D | D-pad or left stick |
| Jump (hold for higher) | Space, W, Up, Z | A |
| Throw the snowball (some levels) | X or K | X or RB |
| Back to the last lantern | R | Y or Select |
| Pause | Esc or P | Start |
| Fullscreen / music | F / M | |

On a phone the pad is drawn on the screen.

## What is in it

- 35 levels in 7 worlds: a snowfield, an ice cave, a windy peak, a broken factory lift, dark
  crystal depths, a blizzard and the summit above the clouds.
- Things that press on you: avalanches, a giant snowball, an echo that repeats every move you
  make. Things to think about: bells, levers, portals, blocks that swap when you jump, a twin on
  the other side of the mirror.
- Long levels have lanterns. A lit one remembers everything: where you were, what you had moved.
- Every death leaves a mark. After a clear, every try you made is replayed at once.
- A golden snowflake hidden in every level, par times, no-death runs and 36 achievements, all
  saved in your browser.
- Pixel art drawn in code at 320 x 180, sound and music made from oscillators: no assets to load.

## Development

```sh
npm install
npm run dev        # http://127.0.0.1:5317
npm run build      # type check and production build into dist/
```

Every level is checked to be beatable by a search over the real physics, from its start and from
every lantern in it, and then the whole game is played through its real screens with key presses:

```sh
npm run verify                              # all levels, or pass level numbers; --quick is faster
npm run flow                                # the game from the first level to the last scene
node scripts/run.mjs scripts/map.ts 19      # draws a whole level and the way found through it
node scripts/run.mjs scripts/screens.ts     # every screen as a picture, without a browser
```

## In a page of your own

The game fits into any element, and leaves the page as it was:

```ts
import { mount } from './snow-way.engine.js';

const game = mount(document.querySelector('#game'), { onExit: () => game.dispose() });
```

`npm run embed -- <folder>` builds that module with its types, together with the billboard: a wide
picture in which the hero walks into one trap after another by himself.
