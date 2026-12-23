import type { Surface } from './surface';

/**
 * A pixel font five pixels tall, drawn for this game: most letters three wide, the wide ones
 * five, so words keep their shape at this size.
 */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'],
    B: ['##.', '#.#', '##.', '#.#', '##.'],
    C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'],
    E: ['###', '#..', '##.', '#..', '###'],
    F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'],
    H: ['#.#', '#.#', '###', '#.#', '#.#'],
    I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..#', '..#', '..#', '#.#', '.#.'],
    K: ['#.#', '#.#', '##.', '#.#', '#.#'],
    L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'],
    N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
    O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
    P: ['##.', '#.#', '##.', '#..', '#..'],
    Q: ['.##.', '#..#', '#..#', '#.#.', '.#.#'],
    R: ['##.', '#.#', '##.', '#.#', '#.#'],
    S: ['.##', '#..', '.#.', '..#', '##.'],
    T: ['###', '.#.', '.#.', '.#.', '.#.'],
    U: ['#.#', '#.#', '#.#', '#.#', '###'],
    V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
    W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
    X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
    Z: ['###', '..#', '.#.', '#..', '###'],
    '0': ['.#.', '#.#', '#.#', '#.#', '.#.'],
    '1': ['.#.', '##.', '.#.', '.#.', '###'],
    '2': ['##.', '..#', '.#.', '#..', '###'],
    '3': ['##.', '..#', '.#.', '..#', '##.'],
    '4': ['#.#', '#.#', '###', '..#', '..#'],
    '5': ['###', '#..', '##.', '..#', '##.'],
    '6': ['.##', '#..', '##.', '#.#', '.#.'],
    '7': ['###', '..#', '.#.', '.#.', '.#.'],
    '8': ['.#.', '#.#', '.#.', '#.#', '.#.'],
    '9': ['.#.', '#.#', '.##', '..#', '##.'],
    ' ': ['..', '..', '..', '..', '..'],
    '.': ['.', '.', '.', '.', '#'],
    ',': ['.', '.', '.', '#', '#'],
    '!': ['#', '#', '#', '.', '#'],
    '?': ['##.', '..#', '.#.', '...', '.#.'],
    ':': ['.', '#', '.', '#', '.'],
    ';': ['.', '#', '.', '#', '#'],
    "'": ['#', '#', '.', '.', '.'],
    '"': ['#.#', '#.#', '...', '...', '...'],
    '-': ['...', '...', '###', '...', '...'],
    '+': ['...', '.#.', '###', '.#.', '...'],
    '=': ['...', '###', '...', '###', '...'],
    '/': ['..#', '..#', '.#.', '#..', '#..'],
    '%': ['#.#', '..#', '.#.', '#..', '#.#'],
    '(': ['.#', '#.', '#.', '#.', '.#'],
    ')': ['#.', '.#', '.#', '.#', '#.'],
    '<': ['..#', '.#.', '#..', '.#.', '..#'],
    '>': ['#..', '.#.', '..#', '.#.', '#..'],
    _: ['...', '...', '...', '...', '###'],
    '#': ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
    x: ['...', '#.#', '.#.', '#.#', '...'],
    // Arrows and marks, reached by these stand-ins.
    '{': ['.#..', '##..', '####', '##..', '.#..'], // left arrow
    '}': ['..#.', '..##', '####', '..##', '..#.'], // right arrow
    '^': ['.#.', '###', '#.#', '.#.', '.#.'], // up arrow
    '|': ['.#.', '.#.', '#.#', '###', '.#.'], // down arrow
    '*': ['..#..', '#.#.#', '.###.', '#.#.#', '..#..'], // snowflake
    '@': ['.#.#.', '#####', '#####', '.###.', '..#..'], // heart
    '~': ['#####', '#...#', '#.#.#', '#...#', '#####'], // a key cap
};

export interface TextStyle {
    readonly scale?: number;
    readonly shadow?: number | null;
    /** A thin rim all round, for small words over a busy picture. */
    readonly outline?: number | null;
    readonly align?: 'left' | 'center' | 'right';
    readonly alpha?: number;
    /** Lifts each letter by this many pixels at its own phase: a little wave. */
    readonly wave?: number;
    readonly time?: number;
}

function glyph(ch: string): readonly string[] {
    return GLYPHS[ch] ?? GLYPHS[ch.toUpperCase()] ?? GLYPHS['?'];
}

export function textWidth(text: string, scale = 1): number {
    let w = 0;

    for (const ch of text) w += (glyph(ch)[0].length + 1) * scale;

    return Math.max(0, w - scale);
}

export const TEXT_H = 5;

const liftOf = (style: TextStyle, index: number): number => (style.wave ? Math.round(Math.sin((style.time ?? 0) * 6 - index * 0.7) * style.wave) : 0);

/** Every empty pixel that touches a letter, once each, so that a thin rim can be see-through. */
function drawRim(s: Surface, text: string, x: number, y: number, style: TextStyle): void {
    let cx = x;
    let index = 0;

    for (const ch of text) {
        const rows = glyph(ch);
        const w = rows[0].length;
        const on = (r: number, c: number): boolean => r >= 0 && c >= 0 && r < rows.length && c < w && rows[r][c] === '#';
        const lift = liftOf(style, index);

        for (let r = -1; r <= rows.length; r++) {
            // The column between two letters belongs to the one on its left.
            for (let c = index ? 0 : -1; c <= w; c++) {
                if (on(r, c) || !(on(r - 1, c) || on(r + 1, c) || on(r, c - 1) || on(r, c + 1) || on(r - 1, c - 1))) continue;
                s.px(cx + c, y + r - lift, style.outline as number, 0.85 * (style.alpha ?? 1));
            }
        }
        cx += w + 1;
        index++;
    }
}

export function drawText(s: Surface, text: string, x: number, y: number, rgb: number, style: TextStyle = {}): void {
    const scale = style.scale ?? 1;
    const width = textWidth(text, scale);
    let cx = Math.round(style.align === 'center' ? x - width / 2 : style.align === 'right' ? x - width : x);
    const alpha = style.alpha ?? 1;
    let index = 0;

    if (style.outline !== undefined && style.outline !== null) drawRim(s, text, cx, Math.round(y), style);

    for (const ch of text) {
        const rows = glyph(ch);
        const lift = liftOf(style, index);

        for (let r = 0; r < rows.length; r++) {
            for (let c = 0; c < rows[r].length; c++) {
                if (rows[r][c] !== '#') continue;

                const px = cx + c * scale;
                const py = Math.round(y) + r * scale - lift;

                if (style.shadow !== undefined && style.shadow !== null) s.rect(px, py + scale, scale, scale, style.shadow, alpha);
                s.rect(px, py, scale, scale, rgb, alpha);
            }
        }
        cx += (rows[0].length + 1) * scale;
        index++;
    }
}
