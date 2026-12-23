import { VIEW_W } from '../sim/consts';
import { drawText, textWidth } from './font';
import { INK } from './palette';
import type { Surface } from './surface';

export interface HudInfo {
    readonly level: number;
    readonly name: string;
    readonly nameAlpha?: number;
    readonly deaths: number;
    /** Seconds, or null when the player does not want to know. */
    readonly time: number | null;
    readonly flake: boolean;
    readonly alpha?: number;
    /** Dark letters, for when the storm has turned everything white. */
    readonly dark?: boolean;
}

export function formatTime(seconds: number): string {
    // Cut, not rounded: 59.97 is not yet a minute.
    const t = Math.floor(seconds * 10) / 10;
    const h = Math.floor(t / 3600);
    const m = Math.floor(t / 60) - h * 60;
    const s = t - h * 3600 - m * 60;

    if (h) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${Math.floor(s)}`;

    return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

/** The corner numbers: which level, how many tries it took so far, how long. */
export function drawHud(s: Surface, h: HudInfo): void {
    const a = h.alpha ?? 1;
    const number = String(h.level).padStart(2, '0');
    const shadow = h.dark ? null : INK.shadow;
    const text = h.dark ? INK.panel : INK.text;

    drawText(s, number, 6, 5, h.dark ? 0x8a5a00 : INK.gold, { shadow, alpha: a });

    const name = a * (h.nameAlpha ?? 1);

    if (name > 0) drawText(s, h.name, 6 + textWidth(number) + 5, 5, text, { shadow, alpha: name });

    const deaths = String(h.deaths);
    const right = VIEW_W - 6;
    const dw = textWidth(deaths);

    drawText(s, deaths, right, 5, text, { shadow, align: 'right', alpha: a });
    // A little melted snowball: the death counter's mark.
    const ix = right - dw - 8;

    s.rect(ix + 1, 7, 3, 2, h.dark ? INK.panel : INK.ball, a);
    s.rect(ix, 9, 5, 1, h.dark ? INK.panel : INK.ballShade, a);
    s.px(ix + 2, 6, h.dark ? INK.panel : INK.ball, a);

    if (h.time !== null) drawText(s, formatTime(h.time), right, 13, h.dark ? 0x4a5670 : INK.textDim, { shadow, align: 'right', alpha: a });
    if (h.flake) drawText(s, '*', 6, 13, h.dark ? 0x8a5a00 : INK.gold, { shadow, alpha: a });
}
