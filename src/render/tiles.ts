import { Cell } from '../sim/world';
import { Sprite } from './art';
import { INK, type Palette } from './palette';
import { blend, type Surface } from './surface';

/** The same number for the same place every time: grit, drips and seams stay where they are. */
export function hash(a: number, b: number, c = 0): number {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;

    h = Math.imul(h ^ (h >>> 13), 1274126177);

    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Cells that join up into one mass of rock when they touch. */
export function isSolidLook(cell: number): boolean {
    return cell === Cell.Rock || cell === Cell.Ice || cell === Cell.Crumble || cell === Cell.Fake || cell === Cell.BeltLeft || cell === Cell.BeltRight;
}

export const ICICLE = ['abbbbbbc', '.abbbbc.', '.abbbbc.', '..abbc..', '..abbc..', '...ac...', '...ac...', '...a....'];

export interface Shape {
    up: boolean;
    down: boolean;
    left: boolean;
    right: boolean;
    depth: number;
    seed: number;
    world: number;
    seam?: boolean;
    half?: 'left' | 'right';
}

type Painter = Pick<Surface, 'px'> | Sprite;

function put(t: Painter, x: number, y: number, rgb: number, a: number): void {
    if (t instanceof Sprite) t.px(x, y, rgb);
    else t.px(x, y, rgb, a);
}

/**
 * One block of the world: rock with snow on top, ice, crumbling snow or a fake. Snow sits on
 * whatever is open to the sky, edges catch the light on the left and fall into shade on the right,
 * and rock gets darker the deeper it lies.
 */
export function paintBlock(t: Painter, x: number, y: number, pal: Palette, kind: 'rock' | 'ice' | 'crumble' | 'fake' | 'crate', sh: Shape, alpha = 1): void {
    const deep = [pal.rock, blend(pal.rock, pal.rockDeep, 0.3), blend(pal.rock, pal.rockDeep, 0.6), blend(pal.rock, pal.rockDeep, 0.85)][Math.min(3, sh.depth)];
    const base = kind === 'ice' ? pal.ice : kind === 'crumble' ? blend(pal.rock, pal.rockLight, 0.35) : kind === 'crate' ? 0x5a3f5e : deep;
    const light = kind === 'ice' ? pal.iceLight : kind === 'crate' ? 0x7a5a72 : pal.rockLight;
    const dark = kind === 'ice' ? blend(pal.ice, pal.rockDark, 0.45) : kind === 'crate' ? 0x3b2840 : pal.rockDark;

    for (let yy = 0; yy < 8; yy++) {
        for (let xx = 0; xx < 8; xx++) {
            if (sh.half === 'left' && xx > 3) continue;
            if (sh.half === 'right' && xx < 4) continue;

            let c = base;

            // Rounded outer corners.
            if (!sh.up && !sh.left && xx === 0 && yy === 0) continue;
            if (!sh.up && !sh.right && xx === 7 && yy === 0) continue;
            if (!sh.down && !sh.left && xx === 0 && yy === 7) continue;
            if (!sh.down && !sh.right && xx === 7 && yy === 7) continue;

            if (!sh.left && xx === 0) c = light;
            if (!sh.right && xx === 7) c = dark;
            if (!sh.down && yy === 7) c = dark;
            if (sh.seam && ((!sh.left && xx === 0) || (!sh.right && xx === 7))) c = blend(c, pal.rockDeep, 0.5);

            if (kind === 'ice') {
                if ((xx + yy * 2 + Math.floor(sh.seed * 8)) % 9 === 0) c = light;
            } else if (kind === 'crate') {
                if (yy === 3 || yy === 4) c = blend(base, dark, 0.4);
                if (xx === 1 || xx === 6) c = light;
            } else {
                // Strata: short darker seams at two heights, offset in every block, and grit.
                const n = hash(xx, yy, Math.floor(sh.seed * 1e6));
                const seamRow = yy === 4 || (sh.depth > 0 && yy === 1);
                const seamFrom = Math.floor(sh.seed * 5);

                if (seamRow && xx >= seamFrom && xx < seamFrom + 3 + (yy % 2)) c = blend(c, dark, 0.55);
                else if (n < 0.06 && xx > 0 && xx < 7) c = blend(c, light, 0.45);
                else if (n > 0.94 && yy > 2) c = blend(c, dark, 0.5);
            }
            if (kind === 'crumble' && ((xx === 5 && yy === 2) || (xx === 4 && yy === 3) || (xx === 4 && yy === 4) || (xx === 3 && yy === 5) || (xx === 3 && yy === 6) || (xx === 2 && yy === 6))) c = blend(dark, pal.rockDeep, 0.5);

            put(t, x + xx, y + yy, c, alpha);
        }
    }

    if (!sh.up) {
        // Snow: two pixels thick, a ragged shaded edge, now and then a drip.
        for (let xx = 0; xx < 8; xx++) {
            if (sh.half === 'left' && xx > 3) continue;
            if (sh.half === 'right' && xx < 4) continue;

            const n = hash(xx, Math.floor(sh.seed * 977), 3);
            const edgeL = !sh.left && xx === 0;
            const edgeR = !sh.right && xx === 7;
            const top = kind === 'ice' ? pal.iceLight : pal.snow;

            if (!(edgeL || edgeR)) put(t, x + xx, y, top, alpha);
            put(t, x + xx, y + 1, top, alpha);
            if (n > 0.35 || edgeL) put(t, x + xx, y + 2, kind === 'ice' ? pal.ice : pal.snowShade, alpha);
            if (n > 0.86 && !edgeR && kind !== 'ice') put(t, x + xx, y + 3, pal.snowShade, alpha);
        }
        if (kind === 'fake') put(t, x + 3, y + 1, pal.snowShade, alpha);
    }
    if (!sh.down && sh.world > 0 && kind === 'rock' && sh.seed > 0.55) {
        // Icicles under ledges in the cold worlds.
        const ix = 1 + Math.floor(sh.seed * 6);

        put(t, x + ix, y + 8, pal.iceLight, alpha);
        if (sh.seed > 0.75) put(t, x + ix, y + 9, pal.ice, alpha);
    }
}

/** A piece of machinery: a riveted plate, with hazard stripes along its lower edge. */
export function paintSteel(s: Surface, x: number, y: number, sh: Shape): void {
    s.rect(x, y, 8, 8, INK.steelDark);
    if (!sh.up) s.rect(x, y, 8, 1, INK.steelLight);
    if (!sh.left) s.rect(x, y, 1, 8, INK.steel);
    if (!sh.right) s.rect(x + 7, y, 1, 8, 0x262a42);
    s.px(x + 2, y + 2, INK.steel);
    s.px(x + 5, y + 2, INK.steel);
    if (sh.down) return;
    for (let xx = 0; xx < 8; xx++) for (let yy = 5; yy < 8; yy++) s.px(x + xx, y + yy, (xx + yy + x) % 6 < 3 ? INK.setA : 0x262a42);
}

/** Spikes: two teeth to a tile, lit on one side. `out` slides them in and out of their tile. */
export function paintSpike(t: Painter, x: number, y: number, cell: Cell, out: number): void {
    const teeth = ['.#...#..', '.#...#..', '###.###.', '###.###.', '########'];
    const shift = Math.round((1 - out) * 8);

    for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 8; c++) {
            if (teeth[r][c] !== '#') continue;

            const colour = r === 4 ? INK.spikeDark : c === 0 || c === 4 || (r < 2 && (c === 1 || c === 5)) ? INK.spikeLight : INK.spike;
            let px: number;
            let py: number;

            switch (cell) {
                case Cell.SpikeUp:
                    px = c;
                    py = 3 + r + shift;
                    break;
                case Cell.SpikeDown:
                    px = 7 - c;
                    py = 4 - r - shift;
                    break;
                case Cell.SpikeLeft:
                    px = 3 + r + shift;
                    py = c;
                    break;
                default:
                    px = 4 - r - shift;
                    py = 7 - c;
                    break;
            }
            if (px < 0 || px > 7 || py < 0 || py > 7) continue;
            put(t, x + px, y + py, colour, 1);
        }
    }
}

/**
 * A conveyor belt: a dark tread whose cleats run the way it carries, over a casing with an arrow.
 * `run` is how far the tread has moved, in pixels, right is positive.
 */
export function paintBelt(s: Surface, x: number, y: number, way: 1 | -1, run: number, ends: { left: boolean; right: boolean }): void {
    const shift = ((Math.floor(run) % 4) + 4) % 4;

    for (let xx = 0; xx < 8; xx++) {
        if ((xx === 0 && ends.left) || (xx === 7 && ends.right)) {
            // Round the roller at the end of the line.
            s.px(x + xx, y + 1, INK.steelLight);
            s.px(x + xx, y + 2, INK.steelDark);
            s.px(x + xx, y + 3, INK.steel);
            continue;
        }

        const cleat = (xx - shift + 8) % 4 === 0;

        s.px(x + xx, y, cleat ? INK.steelLight : INK.steelDark);
        s.px(x + xx, y + 1, cleat ? INK.steel : 0x262a42);
        s.px(x + xx, y + 2, INK.steelDark);
        s.px(x + xx, y + 3, 0x262a42);
    }
    s.rect(x, y + 4, 8, 4, INK.steelDark);
    s.rect(x, y + 7, 8, 1, 0x262a42);
    // The arrow blinks along with the tread.
    for (let k = 0; k < 3; k++) {
        const ax = way > 0 ? x + 2 + k : x + 5 - k;

        s.px(ax, y + 5, INK.setA, 0.35 + 0.55 * (((run / 8) % 1 + 1) % 1));
    }
    s.px(way > 0 ? x + 3 : x + 4, y + 4, INK.setA, 0.45);
    s.px(way > 0 ? x + 3 : x + 4, y + 6, INK.setA, 0.45);
}

/**
 * A switch block. Solid it is a lit cube with its sign on it (a square for one set, a diamond for
 * the other); away it is four corners of a dotted outline. `pop` is 1 just after the swap.
 */
export function paintSwitch(s: Surface, x: number, y: number, b: boolean, solid: boolean, pop: number, blink: boolean): void {
    const mid = b ? INK.setB : INK.setA;
    const light = b ? INK.setBLight : INK.setALight;
    const dark = b ? INK.setBDark : INK.setADark;

    if (!solid) {
        const a = blink ? 0.95 : 0.62;

        // A dark ghost of the block, so that its corners show against snow and sky alike.
        s.rect(x, y, 8, 8, INK.shadow, 0.2);
        for (const [dx, dy] of [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2], [5, 0], [6, 0], [7, 0], [7, 1], [7, 2], [0, 5], [0, 6], [0, 7], [1, 7], [2, 7], [7, 5], [7, 6], [7, 7], [6, 7], [5, 7]]) s.px(x + dx, y + dy, light, a * 0.8);
        if (b) for (const [dx, dy] of [[3, 2], [4, 2], [2, 3], [5, 3], [2, 4], [5, 4], [3, 5], [4, 5]]) s.px(x + dx, y + dy, mid, a * 0.45);
        else for (const [dx, dy] of [[2, 2], [3, 2], [4, 2], [5, 2], [2, 3], [5, 3], [2, 4], [5, 4], [2, 5], [3, 5], [4, 5], [5, 5]]) s.px(x + dx, y + dy, mid, a * 0.4);

        return;
    }
    s.rect(x, y, 8, 8, mid);
    s.rect(x, y, 8, 1, light);
    s.rect(x, y + 1, 1, 6, light);
    s.rect(x + 7, y + 1, 1, 7, dark);
    s.rect(x, y + 7, 8, 1, dark);
    if (b) {
        s.rect(x + 3, y + 2, 2, 4, dark);
        s.rect(x + 2, y + 3, 4, 2, dark);
        s.rect(x + 3, y + 3, 2, 2, light);
    } else {
        s.rect(x + 2, y + 2, 4, 4, dark);
        s.rect(x + 3, y + 3, 2, 2, light);
    }
    if (blink) s.rect(x, y, 8, 8, 0xffffff, 0.28);
    if (pop > 0) s.rect(x - 1, y - 1, 10, 10, 0xffffff, pop * 0.55);
}
