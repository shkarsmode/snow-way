import { TILE } from './consts';
import type { Dir, Of, Spot } from './defs';

/** Where things are at a given moment, for everything that depends on nothing but the clock. */

/** 0..1, how hard a gust blows at time t: it swells and dies down instead of switching. */
export function windStrength(beat: readonly [number, number, number] | undefined, t: number): number {
    if (!beat) return 1;

    const [calm, gust, phase] = beat;
    const cycle = (t + phase) % (calm + gust);

    if (cycle < calm) return 0;

    const k = (cycle - calm) / gust;

    return Math.min(1, k * 5, (1 - k) * 5);
}

/** 0..1, how white the air is: it closes in over half a second and opens again as slowly. */
export function whiteness(beat: readonly [number, number], t: number): number {
    const [clear, white] = beat;
    const cycle = t % (clear + white);

    if (cycle < clear) return 0;

    const k = cycle - clear;

    return Math.max(0, Math.min(1, k / 0.45, (white - k) / 0.45));
}

export function chaserBall(d: Of<'chaser'>, startX: number, elapsed: number): { x: number; y: number; r: number } {
    const r = Math.min(d.maxRadius ?? d.radius, d.radius + (d.grow ?? 0) * elapsed);

    return { x: Math.min(startX + d.speed * elapsed, d.stop === undefined ? Infinity : d.stop * TILE), y: d.row * TILE - r, r };
}

export const SAW_RADIUS = 6;

const mid = ([c, r]: Spot): [number, number] => [c * TILE + TILE / 2, r * TILE + TILE / 2];

/** The centre of a saw, `t` seconds into its run. */
export function sawAt(d: Of<'saw'>, t: number): [number, number] {
    const pts = d.points;
    const n = pts.length;
    const legs = d.round ? n : n - 1;
    let total = 0;

    for (let i = 0; i < legs; i++) {
        const b = pts[(i + 1) % n];

        total += Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]);
    }
    if (total <= 0) return mid(pts[0]);

    let s = (t + (d.phase ?? 0)) * d.speed;

    if (d.round) s %= total;
    else {
        s %= total * 2;
        if (s > total) s = total * 2 - s;
    }
    for (let i = 0; i < legs; i++) {
        const [ax, ay] = mid(pts[i]);
        const [bx, by] = mid(pts[(i + 1) % n]);
        const length = Math.hypot(bx - ax, by - ay) / TILE;

        if (s <= length || i === legs - 1) {
            const k = length > 0 ? Math.min(1, s / length) : 0;

            return [ax + (bx - ax) * k, ay + (by - ay) * k];
        }
        s -= length;
    }

    return mid(pts[0]);
}

/** The part of a loading bar that is there: [left, right] in pixels. Empty when they meet. */
export function barSpan(d: Of<'bar'>, elapsed: number): [number, number] {
    const length = d.to - d.from + 1;
    const run = d.again ? elapsed % d.again : elapsed;
    let t = run;

    if (d.stall) {
        const [at, seconds] = d.stall;
        const reach = at / d.grow;

        if (t > reach) t = Math.max(reach, t - seconds);
    }
    let full = Math.min(length, t * d.grow);

    const gone = d.drain ? Math.max(0, (run - d.drain[0]) * d.drain[1]) : 0;
    const left = Math.min(length, gone);

    full = Math.max(full, left);

    return [Math.round((d.from + left) * TILE), Math.round((d.from + full) * TILE)];
}

export interface Door {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    /** Middle of the end, and the line its base stands on. */
    readonly cx: number;
    readonly base: number;
    readonly dir: Dir | null;
}

/** One end of a portal: the box that takes you in. */
export function portalDoor(at: Spot, dir: Dir | undefined): Door {
    const x = at[0] * TILE;
    const y = at[1] * TILE;

    if (dir === 'up') return { x: x + 1, y: y + 5, w: 14, h: 3, cx: x + TILE, base: y + TILE, dir };
    if (dir === 'down') return { x: x + 1, y, w: 14, h: 3, cx: x + TILE, base: y, dir };

    return { x: x + 2, y: y - TILE, w: 4, h: TILE * 2, cx: x + TILE / 2, base: y + TILE, dir: dir ?? null };
}

export const DIRS: Readonly<Record<Dir, readonly [number, number]>> = {
    up: [0, -1],
    down: [0, 1],
    left: [-1, 0],
    right: [1, 0],
};
