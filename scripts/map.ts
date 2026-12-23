// Draws whole levels, with the way the found run takes through them:
// node scripts/run.mjs scripts/map.ts [level numbers...], pictures go to shots/map-NN.png
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { TILE, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { drawText } from '../src/render/font';
import { Scene } from '../src/render/scene';
import { blend, Surface } from '../src/render/surface';
import { inputAt, MACRO, type Solution } from './lib/acts';
import { encodePng } from './lib/png';

/** Levels wider than this go on in the next row of the picture. */
const ROW = 100;

const args = process.argv.slice(2).map(Number);
const wanted = args.length ? args.map((n: number): number => n - 1) : LEVELS.map((_: unknown, i: number): number => i);
let sols: Record<string, Solution> = {};

try {
    sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
} catch {
    console.log('no solutions yet');
}
mkdirSync('shots', { recursive: true });

for (const i of wanted) {
    const level = compile(LEVELS[i], i);
    const w = World.create(level, 0);
    const scene = new Scene();
    const s = new Surface(VIEW_W, VIEW_H);
    const flat = new Surface(level.w, level.h);

    scene.plain = true;
    scene.newLevel();
    scene.reset(w);
    // The first picture is taken a little later: what moves should be seen on its way.
    for (let y = 0; y < level.h; y += VIEW_H) {
        for (let x = 0; x < level.w; x += VIEW_W) {
            scene.camera.x = x;
            scene.camera.y = y;
            scene.draw(s, w, 0);
            for (let yy = 0; yy < VIEW_H && y + yy < level.h; yy++) {
                for (let xx = 0; xx < VIEW_W && x + xx < level.w; xx++) flat.data[(y + yy) * flat.w + x + xx] = s.data[yy * VIEW_W + xx];
            }
        }
    }

    const sol = sols[String(i)];

    if (sol) {
        const total = sol.actions.length * MACRO;

        for (let n = 0; n < total; n++) {
            w.step(inputAt(sol.actions, n));
            for (const e of w.events) {
                if (e.type === 'jump') flat.rect(Math.round(e.x) - 1, Math.round(e.y) - 1, 3, 3, 0xffd35a);
                else if (e.type === 'flip' || e.type === 'portal') flat.rect(Math.round(e.x), Math.round(e.y), 4, 4, 0x9fe8ff);
                else if (e.type === 'throw' || e.type === 'bell' || e.type === 'lever') flat.rect(Math.round(e.x) - 1, Math.round(e.y) - 1, 3, 3, 0xffffff);
            }
            w.events.length = 0;
            if (n % 3 === 0) {
                const p = w.state.player;

                flat.px(p.x + 3, p.y + 4, blend(0x62f2c4, 0xff4d97, n / total));
            }
            // Seconds along the way.
            if (n % 240 === 0) drawText(flat, String(n / 120), w.state.player.x, w.state.player.y - 7, 0xffffff, { shadow: 0 });
        }
    }

    // Every tenth column and row, for finding one's way in the map.
    for (let c = 0; c < level.cols; c += 10) drawText(flat, String(c), c * TILE + 1, 1, 0xffffff, { shadow: 0, alpha: 0.9 });
    for (let r = 5; r < level.rows; r += 5) drawText(flat, String(r), 1, r * TILE + 1, 0xffffff, { shadow: 0, alpha: 0.9 });

    const rows = Math.ceil(level.cols / ROW);
    const sheet = new Surface(Math.min(level.cols, ROW) * TILE, rows * (level.h + 4));

    for (let k = 0; k < rows; k++) {
        for (let y = 0; y < level.h; y++) {
            for (let x = 0; x < sheet.w && k * ROW * TILE + x < level.w; x++) sheet.data[(k * (level.h + 4) + y) * sheet.w + x] = flat.data[y * flat.w + k * ROW * TILE + x];
        }
    }

    const file = `shots/map-${String(i + 1).padStart(2, '0')}.png`;

    writeFileSync(file, encodePng(sheet, 2));
    console.log(file, sol ? `${sol.seconds.toFixed(1)} s` : 'no run', w.state.status);
}
