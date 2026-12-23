import { VIEW_W } from '../sim/consts';
import { drawText, textWidth } from './font';
import { INK } from './palette';
import type { Surface } from './surface';

export interface HudInfo {
    readonly level: number;
    readonly name: string;
    readonly deaths: number;
    readonly time: number;
    readonly flake: boolean;
    readonly alpha?: number;
}

export function formatTime(t: number): string {
    const m = Math.floor(t / 60);
    const s = t - m * 60;

    return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/** The corner numbers: which level, how many tries it took so far, how long. */
export function drawHud(s: Surface, h: HudInfo): void {
    const a = h.alpha ?? 1;
    const number = String(h.level).padStart(2, '0');

    drawText(s, number, 6, 5, INK.gold, { shadow: INK.shadow, alpha: a });
    drawText(s, h.name, 6 + textWidth(number) + 5, 5, INK.text, { shadow: INK.shadow, alpha: a });

    const deaths = String(h.deaths);
    const right = VIEW_W - 6;
    const dw = textWidth(deaths);

    drawText(s, deaths, right, 5, INK.text, { shadow: INK.shadow, align: 'right', alpha: a });
    // A little melted snowball: the death counter's mark.
    const ix = right - dw - 8;

    s.rect(ix + 1, 7, 3, 2, INK.ball, a);
    s.rect(ix, 9, 5, 1, INK.ballShade, a);
    s.px(ix + 2, 6, INK.ball, a);

    drawText(s, formatTime(h.time), right, 13, INK.textDim, { shadow: INK.shadow, align: 'right', alpha: a });
    if (h.flake) drawText(s, '*', 6, 13, INK.gold, { shadow: INK.shadow, alpha: a });
}
