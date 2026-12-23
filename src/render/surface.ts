/**
 * A picture of whole pixels. Everything in the game is drawn here, one colour per pixel, and
 * the page only scales it up: no smoothing anywhere, the same picture in every browser.
 * Colours are 0xRRGGBB; the buffer holds them the way ImageData wants them (ABGR).
 */
export class Surface {
    public readonly data: Uint32Array;
    /** Everything is drawn shifted by this much: the camera, for whatever belongs to the level. */
    public ox = 0;
    public oy = 0;

    constructor(
        public readonly w: number,
        public readonly h: number,
    ) {
        this.data = new Uint32Array(w * h);
    }

    public clear(rgb: number): void {
        this.data.fill(pack(rgb));
    }

    public shift(ox: number, oy: number): void {
        this.ox = ox;
        this.oy = oy;
    }

    /** Whether any of the box (as drawn, shift included) is in the picture. */
    public shows(x: number, y: number, w: number, h: number): boolean {
        return x + this.ox < this.w && x + w + this.ox > 0 && y + this.oy < this.h && y + h + this.oy > 0;
    }

    public px(x: number, y: number, rgb: number, a = 1): void {
        x = Math.floor(x + this.ox);
        y = Math.floor(y + this.oy);
        if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return;

        const i = y * this.w + x;

        this.data[i] = a >= 1 ? pack(rgb) : mix(this.data[i], rgb, a);
    }

    public rect(x: number, y: number, w: number, h: number, rgb: number, a = 1): void {
        let x0 = Math.round(x) + this.ox;
        let y0 = Math.round(y) + this.oy;
        let x1 = x0 + Math.round(w);
        let y1 = y0 + Math.round(h);

        if (x0 < 0) x0 = 0;
        if (y0 < 0) y0 = 0;
        if (x1 > this.w) x1 = this.w;
        if (y1 > this.h) y1 = this.h;
        if (x0 >= x1 || y0 >= y1 || a <= 0) return;

        const solid = pack(rgb);

        for (let yy = y0; yy < y1; yy++) {
            const row = yy * this.w;

            if (a >= 1) this.data.fill(solid, row + x0, row + x1);
            else for (let xx = x0; xx < x1; xx++) this.data[row + xx] = mix(this.data[row + xx], rgb, a);
        }
    }

    public hline(x0: number, x1: number, y: number, rgb: number, a = 1): void {
        this.rect(Math.min(x0, x1), y, Math.abs(x1 - x0) + 1, 1, rgb, a);
    }

    public vline(x: number, y0: number, y1: number, rgb: number, a = 1): void {
        this.rect(x, Math.min(y0, y1), 1, Math.abs(y1 - y0) + 1, rgb, a);
    }

    /** A filled disc, its edge decided pixel by pixel so it stays crisp at any size. */
    public disc(cx: number, cy: number, r: number, rgb: number, a = 1): void {
        const r2 = r * r;

        if (!this.shows(cx - r - 1, cy - r - 1, r * 2 + 2, r * 2 + 2)) return;
        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
                const dx = x + 0.5 - cx;
                const dy = y + 0.5 - cy;

                if (dx * dx + dy * dy <= r2) this.px(x, y, rgb, a);
            }
        }
    }

    /** A ring one pixel thick. */
    public ring(cx: number, cy: number, r: number, rgb: number, a = 1): void {
        const outer = r * r;
        const inner = (r - 1) * (r - 1);

        for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
            for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
                const dx = x + 0.5 - cx;
                const dy = y + 0.5 - cy;
                const d = dx * dx + dy * dy;

                if (d <= outer && d > inner) this.px(x, y, rgb, a);
            }
        }
    }

    public line(x0: number, y0: number, x1: number, y1: number, rgb: number, a = 1): void {
        x0 = Math.round(x0);
        y0 = Math.round(y0);
        x1 = Math.round(x1);
        y1 = Math.round(y1);

        const dx = Math.abs(x1 - x0);
        const dy = -Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;

        for (let guard = 0; guard < 2000; guard++) {
            this.px(x0, y0, rgb, a);
            if (x0 === x1 && y0 === y1) return;

            const e2 = 2 * err;

            if (e2 >= dy) {
                err += dy;
                x0 += sx;
            }
            if (e2 <= dx) {
                err += dx;
                y0 += sy;
            }
        }
    }

    /** Copies a band of columns, mirrored round its middle by `scale` (1 is as drawn, -1 mirrored). */
    public squeezeX(x0: number, x1: number, y0: number, y1: number, scale: number, back: number): void {
        const w = this.w;
        const copy = this.data.slice();
        const cx = (x0 + x1) / 2;
        const fill = pack(back);

        for (let y = Math.max(0, y0); y < Math.min(this.h, y1); y++) {
            const row = y * w;

            for (let x = x0; x < x1; x++) {
                if (Math.abs(scale) < 0.02) {
                    this.data[row + x] = fill;
                    continue;
                }

                const sx = Math.floor(cx + (x + 0.5 - cx) / scale);

                this.data[row + x] = sx >= x0 && sx < x1 ? copy[row + sx] : fill;
            }
        }
    }
}

export function pack(rgb: number): number {
    return (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | ((rgb >> 16) & 0xff)) >>> 0;
}

export function mix(under: number, rgb: number, a: number): number {
    const r0 = under & 0xff;
    const g0 = (under >> 8) & 0xff;
    const b0 = (under >> 16) & 0xff;
    const r = (rgb >> 16) & 0xff;
    const g = (rgb >> 8) & 0xff;
    const b = rgb & 0xff;

    return (
        (0xff000000 |
            ((b0 + (b - b0) * a) << 16) |
            ((g0 + (g - g0) * a) << 8) |
            (r0 + (r - r0) * a)) >>>
        0
    );
}

/** A colour part of the way to another, for gradients. */
export function blend(a: number, b: number, k: number): number {
    const r = ((a >> 16) & 0xff) + ((((b >> 16) & 0xff) - ((a >> 16) & 0xff)) * k);
    const g = ((a >> 8) & 0xff) + ((((b >> 8) & 0xff) - ((a >> 8) & 0xff)) * k);
    const bl = (a & 0xff) + (((b & 0xff) - (a & 0xff)) * k);

    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
}

/** Bayer 4x4 threshold, 0..1, for dithered gradients that look hand-placed rather than smooth. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function dither(x: number, y: number): number {
    return (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
}
