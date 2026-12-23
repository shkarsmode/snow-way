import type { LevelDef } from './defs';
import { FIRST } from './levels/first';
import { BLIZZARD } from './levels/blizzard';
import { LEVEL_COUNT } from './levels/count';
import { DEPTHS } from './levels/depths';
import { LIFT } from './levels/lift';
import { SUMMIT } from './levels/summit';

/** Every level of the game in order, five to a world. */
export const LEVELS: readonly LevelDef[] = [...FIRST, ...LIFT, ...DEPTHS, ...BLIZZARD, ...SUMMIT];

if (LEVELS.length !== LEVEL_COUNT) throw new Error(`${LEVELS.length} levels, and LEVEL_COUNT says ${LEVEL_COUNT}`);
