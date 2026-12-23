import { INK } from './palette';
import { pack, type Surface } from './surface';

/** A small picture with holes, drawn once in a pose and then stamped, turned or tinted. */
export class Sprite {
    public readonly data: Int32Array;
    /** The same pixels ready to copy (0 where there is none), built when first needed. */
    private _packed: Uint32Array | null = null;

    constructor(
        public readonly w: number,
        public readonly h: number,
    ) {
        this.data = new Int32Array(w * h).fill(-1);
    }

    public clear(): void {
        this.data.fill(-1);
        this._packed = null;
    }

    public px(x: number, y: number, rgb: number): void {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
        this.data[y * this.w + x] = rgb;
        this._packed = null;
    }

    private _pack(): Uint32Array {
        if (this._packed) return this._packed;

        const out = new Uint32Array(this.w * this.h);

        for (let i = 0; i < out.length; i++) out[i] = this.data[i] < 0 ? 0 : pack(this.data[i]);

        return (this._packed = out);
    }

    public rows(rows: readonly string[], x: number, y: number, colours: Readonly<Record<string, number>>): void {
        for (let r = 0; r < rows.length; r++) {
            for (let c = 0; c < rows[r].length; c++) {
                const colour = colours[rows[r][c]];

                if (colour !== undefined) this.px(x + c, y + r, colour);
            }
        }
    }

    /**
     * Stamps the sprite so that its anchor (ax, ay) lands on (x, y). Mirrored or upside down it
     * turns round the anchor box (aw x ah), so the hero's feet stay where his box is.
     */
    public blit(
        s: Surface,
        x: number,
        y: number,
        o: { ax?: number; ay?: number; aw?: number; ah?: number; flipX?: boolean; flipY?: boolean; alpha?: number; tint?: number } = {},
    ): void {
        const ax = o.ax ?? 0;
        const ay = o.ay ?? 0;
        const aw = o.aw ?? this.w;
        const ah = o.ah ?? this.h;
        const alpha = o.alpha ?? 1;

        if (!o.flipX && !o.flipY && alpha >= 1 && o.tint === undefined) {
            // The common case, a plain stamp: copy whole pixels, skip the holes.
            const src = this._pack();
            const dst = s.data;
            const x0 = Math.round(x) - ax + s.ox;
            const y0 = Math.round(y) - ay + s.oy;

            for (let ly = Math.max(0, -y0); ly < this.h && y0 + ly < s.h; ly++) {
                const srow = ly * this.w;
                const drow = (y0 + ly) * s.w + x0;

                for (let lx = Math.max(0, -x0); lx < this.w && x0 + lx < s.w; lx++) {
                    const c = src[srow + lx];

                    if (c) dst[drow + lx] = c;
                }
            }

            return;
        }

        for (let ly = 0; ly < this.h; ly++) {
            for (let lx = 0; lx < this.w; lx++) {
                const c = this.data[ly * this.w + lx];

                if (c < 0) continue;

                const wx = o.flipX ? x + (2 * ax + aw - 1 - lx) - ax : x - ax + lx;
                const wy = o.flipY ? y + (2 * ay + ah - 1 - ly) - ay : y - ay + ly;

                s.px(wx, wy, o.tint ?? c, alpha);
            }
        }
    }
}

export function stamp(
    s: Surface,
    rows: readonly string[],
    x: number,
    y: number,
    colours: Readonly<Record<string, number>>,
    flipX = false,
    alpha = 1,
): void {
    const w = rows[0]?.length ?? 0;

    for (let r = 0; r < rows.length; r++) {
        for (let c = 0; c < rows[r].length; c++) {
            const colour = colours[rows[r][flipX ? w - 1 - c : c]];

            if (colour !== undefined) s.px(x + c, y + r, colour, alpha);
        }
    }
}

// --------------------------------------------------------------------------------- the hero

const HERO_COLOURS: Readonly<Record<string, number>> = {
    A: INK.heroLight,
    a: INK.hero,
    b: INK.heroShade,
    e: INK.eye,
    k: INK.blush,
    s: INK.scarf,
    t: INK.scarfShade,
    w: INK.ball,
    z: INK.ballShade,
    H: INK.hatLight,
    h: INK.hat,
};

/**
 * The body as drawn facing right, in four tempers: standing, blinking, squashed by a landing and
 * stretched by a jump. A rounded snow critter: light from the top left, one shade at the bottom
 * right, a scarf knotted at the back. Legs, the scarf's tail and the snowball are drawn apart.
 */
const BODY = {
    normal: { x: 3, y: 9, rows: ['..AAAA..', '.Aaaaaa.', 'Aaaaeaeb', 'aaaaeaeb', 'aaakaaak', 'tsssssss', '.bbbbbb.'] },
    blink: { x: 3, y: 9, rows: ['..AAAA..', '.Aaaaaa.', 'Aaaaaaab', 'aaaaeaeb', 'aaakaaak', 'tsssssss', '.bbbbbb.'] },
    squash: { x: 2, y: 10, rows: ['..AAAAAA..', '.Aaaaaeaeb', 'Aaaaaaaaab', 'aaaakaaaak', 'tsssssssss', '.bbbbbbbb.'] },
    stretch: { x: 4, y: 8, rows: ['.AAAA.', 'Aaaaab', 'Aaeaeb', 'aaeaeb', 'aaaaab', 'akaaak', 'tsssss', '.bbbb.'] },
} as const;

const BALL = ['.ww.', 'wwww', 'wwwz', '.zz.'];
const HAT = ['.Hhhh.', '.Hhhh.', '.ssss.', 'Hhhhhh'];

/** Everything about how the hero looks this frame. */
export interface HeroPose {
    readonly body: keyof typeof BODY;
    /** -1 legs tucked (rising), 0..3 waddle, 4 standing, 5 dangling (falling). */
    readonly legs: number;
    readonly bob: number;
    readonly ballX: number;
    readonly ballY: number;
    readonly carrying: boolean;
    /** Scarf tail: how far it streams back (0..3) and its flutter. */
    readonly tail: number;
    readonly flutter: number;
    /** The snowman's hat, for whoever has been through it all. */
    readonly hat?: boolean;
}

const HERO_SPRITE = new Sprite(14, 18);

/** Hero box (6 x 8) sits at local (4, 10) in the 14 x 18 sprite. */
export const HERO_ANCHOR = { ax: 4, ay: 10, aw: 6, ah: 8 } as const;

/** One leg: a hip, and a little boot pointing forward. `lift` raises the boot off the snow. */
function leg(sp: Sprite, hip: number, foot: number, lift: number, colour: number, boot: number): void {
    const footY = 17 - lift;

    for (let y = 16; y < footY; y++) sp.px(hip, y, colour);
    sp.px(foot, footY, boot);
    sp.px(foot + 1, footY, boot);
}

export function drawHero(
    s: Surface,
    x: number,
    y: number,
    pose: HeroPose,
    facing: 1 | -1,
    upsideDown: boolean,
    o: { alpha?: number; tint?: number } = {},
): void {
    const sp = HERO_SPRITE;
    const body = BODY[pose.body];
    const bob = pose.bob;

    sp.clear();

    // Legs first, so the body sits on them. Two of them, three pixels apart: a waddle.
    const c = INK.heroLegs;
    const boot = INK.heroShade;
    const back = 5;
    const front = 8;

    switch (pose.legs) {
        case -1:
            // Tucked up under him on the way up.
            sp.px(back, 16, boot);
            sp.px(back + 1, 16, boot);
            sp.px(front, 16, boot);
            sp.px(front + 1, 16, boot);
            break;
        case 5:
            // Dangling, boots pointing down and a little apart.
            sp.px(back - 1, 16, c);
            sp.px(back - 1, 17, boot);
            sp.px(front + 1, 16, c);
            sp.px(front + 1, 17, boot);
            break;
        case 0:
            leg(sp, back, back, 0, c, boot);
            leg(sp, front, front + 1, 1, c, boot);
            break;
        case 2:
            leg(sp, back, back - 1, 1, c, boot);
            leg(sp, front, front, 0, c, boot);
            break;
        default:
            leg(sp, back, back, 0, c, boot);
            leg(sp, front, front, 0, c, boot);
            break;
    }

    sp.rows(body.rows, body.x, body.y - bob, HERO_COLOURS);

    // The scarf's loose end, from the knot at his back: it hangs, streams and flaps.
    const knotY = body.y - bob + body.rows.findIndex((row: string): boolean => row.includes('t'));
    const knotX = body.x;
    const tail = Math.round(pose.tail);

    if (tail <= 0) {
        sp.px(knotX, knotY + 1, INK.scarfShade);
    } else {
        const wave = Math.round(Math.sin(pose.flutter) * 0.9);

        sp.px(knotX - 1, knotY, INK.scarf);
        if (tail > 1) sp.px(knotX - 2, knotY + wave, INK.scarfShade);
        if (tail > 2) sp.px(knotX - 2, knotY + wave - 1, INK.scarfShade);
    }

    if (pose.carrying) {
        const top = body.y - bob - 4;

        sp.rows(BALL, 5 + Math.round(pose.ballX), top + Math.round(pose.ballY), HERO_COLOURS);
        if (pose.hat) sp.rows(HAT, 4 + Math.round(pose.ballX), Math.max(0, top + Math.round(pose.ballY) - 3), HERO_COLOURS);
    } else if (pose.hat) sp.rows(HAT, 4, body.y - bob - 3, HERO_COLOURS);

    sp.blit(s, x, y, { ...HERO_ANCHOR, flipX: facing < 0, flipY: upsideDown, alpha: o.alpha, tint: o.tint });
}

// --------------------------------------------------------------------------------- the snowman

const SNOWMAN_COLOURS: Readonly<Record<string, number>> = {
    w: INK.ball,
    z: INK.ballShade,
    k: INK.coal,
    t: INK.twig,
    m: INK.hero,
    n: INK.heroShade,
    o: INK.carrot,
    h: INK.hat,
    y: INK.scarf,
    r: 0x9c2563,
    q: 0xffffff,
};

/** Headless, waiting for the snowball. 13 wide; the base sits on the ground. */
const SNOWMAN = [
    '...mmmmmmn...',
    '..wwwwwwwzz..',
    't.wwwwkwwzz.t',
    '.twwwwwwwzzt.',
    '..wwwwkwwzz..',
    '...wwwwwzz...',
    '..wwwwwwwzz..',
    '.wwwwwwwwwzz.',
    'wwwwwwkwwwwzz',
    'wwwwwwwwwwwzz',
    'wwwwwwwwwwzzz',
    '.wwwwwwwwzzz.',
    '..zzzzzzzzz..',
];

/** With the snowball for a head and a hat on it. */
const HEAD = ['....hhhhh....', '....hhhhh....', '....yyyyy....', '...hhhhhhh...', '....wwwww....', '...wwkwkwz...', '...wwwwoooz..', '....wwwzz....'];

/** The one that bites: a mouth full of ice. */
const MOUTH = ['..wkqkqkzz..', '..wkkkkkzz..'];

export function drawSnowman(s: Surface, x: number, y: number, o: { head?: boolean; bite?: number; wobble?: number; alpha?: number } = {}): void {
    const left = Math.round(x) - 6;
    const top = Math.round(y) - SNOWMAN.length;
    const lean = Math.round(o.wobble ?? 0);

    stamp(s, SNOWMAN, left + lean, top, SNOWMAN_COLOURS, false, o.alpha ?? 1);
    if (o.head) stamp(s, HEAD, left + lean, top - HEAD.length + 1, SNOWMAN_COLOURS, false, o.alpha ?? 1);
    if (o.bite && o.bite > 0) {
        stamp(s, MOUTH, left + lean + 1, top + 3, SNOWMAN_COLOURS);
        if (o.bite > 0.5) s.rect(left + lean + 3, top + 2, 6, 1, INK.coal);
    }
}

export const SNOWMAN_HEIGHT = SNOWMAN.length;

/** The top hat by itself, its brim resting on `y`. */
export function drawHat(s: Surface, cx: number, y: number): void {
    stamp(s, HEAD.slice(0, 4), Math.round(cx) - 6, Math.round(y) - 3, SNOWMAN_COLOURS);
}

/** The head by itself, turned by `turn` radians as it rolls. */
export function drawHead(s: Surface, cx: number, cy: number, turn: number): void {
    const at = (r: number, a: number, rgb: number): void => s.px(cx + Math.cos(a + turn) * r, cy + Math.sin(a + turn) * r, rgb);

    s.disc(cx, cy, 3.4, INK.ballShade);
    s.disc(cx - 0.4, cy - 0.5, 2.9, INK.ball);
    at(1.6, -1.9, INK.coal);
    at(1.8, -0.9, INK.coal);
    at(3, 0.15, INK.carrot);
    at(4, 0.15, INK.carrot);
}

const WHOLE = new Sprite(13, 16);

/** The snowman in the sun: `k` is 0 for a proud one and 1 for a puddle. The hat is drawn apart. */
export function drawMelting(s: Surface, x: number, y: number, k: number): number {
    if (WHOLE.data[8 * 13 + 6] < 0) {
        WHOLE.clear();
        WHOLE.rows(SNOWMAN, 0, 3, SNOWMAN_COLOURS);
        WHOLE.rows(HEAD.slice(4), 0, 0, SNOWMAN_COLOURS);
    }

    const h = Math.round(16 * (1 - k * 0.94));
    const spread = 1 + k * 0.8;
    const pool = Math.round(k * 17);

    if (pool > 1) {
        s.rect(x - pool, y - 1, pool * 2, 1, 0xd8f5ff);
        s.rect(x - pool + 2, y - 2, pool * 2 - 5, 1, 0xf6fbff, 0.8);
    }
    for (let r = 0; r < h; r++) {
        const from = Math.min(15, Math.floor(((r + 0.5) * 16) / h));
        // The lower it is, the wider it runs.
        const wide = 1 + (spread - 1) * (r / Math.max(1, h));

        for (let c = -11; c <= 11; c++) {
            const lc = Math.floor(6.5 + c / wide);
            const rgb = lc >= 0 && lc < 13 ? WHOLE.data[from * 13 + lc] : -1;

            if (rgb >= 0) s.px(x + c, y - h + r, rgb);
        }
    }
    if (k > 0.9) {
        s.px(x - 5, y - 2, INK.coal);
        s.px(x + 3, y - 2, INK.coal);
        s.rect(x + 7, y - 2, 3, 1, INK.carrot);
        s.rect(x - 13, y - 2, 4, 1, INK.twig);
    }

    // Where the hat rests.
    return y - h;
}

// --------------------------------------------------------------------------------- small things

const FLAKE = [
    ['...#...', '.#.#.#.', '..###..', '#######', '..###..', '.#.#.#.', '...#...'],
    ['.#...#.', '..#.#..', '.#####.', '..###..', '.#####.', '..#.#..', '.#...#.'],
];

export function drawFlake(s: Surface, cx: number, cy: number, t: number, alpha = 1): void {
    const frame = FLAKE[Math.floor(t * 3) % 2];

    s.disc(cx, cy, 5, INK.gold, 0.12 * alpha);
    stamp(s, frame, Math.round(cx) - 3, Math.round(cy) - 3, { '#': INK.gold }, false, alpha);
    s.px(Math.round(cx), Math.round(cy), INK.goldLight, alpha);
}

/** A tiny melted snowball, where the hero has died before. */
export function drawMark(s: Surface, x: number, y: number, alpha: number): void {
    s.rect(x - 1, y, 3, 1, INK.ball, alpha);
    s.px(x - 2, y, INK.ballShade, alpha);
    s.px(x + 2, y, INK.ballShade, alpha);
    s.px(x, y - 1, INK.ball, alpha * 0.8);
}

export function drawSpring(s: Surface, x: number, y: number, squeeze: number, pad: number, base: number): void {
    const h = Math.round(4 - squeeze * 2.5);

    s.rect(x + 1, y + 7, 6, 1, base);
    for (let i = 0; i < h; i++) s.rect(x + (i % 2 ? 2 : 3), y + 6 - i, 3, 1, 0x9aa4c8);
    s.rect(x, y + 6 - h, 8, 2, pad);
    s.rect(x + 1, y + 6 - h, 6, 1, INK.goldLight);
}
