/** The colours of one world. Few of them, used everywhere, so every screen hangs together. */
export interface Palette {
    readonly sky: readonly number[];
    readonly far: number;
    readonly farSnow: number;
    readonly near: number;
    readonly trees: number;
    readonly glow: number;
    readonly rock: number;
    readonly rockLight: number;
    readonly rockDark: number;
    readonly rockDeep: number;
    readonly snow: number;
    readonly snowShade: number;
    readonly ice: number;
    readonly iceLight: number;
    readonly flakes: number;
}

/** Shared by every world: the hero, danger, the snowman and the interface. */
export const INK = {
    hero: 0x62f2c4,
    heroLight: 0xa8ffe1,
    heroShade: 0x2fb390,
    heroLegs: 0x1f8770,
    eye: 0x160e30,
    blush: 0xffa7b8,
    scarf: 0xffd35a,
    scarfShade: 0xe0942c,
    ball: 0xf6f7ff,
    ballShade: 0xbac2ec,
    spike: 0xff4d97,
    spikeLight: 0xffb3d4,
    spikeDark: 0x9c2563,
    twig: 0x7b5341,
    coal: 0x251c45,
    carrot: 0xff9a3c,
    hat: 0x1a1236,
    gold: 0xffd35a,
    goldLight: 0xfff3c2,
    text: 0xf3f0ff,
    textDim: 0x9f97cf,
    shadow: 0x0b0720,
    panel: 0x120c2a,
    accent: 0x62f2c4,
    warn: 0xff4d97,
} as const;

export const PALETTES: readonly Palette[] = [
    // The snowfield at dusk.
    {
        sky: [0x140d31, 0x231850, 0x3b2468, 0x5f2f78, 0x8c4581],
        far: 0x33265f,
        farSnow: 0x8f84c8,
        near: 0x1c1442,
        trees: 0x140e31,
        glow: 0xffd9c9,
        rock: 0x4a3d7c,
        rockLight: 0x6a5ca3,
        rockDark: 0x32285c,
        rockDeep: 0x2a2150,
        snow: 0xeff1ff,
        snowShade: 0xc3c7ef,
        ice: 0x8fd6f4,
        iceLight: 0xd8f5ff,
        flakes: 0xffffff,
    },
    // The ice cave.
    {
        sky: [0x050b16, 0x081525, 0x0c2134, 0x0f2d44, 0x123952],
        far: 0x0e2a3d,
        farSnow: 0x3d8fb0,
        near: 0x0a1f30,
        trees: 0x071624,
        glow: 0x7fe7ff,
        rock: 0x1c3247,
        rockLight: 0x29465f,
        rockDark: 0x132436,
        rockDeep: 0x0e1b29,
        snow: 0xd7f3ff,
        snowShade: 0x8fc8e2,
        ice: 0x7fd8f6,
        iceLight: 0xd6f7ff,
        flakes: 0x9fe8ff,
    },
    // The peak under the aurora.
    {
        sky: [0x04040c, 0x080b1d, 0x0d132d, 0x141d3d, 0x1b284d],
        far: 0x1c2447,
        farSnow: 0x8fa1d8,
        near: 0x121831,
        trees: 0x0b1024,
        glow: 0x62f2c4,
        rock: 0x232a45,
        rockLight: 0x323b5e,
        rockDark: 0x181d33,
        rockDeep: 0x13172a,
        snow: 0xf2f4ff,
        snowShade: 0xbcc6ee,
        ice: 0x9fd8ff,
        iceLight: 0xe3f4ff,
        flakes: 0xffffff,
    },
];
