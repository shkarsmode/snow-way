import { VIEW_H, VIEW_W } from '../sim/consts';
import { Sprite } from './art';
import { rng } from './background';
import type { Palette } from './palette';
import { blend, dither, pack, type Surface } from './surface';

/**
 * The far views of the four later worlds. Their levels are wider than the screen, so every layer
 * is a picture that repeats without a seam and slides at its own speed.
 */
const W = 640;

/** The distance between two places on a layer that goes round. */
function around(a: number, b: number): number {
    const d = Math.abs(a - b) % W;

    return Math.min(d, W - d);
}

function wrap(layer: Sprite, s: Surface, shift: number, y = 0): void {
    const x = -(((Math.round(shift) % W) + W) % W);

    layer.blit(s, x, y);
    if (x + W < VIEW_W) layer.blit(s, x + W, y);
}

function gradient(bands: readonly number[], horizon: number, power: number): Uint32Array {
    const out = new Uint32Array(VIEW_W * VIEW_H);
    const steps = 5;

    for (let y = 0; y < VIEW_H; y++) {
        const t = Math.pow(Math.min(1, y / horizon), power);
        const f = Math.min(bands.length - 1.001, t * (bands.length - 1));
        const i = Math.floor(f);
        const q = (f - i) * steps;
        const lo = Math.floor(q);

        for (let x = 0; x < VIEW_W; x++) {
            const step = q - lo > dither(x, y) ? lo + 1 : lo;

            out[y * VIEW_W + x] = pack(blend(bands[i], bands[i + 1], step / steps));
        }
    }

    return out;
}

/** A range of mountains, light on the side of the sun. */
function range(seed: number, base: number, height: number, slope: number, body: number, lit: number, cap: number): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);
    const peaks: { x: number; h: number; s: number }[] = [];

    for (let x = 0; x < W - 20; x += 40 + r() * 46) peaks.push({ x, h: height * (0.5 + r() * 0.5), s: slope * (0.8 + r() * 0.5) });
    for (let x = 0; x < W; x++) {
        let top = VIEW_H;
        let peak = peaks[0];

        for (const pk of peaks) {
            const y = base - pk.h + around(x, pk.x) * pk.s;

            if (y < top) {
                top = y;
                peak = pk;
            }
        }
        top += Math.round((r() - 0.5) * 1.6);

        const right = (x - peak.x + W * 1.5) % W > W / 2;
        const snow = base - peak.h + height * 0.17 + Math.sin(x * 0.9) * 1.8;

        for (let y = Math.max(0, Math.round(top)); y < VIEW_H; y++) sp.px(x, y, y < snow ? cap : right && y < base ? lit : body);
    }

    return sp;
}

function pines(sp: Sprite, r: () => number, x: number, y0: number, h: number, colour: number): void {
    for (let i = 0; i < h; i++) {
        const half = Math.floor((i % 3 === 2 ? i * 0.32 : i * 0.42) + 0.5);

        for (let dx = -half; dx <= half; dx++) sp.px((x + dx + W) % W, y0 - h + i, colour);
    }
    if (r() < 0.5) sp.px(x, y0 - h - 1, colour);
}

function ridge(seed: number, base: number, sway: number, body: number, trees: number, density: number): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);
    const a = r() * 6;
    const at = (x: number): number => Math.round(base + Math.sin((x / W) * Math.PI * 4 + a) * sway + Math.sin((x / W) * Math.PI * 14 + a * 2) * sway * 0.4);

    for (let x = 0; x < W; x++) for (let y = at(x); y < VIEW_H; y++) sp.px(x, y, body);
    for (let x = 2; x < W; x += 5 + Math.floor(r() * density)) pines(sp, r, x, at(x) + 1, 6 + Math.floor(r() * 9), trees);

    return sp;
}

/** A bank of clouds seen from above: heaps of round tops, light on their backs. */
function clouds(seed: number, base: number, size: number, light: number, mid: number, body: number): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);
    const heaps: { x: number; y: number; r: number }[] = [];

    for (let x = 0; x < W; x += size * (0.5 + r() * 0.8)) heaps.push({ x, y: base + r() * size * 0.7, r: size * (0.6 + r() * 0.7) });
    for (let x = 0; x < W; x++) {
        let top = base + size;

        for (const h of heaps) {
            const d = around(x, h.x);

            if (d < h.r) top = Math.min(top, h.y - Math.sqrt(h.r * h.r - d * d) * 0.72);
        }

        const y0 = Math.round(top);

        for (let y = Math.max(0, y0); y < VIEW_H; y++) {
            const depth = y - y0;

            sp.px(x, y, depth < 2 ? light : depth < 6 && (depth < 4 || (x + y) % 2) ? mid : body);
        }
    }

    return sp;
}

/** Teeth of rock from above and below, for the depths. */
function teeth(seed: number, long: number, colour: number): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);

    for (let x = 0; x < W; x += 3 + Math.floor(r() * 7)) {
        const down = long * (0.35 + r() * 0.65);
        const up = long * (0.3 + r() * 0.6);
        const wide = 3 + r() * 8;

        for (let y = 0; y < down; y++) {
            const half = wide * (1 - y / down);

            for (let dx = -half; dx <= half; dx++) sp.px((Math.round(x + dx) + W) % W, y, colour);
        }
        for (let y = 0; y < up; y++) {
            const half = wide * 1.3 * (1 - y / up);

            for (let dx = -half; dx <= half; dx++) sp.px((Math.round(x + dx) + W) % W, VIEW_H - 1 - y, colour);
        }
    }

    return sp;
}

interface Crystal {
    readonly x: number;
    readonly y: number;
    readonly h: number;
    readonly tone: number;
    readonly phase: number;
}

const CRYSTAL = [0xb07bff, 0x59d8e6, 0x7be08e, 0xff9ad8];

/** The big crystals of the depths, each a leaning blade with one lit face. */
function crystals(seed: number, list: Crystal[]): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);

    for (let x = 20; x < W - 20; x += 46 + r() * 60) {
        const floor = r() < 0.6;
        const y = floor ? VIEW_H - 26 - r() * 22 : 20 + r() * 20;
        const tone = CRYSTAL[Math.floor(r() * CRYSTAL.length)];
        const h = 18 + r() * 22;

        list.push({ x, y: floor ? y - h * 0.5 : y + h * 0.5, h, tone, phase: r() * 7 });
        for (let b = 0; b < 3; b++) {
            const lean = (b - 1) * 0.35 + (r() - 0.5) * 0.2;
            const len = h * (b === 1 ? 1 : 0.62);
            const wide = b === 1 ? 4 : 3;

            for (let k = 0; k < len; k++) {
                const yy = floor ? y - k : y + k;
                const cx = x + (b - 1) * 4 + lean * k;
                const half = k > len - wide * 1.6 ? (len - k) / 1.6 : wide;

                for (let dx = -half; dx <= half; dx++) {
                    const shade = dx < -half * 0.2 ? 0.52 : dx < half * 0.5 ? 0.34 : 0.22;

                    sp.px(Math.round(cx + dx), Math.round(yy), blend(0x0c0819, tone, shade));
                }
            }
        }
    }

    return sp;
}

/** The lift station: sheds, chimneys and girders against the sunset. */
function works(seed: number, colour: number, light: number): Sprite {
    const sp = new Sprite(W, VIEW_H);
    const r = rng(seed);
    const box = (x: number, y: number, w: number, h: number, c: number): void => {
        for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) sp.px((x + xx) % W, y + yy, c);
    };

    box(0, 156, W, 24, colour);
    for (let x = 6; x < W - 60; x += 74 + Math.floor(r() * 50)) {
        const w = 30 + Math.floor(r() * 26);
        const h = 16 + Math.floor(r() * 20);
        const y = 156 - h;

        box(x, y, w, h, colour);
        // A sawtooth roof, a chimney, and a few windows still lit.
        for (let k = 0; k < w; k++) {
            const up = 6 - (k % 10) * 0.6;

            for (let u = 0; u < up; u++) sp.px(x + k, y - 1 - u, colour);
        }
        if (r() < 0.8) box(x + w - 8, y - 18, 5, 18, colour);
        for (let k = 4; k < w - 6; k += 7) if (r() < 0.55) box(x + k, y + 6, 3, 3, light);
    }

    return sp;
}

interface Built {
    readonly sky: Uint32Array;
    readonly layers: readonly Sprite[];
    readonly crystals: readonly Crystal[];
    readonly spots: readonly { x: number; y: number; k: number; big: boolean }[];
}

const cache = new Map<string, Built>();

/** The sky over the summit goes from night to sunrise in five levels. */
const DAWN: readonly (readonly number[])[] = [
    [0x0b0a24, 0x15113a, 0x261c56, 0x44307a, 0x6d4a96],
    [0x0f0d2c, 0x1f1748, 0x3b2767, 0x6d3f84, 0xa3608f],
    [0x16123a, 0x2d1f59, 0x583472, 0x9a5282, 0xd98383],
    [0x211a4d, 0x45296b, 0x864878, 0xd37879, 0xffb27a],
    [0x3a2a66, 0x7a4680, 0xc96e80, 0xffa877, 0xffe09a],
];

function build(world: number, p: Palette, dawn: number): Built {
    const key = `${world}:${dawn}`;
    const hit = cache.get(key);

    if (hit) return hit;

    const r = rng(world * 8111 + 5);
    const spots = Array.from({ length: 90 }, () => ({ x: r() * W, y: r() * VIEW_H, k: r(), big: r() < 0.1 }));
    const list: Crystal[] = [];
    let built: Built;

    if (world === 3) {
        built = {
            sky: gradient(p.sky, 138, 1.15),
            layers: [
                range(311, 136, 58, 0.75, p.far, blend(p.far, 0xb9553f, 0.35), p.farSnow),
                ridge(77, 140, 6, blend(p.far, p.near, 0.6), blend(p.far, p.near, 0.75), 11),
                works(19, p.near, 0xffb648),
            ],
            crystals: list,
            spots,
        };
    } else if (world === 4) {
        const gems = crystals(43, list);

        built = { sky: gradient(p.sky, VIEW_H, 1), layers: [teeth(7, 74, p.far), gems, teeth(29, 46, p.near)], crystals: list, spots };
    } else if (world === 5) {
        built = {
            sky: gradient(p.sky, 150, 0.9),
            layers: [
                range(53, 132, 70, 0.8, blend(p.far, p.sky[4], 0.45), blend(p.far, p.sky[4], 0.6), blend(p.farSnow, p.sky[4], 0.4)),
                range(91, 146, 46, 0.7, p.far, blend(p.far, p.farSnow, 0.25), p.farSnow),
                ridge(15, 146, 7, p.near, p.trees, 8),
            ],
            crystals: list,
            spots,
        };
    } else {
        const sky = DAWN[dawn];
        const warm = dawn / 4;
        const tint = (c: number): number => blend(c, sky[4], 0.12 + warm * 0.26);

        built = {
            sky: gradient(sky, 146, 1.1),
            layers: [
                range(131, 140, 74, 1.05, tint(0x3b2f6b), tint(0x5a4590), tint(0xd9c3ea)),
                clouds(61, 128, 13, tint(0xb9a5da), tint(0x9181bf), tint(0x7768a8)),
                clouds(62, 140, 17, tint(0xd9c9ee), tint(0xaa98d0), tint(0x8374b4)),
                clouds(63, 157, 22, tint(0xf2e6fb), tint(0xc4b3e2), tint(0x9a8ac6)),
            ],
            crystals: list,
            spots,
        };
    }
    cache.set(key, built);

    return built;
}

/** A gear, turning: a thick rim, five spokes and square teeth. */
function gear(s: Surface, x: number, y: number, r: number, a: number, colour: number, hole: number): void {
    if (x < -r - 4 || x > VIEW_W + r + 4) return;

    const teeth = Math.round(r * 0.9);

    for (let yy = -r - 3; yy <= r + 3; yy++) {
        for (let xx = -r - 3; xx <= r + 3; xx++) {
            const d = Math.hypot(xx + 0.5, yy + 0.5);

            if (d > r + 3) continue;

            const turn = Math.atan2(yy + 0.5, xx + 0.5) - a;
            const tooth = Math.cos(turn * teeth) > 0;
            const spoke = Math.abs(Math.sin(turn * 2.5)) * d < 2.2;

            if (d <= r - 5 ? d < 4 || spoke : d <= r || tooth) s.px(x + xx, y + yy, d < 1.6 ? hole : colour);
        }
    }
}

const CABIN = ['...hh...', '...hh...', '.cccccc.', 'cccccccc', 'cwwccwwc', 'cwwccwwc', 'cccccccc', '.dddddd.'];

/** `camX` is how far the picture has moved into the level; `step` counts the levels of the world. */
export function drawVista(s: Surface, world: number, p: Palette, t: number, camX: number, camY: number, step: number): void {
    const dawn = world === 6 ? Math.max(0, Math.min(4, step)) : 0;
    const L = build(world, p, dawn);
    const sink = Math.max(-14, Math.min(14, -camY * 0.03));

    s.data.set(L.sky);
    if (world === 3) lift(s, L, p, t, camX, sink);
    else if (world === 4) depths(s, L, t, camX, sink);
    else if (world === 5) blizzard(s, L, p, t, camX, sink);
    else summit(s, L, t, camX, sink, dawn);
    // Deep in a tall level the picture rises: its lowest row goes on below it.
    if (sink < 0) {
        const last = L.layers[L.layers.length - 1].data;

        for (let x = 0; x < VIEW_W; x++) if (last[(VIEW_H - 1) * W + x] >= 0) s.vline(x, VIEW_H + Math.floor(sink * 1.6), VIEW_H, last[(VIEW_H - 1) * W + x]);
    }
}

function lift(s: Surface, L: Built, p: Palette, t: number, camX: number, sink: number): void {
    const sunX = 214 - camX * 0.012;

    for (let r = 40; r > 20; r -= 5) s.disc(sunX, 104 + sink, r, p.glow, 0.05);
    s.disc(sunX, 104 + sink, 19, 0xffd68c);
    s.disc(sunX, 104 + sink, 16, 0xffe6ae);
    // Thin clouds across the sun.
    for (let k = 0; k < 5; k++) {
        const y = 92 + k * 7 + sink;
        const x = ((k * 97 - camX * 0.02 + t * (1 + k * 0.4)) % (VIEW_W + 120)) - 60;

        s.rect(x, y, 60 + k * 9, 1, 0x74304f, 0.45);
        s.rect(x + 8, y + 1, 34 + k * 8, 1, 0x74304f, 0.3);
    }
    wrap(L.layers[0], s, camX * 0.05, sink);
    wrap(L.layers[1], s, camX * 0.1, sink);

    // The cable: towers every 160 px, a sagging rope, and cabins that never stop.
    const shift = camX * 0.2;
    const span = 160;
    const rope = (x: number): number => {
        const k = (((x + shift) % span) + span) % span / span;

        return 62 + sink + Math.sin(k * Math.PI) * 9;
    };
    const ink = blend(p.near, p.far, 0.3);

    for (let x = 0; x < VIEW_W; x++) {
        s.px(x, rope(x), ink);
        if (x % 2 === 0) s.px(x, rope(x) + 5, ink, 0.6);
    }
    for (let k = Math.floor(shift / span); k * span - shift < VIEW_W + 10; k++) {
        const x = Math.round(k * span - shift);

        s.rect(x - 1, 60 + sink, 3, 100, ink);
        s.rect(x - 8, 60 + sink, 17, 2, ink);
        s.rect(x - 9, 60 + sink, 2, 5, ink);
        s.rect(x + 8, 60 + sink, 2, 5, ink);
        for (let y = 70; y < 156; y += 10) {
            s.px(x - 2, y + sink, ink);
            s.px(x + 2, y + 5 + sink, ink);
        }
    }
    for (let k = 0; k < 5; k++) {
        const raw = k * 104 + t * 7 - shift;
        const x = Math.round((((raw % 520) + 520) % 520) - 60);
        const y = Math.round(rope(x));

        for (let r = 0; r < CABIN.length; r++) {
            for (let c = 0; c < 8; c++) {
                const ch = CABIN[r][c];

                if (ch === '.') continue;
                s.px(x - 4 + c, y + 1 + r, ch === 'w' ? 0xffdf9c : ch === 'h' ? ink : ch === 'd' ? 0x3a1d3c : 0x4e2844);
            }
        }
    }

    // The works in front, with their gears going round.
    const near = camX * 0.34;

    for (let k = 0; k < 4; k++) {
        const base = (((k * 171 + 60 - near) % W) + W) % W;

        for (const x of [base, base - W]) {
            gear(s, Math.round(x), 146 + sink, 15, t * 0.5 + k, blend(p.near, p.far, 0.22), p.far);
            gear(s, Math.round(x) + 25, 139 + sink, 9, -t * 0.83 - k, blend(p.near, p.far, 0.22), p.far);
        }
    }
    wrap(L.layers[2], s, near, sink);
}

function depths(s: Surface, L: Built, t: number, camX: number, sink: number): void {
    wrap(L.layers[0], s, camX * 0.07, 0);

    const shift = camX * 0.16;

    for (const c of L.crystals) {
        const x = (((c.x - shift) % W) + W) % W;

        for (const at of [x, x - W]) {
            if (at < -40 || at > VIEW_W + 40) continue;

            const k = 0.6 + 0.4 * Math.sin(t * 0.8 + c.phase);

            s.disc(at, c.y + sink, c.h * 0.95, c.tone, 0.045 * k);
            s.disc(at, c.y + sink, c.h * 0.6, c.tone, 0.07 * k);
        }
    }
    wrap(L.layers[1], s, shift, sink);
    wrap(L.layers[2], s, camX * 0.3, sink * 1.6);
    // Motes of light, rising.
    for (let i = 0; i < 34; i++) {
        const q = L.spots[i];
        const x = (((q.x + Math.sin(t * 0.3 + i) * 8 - camX * (0.2 + q.k * 0.3)) % W) + W) % W;
        const y = (((q.y - t * (3 + q.k * 5)) % VIEW_H) + VIEW_H) % VIEW_H;

        if (x < VIEW_W) s.px(x, y, CRYSTAL[i % 3], 0.25 + 0.45 * Math.abs(Math.sin(t * 0.9 + i)));
    }
}

function blizzard(s: Surface, L: Built, p: Palette, t: number, camX: number, sink: number): void {
    // A sun one can look at.
    s.disc(236 - camX * 0.01, 46 + sink, 15, 0xdfe9f5, 0.35);
    s.disc(236 - camX * 0.01, 46 + sink, 11, 0xf3f7ff, 0.6);
    wrap(L.layers[0], s, camX * 0.04, sink);
    wrap(L.layers[1], s, camX * 0.1, sink);
    // Banks of drifting snow between the hills.
    for (let y = 84; y < VIEW_H; y++) {
        const k = 0.16 + 0.12 * Math.sin(y * 0.16 + t * 0.7) + 0.08 * Math.sin(y * 0.37 - t * 1.1);

        s.rect(0, y, VIEW_W, 1, p.sky[4], Math.max(0, k) * Math.min(1, (y - 84) / 26));
    }
    wrap(L.layers[2], s, camX * 0.24, sink);
    for (let i = 0; i < L.spots.length; i++) {
        const q = L.spots[i];
        const speed = 120 + q.k * 190;
        const x = (((q.x - t * speed - camX * (0.3 + q.k * 0.5)) % W) + W) % W;
        const y = (((q.y + t * speed * 0.22) % VIEW_H) + VIEW_H) % VIEW_H;

        if (x > VIEW_W + 10) continue;

        const len = 4 + q.k * 8;

        for (let k = 0; k < len; k++) s.px(x + k, y - k * 0.22, 0xffffff, 0.12 + q.k * 0.3);
    }
}

function summit(s: Surface, L: Built, t: number, camX: number, sink: number, dawn: number): void {
    const night = 1 - dawn / 4;

    // Stars, and a band of them where the galaxy is.
    if (night > 0.02) {
        for (const q of L.spots) {
            if (q.x > VIEW_W || q.y > 118) continue;
            s.px(q.x, q.y, 0xffffff, night * (0.35 + 0.6 * Math.abs(Math.sin(t * 0.8 + q.k * 9))));
            if (q.big) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) s.px(q.x + dx, q.y + dy, 0xffffff, night * 0.35);
        }
        for (let i = 0; i < 150; i++) {
            const k = i / 150;
            const x = k * 330 - 5;
            const y = 78 - k * 70 + Math.sin(i * 12.9898) * 12;

            s.px(x, y, i % 3 ? 0xd9c8ff : 0xffe9d2, night * (0.2 + 0.25 * Math.abs(Math.sin(i * 78.233))));
        }
        // Now and then one falls.
        const run = (t % 7) / 0.7;

        if (run < 1) for (let k = 0; k < 14; k++) s.px(60 + (Math.floor(t / 7) % 5) * 40 + run * 70 - k, 18 + run * 26 - k * 0.37, 0xffffff, night * (1 - k / 14) * (1 - run));
    }
    if (dawn > 1) {
        const up = dawn === 2 ? 0 : dawn === 3 ? 18 : 38 + Math.min(16, t * 0.5);
        const y = 142 - up + sink;

        for (let r = 60; r > 18; r -= 7) s.disc(196, y, r, 0xffd79a, 0.045 + dawn * 0.008);
        s.disc(196, y, 16, 0xffe2a0);
        s.disc(196, y, 13, 0xfff5d2);
    }
    wrap(L.layers[0], s, camX * 0.03, sink);
    wrap(L.layers[1], s, camX * 0.07 + t * 1.2, sink);
    wrap(L.layers[2], s, camX * 0.14 + t * 2.1, sink * 1.3);
    wrap(L.layers[3], s, camX * 0.26 + t * 3.4, sink * 1.6);
}
