import { VIEW_W } from '../sim/consts';
import { Sprite } from '../render/art';
import { drawText, textWidth } from '../render/font';
import { INK } from '../render/palette';
import type { Surface } from '../render/surface';
import { drawIcon, type Icon } from './icons';

/** The pieces every screen is put together from. */

/** Something on the screen that can be pointed at. */
export interface Item {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly act: () => void;
    readonly hover?: () => void;
}

export interface Entry {
    readonly label: string;
    readonly act: () => void;
}

const MEDAL_OFF = 0x3a3166;

export function panel(s: Surface, x: number, y: number, w: number, h: number, a = 0.82): void {
    s.rect(x + 1, y, w - 2, h, INK.panel, a);
    s.rect(x, y + 1, 1, h - 2, INK.panel, a);
    s.rect(x + w - 1, y + 1, 1, h - 2, INK.panel, a);
    s.rect(x + 1, y, w - 2, 1, 0x2a2152, a);
}

/** A soft shade behind small words over a picture: darkest at the edge `y1`, gone at `y0`. */
export function shade(s: Surface, y0: number, y1: number, a: number): void {
    const step = y1 > y0 ? 1 : -1;

    for (let y = y0; y !== y1; y += step) s.rect(0, y, s.w, 1, INK.shadow, (a * (y - y0 + step)) / (y1 - y0));
}

/** A thin frame with open corners round a box. */
export function frame(s: Surface, x: number, y: number, w: number, h: number, rgb: number, a = 1): void {
    s.rect(x, y - 1, w, 1, rgb, a);
    s.rect(x, y + h, w, 1, rgb, a);
    s.rect(x - 1, y, 1, h, rgb, a);
    s.rect(x + w, y, 1, h, rgb, a);
}

/** A column of words, the chosen one gold and waving. Returns where each can be clicked. */
export function drawList(s: Surface, entries: readonly Entry[], cursor: number, top: number, gap: number, time: number, hover: (i: number) => void): Item[] {
    return entries.map((it: Entry, i: number): Item => {
        const w = textWidth(it.label);
        const x = VIEW_W / 2;
        const y = top + i * gap;

        if (i === cursor) {
            drawText(s, it.label, x, y, INK.gold, { align: 'center', shadow: INK.shadow, wave: 0.7, time });
            drawText(s, '*', x - w / 2 - 8 + Math.round(Math.sin(time * 4)), y, INK.gold, { shadow: INK.shadow });
        } else drawText(s, it.label, x, y, INK.text, { align: 'center', shadow: INK.shadow, alpha: 0.85 });

        return { x: x - w / 2 - 10, y: y - 3, w: w + 20, h: gap, act: it.act, hover: (): void => hover(i) };
    });
}

export interface Medals {
    readonly flake: boolean;
    readonly flawless: boolean;
    readonly fast: boolean;
}

/** The three marks of a level: the snowflake, no deaths, under par. */
export function drawMedals(s: Surface, cx: number, y: number, gap: number, m: Medals): void {
    drawText(s, '*', cx - gap, y, m.flake ? INK.gold : MEDAL_OFF, { align: 'center' });
    drawText(s, '@', cx, y, m.flawless ? INK.spikeLight : MEDAL_OFF, { align: 'center' });
    drawText(s, '}', cx + gap, y, m.fast ? INK.hero : MEDAL_OFF, { align: 'center' });
}

export function drawLock(s: Surface, x: number, y: number): void {
    s.rect(x - 1, y + 3, 7, 5, 0x5a5190);
    s.rect(x, y, 1, 3, 0x5a5190);
    s.rect(x + 4, y, 1, 3, 0x5a5190);
    s.rect(x + 1, y - 1, 3, 1, 0x5a5190);
    s.px(x + 2, y + 5, INK.panel);
}

export function drawBadge(s: Surface, x: number, y: number, size: number, icon: Icon, has: boolean, on: boolean, time: number): void {
    const edge = has ? INK.gold : MEDAL_OFF;
    const back = has ? 0x2b2050 : 0x1a1338;

    s.rect(x + 1, y, size - 2, size, back);
    s.rect(x, y + 1, size, size - 2, back);
    s.rect(x + 1, y, size - 2, 1, edge);
    s.rect(x + 1, y + size - 1, size - 2, 1, edge);
    s.rect(x, y + 1, 1, size - 2, edge);
    s.rect(x + size - 1, y + 1, 1, size - 2, edge);
    if (has) {
        s.rect(x + 2, y + 2, size - 4, 1, INK.goldLight, 0.5);
        drawIcon(s, icon, x + size / 2, y + size / 2 + 0.5);
    } else drawText(s, '?', x + size / 2, y + size / 2 - 5, 0x4a4180, { align: 'center', scale: 2 });
    if (on) frame(s, x - 1, y - 1, size + 2, size + 2, INK.hero, 0.6 + 0.4 * Math.abs(Math.sin(time * 4)));
}

/** The title, in chunky letters with snow lying on every top edge. */
export function makeLogo(text: string): Sprite {
    const scale = 4;
    const w = textWidth(text, scale) + 4;
    const h = 5 * scale + 6;
    const sp = new Sprite(w, h);
    const body = new Sprite(w, h);
    const writer = {
        rect(x: number, y: number, rw: number, rh: number, rgb: number): void {
            for (let yy = 0; yy < rh; yy++) for (let xx = 0; xx < rw; xx++) body.px(x + xx, y + yy, rgb);
        },
        px(x: number, y: number, rgb: number): void {
            body.px(x, y, rgb);
        },
    } as unknown as Surface;

    drawText(writer, text, 2, 3, INK.hero, { scale });

    const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && body.data[y * w + x] >= 0;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!at(x, y)) {
                // A dark rim all round, for the letters to sit on any background.
                if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) sp.px(x, y, INK.shadow);
                continue;
            }

            const top = !at(x, y - 1) || !at(x, y - 2);
            const bottomEdge = !at(x, y + 1);
            let c: number = INK.hero;

            if (bottomEdge || !at(x, y + 2)) c = INK.heroShade;
            if (!at(x - 1, y)) c = INK.heroLight;
            if (top) c = INK.ball;
            sp.px(x, y, c);
        }
    }

    // Drips of snow here and there below the caps.
    for (let x = 0; x < w; x++) {
        for (let y = 1; y < h - 3; y++) {
            if (at(x, y) && !at(x, y - 1) && (x * 7 + y * 3) % 5 === 0) sp.px(x, y + 2, INK.ballShade);
        }
    }

    return sp;
}
