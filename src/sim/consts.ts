/** The picture is drawn at this size and scaled up with whole pixels. */
export const VIEW_W = 320;
export const VIEW_H = 180;

/**
 * Tiles are 8 px. A level is at least one screen, 40 x 22 tiles, and may be wider or taller:
 * the camera follows. A single screen sits 2 px from the top of the picture.
 */
export const TILE = 8;
export const SCREEN_COLS = 40;
export const SCREEN_ROWS = 22;
export const EDGE_Y = (VIEW_H - SCREEN_ROWS * TILE) / 2;

/** The simulation runs at a fixed 120 steps a second, so every run of a level is the same. */
export const STEP = 1 / 120;

/** The hero's box. The drawn body is a little wider; only this box meets the world. */
export const HERO_W = 6;
export const HERO_H = 8;

/**
 * How the hero moves, in pixels and seconds. A full jump rises 28 px (three and a half tiles)
 * and carries about five tiles at full speed; letting go early cuts it to a hop.
 */
export const PHYS = {
    runSpeed: 80,
    runAccel: 1100,
    runDecel: 1600,
    airAccel: 780,
    airDecel: 420,
    iceAccel: 240,
    iceDecel: 70,
    jumpSpeed: 190,
    gravityUp: 640,
    gravityCut: 1750,
    gravityDown: 1000,
    apexBand: 32,
    apexScale: 0.55,
    maxFall: 240,
    coyote: 0.1,
    jumpBuffer: 0.12,
    springSpeed: 300,
} as const;

/** Crumbling snow shakes this long under the hero, then drops. */
export const CRUMBLE_SHAKE = 0.24;
/** A spike that comes out of the ground needs this long; it only hurts once it is mostly out. */
export const SPIKE_RISE = 0.06;

/** The thrown snowball: up and forward, a little of the hero's own speed, then a short arc. */
export const THROW = { vx: 175, vy: 95, gravity: 520, radius: 2.5, regrow: 0.6 } as const;
/** Conveyor belts carry whoever stands on them this fast. */
export const BELT_SPEED = 52;
/** A cannon hit by a snowball stays quiet for this long. */
export const JAM_TIME = 4;
