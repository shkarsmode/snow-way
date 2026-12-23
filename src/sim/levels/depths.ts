import type { LevelDef } from '../defs';
import { Sheet } from './sheet';

/** World five, under the mountain: darkness, doors of light, and somebody in your own footsteps. */
export const DEPTHS: readonly LevelDef[] = [
    // One small circle of light, and every other light down here wants something.
    {
        name: 'LIGHTS OUT',
        world: 4,
        par: 17,
        dark: true,
        map: new Sheet(104)
            .fill(0, 0, 103, 3, '#')
            .ground(0, 12)
            .put(2, 15, 'S')
            .pit(13, 16)
            .ground(17, 36)
            .put(21, 15, '^')
            .put(26, 4, 'a')
            .put(36, 15, 'F')
            .fill(29, 13, 31, 13, '-')
            .fill(33, 10, 35, 10, '-')
            .fill(37, 8, 42, 21, '#')
            .fill(41, 13, 42, 14, '.')
            .put(41, 14, '*')
            .fill(43, 15, 45, 15, '^')
            .ground(43, 52)
            .put(50, 15, 'P')
            .pit(53, 77)
            .fill(56, 15, 57, 15, '#')
            .fill(61, 14, 62, 14, '#')
            .fill(65, 14, 66, 14, 'X')
            .fill(67, 17, 69, 17, '#')
            .fill(73, 15, 74, 15, '#')
            .ground(78, 103)
            .put(82, 4, 'b')
            .fill(84, 13, 86, 13, '-')
            .fill(88, 10, 90, 10, '-')
            .fill(92, 8, 103, 9, '#')
            .put(93, 15, 'F')
            .put(100, 7, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [1, 12], text: 'WHO TURNED OFF' },
            { kind: 'text', at: [1, 13], text: 'THE SUN' },
            { kind: 'glow', at: [11, 15], tone: 0 },
            { kind: 'mover', group: 'a', look: 'icicle', when: { enter: [23, 4, 24, 15] }, path: [[0, 11, 34]] },
            { kind: 'glow', at: [47, 15], tone: 0, radius: 26 },
            { kind: 'glow', at: [57, 14], tone: 0, radius: 22 },
            { kind: 'glow', at: [62, 13], tone: 0, radius: 22 },
            { kind: 'glow', at: [66, 13], tone: 3, radius: 22 },
            { kind: 'glow', at: [74, 14], tone: 0, radius: 22 },
            { kind: 'mover', group: 'b', look: 'icicle', when: { enter: [79, 4, 80, 15] }, path: [[0, 11, 34]] },
            { kind: 'say', when: { enter: [79, 4, 81, 15] }, text: 'PSST. UP HERE.', duration: 3 },
            { kind: 'saw', points: [[92, 7], [96, 7]], speed: 5 },
        ],
        route: [[12, 15], [18, 15], [24, 14], [30, 12], [34, 9], [40, 7], [47, 15], [50, 15], [57, 14], [62, 13], [68, 16], [74, 14], [79, 15], [85, 12], [89, 9], [97, 7]],
    },

    // In at one end, out at the other, and as fast as you came.
    {
        name: 'DOORS',
        world: 4,
        par: 9,
        map: new Sheet(108)
            .fill(0, 0, 107, 1, '#')
            .ground(0, 27)
            .put(2, 15, 'S')
            .fill(13, 2, 16, 15, '#')
            .fill(26, 2, 27, 8, '#')
            .pit(28, 36)
            .ground(37, 51)
            .put(39, 15, 'P')
            .fill(47, 6, 50, 21, '#')
            .pit(51, 54)
            .ground(55, 63)
            .put(55, 13, '#')
            .put(55, 12, '*')
            .put(58, 15, 'P')
            .fill(64, 2, 65, 7, '#')
            .pit(64, 90)
            .fill(72, 13, 78, 13, '#')
            .fill(78, 2, 79, 6, '#')
            .ground(91, 107)
            .put(104, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 12], text: 'AFTER YOU' },
            { kind: 'portal', a: [10, 15], b: [19, 15], tone: 0 },
            { kind: 'portal', a: [26, 15], aDir: 'up', b: [28, 7], bDir: 'right', tone: 1 },
            { kind: 'portal', a: [42, 15], b: [52, 8], tone: 2 },
            { kind: 'portal', a: [45, 15], b: [48, 5], tone: 3 },
            { kind: 'portal', a: [62, 15], aDir: 'up', b: [66, 6], bDir: 'right', tone: 1 },
            { kind: 'portal', a: [75, 12], aDir: 'up', b: [80, 5], bDir: 'right', tone: 0 },
            { kind: 'saw', points: [[87, 3], [87, 13]], speed: 8 },
            { kind: 'text', at: [18, 4], text: 'JUMP IN' },
            { kind: 'glow', at: [6, 15], tone: 0 },
            { kind: 'glow', at: [40, 15], tone: 2 },
            { kind: 'glow', at: [97, 15], tone: 1 },
            { kind: 'say', id: 'there', when: { enter: [91, 3, 95, 15] }, text: 'SHOWOFF.' },
            { kind: 'portal', a: [100, 15], b: [4, 15], tone: 4, when: { after: 'there' } },
            { kind: 'text', at: [2, 9], text: 'WELCOME BACK', tone: 'warn', when: { after: 'there' } },
        ],
        route: [[9, 15], [20, 15], { at: [24, 11], near: 1.5 }, { at: [30, 7], near: 2 }, [39, 15], [42, 12], [45, 15], [49, 5], [58, 15], { at: [60, 11], near: 1.5 }, { at: [68, 6], near: 2 }, { at: [75, 11], near: 1.5 }, { at: [82, 5], near: 2 }, [92, 14], [100, 12]],
    },

    // Two seconds behind you, in your own steps. Do not go back the way you came.
    {
        name: 'ECHO',
        world: 4,
        par: 30,
        echo: 2,
        map: new Sheet(92)
            .fill(0, 0, 91, 2, '#')
            .ground(0, 91)
            .put(2, 15, 'S')
            .fill(8, 13, 10, 13, '2')
            .put(9, 10, '*')
            .pit(13, 15)
            .fill(19, 14, 20, 15, '#')
            .fill(23, 12, 44, 12, '#')
            .fill(27, 3, 28, 11, '1')
            .fill(43, 13, 44, 15, '#')
            .put(41, 15, 'L')
            .put(47, 15, 'P')
            .fill(51, 13, 53, 13, '-')
            .fill(56, 15, 58, 15, 'a')
            .fill(60, 7, 65, 21, '#')
            .fill(66, 10, 68, 10, '-')
            .fill(70, 13, 72, 13, '-')
            .put(67, 15, 'P')
            .pit(74, 77)
            .put(87, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 11], text: 'DO NOT LOOK BACK' },
            { kind: 'mover', group: 'a', look: 'crate', path: [[0, -8, 3.4, 0.7], [0, 8, 3.4, 0.7]], loop: true },
            { kind: 'flee', id: 'back', when: { enter: [82, 3, 83, 15] }, to: [62, 6] },
            { kind: 'say', when: { after: 'back', wait: 0.75 }, text: 'BEHIND YOU', duration: 2 },
            { kind: 'glow', at: [6, 15], tone: 2 },
            { kind: 'glow', at: [34, 11], tone: 2 },
            { kind: 'glow', at: [80, 15], tone: 0 },
        ],
        route: [[12, 15], [18, 15], [24, 15], { at: [40, 15], toggled: true }, [26, 15], [22, 15], [20, 13], [25, 11], [36, 11], [47, 15], [57, 14], [61, 6], [67, 9], [69, 12], [67, 15], [83, 15], [73, 14], [71, 12], [67, 9]],
    },

    // The plate opens the door only while someone stands on it. Good thing there are two of you.
    {
        name: 'TEAMWORK',
        world: 4,
        par: 24,
        echo: 3,
        map: new Sheet(100)
            .fill(0, 0, 99, 2, '#')
            .ground(0, 99)
            .put(2, 15, 'S')
            .put(9, 15, 'p')
            .fill(20, 3, 21, 11, '#')
            .fill(20, 12, 21, 15, 'd')
            .put(25, 15, 'P')
            .put(29, 15, 'q')
            .pit(34, 37)
            .fill(43, 14, 44, 15, '#')
            .fill(51, 3, 52, 11, '#')
            .fill(51, 12, 52, 15, 'e')
            .put(56, 15, 'P')
            .fill(59, 13, 60, 13, '-')
            .fill(62, 11, 65, 11, '#')
            .put(63, 10, 'r')
            .put(69, 15, 's')
            .fill(79, 3, 80, 11, '#')
            .fill(79, 12, 80, 15, 'f')
            .put(83, 11, '*')
            .fill(87, 3, 88, 11, '#')
            .fill(87, 12, 88, 15, 'g')
            .put(95, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 10], text: 'SOMEBODY HAS TO' },
            { kind: 'text', at: [2, 11], text: 'STAND THERE' },
            { kind: 'plate', group: 'p' },
            { kind: 'door', group: 'd', plate: 'p' },
            { kind: 'plate', group: 'q' },
            { kind: 'door', group: 'e', plate: 'q' },
            { kind: 'saw', points: [[47, 9], [47, 15]], speed: 7 },
            { kind: 'plate', group: 'r' },
            { kind: 'plate', group: 's' },
            { kind: 'door', group: 'f', plate: 'r' },
            { kind: 'door', group: 'g', plate: 's' },
            { kind: 'glow', at: [6, 15], tone: 2 },
            { kind: 'glow', at: [54, 15], tone: 0 },
            { kind: 'glow', at: [92, 15], tone: 3 },
            { kind: 'say', when: { enter: [89, 3, 90, 15] }, text: 'ALONE AT LAST.' },
        ],
        route: [{ at: [9, 15], hold: 0.9 }, [18, 15], [23, 15], [25, 15], { at: [29, 15], hold: 0.8 }, [39, 15], [50, 15], [54, 15], [56, 15], [59, 12], { at: [63, 10], hold: 0.7 }, { at: [69, 15], hold: 0.6 }, [78, 15], [83, 15], [86, 15], [91, 15]],
    },

    // Every door leads somewhere. Send the snowball first.
    {
        name: 'WRONG DOOR',
        world: 4,
        par: 12,
        dark: true,
        throws: true,
        map: new Sheet(80)
            .fill(0, 0, 79, 21, '#')
            // Six rooms, three above three.
            .fill(1, 2, 12, 9, '.')
            .fill(14, 2, 25, 9, '.')
            .fill(27, 2, 39, 9, '.')
            .fill(1, 12, 12, 19, '.')
            .fill(14, 12, 25, 19, '.')
            .fill(27, 12, 38, 19, '.')
            .put(2, 19, 'S')
            .fill(1, 9, 9, 9, '^')
            .fill(10, 8, 12, 9, '#')
            .put(11, 5, '*')
            .put(33, 19, 'F')
            .put(18, 19, 'F')
            .put(22, 19, 'F')
            // The second half: a shelf with three doors over three pits.
            .fill(40, 2, 78, 9, '.')
            .put(43, 9, 'P')
            .fill(41, 12, 49, 19, '.')
            .fill(51, 12, 59, 19, '.')
            .fill(61, 12, 69, 19, '.')
            .fill(41, 19, 49, 19, '^')
            .fill(51, 19, 59, 19, '^')
            .fill(61, 19, 69, 19, '^')
            .put(69, 15, '@')
            .fill(68, 2, 69, 9, '1')
            .put(75, 9, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [1, 13], text: 'TRY THE' },
            { kind: 'text', at: [1, 14], text: 'SNOWBALL' },
            { kind: 'text', at: [1, 15], text: 'FIRST' },
            { kind: 'portal', a: [7, 19], b: [7, 4], tone: 0 },
            { kind: 'portal', a: [11, 19], b: [28, 19], tone: 1 },
            { kind: 'portal', a: [37, 19], b: [15, 19], tone: 2 },
            { kind: 'portal', a: [31, 19], b: [15, 9], tone: 3 },
            { kind: 'portal', a: [24, 9], b: [28, 9], tone: 4 },
            { kind: 'portal', a: [12, 7], b: [24, 19], tone: 2 },
            { kind: 'portal', a: [48, 9], b: [53, 15], tone: 0 },
            { kind: 'portal', a: [54, 9], b: [63, 15], tone: 1 },
            { kind: 'portal', a: [60, 9], b: [43, 15], tone: 3 },
            { kind: 'glow', at: [19, 9], tone: 2, radius: 24 },
            { kind: 'glow', at: [34, 9], tone: 0, radius: 24 },
            { kind: 'say', when: { enter: [70, 2, 71, 9] }, text: 'YOU RANG?' },
        ],
        route: [[9, 17], [11, 19], [31, 19], [22, 9], [24, 9], [33, 9], [43, 9], [49, 6], [51, 9], { at: [51, 9], toggled: true, near: 3 }, [55, 6], [57, 9], [61, 6], [63, 9], [71, 9]],
    },
];
