import type { SaveData } from './save';

export interface Achievement {
    readonly id: string;
    readonly title: string;
    readonly desc: string;
    /** A glyph of the pixel font, drawn on the badge. */
    readonly icon: string;
    readonly test: (s: SaveData) => boolean;
}

const cleared = (s: SaveData, n: number): boolean => s.levels.slice(0, n).every((l) => l.done);
const flakes = (s: SaveData): number => s.levels.filter((l) => l.flake).length;

export const ACHIEVEMENTS: readonly Achievement[] = [
    { id: 'welcome', title: 'WELCOME', desc: 'DIE FOR THE FIRST TIME.', icon: 'x', test: (s) => s.totalDeaths >= 1 },
    { id: 'hello', title: 'HELLO THERE', desc: 'FINISH LEVEL 1.', icon: '1', test: (s) => s.levels[0]?.done ?? false },
    { id: 'trust', title: 'TRUST ISSUES', desc: 'FALL INTO THE VOID 10 TIMES.', icon: '|', test: (s) => (s.causes.fall ?? 0) >= 10 },
    { id: 'pins', title: 'PINCUSHION', desc: 'DIE ON SPIKES 25 TIMES.', icon: '^', test: (s) => (s.causes.spike ?? 0) >= 25 },
    { id: 'pancake', title: 'PANCAKE', desc: 'GET CRUSHED 5 TIMES.', icon: '=', test: (s) => (s.causes.crush ?? 0) >= 5 },
    { id: 'bitten', title: 'NOT A SNOWMAN', desc: 'GET BITTEN.', icon: '!', test: (s) => (s.causes.bite ?? 0) >= 1 },
    { id: 'upside', title: 'WRONG WAY UP', desc: 'DIE UPSIDE DOWN.', icon: '?', test: (s) => s.upsideDeaths >= 1 },
    { id: 'flawless', title: 'FLAWLESS', desc: 'FINISH A LEVEL WITHOUT DYING.', icon: '@', test: (s) => s.levels.some((l) => l.flawless) },
    { id: 'quick', title: 'QUICK FEET', desc: 'BEAT A PAR TIME.', icon: '}', test: (s) => s.levels.some((l) => l.fast) },
    { id: 'stubborn', title: 'STUBBORN', desc: 'DIE 30 TIMES IN ONE LEVEL.', icon: '#', test: (s) => s.levels.some((l) => l.deaths >= 30) },
    { id: 'century', title: 'CENTURY', desc: 'DIE 100 TIMES.', icon: '%', test: (s) => s.totalDeaths >= 100 },
    { id: 'cave', title: 'INTO THE COLD', desc: 'REACH THE ICE CAVE.', icon: 'C', test: (s) => cleared(s, 5) },
    { id: 'peak', title: 'THIN AIR', desc: 'REACH THE PEAK.', icon: 'A', test: (s) => cleared(s, 10) },
    { id: 'karma', title: 'OUTRUN KARMA', desc: 'ESCAPE THE GIANT SNOWBALL.', icon: 'O', test: (s) => s.levels[8]?.done ?? false },
    { id: 'snowway', title: 'SNOW WAY', desc: 'FINISH ALL 15 LEVELS.', icon: '*', test: (s) => cleared(s, 15) },
    { id: 'sparkly', title: 'SPARKLY', desc: 'COLLECT 5 GOLDEN SNOWFLAKES.', icon: '*', test: (s) => flakes(s) >= 5 },
    { id: 'hoarder', title: 'HOARDER', desc: 'COLLECT ALL 15 SNOWFLAKES.', icon: '*', test: (s) => flakes(s) >= 15 },
    { id: 'speedrun', title: 'SPEEDRUNNER', desc: 'FINISH THE GAME IN 20 MINUTES.', icon: '}', test: (s) => s.finished && s.runTime > 0 && s.runTime <= 20 * 60 },
];

/** Badges earned by this save that were not marked yet. */
export function newlyEarned(s: SaveData): Achievement[] {
    return ACHIEVEMENTS.filter((a: Achievement): boolean => !s.achievements[a.id] && a.test(s));
}
