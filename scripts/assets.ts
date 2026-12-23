// Icons and the link preview, drawn by the game itself: node scripts/run.mjs scripts/assets.ts
import { writeFileSync } from 'node:fs';
import { VIEW_H, VIEW_W } from '../src/sim/consts';
import { makeLogo } from '../src/game/ui';
import { drawHero, drawSnowman } from '../src/render/art';
import { drawWorld } from '../src/render/backdrop';
import { drawText } from '../src/render/font';
import { INK } from '../src/render/palette';
import { Surface } from '../src/render/surface';
import { encodePng } from './lib/png';

const pose = { body: 'normal', legs: 4, bob: 0, ballX: 0, ballY: 0, carrying: true, tail: 1, flutter: 0 } as const;

function icon(size: number, scale: number, file: string): void {
    const s = new Surface(size, size);

    s.clear(0x1a1238);
    s.rect(0, size - 3, size, 3, 0xeff1ff);
    s.rect(0, size - 2, size, 2, 0xc3c7ef);
    drawHero(s, Math.round(size / 2 - 3), size - 11, pose, 1, false);
    writeFileSync(file, encodePng(s, scale));
}

/** Every world in one picture, cut into slanting stripes, and the two of them in front. */
function preview(file: string): void {
    const out = new Surface(VIEW_W, VIEW_H);
    const one = new Surface(VIEW_W, VIEW_H);
    const worlds = 7;
    const wide = VIEW_W / worlds;
    const lean = 0.22;

    for (let k = 0; k < worlds; k++) {
        drawWorld(one, k, 3, 1);
        for (let y = 0; y < VIEW_H; y++) {
            const from = Math.round(k * wide + (VIEW_H / 2 - y) * lean);
            const to = Math.round((k + 1) * wide + (VIEW_H / 2 - y) * lean);

            for (let x = Math.max(0, k ? from : 0); x < Math.min(VIEW_W, k === worlds - 1 ? VIEW_W : to); x++) {
                out.data[y * VIEW_W + x] = one.data[y * VIEW_W + x];
            }
            if (k) out.px(from, y, INK.shadow, 0.65);
        }
    }
    out.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.12);

    const ground = 150;

    out.rect(0, ground, VIEW_W, VIEW_H - ground, 0x2a1f52);
    out.rect(0, ground, VIEW_W, 3, 0xeff1ff);
    for (let x = 0; x < VIEW_W; x++) {
        const drop = (x * 7919) % 11;

        if (drop < 6) out.rect(x, ground + 3, 1, drop < 2 ? 2 : 1, 0xc3c7ef);
    }

    const logo = makeLogo('SNOW WAY');

    logo.blit(out, Math.round(VIEW_W / 2 - logo.w / 2), 44);
    drawText(out, '35 LEVELS THAT LIE TO YOU', VIEW_W / 2, 78, INK.text, { align: 'center', outline: INK.shadow });
    drawHero(out, 128, ground - 8, { ...pose, legs: 1, tail: 3 }, 1, false);
    drawSnowman(out, 186, ground, { head: false, wobble: 0 });
    writeFileSync(file, encodePng(out, 4));
}

icon(16, 2, 'public/favicon.png');
icon(18, 10, 'public/apple-touch-icon.png');
preview('public/og.png');
console.log('public/favicon.png public/apple-touch-icon.png public/og.png');
