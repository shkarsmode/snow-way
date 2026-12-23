/** A part of the picture, in its own pixels. */
export interface View {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

export interface Billboard {
    /** The part of the picture that is on the page: the canvas takes its size. */
    look(view: View): void;
    play(): void;
    pause(): void;
    /** The next act from its beginning, for whoever comes back to it. */
    next(): void;
    dispose(): void;
}

export interface Progress {
    /** The level the game goes on with, from 1; null when all of them are cleared. */
    readonly level: number | null;
    readonly levels: number;
    readonly deaths: number;
}

/** The whole picture, and the line the ground is at. What happens in it happens at its right end. */
export const STAGE: { readonly width: number; readonly height: number; readonly ground: number };

/** How far the player of this browser has come, or null if the game has not been played yet. */
export function readProgress(): Progress | null;

/**
 * The game playing itself on a wide canvas, for the page the game is opened from. Nothing runs
 * until `play`; a paused one keeps its last picture.
 */
export function createBillboard(canvas: HTMLCanvasElement): Billboard;
