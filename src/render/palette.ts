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
    /** Words written in the air: light enough, or dark enough, for this world's sky. */
    readonly sign: number;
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
    hat: 0x3a2f68,
    hatLight: 0x5d4f9c,
    gold: 0xffd35a,
    goldLight: 0xfff3c2,
    text: 0xf3f0ff,
    textDim: 0x9f97cf,
    shadow: 0x0b0720,
    panel: 0x120c2a,
    accent: 0x62f2c4,
    warn: 0xff4d97,
    /** The two sets of switch blocks, light, middle and dark. */
    setA: 0xffb648,
    setALight: 0xffe3a6,
    setADark: 0xa8641c,
    setB: 0xa27bff,
    setBLight: 0xd9c8ff,
    setBDark: 0x5a3ca6,
    steel: 0x6d7596,
    steelLight: 0xa9b2d3,
    steelDark: 0x3b415e,
    echo: 0x2a1650,
    echoEye: 0xff8ad0,
} as const;

/** The colours of the portals, a pair each. */
export const PORTALS = [
    { core: 0xe6fbff, mid: 0x62d2ff, rim: 0x1f7fc4 },
    { core: 0xfff4d6, mid: 0xffb648, rim: 0xb0661a },
    { core: 0xf3e6ff, mid: 0xb48bff, rim: 0x6440b8 },
    { core: 0xeaffe6, mid: 0x86ee8c, rim: 0x2f9350 },
    { core: 0xffe9f5, mid: 0xff86c0, rim: 0xb03a78 },
] as const;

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
        sign: 0xa9a0dc,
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
        sign: 0x7fb2cc,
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
        sign: 0x97a3d0,
    },
    // The lift, at sunset.
    {
        sky: [0x1c1233, 0x3d1c47, 0x74304f, 0xb9553f, 0xeda057],
        far: 0x5a2b4d,
        farSnow: 0xd98a63,
        near: 0x2c1836,
        trees: 0x1f112b,
        glow: 0xffc46b,
        rock: 0x3d2b46,
        rockLight: 0x5f4565,
        rockDark: 0x2a1d34,
        rockDeep: 0x21162a,
        snow: 0xfff1e4,
        snowShade: 0xe2b6b0,
        ice: 0x9bd3e6,
        iceLight: 0xdff6ff,
        flakes: 0xffe9d2,
        sign: 0xe6c3cf,
    },
    // The crystal depths: next to no light but what the crystals give.
    {
        sky: [0x07050f, 0x0c0819, 0x120c25, 0x181031, 0x1e143c],
        far: 0x1a1233,
        farSnow: 0x6f4fd0,
        near: 0x110b22,
        trees: 0x0b0717,
        glow: 0xc38bff,
        rock: 0x2b2147,
        rockLight: 0x44366c,
        rockDark: 0x1d1633,
        rockDeep: 0x151026,
        snow: 0xcdbcff,
        snowShade: 0x8d78cf,
        ice: 0x6fd9e8,
        iceLight: 0xd4fbff,
        flakes: 0xb99cff,
        sign: 0xa28fe0,
    },
    // The blizzard: a pale day with no sun in it.
    {
        sky: [0x33405a, 0x455673, 0x5d7291, 0x7b92b1, 0x9fb5cf],
        far: 0x5a6e8e,
        farSnow: 0xa7bbd4,
        near: 0x43546f,
        trees: 0x35445c,
        glow: 0xf3f7ff,
        rock: 0x2f3a52,
        rockLight: 0x4a5876,
        rockDark: 0x222b3f,
        rockDeep: 0x1b2333,
        snow: 0xffffff,
        snowShade: 0xc4d2e8,
        ice: 0x9ce2f5,
        iceLight: 0xe8fbff,
        flakes: 0xffffff,
        sign: 0xf2f7ff,
    },
    // The summit, above the clouds, on the way from night to sunrise.
    {
        sky: [0x0b0a24, 0x1a1542, 0x35245f, 0x6a3a77, 0xb05f80],
        far: 0x3b2c63,
        farSnow: 0xc79ac0,
        near: 0x241c47,
        trees: 0x191335,
        glow: 0xffd9a8,
        rock: 0x352d5c,
        rockLight: 0x544a88,
        rockDark: 0x251f45,
        rockDeep: 0x1d1838,
        snow: 0xfff5ec,
        snowShade: 0xd8c3e2,
        ice: 0xa6dcff,
        iceLight: 0xeaf8ff,
        flakes: 0xfff1e0,
        sign: 0xf0dcf0,
    },
];
