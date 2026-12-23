import { TILE } from '../sim/consts';
import type { Dir } from '../sim/defs';
import { DIRS, type Door } from '../sim/motion';
import { stamp } from './art';
import { drawText } from './font';
import { INK, PORTALS } from './palette';
import { blend, type Surface } from './surface';

/** The machinery and the lights: everything in a level that is neither ground nor alive. */

const LANTERN = {
    c: INK.steelDark,
    d: 0x262a42,
    l: INK.steelLight,
};

/** A lamp on a post, two tiles tall, or hanging upside down from a ceiling. `lit` is 0..1. */
export function drawLantern(s: Surface, x: number, y: number, hangs: boolean, lit: number, t: number): void {
    const up = hangs ? 1 : -1;
    const base = hangs ? y : y + TILE - 1;
    const at = (n: number): number => base + up * n;
    const head = at(11);

    if (lit > 0) {
        const breathe = 1 + Math.sin(t * 7 + x) * 0.05 + Math.sin(t * 3.1) * 0.05;

        s.disc(x + 4, head, 15 * lit * breathe, INK.setA, 0.09);
        s.disc(x + 4, head, 9 * lit * breathe, INK.setALight, 0.12);
    }
    s.rect(x + 1, at(0), 6, 1, LANTERN.d);
    s.rect(x + 2, at(1), 4, 1, LANTERN.c);
    for (let n = 2; n <= 7; n++) s.px(x + 3, at(n), n % 3 ? LANTERN.c : INK.steel);
    for (let n = 2; n <= 7; n++) s.px(x + 4, at(n), LANTERN.d);

    // The lamp: a cage four wide with the flame in it.
    s.rect(x + 1, at(8), 6, 1, LANTERN.c);
    s.rect(x + 1, Math.min(at(9), at(13)), 1, 5, LANTERN.c);
    s.rect(x + 6, Math.min(at(9), at(13)), 1, 5, LANTERN.c);
    s.rect(x + 2, at(14), 4, 1, LANTERN.c);
    s.rect(x + 3, at(15), 2, 1, LANTERN.l);
    if (lit <= 0) {
        s.rect(x + 2, Math.min(at(9), at(13)), 4, 5, 0x1a1236, 0.75);
        s.px(x + 3, at(9), INK.steel);

        return;
    }
    s.rect(x + 2, Math.min(at(9), at(13)), 4, 5, INK.setA, 0.85);

    const lick = Math.floor(t * 9 + x) % 3;

    s.rect(x + 3, Math.min(at(9), at(11)), 2, 3, INK.goldLight);
    s.px(x + 3 + (lick === 1 ? 1 : 0), at(12), INK.goldLight);
}

const BELL = ['..kk..', '.gggg.', '.ghgg.', '.ghgg.', 'ghgggd', 'dddddd', '..kk..'];

/** A little bell on a bracket; `swing` is -1..1 while it rings. */
export function drawBell(s: Surface, x: number, y: number, swing: number, t: number): void {
    const lean = Math.round(swing * 2);
    const glint = (t * 0.7 + x * 0.13) % 3 < 0.12;

    s.rect(x + 2, y, 4, 1, INK.steel);
    stamp(s, BELL, x + 1 + lean, y + 1, { g: INK.gold, h: INK.goldLight, d: INK.scarfShade, k: INK.steelDark });
    if (glint) s.px(x + 3 + lean, y + 2, 0xffffff);
    if (Math.abs(swing) > 0.1) {
        s.px(x - 2, y + 3, INK.goldLight, Math.abs(swing));
        s.px(x + 9, y + 3, INK.goldLight, Math.abs(swing));
    }
}

/** A lever: it leans towards the set of blocks that is solid now, and wears its colour. */
export function drawLever(s: Surface, x: number, y: number, on: boolean, since: number): void {
    const k = Math.min(1, since / 0.12);
    const tilt = (on ? 1 : -1) * (k * 2 - 1);
    const knob = on ? INK.setB : INK.setA;
    const kx = x + 3.5 + tilt * 3;

    s.line(x + 4, y + 6, kx + 0.5, y + 1, INK.steelLight);
    s.rect(kx - 0.5, y - 1, 3, 3, knob);
    s.px(kx - 0.5, y - 1, on ? INK.setBLight : INK.setALight);
    s.rect(x + 1, y + 6, 6, 2, INK.steelDark);
    s.rect(x + 2, y + 5, 4, 1, INK.steel);
}

/** A disc of ice with teeth, turning. */
export function drawSaw(s: Surface, x: number, y: number, r: number, t: number): void {
    const spin = t * 9;
    const teeth = r > 8 ? 12 : 8;

    s.disc(x, y, r - 1, INK.spikeDark);
    for (let k = 0; k < teeth; k++) {
        const a = spin + (k * Math.PI * 2) / teeth;

        for (let d = r - 2; d <= r + 0.5; d += 0.5) {
            const b = a + (d - r) * 0.09;

            s.px(x + Math.cos(b) * d, y + Math.sin(b) * d, d > r - 0.6 ? INK.spikeLight : INK.spike);
        }
    }
    s.disc(x, y, r - 2.4, 0xb9c4ea);
    s.disc(x - 0.6, y - 0.6, r - 3.6, 0xe9eeff);
    s.disc(x, y, 1.4, INK.steelDark);
    for (let k = 0; k < 2; k++) {
        const a = spin + k * Math.PI;

        s.px(x + Math.cos(a) * (r - 3.4), y + Math.sin(a) * (r - 3.4), INK.steel);
    }
}

/** The rail a saw runs on: a faint dotted line with a stop at each corner. */
export function drawRail(s: Surface, points: readonly (readonly [number, number])[], round: boolean, colour: number): void {
    const n = points.length;

    for (let i = 0; i < (round ? n : n - 1); i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % n];
        const x0 = ax * TILE + 4;
        const y0 = ay * TILE + 4;
        const x1 = bx * TILE + 4;
        const y1 = by * TILE + 4;
        const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4));

        for (let k = 0; k <= steps; k++) s.px(x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, colour, 0.5);
    }
    for (const [c, r] of points) s.rect(c * TILE + 3, r * TILE + 3, 2, 2, colour, 0.7);
}

/** A cannon in its block: the barrel glows as the next shard gets ready, or it is full of snow. */
export function drawCannon(s: Surface, x: number, y: number, dir: Dir, charge: number, jammed: number): void {
    const [dx, dy] = DIRS[dir];

    s.rect(x, y, 8, 8, INK.steelDark);
    s.rect(x, y, 8, 1, INK.steel);
    s.rect(x, y + 1, 1, 6, INK.steel);
    s.rect(x + 2, y + 2, 4, 4, 0x262a42);

    const bx = x + 2 + dx * 4;
    const by = y + 2 + dy * 4;
    const hot = jammed > 0 ? 0 : charge;

    s.rect(bx, by, 4, 4, INK.steel);
    s.rect(dx ? x + 4 + dx * 5 - (dx > 0 ? 0 : 1) : x + 1, dy ? y + 4 + dy * 5 - (dy > 0 ? 0 : 1) : y + 1, dx ? 1 : 6, dy ? 1 : 6, blend(INK.spikeDark, INK.spikeLight, hot));
    s.rect(x + 3, y + 3, 2, 2, blend(INK.steelDark, INK.spike, hot));
    if (jammed > 0) {
        const puff = Math.min(1, jammed);

        s.rect(bx + dx * 2, by + dy * 2, 4, 4, INK.ball, puff);
        s.px(bx + dx * 2 + 3, by + dy * 2 + 3, INK.ballShade, puff);
    }
}

/** A shard on its way, pointed at both ends, with a short trail. */
export function drawShot(s: Surface, x: number, y: number, vx: number, vy: number): void {
    const ux = Math.sign(vx);
    const uy = Math.sign(vy);

    for (let k = 1; k <= 5; k++) s.px(x - ux * (2 + k), y - uy * (2 + k), INK.spikeLight, 0.4 - k * 0.06);
    if (ux) {
        s.rect(x - 2, y - 1, 5, 2, INK.spikeLight);
        s.rect(x - 2, y, 5, 1, INK.spike);
        s.px(x + ux * 3, y, INK.spikeLight);
    } else {
        s.rect(x - 1, y - 2, 2, 5, INK.spikeLight);
        s.rect(x, y - 2, 1, 5, INK.spike);
        s.px(x, y + uy * 3, INK.spikeLight);
    }
}

/** One end of a portal: a slit of light with sparks going round, standing or lying flat. */
export function drawPortal(s: Surface, d: Door, tone: number, t: number, flash: number): void {
    const c = PORTALS[tone % PORTALS.length];
    const flat = d.dir === 'up' || d.dir === 'down';
    const cy = flat ? (d.dir === 'up' ? d.base - 1 : d.base) : d.base - TILE;

    s.disc(d.cx, cy, 11 + flash * 6, c.mid, 0.08 + flash * 0.1);
    if (flat) {
        const up = d.dir === 'up' ? -1 : 1;

        s.rect(d.cx - 7, cy, 14, 1, c.rim);
        s.rect(d.cx - 6, cy + up, 12, 1, c.mid);
        s.rect(d.cx - 4, cy + up * 2, 8, 1, c.core, 0.8);
        for (let k = 0; k < 5; k++) {
            const phase = (t * 1.1 + k / 5) % 1;

            s.px(d.cx - 6 + ((k * 7) % 12), cy + up * (2 + phase * 9), c.mid, 1 - phase);
        }

        return;
    }
    for (let y = -8; y < 8; y++) {
        const half = 3.4 * Math.sqrt(Math.max(0, 1 - ((y + 0.5) / 8) ** 2));
        const wob = Math.sin(t * 5 + y * 0.8) * 0.5;

        for (let x = -4; x < 4; x++) {
            const n = Math.abs(x + 0.5 + wob * 0.6);

            if (n > half) continue;
            s.px(d.cx + x, cy + y, n > half - 1 ? c.rim : n > half - 2 ? c.mid : c.core);
        }
    }
    for (let k = 0; k < 4; k++) {
        const a = t * 2.4 + (k * Math.PI) / 2;

        s.px(d.cx + Math.cos(a) * 5, cy + Math.sin(a) * 9, c.mid, 0.75);
    }
}

/** A plate in the floor: it glows amber, and sinks under a foot. */
export function drawPlate(s: Surface, x: number, y: number, down: boolean): void {
    s.rect(x, y + 7, 8, 1, INK.steelDark);
    s.rect(x + 1, y + (down ? 6 : 5), 6, down ? 1 : 2, down ? INK.hero : INK.setA);
    if (!down) s.rect(x + 1, y + 5, 6, 1, INK.setALight);
}

/** A tile of a door: a striped shutter that rolls up out of the way. */
export function drawDoor(s: Surface, x: number, y: number, open: number, top: boolean): void {
    const h = Math.round(8 * (1 - open));

    for (let yy = 0; yy < h; yy++) {
        const row = (yy + Math.round(open * 8)) % 4;

        s.rect(x + 1, y + yy, 6, 1, row === 0 ? INK.steelLight : row === 3 ? INK.steelDark : INK.steel);
    }
    s.rect(x, y, 1, 8, INK.steelDark);
    s.rect(x + 7, y, 1, 8, INK.steelDark);
    if (top) s.rect(x, y - 1, 8, 2, INK.setA);
}

/** The loading bar: its frame, what has loaded, and how much of it that is. */
export function drawBar(s: Surface, x0: number, x1: number, y: number, left: number, right: number, t: number): void {
    s.rect(x0 - 2, y - 1, x1 - x0 + 4, 9, INK.panel, 0.55);
    s.rect(x0 - 2, y - 1, x1 - x0 + 4, 1, INK.textDim, 0.4);
    s.rect(x0 - 2, y + 8, x1 - x0 + 4, 1, INK.textDim, 0.4);
    s.rect(x0 - 3, y, 1, 8, INK.textDim, 0.4);
    s.rect(x1 + 2, y, 1, 8, INK.textDim, 0.4);
    if (right > left) {
        s.rect(left, y, right - left, 8, INK.hero);
        s.rect(left, y, right - left, 1, INK.heroLight);
        s.rect(left, y + 6, right - left, 2, INK.heroShade);
        for (let x = left - ((Math.floor(t * 20) + left) % 10); x < right; x += 10) {
            for (let k = 0; k < 5; k++) if (x + k >= left && x + k + 2 < right) s.rect(x + k, y + 5 - k, 2, 1, INK.heroLight, 0.4);
        }
    }

    const percent = Math.min(99, Math.floor(((right - x0) / (x1 - x0)) * 100));

    drawText(s, `LOADING... ${Math.max(0, percent)}%`, x0, y - 9, INK.text, { alpha: 0.9 });
}

const CRYSTALS = ['...a....', '..ab..a.', '..abc.ab', 'a.abc.ab', 'abababcb', 'abcabcbc'];

/** A cluster of crystals growing out of the ground, breathing light. */
export function drawGlow(s: Surface, x: number, y: number, tone: number, t: number): void {
    const c = PORTALS[tone % PORTALS.length];
    const k = 0.75 + 0.25 * Math.sin(t * 1.4 + x);

    s.disc(x + 4, y + 4, 10, c.mid, 0.1 * k);
    stamp(s, CRYSTALS, x, y + 2, { a: blend(c.mid, c.core, k), b: c.mid, c: c.rim });
}
