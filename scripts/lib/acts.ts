import type { StepInput } from '../../src/sim/world';

/** One decision of the autopilot is held for this many steps: 0.05 s. */
export const MACRO = 6;

/** What it can decide: a direction, the jump key, a throw. Runs are stored as indexes in this list. */
export const ACTS = [
    { h: 1, j: false, t: false },
    { h: 1, j: true, t: false },
    { h: 0, j: false, t: false },
    { h: 0, j: true, t: false },
    { h: -1, j: false, t: false },
    { h: -1, j: true, t: false },
    { h: 1, j: false, t: true },
    { h: 0, j: false, t: true },
    { h: -1, j: false, t: true },
] as const;

export interface Run {
    /** The lantern it starts at, or -1. */
    readonly from: number;
    readonly actions: number[];
    readonly seconds: number;
}

export interface Solution {
    readonly level: number;
    /** From the start to the snowman in one go. */
    readonly actions: number[];
    readonly seconds: number;
    /** From every lantern to the snowman, each as a new attempt. */
    readonly lanterns: Run[];
}

/** The input of a stored run at step `n`. */
export function inputAt(actions: readonly number[], n: number, macro: number = MACRO): StepInput {
    const i = Math.floor(n / macro);
    const a = ACTS[actions[i] ?? 2];
    const before = i > 0 ? ACTS[actions[i - 1]] : null;

    return { h: a.h, jump: a.j, jumpPressed: a.j && n % macro === 0 && !before?.j, throwPressed: a.t && n % macro === 0 };
}
