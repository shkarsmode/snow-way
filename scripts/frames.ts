// Frames from the found runs, at chosen moments: node scripts/run.mjs scripts/frames.ts 6:0.5 11:0.4
import { readFileSync, writeFileSync } from 'node:fs';
import { STEP, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { drawHud } from '../src/render/hud';
import { Scene } from '../src/render/scene';
import { Surface } from '../src/render/surface';
import { encodePng } from './lib/png';

const ACTS = [{ h: 1, j: false }, { h: 1, j: true }, { h: 0, j: false }, { h: 0, j: true }, { h: -1, j: false }, { h: -1, j: true }] as const;
const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, { actions: number[] }>;

for (const arg of process.argv.slice(2)) {
    const [num, frac] = arg.split(':');
    const i = Number(num) - 1;
    const sol = sols[String(i)];
    const w = World.create(compile(LEVELS[i], i), 0);
    const scene = new Scene();
    const s = new Surface(VIEW_W, VIEW_H);
    const stop = Math.floor(sol.actions.length * 6 * Number(frac));
    let held = false;
    let time = 0;

    scene.newLevel();
    scene.reset(w);
    for (let n = 0; n < stop; n++) {
        const a = ACTS[sol.actions[Math.floor(n / 6)]];

        w.step({ h: a.h as -1 | 0 | 1, jump: a.j, jumpPressed: a.j && !held && n % 6 === 0 });
        if (n % 6 === 5) held = a.j;
        scene.react(w.events, w);
        w.events.length = 0;
        if (n % 2) {
            scene.update(STEP * 2, w);
            time += STEP * 2;
        }
    }
    scene.draw(s, w, time);
    drawHud(s, { level: i + 1, name: LEVELS[i].name, deaths: 23, time: w.state.t, flake: w.state.flakeGot });
    writeFileSync(`shots/frame-${num}.png`, encodePng(s, 3));
    console.log(`shots/frame-${num}.png`);
}
