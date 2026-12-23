import { SCREEN_COLS, SCREEN_ROWS } from '../sim/consts';
import type { LevelDef } from '../sim/defs';
import { Sheet } from '../sim/levels/sheet';

/** One go at an act. He runs to the right by himself; what else he does is written here. */
export interface Try {
    /** At this column: a jump, the button held for so many seconds. */
    readonly jumps?: readonly (readonly [col: number, hold: number])[];
    /** What is said over the place where it ended. */
    readonly word: string;
}

/** A level nobody plays: a joke in three tries, for the place the game is opened from. */
export interface Act {
    readonly level: LevelDef;
    /** Which view of its world. */
    readonly view: number;
    readonly tries: readonly Try[];
}

const sheet = (): Sheet => new Sheet(SCREEN_COLS, SCREEN_ROWS);

/**
 * All of it happens on the right, between columns 42 and 67: the left belongs to the words on
 * the page. The ground is where it always is, at row 16.
 */
export const ACTS: readonly Act[] = [
    // The sign says SAFE. Then it falls on him.
    {
        view: 0,
        level: {
            name: 'SAFE',
            world: 0,
            par: 0,
            map: sheet()
                .ground(0, 69)
                .fill(0, 14, 5, 15, '#')
                .fill(6, 15, 11, 15, '#')
                .put(42, 15, 'S')
                .fill(50, 9, 53, 9, 'a')
                .put(60, 15, 'bb')
                .put(64, 15, 'G')
                .map(),
            objects: [
                { kind: 'mover', group: 'a', look: 'letters', text: 'SAFE', maxDeaths: 1, when: { enter: [50, 8, 50, 15] }, path: [[0, 6, 32]] },
                { kind: 'mover', group: 'a', look: 'letters', text: 'SAFE', minDeaths: 1, when: { enter: [46, 8, 47, 15] }, path: [[0, 6, 32]] },
                { kind: 'spikes', group: 'b', when: { enter: [60, 8, 61, 15] } },
                { kind: 'flee', minDeaths: 2, when: { enter: [60, 8, 63, 14] }, to: [67, 15] },
                { kind: 'say', minDeaths: 2, when: { enter: [60, 8, 63, 14] }, text: 'NOPE', duration: 0.8 },
            ],
        },
        tries: [{ word: 'IT SAID SAFE.' }, { jumps: [[48.4, 0.3]], word: 'THOSE WERE SHARP.' }, { jumps: [[48.4, 0.3], [58.6, 0.3]], word: 'FINE.' }],
    },

    // The floor is a lift, and it goes down. Then the factory sends a saw.
    {
        view: 0,
        level: {
            name: 'GOING DOWN',
            world: 3,
            par: 0,
            map: sheet()
                .ground(0, 48)
                .pit(49, 52, 16, 6)
                .fill(49, 16, 52, 16, 'b')
                .ground(53, 69)
                .put(42, 15, 'S')
                .put(66, 15, 'G')
                .map(),
            objects: [
                { kind: 'mover', group: 'b', look: 'steel', when: { stand: 'b' }, delay: 0.04, path: [[0, 9, 26]] },
                { kind: 'saw', when: { enter: [54, 4, 56, 15] }, points: [[64, 15], [44, 15]], speed: 15 },
            ],
        },
        tries: [{ word: 'GOING DOWN.' }, { jumps: [[47.6, 0.3]], word: 'SLICED.' }, { jumps: [[47.6, 0.3], [56.4, 0.3]], word: 'DELIVERED!' }],
    },

    // Two snowmen in the depths. One of them has teeth.
    {
        view: 1,
        level: {
            name: 'STRANGERS',
            world: 4,
            par: 0,
            map: sheet()
                .fill(0, 0, 69, 1, '#')
                .ground(0, 69)
                .put(42, 15, 'S')
                .put(52, 15, 'F')
                .put(65, 15, 'G')
                .fill(59, 2, 60, 4, 'a')
                .map(),
            objects: [
                { kind: 'glow', at: [24, 15], tone: 1 },
                { kind: 'glow', at: [35, 15], tone: 2 },
                { kind: 'glow', at: [47, 15], tone: 3 },
                { kind: 'glow', at: [56, 15], tone: 0 },
                { kind: 'glow', at: [69, 15], tone: 1 },
                { kind: 'mover', group: 'a', look: 'icicle', maxDeaths: 2, when: { enter: [57, 4, 58, 15] }, path: [[0, 11, 34]] },
                { kind: 'mover', group: 'a', look: 'icicle', minDeaths: 2, when: { enter: [51, 4, 53, 14] }, path: [[0, 11, 34]] },
            ],
        },
        tries: [{ word: 'THAT WAS NOT A SNOWMAN.' }, { jumps: [[49.8, 0.3]], word: 'LOOK UP. SOMETIMES.' }, { jumps: [[49.8, 0.3], [56.2, 0.3]], word: 'THE REAL ONE.' }],
    },

    // Something big is rolling down the mountain, and the way is not as clear as it looks.
    {
        view: 0,
        level: {
            name: 'BEHIND YOU',
            world: 5,
            par: 0,
            map: sheet()
                .ground(0, 54)
                .pit(55, 57, 16, 6)
                .ground(58, 69)
                .put(42, 15, 'S')
                .put(50, 15, '?')
                .put(66, 15, 'G')
                .map(),
            objects: [{ kind: 'chaser', row: 16, speed: 96, radius: 15, grow: 2, maxRadius: 20, startX: 210 }],
        },
        tries: [{ word: 'IT WAS BEHIND YOU.' }, { jumps: [[48.4, 0.3]], word: 'BYE.' }, { jumps: [[48.4, 0.3], [53.8, 0.3]], word: 'JUST IN TIME.' }],
    },
];
