// Proves every level can be beaten, from its start and from every lantern in it, by searching
// for a run with the real physics: node scripts/run.mjs scripts/solve.ts [level numbers...]
// The runs found go to .verify/solutions.json. Options: --quick and --wide (a smaller, a bigger
// search), --whole (from the start only), --flake (by way of the golden snowflake), --coarse
// (decisions of a tenth of a second: a level that passes leaves room for human hands), --log.
import { availableParallelism } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { LEVELS } from '../src/sim/levels';
import { compile, World, type Checkpoint } from '../src/sim/world';
import type { RoutePoint, Spot } from '../src/sim/defs';
import { inputAt, MACRO, type Run, type Solution } from './lib/acts';
import { search } from './lib/search';

interface Task {
    readonly level: number;
    readonly wide: boolean;
    readonly quick: boolean;
    readonly whole: boolean;
    readonly flake: boolean;
    readonly coarse: boolean;
    readonly log: boolean;
}

interface Answer {
    readonly level: number;
    readonly solution: Solution | null;
    readonly notes: string[];
    readonly ms: number;
}

const FILE = '.verify/solutions.json';

/** Ways to the snowflake that are more than one more point on the usual way. */
const FLAKE_WAYS: Readonly<Record<number, readonly RoutePoint[]>> = {
    19: [[19, 58], { at: [30, 48], stand: true, near: 2 }, [30, 47], [24, 59], [19, 58], [20, 45], [20, 37], [29, 36], [23, 33], [17, 30], [6, 28], [16, 28], [16, 20], [16, 14], [26, 13], [33, 12], [32, 8], [28, 8], [21, 5], [10, 4]],
    23: [[12, 15], [18, 15], [24, 15], { at: [40, 15], toggled: true }, [26, 15], [22, 15], [17, 15], [12, 14], { at: [9, 12], stand: true }, [9, 10], [16, 14], [20, 13], [25, 11], [36, 11], [47, 15], [57, 14], [61, 6], [67, 9], [69, 12], [67, 15], [83, 15], [73, 14], [71, 12], [67, 9]],
    25: [[6, 18], [11, 5], [20, 18], [15, 19], [34, 18], [31, 19], [22, 9], [24, 9], [33, 9], [43, 9], [49, 6], [51, 9], { at: [51, 9], toggled: true, near: 3 }, [55, 6], [57, 9], [61, 6], [63, 9], [71, 9]],
    32: [[13, 6], [18, 15], [23, 6], [28, 15], [35, 6], [46, 15], [54, 15], [63, 13], [68, 14], [74, 13], [82, 12], [82, 6], [78, 8], { at: [77, 9], toggled: true }, [84, 14], [90, 15], [99, 14], [105, 14], [115, 6], [122, 15]],
};

/** What the lantern remembered in the run that was found before. */
function litIn(actions: readonly number[], level: number, lantern: number): Checkpoint | null {
    const w = World.create(compile(LEVELS[level], level), 0);

    for (let n = 0; n < actions.length * MACRO; n++) {
        w.step(inputAt(actions, n));
        w.events.length = 0;
        if (w.state.checkpoint?.lantern === lantern) return w.state.checkpoint;
    }

    return null;
}

/** The golden snowflake as one more route point, where it is the least out of the way. */
function byFlake(task: Task, t0: number): Answer {
    const def = LEVELS[task.level];
    const flake = compile(def, task.level).flake;
    const notes: string[] = [];

    if (!flake) return { level: task.level, solution: null, notes: ['NO RUN, there is no snowflake'], ms: Date.now() - t0 };

    const own = FLAKE_WAYS[task.level + 1];
    const route = own ?? def.route ?? [];
    const { lanterns } = compile(def, task.level);
    const stored = (JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Solution>)[String(task.level)];
    const at = (k: number): Spot => {
        const p = k < 0 ? null : route[k];

        return !p ? flake : Array.isArray(p) ? (p as Spot) : (p as Exclude<RoutePoint, Spot>).at;
    };
    const far = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const places = Array.from({ length: route.length + 1 }, (_: unknown, k: number): { k: number; way: number } => ({
        k,
        way: far(at(k - 1), flake) + (k < route.length ? far(flake, at(k)) - far(at(k - 1), at(k)) : 0),
    })).sort((a, b): number => a.way - b.way);

    for (const { k } of own ? [{ k: 0 }] : places.slice(0, 4)) {
        const level = compile({ ...def, route: own ?? [...route.slice(0, k), flake, ...route.slice(k)] }, task.level);
        let from: Checkpoint | null = null;

        // From the last lantern before it: the way up to there is known to be good.
        for (let q = k - 1; q >= 0 && !from && stored; q--) {
            const lamp = lanterns.findIndex((l): boolean => l.c === at(q)[0] && l.r === at(q)[1]);

            if (lamp >= 0) from = litIn(stored.actions, task.level, lamp);
        }

        const run = search(level, { width: task.wide ? 900 : 300, from, limit: 150, patience: 9, stuck: (line: string): void => void notes.push(`by point ${k}: ${line}`) });

        if (run) return { level: task.level, solution: { level: task.level, actions: run.actions, seconds: run.seconds, lanterns: [] }, notes: [], ms: Date.now() - t0 };
    }

    return { level: task.level, solution: null, notes: [...notes, 'NO RUN by way of the snowflake'], ms: Date.now() - t0 };
}

function work(task: Task): Answer {
    const t0 = Date.now();

    if (task.flake) return byFlake(task, t0);

    const level = compile(LEVELS[task.level], task.level);
    const macro = task.coarse ? MACRO * 2 : MACRO;
    const width = task.wide ? 900 : task.quick ? 150 : 300;
    const notes: string[] = [];
    const log = task.log ? (line: string): void => void notes.push(line) : undefined;
    const whole = search(level, { width, log, macro, limit: 150, stuck: (line: string): void => void notes.push(`NO RUN, ${line}`) });

    if (!whole) return { level: task.level, solution: null, notes, ms: Date.now() - t0 };

    const lanterns: Run[] = [];

    if (!task.whole) whole.checkpoints.forEach((from: Checkpoint): void => {
        const run = search(level, { width, from, macro, limit: 120, stuck: (line: string): void => void notes.push(`NO RUN from lantern ${from.lantern}, ${line}`) });

        if (run) lanterns.push({ from: from.lantern, actions: run.actions, seconds: run.seconds });
    });

    const missed = level.lanterns.map((_: unknown, k: number): number => k).filter((k: number): boolean => !whole.checkpoints.some((c: Checkpoint): boolean => c.lantern === k));

    if (missed.length) notes.push(`lanterns not on the way: ${missed.join(', ')}`);

    return { level: task.level, solution: { level: task.level, actions: whole.actions, seconds: whole.seconds, lanterns }, notes, ms: Date.now() - t0 };
}

async function main(): Promise<void> {
    const args = process.argv.slice(2);
    const wide = args.includes('--wide');
    const quick = args.includes('--quick');
    const whole = args.includes('--whole');
    const flake = args.includes('--flake');
    const coarse = args.includes('--coarse');
    const log = args.includes('--log');
    const wanted = args.filter((v: string): boolean => /^\d+$/.test(v)).map((v: string): number => Number(v) - 1);
    const queue: Task[] = (wanted.length ? wanted : LEVELS.map((_: unknown, i: number): number => i)).map((level: number): Task => ({ level, wide, quick, whole, flake, coarse, log }));
    const answers: Answer[] = [];

    mkdirSync('.verify', { recursive: true });

    let stored: Record<string, Solution> = {};

    try {
        stored = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Solution>;
    } catch {
        stored = {};
    }

    // The long ones first, so that nobody waits for them at the end.
    queue.sort((a: Task, b: Task): number => LEVELS[b.level].map[0].length * LEVELS[b.level].map.length - LEVELS[a.level].map[0].length * LEVELS[a.level].map.length);
    await Promise.all(
        Array.from({ length: Math.min(queue.length, 12, Math.max(1, availableParallelism() - 4)) }, async (): Promise<void> => {
            const worker = new Worker(new URL(import.meta.url));

            for (let task = queue.shift(); task; task = queue.shift()) {
                const sent = task;

                answers.push(
                    await new Promise<Answer>((resolve, reject): void => {
                        worker.once('message', resolve);
                        worker.once('error', reject);
                        worker.postMessage(sent);
                    }),
                );
            }
            await worker.terminate();
        }),
    );
    answers.sort((a: Answer, b: Answer): number => a.level - b.level);

    let failed = 0;

    for (const a of answers) {
        const name = `${String(a.level + 1).padStart(2)} ${LEVELS[a.level].name.padEnd(16)}`;

        if (a.solution) {
            stored[String(a.level)] = a.solution;

            const legs = a.solution.lanterns.map((r: Run): string => r.seconds.toFixed(1)).join(', ');

            console.log(`${name} ${a.solution.seconds.toFixed(2)} s, par ${LEVELS[a.level].par}${legs ? `, from the lanterns ${legs}` : ''} (${(a.ms / 1000).toFixed(1)} s)`);
        } else console.log(`${name} (${(a.ms / 1000).toFixed(1)} s)`);
        for (const n of a.notes) {
            console.log(`   ${n}`);
            if (n.startsWith('NO RUN') || n.startsWith('lanterns')) failed++;
        }
    }
    // The other two are only checks: the runs kept are the plain ones.
    if (!flake && !coarse) writeFileSync(FILE, JSON.stringify(stored));
    if (failed) process.exitCode = 1;
}

if (isMainThread) await main();
else parentPort?.on('message', (task: Task): void => parentPort?.postMessage(work(task)));
