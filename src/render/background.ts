import { VIEW_H, VIEW_W } from '../sim/consts';
import { Sprite } from './art';
import type { Palette } from './palette';
import { blend, dither, type Surface } from './surface';

/** A small seeded random generator: the same mountains on every visit. */
export function rng(seed: number): () => number {
    let s = seed >>> 0 || 1;

    return (): number => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;

        return (s >>> 0) / 4294967296;
    };
}

interface Layers {
    sky: Uint32Array;
    far: Sprite;
    near: Sprite;
    stars: { x: number; y: number; phase: number; big: boolean }[];
}

const cache = new Map<number, Layers>();
const PAD = 24;

function skyGradient(world: number, p: Palette): Uint32Array {
    const s = new Uint32Array(VIEW_W * VIEW_H);
    const bands = p.sky;
    const STEPS = 5;

    for (let y = 0; y < VIEW_H; y++) {
        // The light gathers towards the horizon in the open worlds, evenly in the cave.
        const t = world === 1 ? y / VIEW_H : Math.pow(y / (VIEW_H * 0.78), 1.25);
        const f = Math.min(bands.length - 1.001, Math.max(0, t * (bands.length - 1)));
        const i = Math.floor(f);
        const q = (f - i) * STEPS;
        const lo = Math.floor(q);
        const k = q - lo;

        for (let x = 0; x < VIEW_W; x++) {
            // Smooth in steps, and only the seam between two steps is dithered.
            const step = k > dither(x, y) ? lo + 1 : lo;
            const c = blend(bands[i], bands[i + 1], step / STEPS);

            s[y * VIEW_W + x] = (0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff)) >>> 0;
        }
    }

    return s;
}

function mountains(p: Palette, seed: number, base: number, height: number, jag: number): Sprite {
    const w = VIEW_W + PAD * 2;
    const sp = new Sprite(w, VIEW_H);
    const r = rng(seed);
    const peaks: { x: number; h: number; s: number }[] = [];

    for (let x = -20; x < w + 20; x += 34 + r() * 40) peaks.push({ x, h: height * (0.55 + r() * 0.45), s: 0.55 + r() * 0.35 });

    for (let x = 0; x < w; x++) {
        let top = VIEW_H;

        for (const pk of peaks) top = Math.min(top, base - pk.h + Math.abs(x - pk.x) * pk.s);
        top += Math.round((r() - 0.5) * jag);

        let apex = VIEW_H;

        for (const pk of peaks) if (Math.abs(x - pk.x) * pk.s < pk.h) apex = Math.min(apex, base - pk.h);

        const cap = Math.max(0, 7 - (top - apex) * 0.45);

        for (let y = Math.max(0, Math.round(top)); y < VIEW_H; y++) {
            const snowy = y < top + cap && (y - top) < 9;

            sp.px(x, y, snowy ? p.farSnow : p.far);
        }
    }

    return sp;
}

function hills(p: Palette, seed: number, base: number): Sprite {
    const w = VIEW_W + PAD * 2;
    const sp = new Sprite(w, VIEW_H);
    const r = rng(seed);
    const a = r() * 6;
    const b = r() * 6;
    const ridge: number[] = [];

    for (let x = 0; x < w; x++) {
        const y = Math.round(base + Math.sin(x * 0.021 + a) * 7 + Math.sin(x * 0.053 + b) * 3);

        ridge.push(y);
        for (let yy = y; yy < VIEW_H; yy++) sp.px(x, yy, p.near);
    }

    // Pines along the ridge: a stack of widening rows, so they read as firs and not as triangles.
    for (let x = 4; x < w - 4; x += 5 + Math.floor(r() * 9)) {
        const h = 6 + Math.floor(r() * 8);
        const y0 = ridge[x] + 1;

        for (let i = 0; i < h; i++) {
            const half = Math.floor((i % 3 === 2 ? i * 0.32 : i * 0.42) + 0.5);

            for (let dx = -half; dx <= half; dx++) sp.px(x + dx, y0 - h + i, p.trees);
        }
        sp.px(x, y0, p.trees);
    }

    return sp;
}

function caveWall(p: Palette, seed: number, depth: number): Sprite {
    const w = VIEW_W + PAD * 2;
    const sp = new Sprite(w, VIEW_H);
    const r = rng(seed);
    const colour = depth ? p.near : p.far;

    for (let x = 0; x < w; x += 2 + Math.floor(r() * 5)) {
        const len = (depth ? 20 : 34) + r() * (depth ? 30 : 46);
        const width = 2 + r() * (depth ? 6 : 9);

        for (let y = 0; y < len; y++) {
            const half = width * (1 - y / len);

            for (let dx = -half; dx <= half; dx++) sp.px(Math.round(x + dx), y, colour);
        }

        const up = (depth ? 16 : 26) + r() * (depth ? 24 : 40);

        for (let y = 0; y < up; y++) {
            const half = width * 1.2 * (1 - y / up);

            for (let dx = -half; dx <= half; dx++) sp.px(Math.round(x + dx), VIEW_H - 1 - y, colour);
        }
    }

    return sp;
}

function layers(world: number, p: Palette): Layers {
    const hit = cache.get(world);

    if (hit) return hit;

    const r = rng(world * 977 + 13);
    const stars: Layers['stars'] = [];

    for (let i = 0; i < (world === 1 ? 26 : 70); i++) {
        stars.push({ x: Math.floor(r() * VIEW_W), y: Math.floor(r() * (world === 1 ? VIEW_H : 92)), phase: r() * 7, big: r() < 0.12 });
    }

    const built: Layers =
        world === 1
            ? { sky: skyGradient(world, p), far: caveWall(p, 41, 0), near: caveWall(p, 73, 1), stars }
            : {
                  sky: skyGradient(world, p),
                  far: mountains(p, world * 31 + 7, world === 2 ? 118 : 112, world === 2 ? 66 : 48, 1.4),
                  near: hills(p, world * 53 + 11, world === 2 ? 128 : 124),
                  stars,
              };

    cache.set(world, built);

    return built;
}

/**
 * The sky and everything far away. `lean` is where the hero is across the screen, -1..1: the far
 * layers slide a little against him, so the flat picture has depth.
 */
export function drawBackground(s: Surface, world: number, p: Palette, t: number, lean: number): void {
    const L = layers(world, p);

    s.data.set(L.sky);

    for (const st of L.stars) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.9 + st.phase));

        if (world === 1) {
            // Crystals in the cave walls, breathing light.
            s.px(st.x, st.y, p.glow, tw * 0.55);
            s.px(st.x, st.y - 1, p.glow, tw * 0.25);
            s.px(st.x, st.y + 1, p.glow, tw * 0.25);
            continue;
        }
        s.px(st.x, st.y, 0xffffff, tw * (st.big ? 0.95 : 0.6));
        if (st.big) {
            s.px(st.x - 1, st.y, 0xffffff, tw * 0.3);
            s.px(st.x + 1, st.y, 0xffffff, tw * 0.3);
            s.px(st.x, st.y - 1, 0xffffff, tw * 0.3);
            s.px(st.x, st.y + 1, 0xffffff, tw * 0.3);
        }
    }

    if (world === 0) {
        // A low, big moon with a soft halo.
        const mx = 256 - lean * 3;
        const my = 40;

        for (let rr = 26; rr > 15; rr -= 3) s.disc(mx, my, rr, p.glow, 0.035);
        s.disc(mx, my, 13, 0xfff1df);
        s.disc(mx + 4, my - 3, 3, 0xf6dcc8);
        s.disc(mx - 4, my + 4, 2, 0xf6dcc8);
        s.px(mx - 6, my - 4, 0xf6dcc8);
    } else if (world === 2) {
        drawAurora(s, t, p);
    } else {
        // Light falling through cracks in the cave roof.
        for (let i = 0; i < 3; i++) {
            const x0 = 60 + i * 95 + Math.sin(t * 0.2 + i) * 4;

            for (let y = 0; y < VIEW_H; y++) {
                const a = 0.05 * (1 - y / VIEW_H) * (0.7 + 0.3 * Math.sin(t * 0.7 + i * 2));

                s.rect(x0 + y * 0.35, y, 10 - y * 0.03, 1, p.glow, a);
            }
        }
    }

    L.far.blit(s, -PAD - Math.round(lean * 4), 0);
    if (world !== 1) {
        // Haze between the ranges: the far one is lighter, as if seen through cold air.
        for (let y = 60; y < VIEW_H; y++) {
            const k = Math.max(0, 1 - Math.abs(y - (world === 2 ? 112 : 104)) / 30);

            s.rect(0, y, VIEW_W, 1, blend(p.sky[3], p.glow, 0.2), k * 0.12);
        }
    }
    L.near.blit(s, -PAD - Math.round(lean * 9), 0);
}

function drawAurora(s: Surface, t: number, p: Palette): void {
    for (let x = 0; x < VIEW_W; x++) {
        const centre = 36 + Math.sin(x * 0.018 + t * 0.25) * 11 + Math.sin(x * 0.047 - t * 0.4) * 5;
        const strength = 0.55 + 0.45 * Math.sin(x * 0.031 + t * 0.6);
        const colour = blend(p.glow, 0x9b6bff, 0.5 + 0.5 * Math.sin(x * 0.012 - t * 0.15));

        for (let dy = -4; dy < 34; dy++) {
            const y = Math.round(centre + dy);
            const fall = dy < 0 ? (4 + dy) / 4 : Math.pow(1 - dy / 34, 1.6);
            const a = fall * strength * 0.42 * (0.75 + 0.25 * dither(x, y));

            if (a > 0.01) s.px(x, y, colour, a);
        }
    }
}
