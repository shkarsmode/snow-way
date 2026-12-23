import type { LevelDef } from '../defs';
import { Sheet } from './sheet';

/** World four, down the far side of the mountain: belts, presses, cannons and one bad elevator. */
export const LIFT: readonly LevelDef[] = [
    // Belts carry you where you did not ask to go. The first level with a lantern in it.
    {
        name: 'BACK TO WORK',
        world: 3,
        par: 16,
        map: new Sheet(112)
            .ground(0, 10)
            .put(2, 15, 'S')
            .ground(11, 18, 16, ')')
            .pit(19, 23)
            .ground(24, 32)
            .put(29, 15, '^')
            .ground(33, 45, 16, '(')
            .fill(34, 0, 45, 8, '#')
            .fill(36, 9, 37, 11, 'a')
            .fill(41, 9, 42, 11, 'b')
            .put(39, 11, '*')
            .ground(46, 52)
            .put(49, 15, 'P')
            .pit(53, 82)
            .fill(56, 16, 59, 16, ')')
            .fill(65, 15, 68, 15, '(')
            .fill(73, 14, 76, 14, ')')
            .ground(83, 92)
            .fill(89, 15, 91, 15, 'g')
            .put(90, 14, 'G')
            .ground(93, 100, 16, '(')
            .ground(101, 111)
            .map(),
        objects: [
            { kind: 'text', at: [1, 11], text: 'NO SNOWMEN' },
            { kind: 'text', at: [1, 12], text: 'BEYOND THIS POINT' },
            { kind: 'mover', group: 'a', look: 'steel', path: [[0, 4, 26, 0.35], [0, -4, 5, 0.9]], loop: true },
            { kind: 'mover', group: 'b', look: 'steel', delay: 1.0, path: [[0, 4, 26, 0.35], [0, -4, 5, 0.9]], loop: true },
            { kind: 'text', at: [46, 11], text: 'LANTERNS' },
            { kind: 'text', at: [46, 12], text: 'REMEMBER' },
            { kind: 'saw', points: [[62, 8], [62, 18]], speed: 9 },
            { kind: 'saw', points: [[73, 10], [82, 10]], speed: 7 },
            { kind: 'mover', id: 'cart', group: 'g', look: 'crate', when: { enter: [85, 4, 87, 15] }, path: [[15, 0, 11]] },
            { kind: 'say', when: { after: 'cart', wait: 0.1 }, text: 'MY RIDE IS HERE', duration: 1.4 },
            { kind: 'saw', points: [[95, 8], [95, 15]], speed: 8 },
            { kind: 'saw', points: [[99, 8], [99, 15]], speed: 8, phase: 0.9 },
            { kind: 'say', when: { enter: [101, 4, 102, 15] }, text: 'FINE.' },
        ],
        goalRides: 'g',
        route: [[17, 14], [26, 15], [31, 14], [35, 15], [39, 14], [44, 15], [49, 15], [58, 15], [66, 14], [75, 13], [84, 15], [97, 14], [102, 15]],
    },

    // The snowball can be thrown. It rings bells, shuts mouths, and tells you what is real.
    {
        name: 'SNOWBALL FIGHT',
        world: 3,
        par: 17,
        throws: true,
        map: new Sheet(112)
            .ground(0, 17)
            .put(2, 15, 'S')
            .put(9, 14, '@')
            .fill(12, 0, 13, 11, '#')
            .fill(12, 12, 13, 15, '1')
            .pit(18, 27)
            .fill(18, 16, 27, 16, '2')
            .ground(28, 62)
            .put(31, 14, '@')
            .fill(35, 0, 36, 11, '#')
            .fill(35, 12, 36, 15, '2')
            .fill(39, 0, 52, 12, '#')
            .put(50, 11, '*.')
            .put(50, 12, 'XX')
            .put(43, 15, 'F')
            .put(47, 15, 'F')
            .put(55, 15, 'P')
            .pit(63, 66)
            .ground(67, 71)
            .pit(72, 75)
            .ground(76, 81)
            .ground(82, 111, 14)
            .fill(98, 11, 111, 13, '#')
            .fill(105, 8, 111, 10, '#')
            .put(94, 13, 'F')
            .put(102, 10, 'G')
            .put(109, 7, 'F')
            .map(),
        objects: [
            { kind: 'text', at: [2, 11], text: 'X  THROW', touch: 'THROW IT' },
            { kind: 'text', at: [40, 5], text: 'EMPLOYEES ONLY' },
            { kind: 'cannon', at: [82, 15], dir: 'left', speed: 13, period: 1.15 },
            { kind: 'text', at: [84, 8], text: 'THE REAL ONE', tone: 'snow' },
            { kind: 'text', at: [84, 9], text: 'IS AT THE TOP', tone: 'snow' },
        ],
        route: [{ at: [5, 15], toggled: true }, [16, 15], [24, 15], { at: [29, 15], toggled: false }, [37, 15], [45, 15], [50, 15], [55, 15], [69, 15], [79, 15], [84, 13], [97, 13], [100, 10]],
    },

    // The blocks swap by themselves. Listen to the clock.
    {
        name: 'TICK TOCK',
        world: 3,
        par: 22,
        toggleBeat: 1.25,
        map: new Sheet(104)
            .ground(0, 9)
            .put(2, 15, 'S')
            .pit(10, 34)
            .fill(11, 16, 14, 16, '1')
            .fill(17, 16, 20, 16, '2')
            .fill(23, 16, 26, 16, '1')
            .fill(29, 16, 32, 16, '2')
            .ground(35, 43)
            .pit(44, 58)
            .fill(45, 13, 48, 13, '1')
            .fill(50, 10, 53, 10, '2')
            .fill(55, 7, 57, 7, '1')
            .put(57, 3, '*')
            .fill(59, 7, 66, 21, '#')
            .put(62, 6, 'P')
            .ground(67, 103)
            .fill(71, 0, 91, 12, '#')
            .fill(74, 13, 74, 15, '1')
            .fill(79, 13, 79, 15, '2')
            .fill(84, 13, 84, 15, '1')
            .fill(89, 13, 89, 15, '2')
            .fill(94, 16, 97, 16, 'd')
            .fill(94, 17, 97, 19, '.')
            .fill(94, 20, 97, 20, '^')
            .put(100, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 12], text: 'ON THE BEAT' },
            { kind: 'saw', points: [[49, 5], [49, 14]], speed: 7 },
            { kind: 'saw', points: [[69, 15], [92, 15]], speed: 8 },
            { kind: 'say', id: 'tick', when: { enter: [90, 12, 91, 15] }, text: 'TICK', duration: 0.6 },
            { kind: 'say', when: { after: 'tick', wait: 0.65 }, text: 'TOCK', duration: 0.8 },
            { kind: 'mover', group: 'd', when: { stand: 'd' }, delay: 0.05, path: [[0, 9, 26]] },
        ],
        route: [[9, 15], [13, 15], [19, 15], [25, 15], [31, 15], [38, 15], [47, 12], [52, 9], [56, 6], [62, 6], [69, 14], [76, 15], [81, 15], [86, 15], [92, 15], [99, 15]],
    },

    // Going up. Until it is not.
    {
        name: 'OUT OF ORDER',
        world: 3,
        par: 30,
        map: new Sheet(40, 64)
            .fill(0, 0, 3, 63, '#')
            .fill(36, 0, 39, 63, '#')
            .fill(4, 60, 35, 63, '#')
            .put(6, 59, 'S')
            .fill(17, 59, 22, 59, 'a')
            // The ledge half way, with something on it.
            .fill(30, 49, 31, 49, '#')
            .put(30, 47, '*')
            .fill(27, 37, 35, 39, '#')
            .fill(4, 37, 10, 39, '#')
            .fill(11, 37, 13, 37, 'X')
            .fill(21, 34, 24, 34, '%')
            .fill(15, 31, 18, 31, '%')
            .fill(4, 29, 11, 30, '#')
            .put(6, 28, 'P')
            .fill(14, 29, 18, 29, 'b')
            .fill(12, 5, 20, 6, '#')
            .fill(12, 7, 20, 7, 'v')
            .fill(24, 14, 35, 15, '#')
            .put(33, 13, 'T')
            .fill(26, 9, 30, 9, '-')
            .fill(20, 6, 23, 6, '-')
            .fill(4, 5, 11, 6, '#')
            .put(6, 4, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [14, 57], text: 'GOING UP' },
            { kind: 'mover', id: 'lift', group: 'a', look: 'steel', when: { stand: 'a' }, delay: 0.25, path: [[0, -22, 4, 1.0], [0, 22, 30]], rearm: true },
            { kind: 'saw', points: [[13, 52], [26, 52]], speed: 9 },
            { kind: 'cannon', at: [3, 46], dir: 'right', speed: 14, period: 1.3 },
            { kind: 'cannon', at: [36, 42], dir: 'left', speed: 14, period: 1.2 },
            { kind: 'text', at: [13, 32], text: 'OUT OF ORDER', tone: 'warn', when: { after: 'lift', wait: 5.6 } },
            { kind: 'mover', id: 'second', group: 'b', look: 'steel', when: { stand: 'b' }, delay: 0.2, path: [[0, -7, 4, 0.5], [0, 4, 14, 0.4], [0, -19, 5.5]] },
            { kind: 'say', when: { after: 'second', wait: 1.9 }, text: 'JUST KIDDING' },
            { kind: 'cannon', at: [36, 22], dir: 'left', speed: 13, period: 1.4 },
            { kind: 'say', when: { enter: [12, 3, 20, 4] }, text: 'YOU TOOK THE STAIRS?' },
        ],
        route: [[19, 58], [20, 45], [20, 37], [29, 36], [23, 33], [17, 30], [6, 28], [16, 28], [16, 20], [16, 14], [26, 13], [33, 12], [32, 8], [28, 8], [21, 5], [10, 4]],
    },

    // It does not brake for snowmen. It does not brake for you.
    {
        name: 'SNOWPLOW',
        world: 3,
        par: 27,
        throws: true,
        map: new Sheet(172)
            .ground(0, 12)
            .put(2, 15, 'S')
            .ground(13, 19, 16, ')')
            .pit(20, 25)
            .ground(26, 34)
            .put(31, 15, 'F')
            .ground(35, 42, 16, '(')
            .fill(37, 0, 41, 8, '#')
            .fill(38, 9, 39, 11, 'a')
            .ground(43, 59)
            .put(48, 14, '@')
            .fill(52, 0, 53, 11, '#')
            .fill(52, 12, 53, 15, '1')
            .put(57, 15, 'P')
            .pit(60, 81)
            .fill(63, 16, 65, 16, '#')
            .fill(69, 15, 71, 15, '#')
            .fill(75, 16, 81, 16, '2')
            .ground(82, 97)
            .put(86, 14, '@')
            .fill(90, 0, 91, 11, '#')
            .fill(90, 12, 91, 15, '2')
            .ground(98, 109, 16, '(')
            .put(101, 15, '^')
            .put(106, 15, '^')
            .ground(110, 119)
            .put(113, 15, 'P')
            .put(118, 15, 'T')
            .fill(120, 12, 130, 21, '#')
            .fill(131, 12, 141, 12, '%')
            .fill(131, 13, 141, 19, '.')
            .fill(131, 20, 141, 20, '^')
            .fill(131, 21, 141, 21, '#')
            .put(136, 8, '*')
            .fill(142, 12, 145, 21, '#')
            .ground(146, 151, 16, ')')
            .pit(152, 158)
            .ground(159, 171)
            .put(168, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [3, 12], text: 'NO PARKING' },
            { kind: 'wall', id: 'plow', look: 'plow', when: { enter: [10, 0, 11, 15] }, speed: 57, gap: 150, stop: 152 },
            { kind: 'text', at: [13, 11], text: 'BEEP BEEP BEEP', tone: 'warn', when: { after: 'plow' } },
            { kind: 'mover', group: 'a', look: 'steel', path: [[0, 4, 26, 0.3], [0, -4, 6, 0.8]], loop: true },
            { kind: 'saw', points: [[122, 11], [129, 11]], speed: 7 },
            { kind: 'say', when: { enter: [160, 4, 162, 15] }, text: 'NICE PARKING.' },
        ],
        route: [[18, 15], [28, 15], [33, 14], [44, 15], { at: [47, 15], toggled: true, near: 3 }, [57, 15], [64, 15], [70, 14], [78, 15], { at: [84, 15], toggled: false, near: 2.5 }, [94, 15], [103, 15], [113, 15], [121, 11], [130, 11], [143, 11], [150, 15], [161, 15]],
    },
];
