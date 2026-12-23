import type { DeathCause } from '../sim/world';

export interface LevelRecord {
    done: boolean;
    deaths: number;
    bestTime: number | null;
    flake: boolean;
    flawless: boolean;
    fast: boolean;
}

export interface SaveData {
    version: 1;
    unlocked: number;
    levels: LevelRecord[];
    totalDeaths: number;
    totalTime: number;
    causes: Partial<Record<DeathCause, number>>;
    upsideDeaths: number;
    achievements: Record<string, number>;
    settings: { sfx: boolean; music: boolean; timer: boolean };
    /** Time on the clock across the first full run of the game, for the speedrun badge. */
    runTime: number;
    finished: boolean;
}

const KEY = 'snowway.save.v1';

export function emptySave(levels: number): SaveData {
    return {
        version: 1,
        unlocked: 0,
        levels: Array.from({ length: levels }, (): LevelRecord => ({ done: false, deaths: 0, bestTime: null, flake: false, flawless: false, fast: false })),
        totalDeaths: 0,
        totalTime: 0,
        causes: {},
        upsideDeaths: 0,
        achievements: {},
        settings: { sfx: true, music: true, timer: true },
        runTime: 0,
        finished: false,
    };
}

/** Progress lives in this browser only. A broken or missing save simply starts over. */
export function loadSave(levels: number): SaveData {
    try {
        const raw = localStorage.getItem(KEY);

        if (!raw) return emptySave(levels);

        const data = JSON.parse(raw) as SaveData;
        const base = emptySave(levels);

        if (data.version !== 1) return base;

        return {
            ...base,
            ...data,
            levels: base.levels.map((l: LevelRecord, i: number): LevelRecord => ({ ...l, ...(data.levels?.[i] ?? {}) })),
            settings: { ...base.settings, ...(data.settings ?? {}) },
            causes: { ...(data.causes ?? {}) },
            achievements: { ...(data.achievements ?? {}) },
        };
    } catch {
        return emptySave(levels);
    }
}

export function storeSave(data: SaveData): void {
    try {
        localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
        // Private windows and full storage: play on, just without remembering.
    }
}
