// How long a frame takes, simulation and drawing apart: node scripts/run.mjs scripts/perf.ts [levels]
import { readFileSync } from 'node:fs';
import { STEP, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { drawHud } from '../src/render/hud';
import { Scene } from '../src/render/scene';
import { Surface } from '../src/render/surface';
import { inputAt, type Solution } from './lib/acts';

const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
const list = process.argv.slice(2).map((a: string): number => Number(a) - 1);

for (const i of list.length ? list : LEVELS.map((_, k: number): number => k)) {
    const w = World.create(compile(LEVELS[i], i), 0);
    const scene = new Scene();
    const s = new Surface(VIEW_W, VIEW_H);
    const { actions } = sols[String(i)];
    const draws: number[] = [];
    let sim = 0;

    scene.newLevel();
    scene.reset(w);
    for (let n = 0; n < actions.length * 6; n += 2) {
        const t0 = performance.now();

        for (let k = 0; k < 2; k++) {
            w.step(inputAt(actions, n + k));
            scene.react(w.events, w);
            w.events.length = 0;
        }
        scene.update(STEP * 2, w);

        const t1 = performance.now();

        scene.draw(s, w, n * STEP);
        drawHud(s, { level: i + 1, name: LEVELS[i].name, deaths: 3, time: 1, flake: false });
        // The first ones are the engine warming up.
        if (n < 40) continue;
        sim += t1 - t0;
        draws.push(performance.now() - t1);
    }
    draws.sort((a: number, b: number): number => a - b);
    console.log(
        `level ${String(i + 1).padStart(2)}: sim ${(sim / draws.length).toFixed(3)} ms, draw ${(draws.reduce((a: number, b: number): number => a + b, 0) / draws.length).toFixed(2)} ms, worst in a hundred ${draws[Math.floor(draws.length * 0.99)].toFixed(2)} ms`,
    );
}
