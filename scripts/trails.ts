// Draws the route each found run takes over its level: node scripts/run.mjs scripts/trails.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MAP_Y, STEP, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World } from '../src/sim/world';
import { Scene } from '../src/render/scene';
import { blend, Surface } from '../src/render/surface';
import { drawText } from '../src/render/font';
import { encodePng } from './lib/png';

const ACTS = [{ h: 1, j: false }, { h: 1, j: true }, { h: 0, j: false }, { h: 0, j: true }, { h: -1, j: false }, { h: -1, j: true }] as const;
const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, { actions: number[] }>;
const sheet = new Surface(VIEW_W * 3, VIEW_H * 5);

mkdirSync('shots', { recursive: true });
LEVELS.forEach((def, i) => {
    const sol = sols[String(i)];
    const level = compile(def, i);
    const w = World.create(level, 0);
    const scene = new Scene();
    const s = new Surface(VIEW_W, VIEW_H);

    scene.newLevel();
    scene.reset(w);
    scene.draw(s, w, 0);
    if (sol) {
        let held = false;
        const total = sol.actions.length * 6;

        for (let n = 0; n < total; n++) {
            const a = ACTS[sol.actions[Math.floor(n / 6)]];

            w.step({ h: a.h as -1 | 0 | 1, jump: a.j, jumpPressed: a.j && !held && n % 6 === 0 });
            if (n % 6 === 5) held = a.j;
            for (const e of w.events) {
                if (e.type === 'jump') s.rect(Math.round(e.x) - 1, Math.round(e.y) + MAP_Y - 1, 3, 3, 0xffd35a);
                if (e.type === 'flip') s.rect(Math.round(e.x), Math.round(e.y) + MAP_Y, 4, 4, 0x9fe8ff);
            }
            w.events.length = 0;
            if (n % 3 === 0) {
                const p = w.state.player;

                s.px(p.x + 3, p.y + 4 + MAP_Y, blend(0x62f2c4, 0xff4d97, n / total));
            }
        }
    }
    drawText(s, `${i + 1} ${def.name} ${sol ? '' : 'NO RUN'}`, 4, 4, 0xffffff, { shadow: 0 });
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) sheet.data[(Math.floor(i / 3) * VIEW_H + y) * sheet.w + (i % 3) * VIEW_W + x] = s.data[y * VIEW_W + x];
    void STEP;
});
writeFileSync('shots/trails.png', encodePng(sheet, 1));
console.log('shots/trails.png');
