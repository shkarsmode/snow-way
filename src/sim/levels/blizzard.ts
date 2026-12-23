import type { LevelDef } from '../defs';
import { Sheet } from './sheet';

/** World six, in the storm: the mountain is awake, and it is right behind you. */
export const BLIZZARD: readonly LevelDef[] = [
    // The first avalanche. There is a sign. Nobody reads signs.
    {
        name: 'QUIET PLEASE',
        world: 5,
        par: 25,
        map: new Sheet(164)
            .ground(0, 26)
            .put(3, 15, 'S')
            .put(20, 15, '^')
            .pit(27, 30)
            .ground(31, 40)
            .put(35, 15, '^^')
            .pit(41, 62)
            .fill(43, 14, 45, 14, '#')
            .fill(49, 12, 51, 12, '#')
            .put(50, 8, '*')
            .fill(54, 13, 62, 13, '%')
            .ground(63, 91)
            .put(67, 15, 'P')
            .fill(71, 0, 88, 12, '#')
            .put(74, 15, '^')
            .put(77, 13, 'v')
            .put(80, 15, '^')
            .put(85, 15, '^')
            .pit(92, 95)
            .fill(92, 16, 95, 16, 'X')
            .ground(96, 110)
            .fill(98, 16, 106, 16, '(')
            .put(109, 15, 'T')
            .fill(111, 12, 127, 21, '#')
            .put(115, 11, 'P')
            .put(121, 11, '^')
            .pit(128, 144)
            .fill(131, 13, 133, 13, '#')
            .fill(137, 11, 138, 11, '#')
            .fill(141, 13, 144, 13, '%')
            .ground(145, 163)
            .put(151, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [1, 11], text: 'AVALANCHE AREA' },
            { kind: 'text', at: [1, 12], text: 'QUIET PLEASE' },
            { kind: 'wall', id: 'slide', when: { enter: [13, 0, 14, 15] }, speed: 60, gap: 150, stop: 154 },
            { kind: 'text', at: [15, 10], text: 'OOPS', tone: 'warn', when: { after: 'slide' } },
            { kind: 'text', at: [90, 12], text: 'THIN ICE' },
            { kind: 'flee', id: 'bye', when: { enter: [145, 0, 147, 15] }, to: [160, 15] },
            { kind: 'say', when: { after: 'bye', wait: 0.1 }, text: 'NOT NOW. RUN.' },
        ],
        route: [[18, 15], [29, 13], [33, 15], [39, 15], [44, 13], [50, 11], [58, 12], [67, 15], [76, 15], [82, 15], [87, 15], [97, 15], [104, 15], [112, 11], [115, 11], [126, 11], [132, 12], [138, 10], [143, 12], [147, 15], [158, 15]],
    },

    // Wait in the lee, go in the calm. Then the wind turns, and there is a gap no jump can cross.
    {
        name: 'HEADWIND',
        world: 5,
        par: 29,
        map: new Sheet(134)
            .ground(0, 14)
            .put(2, 15, 'S')
            .fill(10, 14, 11, 15, '#')
            .pit(15, 18)
            .ground(19, 30)
            .fill(23, 13, 24, 15, '#')
            .pit(31, 35)
            .ground(36, 42)
            .fill(41, 14, 42, 15, '#')
            .pit(43, 51)
            .fill(43, 16, 51, 16, '%')
            .put(47, 12, '*')
            .ground(52, 69)
            .fill(55, 13, 56, 15, '#')
            .put(60, 15, 'P')
            .pit(70, 79)
            .ground(80, 98)
            .put(89, 15, '^^')
            .pit(99, 119)
            .fill(103, 15, 105, 15, '#')
            .fill(110, 14, 112, 14, '#')
            .fill(116, 15, 117, 15, '#')
            .ground(120, 133)
            .put(125, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 11], text: 'WAIT FOR IT' },
            { kind: 'wind', zone: [12, 0, 20, 21], speed: -80, beat: [1.7, 1.3, 0.2] },
            { kind: 'wind', zone: [25, 0, 36, 21], speed: -80, beat: [1.7, 1.3, 0.2] },
            { kind: 'wind', zone: [43, 0, 52, 21], speed: -80, beat: [1.7, 1.3, 0.2] },
            { kind: 'saw', points: [[47, 9], [47, 15]], speed: 8 },
            { kind: 'text', at: [59, 11], text: 'TAILWIND' },
            { kind: 'wind', zone: [64, 0, 86, 21], speed: 88, beat: [1.5, 1.5, 0] },
            { kind: 'wind', zone: [93, 0, 119, 21], speed: -78, beat: [1.6, 1.4, 0.8] },
            { kind: 'saw', points: [[107, 7], [107, 16]], speed: 9 },
            { kind: 'flee', id: 'off', when: { enter: [120, 0, 121, 15] }, to: [131, 15] },
            { kind: 'say', when: { after: 'off', wait: 0.45 }, text: 'WHOOSH' },
        ],
        route: [[8, 15], [21, 15], [24, 12], [36, 15], [39, 15], [53, 15], [56, 12], [60, 15], [68, 15], [82, 15], [92, 15], [98, 15], [104, 14], [111, 13], [116, 14], [122, 15]],
    },

    // Two seconds to look, two seconds of nothing. Look carefully.
    {
        name: 'WHITEOUT',
        world: 5,
        par: 22,
        whiteout: [1.8, 2.2],
        map: new Sheet(126)
            .ground(0, 13)
            .put(2, 15, 'S')
            .pit(14, 39)
            .fill(17, 16, 18, 16, '#')
            .fill(22, 15, 23, 15, '#')
            .fill(27, 13, 28, 13, '#')
            .fill(32, 15, 33, 15, '#')
            .fill(37, 16, 38, 16, '#')
            .ground(40, 84)
            .put(43, 15, 'P')
            .put(49, 15, 'F')
            .fill(56, 0, 80, 10, '#')
            .put(67, 11, '*')
            .put(64, 15, '^')
            .put(71, 15, '^^')
            .pit(85, 101)
            .fill(86, 16, 88, 16, 'a')
            .put(83, 15, 'P')
            .fill(94, 0, 95, 12, '#')
            .fill(94, 13, 95, 13, 'v')
            .ground(102, 125)
            .put(109, 15, 'F')
            .put(114, 15, 'G')
            .put(119, 15, 'F')
            .map(),
        objects: [
            { kind: 'text', at: [2, 12], text: 'TAKE A GOOD LOOK' },
            { kind: 'saw', points: [[60, 12], [60, 15]], speed: 5 },
            { kind: 'saw', points: [[67, 12], [67, 15]], speed: 5, phase: 0.5 },
            { kind: 'saw', points: [[75, 15], [79, 15]], speed: 6 },
            { kind: 'mover', group: 'a', look: 'ice', path: [[11, 0, 6, 0.6], [-11, 0, 6, 0.6]], loop: true },
            { kind: 'text', at: [104, 11], text: 'ONE OF US IS NICE' },
            { kind: 'say', when: { enter: [102, 0, 104, 15] }, text: 'NOT ME', duration: 4 },
        ],
        route: [[12, 15], [18, 15], [23, 14], [28, 12], [33, 14], [38, 15], [43, 15], [52, 15], [58, 15], [62, 15], [69, 15], [73, 15], [81, 15], [83, 15], [87, 15], [97, 15], [104, 15], [112, 15]],
    },

    // Every jump swaps the blocks. Count.
    {
        name: 'JUMPY',
        world: 5,
        par: 19,
        jumpToggle: true,
        map: new Sheet(112)
            .ground(0, 10)
            .put(2, 15, 'S')
            .pit(11, 31)
            .fill(13, 16, 15, 16, '2')
            .fill(19, 16, 21, 16, '1')
            .fill(25, 15, 27, 15, '2')
            .ground(32, 45)
            .put(35, 15, '^')
            .fill(39, 0, 40, 11, '#')
            .fill(39, 12, 40, 15, '2')
            .put(43, 15, '^')
            .pit(46, 63)
            .put(47, 12, '*')
            .fill(46, 16, 49, 16, '1')
            .fill(52, 18, 55, 18, '1')
            .fill(58, 16, 60, 16, '2')
            .ground(64, 82)
            .put(67, 15, 'P')
            .fill(74, 13, 76, 13, '2')
            .fill(79, 10, 81, 10, '1')
            .fill(74, 7, 76, 7, '2')
            .fill(79, 4, 82, 4, '1')
            .fill(83, 4, 88, 21, '#')
            .pit(89, 98)
            .fill(89, 4, 92, 4, '1')
            .put(92, 3, '^')
            .fill(94, 4, 97, 4, '2')
            .ground(99, 111)
            .fill(101, 0, 111, 11, '#')
            .fill(102, 12, 102, 15, '1')
            .fill(106, 12, 106, 15, '2')
            .put(109, 15, 'G')
            .map(),
        objects: [
            { kind: 'text', at: [2, 11], text: 'JUMPING HAS' },
            { kind: 'text', at: [2, 12], text: 'CONSEQUENCES' },
            { kind: 'text', at: [70, 14], text: 'EVEN OR ODD' },
            { kind: 'say', when: { enter: [103, 12, 105, 15] }, text: 'KNOCK KNOCK' },
        ],
        route: [[9, 15], [14, 15], [20, 15], [26, 14], [33, 15], { at: [37, 15], toggled: false }, { at: [42, 15], toggled: false }, { at: [48, 15], toggled: false }, [53, 17], [59, 15], [66, 15], [67, 15], [75, 12], [80, 9], [75, 6], [80, 3], [86, 3], [91, 3], [95, 3], { at: [100, 15], toggled: true }, { at: [104, 15], toggled: false }],
    },

    // It has been growing since the first level.
    {
        name: 'THE BIG ONE',
        world: 5,
        par: 31,
        map: new Sheet(214)
            .ground(0, 30)
            .put(6, 15, 'S')
            .put(16, 15, '^')
            .put(24, 15, '^^')
            .pit(31, 34)
            .ground(35, 46)
            .fill(40, 14, 41, 15, '#')
            .pit(47, 58)
            .fill(49, 16, 50, 16, '%')
            .fill(54, 15, 55, 15, '%')
            .ground(59, 72)
            .put(62, 15, 'P')
            .fill(66, 0, 114, 3, '#')
            .pit(73, 115)
            .put(80, 4, 'v')
            .put(84, 8, '*')
            .put(88, 4, 'vv')
            .fill(94, 0, 97, 3, '.')
            .put(103, 4, 'v')
            .put(107, 4, 'v')
            .ground(116, 173)
            .put(120, 15, 'P')
            .pit(131, 134)
            .put(139, 15, '^')
            .put(144, 15, '^^')
            .pit(151, 155)
            .put(160, 15, '^')
            .put(168, 15, 'P')
            .pit(174, 196)
            .fill(174, 16, 182, 16, '%')
            .fill(186, 15, 188, 15, '%')
            .fill(192, 14, 193, 14, '#')
            .ground(197, 213)
            .fill(204, 16, 208, 18, '.')
            .put(206, 18, 'G')
            .map(),
        objects: [
            { kind: 'chaser', id: 'big', when: { enter: [9, 0, 10, 15] }, row: 16, speed: 62, radius: 42, grow: 0.5, maxRadius: 54, startX: -62, keen: true, stop: 224 },
            { kind: 'text', at: [9, 10], text: 'IT REMEMBERS YOU', tone: 'warn', when: { after: 'big' } },
            { kind: 'gravity', zone: [70, 4, 71, 15], dir: -1 },
            { kind: 'gravity', zone: [113, 4, 114, 15], dir: 1 },
            { kind: 'mirror', zone: [124, 0, 125, 15], on: true },
            { kind: 'mirror', zone: [164, 0, 165, 15], on: false },
            { kind: 'say', when: { enter: [192, 0, 197, 15] }, text: 'GET IN!', duration: 3 },
        ],
        route: [[14, 15], [22, 15], [29, 15], [37, 15], [44, 15], [50, 15], [55, 14], [62, 15], [71, 8], [78, 4], [86, 4], [92, 4], [100, 4], [110, 4], [117, 15], [120, 15], [130, 15], [137, 15], [149, 15], [158, 15], [168, 15], [178, 15], [187, 14], [192, 13], [201, 15]],
    },
];
