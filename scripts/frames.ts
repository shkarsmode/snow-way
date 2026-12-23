// Real frames from the found runs, on one sheet: node scripts/run.mjs scripts/frames.ts 21:0.2,0.5 30:0.4
// Without a moment a level is caught at a quarter, a half and three quarters of its run.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { STEP, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { drawHud } from '../src/render/hud';
import { Scene } from '../src/render/scene';
import { Surface } from '../src/render/surface';
import { inputAt, MACRO, type Solution } from './lib/acts';
import { encodePng } from './lib/png';

const COLUMNS = 2;
const GAP = 4;

const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
const args = process.argv.slice(2).filter((a: string): boolean => !a.startsWith('--'));
const name = process.argv.find((a: string): boolean => a.startsWith('--as='))?.slice(5) ?? 'frames';
const scale = Number(process.argv.find((a: string): boolean => a.startsWith('--scale='))?.slice(8) ?? 2);
const pictures: Surface[] = [];

for (const arg of args) {
    const [num, moments = '0.25,0.5,0.75'] = arg.split(':');
    const i = Number(num) - 1;
    const total = sols[String(i)].actions.length * MACRO;
    const stops = moments.split(',').map((m: string): number => Math.floor(total * Number(m)));
    const w = World.create(compile(LEVELS[i], i), 0);
    const scene = new Scene();
    let time = 0;

    scene.newLevel();
    scene.reset(w);
    for (let n = 0; n <= Math.max(...stops); n++) {
        if (stops.includes(n)) {
            const s = new Surface(VIEW_W, VIEW_H);

            scene.draw(s, w, time);
            drawHud(s, { level: i + 1, name: LEVELS[i].name, deaths: 23, time: w.clock, flake: w.state.flakeGot });
            pictures.push(s);
        }
        w.step(inputAt(sols[String(i)].actions, n));
        scene.react(w.events, w);
        w.events.length = 0;
        if (n % 2) {
            scene.update(STEP * 2, w);
            time += STEP * 2;
        }
    }
}

const rows = Math.ceil(pictures.length / COLUMNS);
const sheet = new Surface(COLUMNS * (VIEW_W + GAP) - GAP, rows * (VIEW_H + GAP) - GAP);

pictures.forEach((p: Surface, k: number): void => {
    const x0 = (k % COLUMNS) * (VIEW_W + GAP);
    const y0 = Math.floor(k / COLUMNS) * (VIEW_H + GAP);

    for (let y = 0; y < VIEW_H; y++) sheet.data.set(p.data.subarray(y * VIEW_W, (y + 1) * VIEW_W), (y0 + y) * sheet.w + x0);
});
mkdirSync('shots', { recursive: true });
writeFileSync(`shots/${name}.png`, encodePng(sheet, scale));
console.log(`shots/${name}.png`, pictures.length, 'frames');
