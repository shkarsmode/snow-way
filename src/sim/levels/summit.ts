import type { LevelDef } from '../defs';
import { Sheet } from './sheet';

/** World seven, above the clouds: everything the mountain has left, all the way to the sunrise. */
export const SUMMIT: readonly LevelDef[] = [
    // The sign points right. The snowman is right above your head. One of them is honest.
    {
        name: 'SHORTCUT',
        world: 6,
        par: 6,
        map: new Sheet(80)
            .ground(0, 19)
            .put(10, 15, 'S')
            .fill(0, 0, 4, 15, '#')
            .fill(1, 4, 2, 15, '.')
            .fill(3, 13, 4, 15, 'X')
            .fill(3, 5, 4, 7, 'X')
            .put(1, 15, 'T')
            .fill(1, 11, 2, 11, '-')
            .put(2, 13, '*')
            .fill(3, 8, 15, 8, '#')
            .put(8, 7, 'G')
            .pit(20, 46)
            .ground(47, 79)
            .put(49, 15, 'P')
            .fill(52, 3, 58, 3, 'a')
            .fill(60, 1, 63, 1, 'b')
            .fill(64, 8, 79, 21, '#')
            .fill(72, 0, 79, 3, '#')
            .fill(73, 9, 75, 20, '.')
            .fill(73, 8, 75, 8, 'X')
            .fill(73, 20, 75, 20, '^')
            // The ride back: over the blocks, under the teeth.
            .fill(19, 7, 21, 7, 'm')
            .put(50, 6, '#')
            .fill(46, 0, 47, 4, '#')
            .put(46, 5, 'vv')
            .put(42, 6, '#')
            .fill(35, 0, 36, 4, '#')
            .put(35, 5, 'vv')
            .put(32, 6, '#')
            .fill(26, 5, 26, 6, '#')
            .map(),
        objects: [
            { kind: 'text', at: [12, 12], text: 'SHORTCUT }' },
            { kind: 'say', when: { enter: [9, 9, 12, 15] }, text: 'UP HERE!', duration: 2.2 },
            { kind: 'text', at: [5, 11], text: '{ PSST', tone: 'snow', minDeaths: 5 },
            { kind: 'bar', row: 16, from: 20, to: 44, grow: 9, stall: [16, 2.6], drain: [2.3, 4.5], again: 8.8, when: { enter: [15, 9, 19, 15] } },
            { kind: 'mover', id: 'word', group: 'a', look: 'letters', text: 'TOTALLY', when: { enter: [54, 12, 55, 15] }, delay: 0.25, path: [[0, 12, 30, 0.4], [0, -2, 5]] },
            { kind: 'mover', group: 'b', look: 'letters', text: 'SAFE', when: { after: 'word', wait: 0.9 }, path: [[0, 9, 26]] },
            { kind: 'text', at: [66, 5], text: 'EXIT }' },
            { kind: 'mover', id: 'ferry', group: 'm', look: 'ice', when: { enter: [64, 0, 67, 7] }, path: [[40, 0, 14, 1.1], [-40, 0, 7, 1.5]], rearm: true },
            { kind: 'say', when: { enter: [13, 3, 15, 7] }, text: 'LONG WAY, HUH?' },
        ],
        route: [[18, 15], [29, 15], [44, 15], [49, 15], [55, 15], [50, 15], { at: [57, 12], hold: 0.2 }, [61, 9], [65, 7], { at: [60, 6], stand: true }, { at: [48, 6], stand: true }, { at: [40, 6], stand: true }, { at: [30, 6], stand: true }, { at: [22, 6], stand: true }, [14, 7]],
    },

    // The jump key does something else today.
    {
        name: 'UP AND DOWN',
        world: 6,
        par: 21,
        flipJump: true,
        map: new Sheet(132)
            .fill(0, 0, 131, 5, '#')
            .ground(0, 131)
            .put(2, 15, 'S')
            .put(11, 15, '^^^')
            .put(16, 6, 'vvv')
            .put(20, 15, '^^^^')
            .put(26, 6, 'vv')
            .pit(31, 39)
            .fill(43, 0, 49, 5, '.')
            .put(54, 15, 'P')
            .fill(60, 10, 79, 11, '#')
            .put(65, 6, 'v')
            .put(69, 9, '^')
            .put(73, 6, 'v')
            .put(77, 9, 'L')
            .put(65, 15, '^')
            .put(70, 12, 'v')
            .put(74, 13, '*')
            .put(75, 15, '^')
            .fill(86, 6, 86, 15, '1')
            .put(90, 15, 'P')
            .pit(112, 118)
            .fill(119, 0, 125, 5, '.')
            .put(129, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 10], text: 'THE JUMP IS BROKEN' },
            { kind: 'text', at: [52, 10], text: 'FASTER' },
            { kind: 'text', at: [54, 12], text: '}' },
            { kind: 'saw', points: [[96, 6], [96, 15]], speed: 9 },
            { kind: 'saw', points: [[102, 15], [102, 6]], speed: 9 },
            { kind: 'saw', points: [[108, 6], [108, 15]], speed: 9, phase: 0.4 },
        ],
        route: [[13, 6], [18, 15], [23, 6], [28, 15], [35, 6], [46, 15], [54, 15], [62, 6], [68, 6], [72, 9], { at: [77, 9], toggled: true }, [84, 14], [90, 15], [99, 14], [105, 14], [115, 6], [122, 15]],
    },

    // There is another one of you down there. What kills him kills you.
    {
        name: 'REFLECTION',
        world: 6,
        par: 16,
        twin: 12,
        map: new Sheet(100)
            .fill(0, 10, 99, 11, '#')
            .put(3, 9, 'S')
            .put(13, 9, '^')
            .put(13, 12, 'v')
            .put(20, 12, 'v')
            .put(27, 9, '^')
            .fill(33, 8, 34, 9, '#')
            .fill(33, 12, 34, 13, '#')
            .put(41, 9, '^')
            .put(43, 12, 'v')
            .fill(48, 12, 49, 14, '#')
            .put(54, 9, 'P')
            .fill(58, 15, 66, 15, '^')
            .fill(58, 16, 66, 21, '#')
            .put(61, 14, '*')
            .put(66, 12, 'p')
            .fill(67, 12, 68, 21, '#')
            .fill(72, 0, 73, 5, '#')
            .fill(72, 6, 73, 9, 'd')
            .put(78, 9, '^')
            .put(83, 9, '#')
            .put(88, 9, '^^')
            .put(95, 9, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 6], text: 'TAKE CARE' },
            { kind: 'text', at: [2, 14], text: 'OF EACH OTHER' },
            { kind: 'plate', group: 'p' },
            { kind: 'door', group: 'd', plate: 'p', hold: 0.2 },
            { kind: 'text', at: [57, 7], text: 'NOT SO HIGH' },
            { kind: 'say', when: { enter: [90, 0, 91, 9] }, text: 'BRING HIM TOO' },
        ],
        route: [[11, 9], [16, 9], [23, 9], [30, 9], [35, 7], [39, 9], [46, 9], { at: [52, 9], twin: [52, 12], near: 1.6 }, [54, 9], [62, 9], [70, 9], [76, 9], [81, 9], [86, 9], [91, 9]],
    },

    // He cannot stand still. He can only turn round.
    {
        name: 'NO BRAKES',
        world: 6,
        par: 31,
        autoRun: true,
        map: new Sheet(120, 46)
            .ground(0, 24)
            .put(3, 15, 'S')
            .put(13, 15, '^')
            .put(19, 15, '^^')
            .pit(25, 28)
            .ground(29, 42)
            .put(34, 15, '^')
            .fill(38, 13, 39, 15, '#')
            .pit(43, 47)
            .ground(48, 60)
            .put(50, 15, 'P')
            .fill(54, 0, 57, 8, '#')
            .fill(55, 9, 56, 11, 'a')
            .pit(61, 78)
            .fill(64, 16, 65, 16, '#')
            .fill(69, 15, 70, 15, '%')
            .fill(74, 14, 75, 14, '#')
            .put(72, 10, '*')
            .ground(79, 119)
            .fill(118, 6, 119, 45, '#')
            // Down the tower, there and back.
            .fill(114, 16, 117, 17, '.')
            .fill(85, 18, 117, 23, '.')
            .fill(85, 24, 88, 25, '.')
            .fill(85, 26, 117, 31, '.')
            .fill(114, 32, 117, 33, '.')
            .fill(85, 34, 117, 39, '.')
            .put(88, 15, '^')
            .put(96, 15, '^^')
            .put(104, 15, '^')
            .put(109, 23, '^')
            .put(102, 23, '^^')
            .put(96, 18, 'v')
            .put(91, 31, 'P')
            .put(96, 31, '^')
            .put(110, 31, '^^')
            .put(107, 39, '^^^')
            .put(99, 39, '^')
            .put(89, 39, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 12], text: 'NO BRAKES' },
            { kind: 'mover', group: 'a', look: 'steel', path: [[0, 4, 26, 0.35], [0, -4, 5, 0.9]], loop: true },
            { kind: 'saw', points: [[100, 31], [106, 31]], speed: 5 },
            { kind: 'say', when: { enter: [95, 34, 97, 39] }, text: 'STOP! STOP!' },
        ],
        route: [[11, 15], [16, 15], [23, 15], [31, 15], [37, 15], [39, 12], [50, 15], [59, 15], [65, 15], [70, 14], [75, 13], [82, 15], [93, 15], [107, 15], [116, 20], [106, 23], [99, 23], [87, 25], [91, 31], [98, 31], [108, 31], [115, 35], [104, 39], [95, 39]],
    },

    // One more time, from the beginning.
    {
        name: 'THE LAST ONE',
        world: 6,
        par: 36,
        throws: true,
        map: new Sheet(236)
            .ground(0, 41)
            .put(3, 15, 'S')
            .put(12, 15, '#')
            .fill(20, 14, 21, 15, '#')
            .put(32, 15, 'aa')
            .put(37, 15, 'G')
            .pit(42, 45)
            // The cave.
            .ground(46, 56)
            .put(48, 15, 'P')
            .fill(51, 0, 78, 3, '#')
            .pit(57, 77)
            .put(62, 4, 'v')
            .put(67, 4, 'vv')
            .ground(78, 88, 16, '=')
            .put(84, 15, '^')
            // The lift.
            .ground(89, 93)
            .put(91, 15, 'P')
            .ground(94, 100, 16, ')')
            .pit(101, 106)
            .ground(107, 115, 16, '(')
            .fill(109, 0, 113, 8, '#')
            .fill(110, 9, 111, 11, 'b')
            .ground(116, 134)
            .put(119, 14, '@')
            .fill(123, 0, 124, 11, '#')
            .fill(123, 12, 124, 15, '1')
            // The depths.
            .put(128, 15, 'P')
            .fill(134, 2, 135, 8, '#')
            .pit(135, 146)
            .ground(147, 160)
            // The storm.
            .put(150, 15, 'P')
            .put(158, 15, '^')
            .pit(161, 165)
            .ground(166, 175)
            .put(170, 15, '^^')
            .pit(176, 192)
            .fill(179, 15, 181, 15, '#')
            .fill(185, 13, 192, 13, '%')
            .put(183, 9, '*')
            .ground(193, 235)
            .put(198, 15, '^')
            .map(),
        objects: [
            { kind: 'text', at: [2, 13], text: '{ } MOVE' },
            { kind: 'text', at: [8, 11], text: 'SPACE JUMP', touch: '^ JUMP' },
            { kind: 'spikes', group: 'a', when: { enter: [30, 8, 31, 15] } },
            { kind: 'flee', id: 'far', when: { enter: [34, 4, 35, 15] }, to: [226, 15] },
            { kind: 'text', at: [33, 11], text: 'OF COURSE', tone: 'warn', when: { after: 'far', wait: 0.5 } },
            { kind: 'gravity', zone: [54, 4, 55, 15], dir: -1 },
            { kind: 'gravity', zone: [75, 4, 76, 15], dir: 1 },
            { kind: 'mover', group: 'b', look: 'steel', path: [[0, 4, 26, 0.35], [0, -4, 5, 0.9]], loop: true },
            { kind: 'portal', a: [133, 15], aDir: 'up', b: [136, 6], bDir: 'right', tone: 1 },
            { kind: 'wall', id: 'slide', when: { enter: [154, 0, 155, 15] }, speed: 60, gap: 150, stop: 203 },
            { kind: 'text', at: [156, 10], text: 'ONE MORE TIME', tone: 'warn', when: { after: 'slide' } },
            { kind: 'text', at: [207, 11], text: 'NO MORE TRICKS' },
            { kind: 'text', at: [217, 11], text: 'PROMISE' },
            { kind: 'flee', id: 'habit', when: { enter: [223, 4, 224, 15] }, to: [230, 15] },
            { kind: 'say', when: { after: 'habit', wait: 0.45 }, text: 'SORRY. HABIT.', duration: 4 },
        ],
        route: [[10, 15], [18, 15], [29, 15], [35, 15], [48, 15], [54, 8], [60, 4], [65, 4], [72, 4], [80, 15], [87, 15], [91, 15], [99, 15], [108, 15], [114, 15], { at: [117, 15], toggled: true, near: 3 }, [128, 15], { at: [131, 11], near: 2 }, { at: [140, 7], near: 2.5 }, [150, 15], [160, 15], [168, 15], [174, 15], [180, 14], [188, 12], [196, 15], [210, 15], [224, 15]],
    },
];
