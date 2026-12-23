import type { DeathCause } from '../sim/world';

export interface LevelRecord {
    done: boolean;
    deaths: number;
    bestTime: number | null;
    flake: boolean;
    flawless: boolean;
    fast: boolean;
}

/** Things the hero does that are worth counting. */
export type Deed = 'bonk' | 'stun' | 'lantern' | 'portal';

export interface SaveData {
    version: 1;
    unlocked: number;
    levels: LevelRecord[];
    totalDeaths: number;
    totalTime: number;
    causes: Partial<Record<DeathCause, number>>;
    deeds: Partial<Record<Deed, number>>;
    upsideDeaths: number;
    achievements: Record<string, number>;
    settings: { sfx: boolean; music: boolean; timer: boolean; hat: boolean };
    /** Time on the clock across the first full run of the game, for the speedrun badge. */
    runTime: number;
    finished: boolean;
    /** The scene after level 15 has been seen. */
    interlude: boolean;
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
        deeds: {},
        upsideDeaths: 0,
        achievements: {},
        settings: { sfx: true, music: true, timer: true, hat: true },
        runTime: 0,
        finished: false,
        interlude: false,
    };
}

/** Progress lives in this browser only. A broken or missing save simply starts over. */
export function loadSave(levels: number): SaveData {
    try {
        const raw = localStorage.getItem(KEY);

        if (!raw) return emptySave(levels);

        const data = JSON.parse(raw) as Partial<SaveData>;
        const base = emptySave(levels);

        if (data.version !== 1) return base;

        const save: SaveData = {
            ...base,
            ...data,
            version: 1,
            levels: base.levels.map((l: LevelRecord, i: number): LevelRecord => ({ ...l, ...(data.levels?.[i] ?? {}) })),
            settings: { ...base.settings, ...(data.settings ?? {}) },
            causes: { ...(data.causes ?? {}) },
            deeds: { ...(data.deeds ?? {}) },
            achievements: { ...(data.achievements ?? {}) },
        };

        // The game may have grown since: whoever had finished it goes on with the new levels.
        const last = save.levels.reduce((k: number, l: LevelRecord, i: number): number => (l.done ? i : k), -1);

        save.unlocked = Math.min(levels - 1, Math.max(save.unlocked, last + 1));
        save.finished = save.levels.every((l: LevelRecord): boolean => l.done);

        return save;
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
