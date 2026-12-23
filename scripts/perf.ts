import { readFileSync } from 'node:fs';
import { STEP, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { drawHud } from '../src/render/hud';
import { Scene } from '../src/render/scene';
import { Surface } from '../src/render/surface';

const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, { actions: number[] }>;
const ACTS = [{ h: 1, j: false }, { h: 1, j: true }, { h: 0, j: false }, { h: 0, j: true }, { h: -1, j: false }, { h: -1, j: true }] as const;
for (const i of [0, 8, 14]) {
    const w = World.create(compile(LEVELS[i], i), 0);
    const scene = new Scene();
    const s = new Surface(VIEW_W, VIEW_H);
    scene.newLevel(); scene.reset(w);
    const actions = sols[String(i)].actions;
    let held = false; let sim = 0; let draw = 0; let frames = 0;
    for (let f = 0; f < actions.length * 3; f++) {
        const t0 = performance.now();
        for (let k = 0; k < 2; k++) {
            const n = f * 2 + k; const a = ACTS[actions[Math.floor(n / 6)]];
            w.step({ h: a.h as -1 | 0 | 1, jump: a.j, jumpPressed: a.j && !held && n % 6 === 0 });
            if (n % 6 === 5) held = a.j;
            scene.react(w.events, w); w.events.length = 0;
        }
        scene.update(STEP * 2, w);
        const t1 = performance.now();
        scene.draw(s, w, f / 60);
        drawHud(s, { level: i + 1, name: 'X', deaths: 3, time: 1, flake: false });
        const t2 = performance.now();
        if (f > 10) { sim += t1 - t0; draw += t2 - t1; frames++; }
    }
    console.log(`level ${i + 1}: sim ${(sim / frames).toFixed(3)} ms, draw ${(draw / frames).toFixed(3)} ms per frame (${frames} frames)`);
}
