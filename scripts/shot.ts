// Renders frames of the real game to PNG, without a browser: node scripts/run.mjs scripts/shot.ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { STEP, TILE, VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { compile, World, type StepInput } from '../src/sim/world';
import { drawHud } from '../src/render/hud';
import { Scene } from '../src/render/scene';
import { Surface } from '../src/render/surface';
import { encodePng } from './lib/png';

mkdirSync('shots', { recursive: true });

interface Plan {
    readonly file: string;
    readonly level: number;
    readonly deaths: number;
    /** Input for this step; returning null stops and takes the picture. */
    readonly drive: (w: World, step: number) => StepInput | null;
}

function shoot(plan: Plan): void {
    const level = compile(LEVELS[plan.level], plan.level);
    const world = World.create(level, plan.deaths);
    const scene = new Scene();
    const surface = new Surface(VIEW_W, VIEW_H);
    let time = 0;

    scene.newLevel();
    scene.reset(world);
    for (let n = 0; n < 120 * 30; n++) {
        const input = plan.drive(world, n);

        if (!input) break;
        world.step(input);
        scene.react(world.events, world);
        world.events.length = 0;
        if (n % 2 === 1) {
            scene.update(STEP * 2, world);
            time += STEP * 2;
        }
    }
    scene.draw(surface, world, time);
    drawHud(surface, { level: plan.level + 1, name: LEVELS[plan.level].name, deaths: plan.deaths, time: world.state.t + 14.2, flake: false });
    writeFileSync(`shots/${plan.file}.png`, encodePng(surface, 4));
    console.log(`shots/${plan.file}.png`, world.state.status, Math.round(world.state.player.x), Math.round(world.state.player.y));
}

// Level 2 mid-run: the snow giving way behind him, the hero in the air over a spike.
let jumped = false;

shoot({
    file: 'showcase',
    level: 1,
    deaths: 17,
    drive: (w: World): StepInput | null => {
        const p = w.state.player;

        if (jumped && p.x >= 20 * TILE - 2) return null;
        if (!jumped && p.x >= 17 * TILE + 3) {
            jumped = true;

            return { h: 1, jump: true, jumpPressed: true };
        }

        return { h: 1, jump: jumped, jumpPressed: false };
    },
});
