import { VIEW_H, VIEW_W } from '../sim/consts';
import { dither, mix, pack, type Surface } from './surface';

export interface Light {
    readonly x: number;
    readonly y: number;
    readonly r: number;
    /** How bright in the middle, 1 by default. */
    readonly k?: number;
}

const map = new Float32Array(VIEW_W * VIEW_H);
const STEPS = 5;

/**
 * Covers the picture in one colour, but for the circles of light: the dark of the depths, or the
 * white of a blizzard. The edge of the light goes in a few dithered steps, like the skies do.
 */
export function drawCover(s: Surface, lights: readonly Light[], colour: number, strength: number): void {
    if (strength <= 0.01) return;
    map.fill(0);
    for (const l of lights) {
        const cx = l.x + s.ox;
        const cy = l.y + s.oy;
        const x0 = Math.max(0, Math.floor(cx - l.r));
        const x1 = Math.min(VIEW_W - 1, Math.ceil(cx + l.r));
        const y0 = Math.max(0, Math.floor(cy - l.r));
        const y1 = Math.min(VIEW_H - 1, Math.ceil(cy + l.r));
        const r2 = l.r * l.r;
        const k = (l.k ?? 1) * 1.7;

        for (let y = y0; y <= y1; y++) {
            const dy = (y + 0.5 - cy) * (y + 0.5 - cy);

            for (let x = x0; x <= x1; x++) {
                const d = (x + 0.5 - cx) * (x + 0.5 - cx) + dy;

                if (d < r2) map[y * VIEW_W + x] += (1 - d / r2) * k;
            }
        }
    }

    const solid = pack(colour);

    for (let y = 0; y < VIEW_H; y++) {
        for (let x = 0; x < VIEW_W; x++) {
            const i = y * VIEW_W + x;
            const dim = 1 - map[i];

            if (dim <= 0) continue;

            const q = dim * STEPS;
            const lo = Math.floor(q);
            const a = (Math.min(STEPS, q - lo > dither(x, y) ? lo + 1 : lo) / STEPS) * strength;

            if (a >= 0.995) s.data[i] = solid;
            else if (a > 0) s.data[i] = mix(s.data[i], colour, a);
        }
    }
}
