// The whole game played through its real screens, with key presses: every level from the start and
// from every lantern, the replay of each, both stories. node scripts/run.mjs scripts/flow.ts [levels]
import { readFileSync } from 'node:fs';
import type { Audio } from '../src/core/audio';
import { Input } from '../src/core/input';
import { App } from '../src/game/app';
import { LevelsPage } from '../src/game/pages/levels';
import { PlayPage } from '../src/game/pages/play';
import { StoryPage } from '../src/game/pages/story';
import { TitlePage } from '../src/game/pages/title';
import type { Replay } from '../src/game/replay';
import type { SaveData } from '../src/game/save';
import { LEVELS } from '../src/sim/levels';
import { ACTS, type Solution } from './lib/acts';
import { store } from './lib/store';

const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
const silent = new Proxy({}, { get: () => (): void => {} }) as unknown as Audio;
const input = new Input();
const app = new App(input, silent, (): void => {});
const saved = (): SaveData => JSON.parse(store.get('snowway.save.v1') ?? '{}') as SaveData;
const broken: string[] = [];

type Inside = { _replay: Replay | null; _cardT: number; _clearT: number };
type ReplayInside = { _world: { state: { status: string } }; done: boolean };

const frame = (): void => app.update(1 / 60);

function press(code: string): void {
    input.keyDown(code);
    frame();
    input.keyUp(code);
}

function until(what: string, ok: () => boolean, frames = 900): boolean {
    for (let i = 0; i < frames; i++) {
        if (ok()) return true;
        frame();
    }
    if (ok()) return true;
    broken.push(what);

    return false;
}

function keys(h: number, j: boolean, t: boolean): void {
    const set = (code: string, down: boolean): void => (down ? void input.keyDown(code) : input.keyUp(code));

    set('ArrowRight', h > 0);
    set('ArrowLeft', h < 0);
    set('KeyZ', j);
    set('KeyX', t);
}

/** Plays a found run from the first step of a try, until it ends or `stop` says so. */
function play(page: PlayPage, actions: readonly number[], stop: () => boolean = (): boolean => false): void {
    for (let f = 0; f < actions.length * 3 + 6; f++) {
        const a = ACTS[actions[Math.floor(f / 3)] ?? 2];

        // A throw is a press of its own every time.
        if (f % 3 === 0) input.keyUp('KeyX');
        keys(a.h, a.j, a.t);
        frame();
        if (page.session.phase !== 'play' || stop()) break;
    }
    keys(0, false, false);
}

/** A page of its own, with no curtain: the found runs start at the very first step. */
function enter(level: number): PlayPage {
    const page = new PlayPage(app, level);

    Object.assign(app, { _page: page, _wipe: null, _level: level });
    input.flush();

    return page;
}

/** From the snowman to the card, through the replay: it has to end with him as well. */
function finish(name: string, page: PlayPage): void {
    const inside = page as unknown as Inside;

    if (page.session.phase !== 'won') {
        broken.push(`${name}: ${page.session.phase} after ${page.session.world.state.t.toFixed(2)} s`);

        return;
    }
    if (page.session.ghosts.length > 1) {
        if (!until(`${name}: no replay`, (): boolean => inside._replay !== null, 120)) return;

        const replay = inside._replay as Replay;

        if (!until(`${name}: the replay never ends`, (): boolean => replay.done, 60 * 12)) return;
        if ((replay as unknown as ReplayInside)._world.state.status !== 'won') broken.push(`${name}: the replay went another way`);
    }
    until(`${name}: no card`, (): boolean => inside._cardT > 0.4, 120);
}

const only = process.argv.slice(2).map((a: string): number => Number(a) - 1);
const list = only.length ? only : LEVELS.map((_, i: number): number => i);

for (const i of list) {
    const sol = sols[String(i)];
    const name = `level ${i + 1}`;
    let page = enter(i);

    // A short first try given up by hand, then the run.
    for (let k = 0; k < 40; k++) frame();
    press('KeyR');
    play(page, sol.actions);
    finish(name, page);

    for (const run of sol.lanterns) {
        page = enter(i);
        play(page, sol.actions, (): boolean => page.session.world.state.checkpoint?.lantern === run.from);
        if (page.session.world.state.checkpoint?.lantern !== run.from) {
            broken.push(`${name}: lantern ${run.from + 1} was not lit`);
            continue;
        }
        press('KeyR');
        play(page, run.actions);
        finish(`${name} from lantern ${run.from + 1}`, page);
    }
}
console.log(`${list.length} levels played, badges: ${Object.keys(saved().achievements).length}, cleared: ${saved().levels.filter((l): boolean => l.done).length}`);

if (!only.length) {
    // Round the menus, with keys only.
    const at = (what: string, type: new (...a: never[]) => object): boolean => until(`${what} did not open`, (): boolean => app.page instanceof type && !(app as unknown as { _wipe: object | null })._wipe, 90);

    app.open('title');
    at('the title', TitlePage);
    press('ArrowDown');
    press('Enter');
    at('the level select', LevelsPage);
    press('ArrowUp');
    for (let k = 0; k < 40; k++) frame();
    if (!(app.page instanceof LevelsPage)) broken.push('the up key started a level');
    press('Escape');
    at('the title', TitlePage);

    // After level 15 comes the interlude, and level 16 after that.
    let page = enter(14);

    play(page, sols['14'].actions);
    finish('level 15', page);
    press('Space');
    at('the interlude', StoryPage);
    for (let k = 0; k < 60 * 9; k++) frame();
    press('Space');
    at('level 16', PlayPage);
    if (app.page instanceof PlayPage && app.page.session.index !== 15) broken.push(`after the interlude came level ${app.page.session.index + 1}`);

    page = enter(LEVELS.length - 1);
    play(page, sols[String(LEVELS.length - 1)].actions);
    finish('level 35', page);
    press('Space');
    at('the finale', StoryPage);
    for (let k = 0; k < 60 * 16; k++) frame();
    press('Space');
    at('the title', TitlePage);
}
if (!only.length) {
    // Somebody who had finished the first version of the game, with its fifteen levels.
    const levels = Array.from({ length: 15 }, () => ({ done: true, deaths: 7, bestTime: 5, flake: true, flawless: false, fast: false }));

    store.set(
        'snowway.save.v1',
        JSON.stringify({ version: 1, unlocked: 14, levels, totalDeaths: 98, totalTime: 400, causes: { fall: 9 }, upsideDeaths: 0, achievements: { welcome: 1 }, settings: { sfx: true, music: false, timer: true }, runTime: 400, finished: true }),
    );

    const again = new App(input, silent, (): void => {});
    const step = (n: number): void => {
        for (let k = 0; k < n; k++) again.update(1 / 60);
    };
    const tap = (code: string): void => {
        input.keyDown(code);
        again.update(1 / 60);
        input.keyUp(code);
    };

    if (again.save.unlocked !== 15 || again.save.finished || again.save.levels.length !== LEVELS.length || again.save.settings.music) broken.push('the old save was read wrong');
    step(30);
    tap('Enter');
    step(60);
    if (!(again.page instanceof StoryPage)) broken.push('an old player does not see the interlude');
    tap('Space');
    step(40);
    tap('Space');
    step(60);
    if (!(again.page instanceof PlayPage) || again.page.session.index !== 15) broken.push('an old player does not get to level 16');
    if (!saved().achievements['snowway'] || !saved().achievements['hoarder']) broken.push('an old player does not get the badges for what is done');
}
console.log(broken.length ? `BROKEN:\n${broken.join('\n')}` : 'ALL GOOD');
if (broken.length) process.exitCode = 1;
