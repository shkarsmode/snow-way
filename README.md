# Snow Way

A tiny pixel platformer that lies to you.

Carry the snowball to the snowman. The floor gives way, spikes come out of nowhere, the snowman
runs off, gravity changes its mind and the level-clear screen is not always telling the truth.
Fifteen short levels across a snowfield, an ice cave and a windy peak.

**Play:** https://snow-way.vercel.app

## Controls

| | Keyboard | Gamepad |
| --- | --- | --- |
| Move | Arrows or A D | D-pad or left stick |
| Jump (hold for higher) | Space, W, Up, Z | A |
| Restart the try | R | Y or Select |
| Pause | Esc or P | Start |
| Fullscreen / music | F / M | |

On a phone the pad is drawn on the screen.

## What is in it

- 15 levels, each with a trick you only see once, and a golden snowflake hidden somewhere.
- Every death leaves a mark. After a clear, every try you made is replayed at once.
- Par times, no-death runs, 18 achievements, all saved in your browser.
- Pixel art drawn in code at 320 x 180, sound and music made from oscillators: no assets to load.

## Development

```sh
npm install
npm run dev        # http://127.0.0.1:5317
npm run build      # type check and production build into dist/
```

Every level is checked to be beatable by a search over the real physics:

```sh
node scripts/run.mjs scripts/solve.ts       # all levels, or pass level numbers
node scripts/run.mjs scripts/trails.ts      # draws the routes found to shots/trails.png
```
