// Icons and the link preview, drawn by the game itself: node scripts/run.mjs scripts/assets.ts
import { writeFileSync } from 'node:fs';
import type { Audio } from '../src/core/audio';
import { Input } from '../src/core/input';
import { App } from '../src/game/app';
import { drawHero } from '../src/render/art';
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

icon(16, 2, 'public/favicon.png');
icon(18, 10, 'public/apple-touch-icon.png');

const store = new Map<string, string>();

(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => void store.set(k, v),
    removeItem: (k: string): void => void store.delete(k),
} as Storage;

const app = new App(new Input(), new Proxy({}, { get: () => (): void => {} }) as unknown as Audio, (): void => {});

for (let t = 0; t < 1.4; t += 1 / 60) app.update(1 / 60);
app.draw();
writeFileSync('public/og.png', encodePng(app.surface, 4));
void INK;
console.log('public/favicon.png public/apple-touch-icon.png public/og.png');
