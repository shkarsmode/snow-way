import type { Icon } from './icons';
import type { SaveData } from './save';

export interface Achievement {
    readonly id: string;
    readonly title: string;
    readonly desc: string;
    readonly icon: Icon;
    readonly test: (s: SaveData) => boolean;
}

const cleared = (s: SaveData, n: number): boolean => s.levels.slice(0, n).every((l) => l.done);
const done = (s: SaveData, level: number): boolean => s.levels[level - 1]?.done ?? false;
const flakes = (s: SaveData): number => s.levels.filter((l) => l.flake).length;
const flawless = (s: SaveData): number => s.levels.filter((l) => l.flawless).length;

/** In the order they stand on the wall: ways to die, how far, tricks, and the big ones. */
export const ACHIEVEMENTS: readonly Achievement[] = [
    { id: 'welcome', title: 'WELCOME', desc: 'DIE FOR THE FIRST TIME.', icon: 'skull', test: (s) => s.totalDeaths >= 1 },
    { id: 'trust', title: 'TRUST ISSUES', desc: 'FALL INTO THE VOID 10 TIMES.', icon: 'pit', test: (s) => (s.causes.fall ?? 0) >= 10 },
    { id: 'pins', title: 'PINCUSHION', desc: 'DIE ON SPIKES 25 TIMES.', icon: 'pins', test: (s) => (s.causes.spike ?? 0) >= 25 },
    { id: 'pancake', title: 'PANCAKE', desc: 'GET CRUSHED 5 TIMES.', icon: 'pancake', test: (s) => (s.causes.crush ?? 0) >= 5 },
    { id: 'bitten', title: 'NOT A SNOWMAN', desc: 'GET BITTEN.', icon: 'bite', test: (s) => (s.causes.bite ?? 0) >= 1 },
    { id: 'upside', title: 'WRONG WAY UP', desc: 'DIE UPSIDE DOWN.', icon: 'upside', test: (s) => s.upsideDeaths >= 1 },
    { id: 'sliced', title: 'SLICED BREAD', desc: 'DIE ON SAWS 15 TIMES.', icon: 'saw', test: (s) => (s.causes.saw ?? 0) >= 15 },
    { id: 'target', title: 'TARGET PRACTICE', desc: 'GET SHOT 10 TIMES.', icon: 'target', test: (s) => (s.causes.shot ?? 0) >= 10 },
    { id: 'buried', title: 'BURIED ALIVE', desc: 'LET THE SNOW CATCH YOU 5 TIMES.', icon: 'heap', test: (s) => (s.causes.snow ?? 0) >= 5 },

    { id: 'hello', title: 'HELLO THERE', desc: 'FINISH LEVEL 1.', icon: 'flag', test: (s) => done(s, 1) },
    { id: 'cave', title: 'INTO THE COLD', desc: 'REACH THE ICE CAVE.', icon: 'icicles', test: (s) => cleared(s, 5) },
    { id: 'peak', title: 'THIN AIR', desc: 'REACH THE PEAK.', icon: 'peak', test: (s) => cleared(s, 10) },
    { id: 'snowway', title: 'SNOW WAY', desc: 'FINISH THE FIRST 15 LEVELS.', icon: 'snowman', test: (s) => cleared(s, 15) },
    { id: 'depths', title: 'DEEP END', desc: 'REACH THE CRYSTAL DEPTHS.', icon: 'crystals', test: (s) => cleared(s, 20) },
    { id: 'storm', title: 'BAD WEATHER', desc: 'REACH THE BLIZZARD.', icon: 'storm', test: (s) => cleared(s, 25) },
    { id: 'summit', title: 'ABOVE THE CLOUDS', desc: 'REACH THE SUMMIT.', icon: 'sunrise', test: (s) => cleared(s, 30) },
    { id: 'karma', title: 'OUTRUN KARMA', desc: 'ESCAPE THE GIANT SNOWBALL.', icon: 'ball', test: (s) => done(s, 9) },
    { id: 'outrun', title: 'NOT TODAY', desc: 'OUTRUN THE BIG ONE.', icon: 'wave', test: (s) => done(s, 30) },

    { id: 'haunted', title: 'HAUNTED', desc: 'GET CAUGHT BY YOUR ECHO.', icon: 'ghost', test: (s) => (s.causes.echo ?? 0) >= 1 },
    { id: 'reflection', title: 'BAD REFLECTION', desc: 'LOSE THE OTHER YOU.', icon: 'twins', test: (s) => (s.causes.twin ?? 0) >= 1 },
    { id: 'bonk', title: 'FRIENDLY FIRE', desc: 'HIT THE RIGHT SNOWMAN.', icon: 'hit', test: (s) => (s.deeds.bonk ?? 0) >= 1 },
    { id: 'stun', title: 'DENTIST', desc: 'HIT A SNOWMAN WITH TEETH.', icon: 'tooth', test: (s) => (s.deeds.stun ?? 0) >= 1 },
    { id: 'lamps', title: 'LAMPLIGHTER', desc: 'LIGHT 25 LANTERNS.', icon: 'lamp', test: (s) => (s.deeds.lantern ?? 0) >= 25 },
    { id: 'portals', title: 'FREQUENT FLYER', desc: 'USE PORTALS 100 TIMES.', icon: 'portal', test: (s) => (s.deeds.portal ?? 0) >= 100 },
    { id: 'secret', title: 'THE REAL SHORTCUT', desc: 'BEAT THE PAR OF LEVEL 31. HOW?', icon: 'key', test: (s) => s.levels[30]?.fast ?? false },
    { id: 'quick', title: 'QUICK FEET', desc: 'BEAT A PAR TIME.', icon: 'bolt', test: (s) => s.levels.some((l) => l.fast) },
    { id: 'flawless', title: 'FLAWLESS', desc: 'FINISH A LEVEL WITHOUT DYING.', icon: 'heart', test: (s) => flawless(s) >= 1 },

    { id: 'stubborn', title: 'STUBBORN', desc: 'DIE 30 TIMES IN ONE LEVEL.', icon: 'wall', test: (s) => s.levels.some((l) => l.deaths >= 30) },
    { id: 'century', title: 'CENTURY', desc: 'DIE 100 TIMES.', icon: 'hundred', test: (s) => s.totalDeaths >= 100 },
    { id: 'rage', title: 'FIVE HUNDRED', desc: 'DIE 500 TIMES. ARE YOU OK?', icon: 'fire', test: (s) => s.totalDeaths >= 500 },
    { id: 'sparkly', title: 'SPARKLY', desc: 'COLLECT 5 GOLDEN SNOWFLAKES.', icon: 'flake', test: (s) => flakes(s) >= 5 },
    { id: 'hoarder', title: 'HOARDER', desc: 'COLLECT 15 GOLDEN SNOWFLAKES.', icon: 'flakes', test: (s) => flakes(s) >= 15 },
    { id: 'glitter', title: 'ALL THAT GLITTERS', desc: 'COLLECT ALL 35 SNOWFLAKES.', icon: 'chest', test: (s) => flakes(s) >= 35 },
    { id: 'untouched', title: 'UNTOUCHABLE', desc: 'FINISH 10 LEVELS WITHOUT DYING.', icon: 'crown', test: (s) => flawless(s) >= 10 },
    { id: 'speedrun', title: 'SPEEDRUNNER', desc: 'FINISH THE GAME IN AN HOUR.', icon: 'watch', test: (s) => s.finished && s.runTime > 0 && s.runTime <= 60 * 60 },
    { id: 'snowway35', title: 'NO WAY', desc: 'FINISH ALL 35 LEVELS.', icon: 'cup', test: (s) => cleared(s, 35) },
];

/** Badges earned by this save that were not marked yet. */
export function newlyEarned(s: SaveData): Achievement[] {
    return ACHIEVEMENTS.filter((a: Achievement): boolean => !s.achievements[a.id] && a.test(s));
}
