// Proves every level can be beaten, by searching for a run with the real physics:
// node scripts/run.mjs scripts/solve.ts [level numbers...]
// Decisions every 0.05 s (6 steps), a beam of the most promising runs, steered through each
// level's route points. Writes the runs found to .verify/solutions.json.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { COLS, HERO_H, HERO_W, MAP_H, PHYS, ROWS, TILE } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { Cell, compile, World } from '../src/sim/world';

const MACRO = 6;
const ACTIONS = [
    { h: 1, j: false },
    { h: 1, j: true },
    { h: 0, j: false },
    { h: 0, j: true },
    { h: -1, j: false },
    { h: -1, j: true },
] as const;

interface Node {
    readonly w: World;
    readonly held: boolean;
    readonly wp: number;
    readonly score: number;
    readonly parent: Node | null;
    readonly action: number;
}

export interface Solution {
    readonly level: number;
    readonly actions: number[];
    readonly seconds: number;
}

function key(n: Node): string {
    const s = n.w.state;
    const p = s.player;
    const objs = s.objs.map((o) => `${o.fired ? 1 : 0}${o.x >> 2},${o.y >> 2}`).join(';');
    let crumbled = 0;

    for (const t of s.crumble) if (t >= 0) crumbled++;

    return `${n.wp}|${p.x >> 1},${p.y >> 1}|${Math.round(p.vx / 25)},${Math.round(p.vy / 45)}|${p.g}${p.grounded ? 1 : 0}${s.inverted ? 1 : 0}|${objs}|${crumbled}|${s.goal ? Math.round(s.goal.x) : 0}`;
}

/**
 * Where a hero in the air is heading, by plain ballistics: false if he lands on something,
 * true if he falls into spikes or out of the level first. Air control can still save him, so
 * this only lowers a run's score, it never throws it away.
 */
function doomed(w: World): boolean {
    const p = w.state.player;

    if (p.grounded) return false;

    const g = p.g;
    let x = p.x;
    let y = p.y;
    let vy = p.vy;

    for (let t = 0; t < 1.2; t += 1 / 60) {
        vy += g * PHYS.gravityDown / 60;
        if (vy * g > PHYS.maxFall) vy = g * PHYS.maxFall;
        x += p.vx / 60;
        y += vy / 60;
        if (y > MAP_H + 8 || y + HERO_H < -8) return true;
        if (vy * g > 0 && w.solidAt(Math.round(x), Math.round(y) + g, null)) return false;

        const c0 = Math.max(0, Math.floor(x / TILE));
        const c1 = Math.min(COLS - 1, Math.floor((x + HERO_W - 1) / TILE));
        const r0 = Math.max(0, Math.floor(y / TILE));
        const r1 = Math.min(ROWS - 1, Math.floor((y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const cell = w.level.cells[r * COLS + c];

                if (cell >= Cell.SpikeUp && cell <= Cell.SpikeRight) return true;
            }
        }
    }

    return false;
}

function solve(index: number, deaths = 0, width = 260, limit = 60): Solution | null {
    const level = compile(LEVELS[index], index);
    const route = (LEVELS[index].route ?? []).map(([c, r]): [number, number] => [c * TILE + 4, r * TILE + 4]);
    let beam: Node[] = [{ w: World.create(level, deaths), held: false, wp: 0, score: 0, parent: null, action: -1 }];

    for (let depth = 0; depth < (limit * 120) / MACRO; depth++) {
        const next: Node[] = [];

        for (const node of beam) {
            for (let a = 0; a < ACTIONS.length; a++) {
                const act = ACTIONS[a];
                const w = node.w.clone();
                let dead = false;
                let wp = node.wp;

                for (let k = 0; k < MACRO; k++) {
                    w.step({ h: act.h, jump: act.j, jumpPressed: act.j && !node.held && k === 0 });
                    w.events.length = 0;

                    // A route point counts when the hero passes it at any step, not only at the end.
                    const q = w.state.player;

                    while (wp < route.length && Math.hypot(q.x + HERO_W / 2 - route[wp][0], q.y + HERO_H / 2 - route[wp][1]) < 9) wp++;
                    if (w.state.status === 'dead') {
                        dead = true;
                        break;
                    }
                    if (w.state.status === 'won') {
                        const actions: number[] = [a];

                        for (let n: Node | null = node; n && n.action >= 0; n = n.parent) actions.push(n.action);
                        actions.reverse();

                        return { level: index, actions, seconds: w.state.t };
                    }
                }
                if (dead) continue;

                const p = w.state.player;
                const cx = p.x + HERO_W / 2;
                const cy = p.y + HERO_H / 2;

                const g = w.state.goal;
                const target = wp < route.length ? route[wp] : g ? [g.x, g.y - 6] : [cx, cy];
                const score = wp * 10000 - Math.hypot(cx - target[0], (cy - target[1]) * 1.4) - (doomed(w) ? 4000 : 0);

                next.push({ w, held: act.j, wp, score, parent: node, action: a });
            }
        }
        if (!next.length) return null;
        if (process.env.SOLVE_DEBUG && depth % 10 === 0) {
            const best = next.reduce((a, b) => (b.score > a.score ? b : a));
            const p = best.w.state.player;
            const maxWp = Math.max(...next.map((n) => n.wp));

            console.log(`  t=${(depth * MACRO / 120).toFixed(2)} beam=${beam.length} next=${next.length} maxWp=${maxWp} best wp=${best.wp} at ${p.x},${p.y} g=${p.g} gr=${p.grounded ? 1 : 0}`);
            if (process.env.SOLVE_DUMP && depth === Number(process.env.SOLVE_DUMP)) {
                const actions: number[] = [];

                for (let n: Node | null = best; n && n.action >= 0; n = n.parent) actions.push(n.action);
                console.log('ACTIONS ' + JSON.stringify(actions.reverse()));
            }
        }
        next.sort((x, y) => y.score - x.score);

        // Half the beam is kept for runs standing on something: runs in the air can look
        // closer and still be doomed, and they must not crowd out the ones waiting safely.
        const seen = new Set<string>();
        const grounded: Node[] = [];
        const rest: Node[] = [];

        for (const n of next) {
            const k = key(n);

            if (seen.has(k)) continue;
            seen.add(k);
            (n.w.state.player.grounded ? grounded : rest).push(n);
        }
        beam = grounded.slice(0, width / 2);
        for (const n of [...rest, ...grounded.slice(width / 2)].sort((x, y) => y.score - x.score)) {
            if (beam.length >= width) break;
            beam.push(n);
        }
    }

    return null;
}

const wanted = process.argv.slice(2).map((v) => Number(v) - 1);
const levels = wanted.length ? wanted : LEVELS.map((_, i) => i);

mkdirSync('.verify', { recursive: true });

let stored: Record<string, Solution> = {};

try {
    stored = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
} catch {
    stored = {};
}

let failed = 0;

for (const i of levels) {
    const t0 = Date.now();
    const sol = solve(i);
    const ms = Date.now() - t0;

    if (sol) {
        stored[String(i)] = sol;
        console.log(`${String(i + 1).padStart(2)} ${LEVELS[i].name.padEnd(14)} beaten in ${sol.seconds.toFixed(2)} s (par ${LEVELS[i].par}), search ${ms} ms`);
    } else {
        failed++;
        console.log(`${String(i + 1).padStart(2)} ${LEVELS[i].name.padEnd(14)} NO RUN FOUND, search ${ms} ms`);
    }
}
writeFileSync('.verify/solutions.json', JSON.stringify(stored));
if (failed) process.exitCode = 1;
