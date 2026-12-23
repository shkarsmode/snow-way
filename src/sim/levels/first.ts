import type { LevelDef } from '../defs';

type Part = string | readonly [number, string];

/** One row of a map, written as runs ([count, char]) and literal bits; always 40 wide. */
function L(...parts: Part[]): string {
    const row = parts.map((p: Part): string => (typeof p === 'string' ? p : p[1].repeat(p[0]))).join('');

    if (row.length !== 40) throw new Error(`row of ${row.length}: ${row}`);

    return row;
}

const SKY = L([40, '.']);
const ROCK = L([40, '#']);

/** A level written from its lowest interesting row down to the bottom: sky is added above. */
function map(...rows: string[]): string[] {
    const out = [...rows];

    while (out.length < 22) out.unshift(SKY);

    return out;
}

function repeat(row: string, n: number): string[] {
    return Array.from({ length: n }, (): string => row);
}

/** Worlds one to three: one screen each, one idea each. */
export const FIRST: readonly LevelDef[] = [
    // ------------------------------------------------------------------ 1. the snowfield

    // Walk to the snowman. Something comes out of the ground right in front of him.
    {
        name: 'HELLO',
        world: 0,
        par: 5.5,
        map: map(
            L([24, '.'], '*', [15, '.']),
            L([23, '.'], '---', [14, '.']),
            SKY,
            SKY,
            L([20, '.'], '##', [18, '.']),
            L([3, '.'], 'S', [8, '.'], '#', [7, '.'], '##', [10, '.'], 'aa', [3, '.'], 'G', [2, '.']),
            ...repeat(ROCK, 6),
        ),
        objects: [
            { kind: 'text', at: [2, 13], text: '{ } MOVE' },
            { kind: 'text', at: [8, 11], text: 'SPACE JUMP', touch: '^ JUMP' },
            { kind: 'spikes', group: 'a', when: { enter: [30, 8, 31, 15] } },
        ],
        route: [[37, 15]],
    },

    // The snow gives way a moment after you step on it: keep moving.
    {
        name: 'TRUST',
        world: 0,
        par: 5.5,
        map: map(
            L([13, '.'], '*', [26, '.']),
            L([12, '.'], '---', [25, '.']),
            SKY,
            L([2, '.'], 'S', [17, '.'], '^', [6, '.'], 'a', [8, '.'], 'G', [3, '.']),
            L([6, '#'], [28, '%'], [6, '#']),
            ...repeat(L([6, '#'], [28, '.'], [6, '#']), 3),
            L([6, '#'], [28, '^'], [6, '#']),
            ROCK,
        ),
        objects: [
            { kind: 'text', at: [2, 12], text: 'SAFE' },
            { kind: 'spikes', group: 'a', when: { enter: [25, 8, 26, 15] } },
        ],
        route: [[36, 15]],
    },

    // The snowman does not want to be found.
    {
        name: 'SHY',
        world: 0,
        par: 5.5,
        map: map(
            L([2, '.'], 'S', [11, '.'], 'G', [24, '.'], '*'),
            L([18, '#'], [4, '.'], [6, '#'], 'bbbb', [8, '#']),
            ...repeat(L([18, '#'], [4, '.'], [6, '#'], [4, '.'], [8, '#']), 3),
            L([18, '#'], [4, '^'], [6, '#'], [4, '.'], [8, '#']),
            L([28, '#'], [4, '.'], [8, '#']),
        ),
        objects: [
            { kind: 'flee', when: { enter: [10, 8, 13, 15] }, to: [25, 15] },
            { kind: 'flee', id: 'f2', when: { enter: [22, 8, 24, 15] }, to: [36, 15] },
            { kind: 'say', when: { after: 'f2', wait: 0.45 }, text: 'NOPE' },
            { kind: 'mover', group: 'b', when: { stand: 'b' }, delay: 0.05, path: [[0, 9, 24]] },
            { kind: 'say', when: { enter: [33, 8, 34, 15] }, text: 'FINE.' },
        ],
        route: [[23, 15], [36, 15]],
    },

    // Blocks fall from the ledge above. Run under them, or ride one up and walk over the top.
    {
        name: 'LOOK UP',
        world: 0,
        par: 7,
        map: map(
            L([21, '.'], '*', [8, '.'], 'd', [9, '.']),
            ...repeat(L([9, '.'], '###', 'aa', '####', 'bb', '####', 'cc', '######', [8, '.']), 3),
            SKY,
            SKY,
            SKY,
            L([3, '.'], 'S', [32, '.'], 'G', [3, '.']),
            ...repeat(ROCK, 6),
        ),
        objects: [
            { kind: 'text', at: [2, 13], text: 'NO STOPPING' },
            { kind: 'mover', group: 'a', when: { enter: [12, 12, 13, 15] }, delay: 0.2, path: [[0, 4, 32, 0.55], [0, -4, 3]], rearm: true },
            { kind: 'mover', group: 'b', when: { enter: [18, 12, 19, 15] }, delay: 0.2, path: [[0, 4, 32, 0.55], [0, -4, 3]], rearm: true },
            { kind: 'mover', group: 'c', when: { enter: [21, 12, 23, 15] }, path: [[0, 4, 32, 0.7], [0, -4, 2.6]], rearm: true },
            { kind: 'spikes', group: 'd', when: { enter: [26, 4, 28, 8] } },
        ],
        route: [[16, 15], [21, 15], [27, 15]],
    },

    // The sign is lying, the ground is lying, and the stepping stones are not much better.
    {
        name: 'LIES',
        world: 0,
        par: 5.5,
        map: map(
            L([20, '.'], '*', [19, '.']),
            L([24, '.'], '??', [14, '.']),
            SKY,
            SKY,
            L([19, '.'], '%%', [19, '.']),
            L([13, '.'], '##', [10, '.'], 'XX', [13, '.']),
            SKY,
            L([3, '.'], 'S', [32, '.'], 'G', [3, '.']),
            L([10, '#'], [21, 'X'], [9, '#']),
            ...repeat(L([10, '#'], [21, '.'], [9, '#']), 3),
            L([10, '#'], [21, '^'], [9, '#']),
            ROCK,
        ),
        objects: [{ kind: 'text', at: [1, 12], text: 'THE FLOOR IS FINE', tone: 'snow' }],
        route: [[13, 12], [19, 11], [24, 8], [34, 15]],
    },

    // ------------------------------------------------------------------ 2. the ice cave

    // Ice under your feet, icicles over your head.
    {
        name: 'SLIPPERY',
        world: 1,
        par: 6,
        map: [
            ...repeat(ROCK, 6),
            L([9, '.'], 'a', [19, '.'], 'b', [5, '.'], 'c', [4, '.']),
            ...repeat(SKY, 4),
            L([16, '.'], '*', [23, '.']),
            ...repeat(SKY, 3),
            L([2, '.'], 'S', [34, '.'], 'G', [2, '.']),
            L([5, '#'], [10, '='], [3, '.'], [5, '='], [4, '.'], [13, '#']),
            L([15, '#'], '^^^', [5, '#'], '^^^^', [13, '#']),
            ...repeat(ROCK, 4),
        ],
        objects: [
            { kind: 'mover', group: 'a', look: 'icicle', when: { enter: [8, 7, 10, 15] }, delay: 0.08, path: [[0, 9, 30]] },
            { kind: 'mover', group: 'b', look: 'icicle', when: { enter: [28, 7, 30, 15] }, delay: 0.08, path: [[0, 9, 30]] },
            { kind: 'mover', group: 'c', look: 'icicle', when: { enter: [32, 7, 33, 15] }, path: [[0, 9, 30]] },
        ],
        route: [[16, 12], [24, 12], [31, 15]],
    },

    // Up is down, past the blue light. Mind the ceiling: it is the floor now.
    {
        name: 'UPSIDE DOWN',
        world: 1,
        par: 6,
        map: [
            ROCK,
            ROCK,
            ROCK,
            L([16, '#'], 'vv', [22, '#']),
            L([16, '#'], '..', '###', 'vvv', '#', '*.', [13, '#']),
            L([16, '#'], '..', '###', '%%%', '#', '..', [13, '#']),
            ...repeat(SKY, 9),
            L([2, '.'], 'S', [9, '.'], [20, '^'], [4, '.'], 'G', [3, '.']),
            ...repeat(ROCK, 6),
        ],
        objects: [
            { kind: 'gravity', zone: [9, 6, 10, 15], dir: -1 },
            { kind: 'gravity', zone: [30, 6, 31, 15], dir: 1 },
        ],
        route: [[13, 6], [24, 6], [33, 15]],
    },

    // A platform that will not wait for you, and a spring with spikes over it.
    {
        name: 'BOING',
        world: 1,
        par: 6.5,
        map: [
            ...repeat(ROCK, 4),
            SKY,
            SKY,
            SKY,
            L([19, '.'], [5, '#'], [16, '.']),
            L([18, '.'], '*', '.', 'vvv', [17, '.']),
            SKY,
            L([24, '.'], '###', [13, '.']),
            SKY,
            SKY,
            L([30, '.'], 'cc', [8, '.']),
            L([8, '.'], 'aaa', [10, '.'], '.T', [17, '.']),
            L([2, '.'], 'S', [17, '.'], '##', [16, '.'], 'G', '.'),
            ...repeat(L([6, '#'], [14, '.'], '##', [14, '.'], [4, '#']), 4),
            L([6, '#'], [14, '^'], '##', [14, '^'], [4, '#']),
            ROCK,
        ],
        objects: [
            { kind: 'mover', group: 'a', look: 'crate', path: [[8, 0, 3.2, 0.5], [-8, 0, 3.2, 0.5]], loop: true },
            { kind: 'mover', group: 'c', look: 'crate', when: { stand: 'c' }, delay: 0.14, path: [[0, 12, 22]] },
        ],
        route: [[16, 13], [20, 14], [25, 9], [30, 12]],
    },

    // You took the snowball. The mountain wants it back.
    {
        name: 'KARMA',
        world: 1,
        par: 6,
        map: [
            ...repeat(ROCK, 7),
            SKY,
            SKY,
            SKY,
            L([22, '.'], '*', [17, '.']),
            SKY,
            SKY,
            SKY,
            L([20, '.'], '##', [18, '.']),
            L([2, '.'], 'S', [6, '.'], '#', [10, '.'], '##', [9, '.'], 'a', [5, '.'], 'G', [2, '.']),
            L([14, '#'], '...', [8, '#'], '%%%%', [11, '#']),
            L([14, '#'], '^^^', [8, '#'], '....', [11, '#']),
            L([25, '#'], '....', [11, '#']),
            L([25, '#'], '^^^^', [11, '#']),
            ROCK,
            ROCK,
        ],
        objects: [
            { kind: 'chaser', id: 'ball', when: { enter: [5, 7, 6, 15] }, row: 16, speed: 66, radius: 18, grow: 1.4, maxRadius: 27, startX: -30 },
            { kind: 'text', at: [3, 11], text: 'RUN', tone: 'warn', when: { after: 'ball' } },
            { kind: 'spikes', group: 'a', when: { enter: [28, 7, 29, 15] } },
        ],
        route: [[13, 15], [22, 13], [30, 15]],
    },

    // A snowman right by the start. Too easy? Then a clear that is not one.
    {
        name: 'IMPOSTOR',
        world: 1,
        par: 8.5,
        map: [
            ROCK,
            ROCK,
            ROCK,
            L([15, '#'], [11, 't'], [14, '#']),
            ...repeat(SKY, 6),
            L([4, '.'], '*', [35, '.']),
            SKY,
            SKY,
            L([4, '.'], '?', [35, '.']),
            SKY,
            L([2, '.'], 'S', [5, '.'], 'F', [27, '.'], 'G', [3, '.']),
            L([14, '#'], [13, '.'], [13, '#']),
            ...repeat(L([14, '#'], [13, '.'], [13, '#']), 3),
            L([14, '#'], [13, '^'], [13, '#']),
            ROCK,
        ],
        objects: [
            { kind: 'fakeclear', id: 'fc', when: { enter: [11, 4, 13, 15] } },
            { kind: 'mover', group: 't', look: 'letters', text: 'NOT YET LOL', when: { after: 'fc', wait: 1.5 }, path: [[0, 13, 15]] },
            { kind: 'say', when: { enter: [31, 4, 33, 15] }, text: 'FINALLY.' },
        ],
        route: [[12, 15], [20, 15], [35, 15]],
    },

    // ------------------------------------------------------------------ 3. the peak

    // The wind comes in gusts. Wait for the calm; over there, it blows twice as hard.
    {
        name: 'GUSTS',
        world: 2,
        par: 7,
        map: [
            ...repeat(SKY, 9),
            L([17, '.'], '*', [22, '.']),
            SKY,
            SKY,
            L([28, '.'], '###', [9, '.']),
            L([16, '.'], '###', [9, '.'], '###', [9, '.']),
            L([16, '.'], '###', [3, '.'], '###', [3, '.'], '###', [6, '.'], 'G', [2, '.']),
            L([2, '.'], 'S', [7, '.'], '###', 'ppp', '###', [3, '.'], '###', [3, '.'], '###', [2, '.'], [7, '#']),
            ...repeat(L([6, '#'], [4, '.'], '###', [3, '.'], '###', [3, '.'], '###', [3, '.'], '###', [2, '.'], [7, '#']), 6),
        ],
        objects: [
            { kind: 'text', at: [1, 12], text: 'MIND THE WIND' },
            { kind: 'wind', zone: [0, 0, 32, 21], speed: -55, beat: [1.7, 1.2, 0.3] },
            { kind: 'wind', zone: [33, 0, 39, 21], speed: -95, beat: [1.7, 1.2, 0.3] },
            { kind: 'block', group: 'p', label: 'PITY', minDeaths: 15 },
        ],
        route: [[11, 14], [17, 12], [23, 13], [29, 11], [36, 14]],
    },

    // Nothing weird here. Except your feet.
    {
        name: 'LEFT IS RIGHT',
        world: 2,
        par: 6,
        map: map(
            L([19, '.'], '*', [20, '.']),
            SKY,
            L([16, '.'], '##', [8, '.'], '##', [12, '.']),
            L([11, '.'], '##', [8, '.'], '##', [17, '.']),
            L([2, '.'], 'S', [34, '.'], 'G', [2, '.']),
            L([9, '#'], [22, '.'], [9, '#']),
            ...repeat(L([9, '#'], [22, '.'], [9, '#']), 3),
            L([9, '#'], [22, '^'], [9, '#']),
            ROCK,
        ),
        objects: [
            { kind: 'text', at: [1, 12], text: 'NOTHING WEIRD HERE' },
            { kind: 'invert', zone: [6, 6, 7, 15], on: true },
            { kind: 'invert', zone: [28, 4, 29, 12], on: false },
        ],
        route: [[11, 13], [16, 12], [21, 13], [26, 12], [33, 15]],
    },

    // You have been here before. It remembers you too.
    {
        name: 'HELLO AGAIN',
        world: 2,
        par: 10,
        map: map(
            L([24, '.'], '*', [15, '.']),
            L([23, '.'], '---', [14, '.']),
            L([31, '.'], '??', [7, '.']),
            L([18, '.'], '?', [21, '.']),
            L([20, '.'], 'ww', [18, '.']),
            L([6, '.'], 'S', [5, '.'], 'X', [7, '.'], 'ww', [10, '.'], 'aa', [3, '.'], 'G', [2, '.']),
            ...repeat(ROCK, 6),
        ),
        objects: [
            { kind: 'text', at: [2, 13], text: '{ } MOVE' },
            { kind: 'text', at: [8, 11], text: 'SPACE JUMP', touch: '^ JUMP' },
            { kind: 'mover', group: 'w', when: { enter: [17, 8, 19, 15] }, path: [[0, 2, 8]] },
            { kind: 'mirror', zone: [26, 0, 27, 15], on: true },
            { kind: 'spikes', group: 'a', when: { enter: [30, 8, 31, 15] } },
            { kind: 'flee', id: 'run', when: { enter: [34, 4, 35, 15] }, to: [1, 15] },
            { kind: 'say', when: { after: 'run', wait: 0.45 }, text: 'BYE' },
            { kind: 'mirror', zone: [5, 0, 6, 15], on: false },
            { kind: 'say', when: { enter: [2, 4, 3, 15] }, text: 'FINE.' },
        ],
        route: [[29, 15], [34, 15], [25, 15], [4, 15]],
    },

    // The snow is coming up. Go up faster.
    {
        name: 'AVALANCHE',
        world: 2,
        par: 8,
        map: [
            SKY,
            SKY,
            L([2, '.'], 'G', [37, '.']),
            L([7, '#'], [33, '.']),
            L([24, '.'], '*', [15, '.']),
            L([10, '.'], [6, '-'], [24, '.']),
            SKY,
            SKY,
            L([18, '.'], '--', 'z', '---', [16, '.']),
            SKY,
            SKY,
            L([26, '.'], [6, '%'], [8, '.']),
            SKY,
            SKY,
            L([16, '.'], [6, '-'], [18, '.']),
            SKY,
            SKY,
            L([8, '.'], [6, '-'], [26, '.']),
            SKY,
            L([3, '.'], 'S', [36, '.']),
            ROCK,
            ROCK,
        ],
        objects: [
            { kind: 'rise', when: { time: 1.0 }, speed: 12, startRow: 22 },
            { kind: 'text', at: [6, 18], text: 'UP!', tone: 'warn', when: { time: 1.0 } },
            { kind: 'spikes', group: 'z', when: { stand: 'z' }, delay: 0.25 },
        ],
        route: [[10, 16], [18, 13], [27, 10], [20, 7], [12, 4], [4, 2]],
    },

    // The last one. Everything you learned, and a snowman who still will not stand still.
    {
        name: 'SNOW WAY',
        world: 2,
        par: 11,
        map: [
            SKY,
            SKY,
            SKY,
            L([16, '.'], [11, '#'], '%%%', '#', [9, '.']),
            L([16, '.'], [15, '#'], [9, '.']),
            L([16, '.'], [15, '#'], [9, '.']),
            L([22, '.'], 'bb', [16, '.']),
            SKY,
            L([38, '.'], '*.'),
            ...repeat(SKY, 6),
            L([2, '.'], 'S', '..', 'F', [10, '.'], [14, '^'], [4, '.'], 'ee', '.', 'G', [2, '.']),
            L([9, '#'], [7, '%'], [24, '#']),
            ...repeat(L([9, '#'], [7, '.'], [24, '#']), 5),
        ],
        objects: [
            { kind: 'text', at: [1, 12], text: 'LAST ONE. PROMISE.' },
            { kind: 'gravity', zone: [16, 6, 17, 15], dir: -1 },
            { kind: 'spikes', group: 'b', dir: 'down', when: { enter: [19, 6, 20, 8] } },
            { kind: 'gravity', zone: [28, 6, 29, 15], dir: 1 },
            { kind: 'flee', id: 'up', when: { enter: [31, 8, 33, 15] }, to: [24, 2] },
            { kind: 'say', when: { after: 'up', wait: 0.5 }, text: 'COME GET ME' },
            { kind: 'mover', group: 'e', look: 'crate', when: { stand: 'e' }, delay: 0.2, path: [[0, -13, 5]] },
            { kind: 'say', when: { enter: [26, 0, 28, 2] }, text: 'FINE. YOU WIN.' },
        ],
        route: [[15, 15], [17, 7], [27, 6], [31, 15], [34, 14], [35, 1], [29, 2]],
    },
];
