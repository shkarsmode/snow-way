// The hero's poses side by side, blown up: node scripts/run.mjs scripts/hero.ts
import { writeFileSync } from 'node:fs';
import { drawHero, type HeroPose } from '../src/render/art';
import { drawText } from '../src/render/font';
import { Surface } from '../src/render/surface';
import { encodePng } from './lib/png';

const s = new Surface(200, 40);

s.clear(0x2a2152);

const base: HeroPose = { body: 'normal', legs: 4, bob: 0, ballX: 0, ballY: 0, carrying: true, tail: 0, flutter: 0 };
const poses: [string, HeroPose, boolean][] = [
    ['IDLE', base, false],
    ['BLINK', { ...base, body: 'blink' }, false],
    ['RUN0', { ...base, legs: 0, tail: 2, flutter: 0 }, false],
    ['RUN1', { ...base, legs: 1, bob: 1, tail: 3, flutter: 1.5 }, false],
    ['RUN2', { ...base, legs: 2, tail: 2, flutter: 3 }, false],
    ['RUN3', { ...base, legs: 3, bob: 1, tail: 3, flutter: 4.5 }, false],
    ['JUMP', { ...base, body: 'stretch', legs: -1, tail: 3, ballY: 1 }, false],
    ['FALL', { ...base, legs: 5, tail: 3, ballY: -2 }, false],
    ['LAND', { ...base, body: 'squash', ballY: 1 }, false],
    ['LEFT', { ...base, legs: 0, tail: 2 }, true],
];

poses.forEach(([name, pose, left], i) => {
    const x = 6 + i * 19;

    s.rect(x - 3, 30, 14, 1, 0x4a3d7c);
    drawHero(s, x, 22, pose, left ? -1 : 1, false);
    drawText(s, name, x + 3, 33, 0x9f97cf, { align: 'center' });
});
writeFileSync('shots/hero.png', encodePng(s, 6));
console.log('shots/hero.png');
