// The real app, driven by key presses, rendered to PNG in Node: node scripts/run.mjs scripts/screens.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Audio } from '../src/core/audio';
import { Input } from '../src/core/input';
import { App } from '../src/game/app';
import { encodePng } from './lib/png';

mkdirSync('shots', { recursive: true });

const store = new Map<string, string>();

(globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string): string | null => store.get(k) ?? null,
    setItem: (k: string, v: string): void => void store.set(k, v),
    removeItem: (k: string): void => void store.delete(k),
} as Storage;

if (process.argv[2] === 'end') {
    const levels = Array.from({ length: 15 }, (_, i) => ({ done: i < 14, deaths: 7, bestTime: 5, flake: i % 3 === 0, flawless: false, fast: false }));

    store.set('snowway.save.v1', JSON.stringify({ version: 1, unlocked: 14, levels, totalDeaths: 98, totalTime: 400, causes: {}, upsideDeaths: 0, achievements: {}, settings: { sfx: true, music: true, timer: true }, runTime: 400, finished: false }));
}

const silent = new Proxy({}, { get: () => (): void => {} }) as unknown as Audio;
const input = new Input();
const app = new App(input, silent, (): void => {});
const ACTS = [{ h: 1, j: false }, { h: 1, j: true }, { h: 0, j: false }, { h: 0, j: true }, { h: -1, j: false }, { h: -1, j: true }] as const;
const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, { actions: number[] }>;
type Peek = { _session: { phase: string; attempts: number; world: { state: { t: number } } } | null };
const peek = (): Peek['_session'] => (app as unknown as Peek)._session;

function frame(): void {
    app.update(1 / 60);
}

function run(seconds: number): void {
    for (let t = 0; t < seconds; t += 1 / 60) frame();
}

function shot(name: string): void {
    app.draw();
    writeFileSync(`shots/${name}.png`, encodePng(app.surface, 3));
    console.log(`shots/${name}.png`);
}

function setKeys(h: number, j: boolean): void {
    const set = (code: string, down: boolean): void => (down ? void input.keyDown(code) : input.keyUp(code));

    set('ArrowRight', h > 0);
    set('ArrowLeft', h < 0);
    set('Space', j);
}

/** Plays a found run from the start of the current try; stops early at `cut` (0..1) and runs right. */
function play(level: number, cut = 1): void {
    const actions = sols[String(level)].actions;
    const frames = actions.length * 3;

    for (let f = 0; f < frames + 6; f++) {
        if (f / frames > cut) setKeys(1, false);
        else {
            const a = ACTS[actions[Math.floor(f / 3)] ?? 2];

            setKeys(a.h, a.j);
        }
        frame();
        if (peek()?.phase !== 'play') break;
    }
    setKeys(0, false);
}

function waitForTry(): void {
    for (let i = 0; i < 200 && peek()?.phase !== 'play'; i++) frame();
}

if (process.argv[2] === 'end') {
    run(1.0);
    input.keyDown('ArrowDown');
    frame();
    input.keyUp('ArrowDown');
    input.keyDown('Enter');
    frame();
    input.keyUp('Enter');
    run(0.8);
    shot('screen-levels-late');
    input.keyDown('Enter');
    frame();
    input.keyUp('Enter');
    for (let i = 0; i < 120 && !peek(); i++) frame();
    play(14, 1);
    run(1.5);
    shot('screen-15-win');
    run(2.5);
    input.keyDown('Space');
    frame();
    input.keyUp('Space');
    run(1.2);
    shot('screen-end-1');
    run(5.5);
    shot('screen-end-2');
} else {
run(1.0);
    shot('screen-title');
    input.keyDown('Enter');
    frame();
    input.keyUp('Enter');
    for (let i = 0; i < 120 && !peek(); i++) frame();
    shot('screen-play');
    play(0, 0.8);
    run(0.15);
    shot('screen-death');
    waitForTry();
    play(0, 0.8);
    waitForTry();
    play(0, 1);
    run(1.6);
    shot('screen-replay');
    run(4.5);
    shot('screen-clear');
    input.keyDown('Space');
    frame();
    input.keyUp('Space');
    run(1.0);
    shot('screen-level2');
    
}
