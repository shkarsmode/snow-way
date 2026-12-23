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

export function drawText(s: Surface, text: string, x: number, y: number, rgb: number, style: TextStyle = {}): void {
    const scale = style.scale ?? 1;
    const width = textWidth(text, scale);
    let cx = Math.round(style.align === 'center' ? x - width / 2 : style.align === 'right' ? x - width : x);
    const alpha = style.alpha ?? 1;
    let index = 0;

    for (const ch of text) {
        const rows = glyph(ch);
        const lift = style.wave ? Math.round(Math.sin((style.time ?? 0) * 6 - index * 0.7) * style.wave) : 0;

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
