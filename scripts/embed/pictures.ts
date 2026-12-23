// The billboard's first picture and the game's logo, for the page to show before anything has
// loaded: raw pixels, for scripts/embed.mjs to pack.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Show } from '../../src/billboard/show';
import { makeLogo } from '../../src/game/ui';
import { VIEW_H, VIEW_W } from '../../src/sim/consts';

const [folder] = process.argv.slice(2);
const show = new Show();
const logo = makeLogo('SNOW WAY');
const rgba = Uint8Array.from(Array.from(logo.data).flatMap((c): number[] => (c < 0 ? [0, 0, 0, 0] : [c >> 16, (c >> 8) & 255, c & 255, 255])));

show.draw({ x: 0, y: 0, w: VIEW_W, h: VIEW_H });
writeFileSync(join(folder, `snow-way-poster.${VIEW_W}x${VIEW_H}.rgba`), new Uint8Array(show.surface.data.buffer));
writeFileSync(join(folder, `snow-way-logo.${logo.w}x${logo.h}.rgba`), rgba);
