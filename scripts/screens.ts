// Every screen of the real app as a picture, without a browser: node scripts/run.mjs scripts/screens.ts [sets]
// Sets: menu, wall, play, story, finale, touch. Each becomes one sheet in shots/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Audio } from '../src/core/audio';
import { Input } from '../src/core/input';
import { VIEW_H, VIEW_W } from '../src/sim/consts';
import { LEVELS } from '../src/sim/levels';
import { App } from '../src/game/app';
import { ACHIEVEMENTS } from '../src/game/achievements';
import { BadgesPage } from '../src/game/pages/badges';
import { LevelsPage } from '../src/game/pages/levels';
import type { Page } from '../src/game/pages/page';
import { PlayPage } from '../src/game/pages/play';
import { SettingsPage } from '../src/game/pages/settings';
import { StoryPage } from '../src/game/pages/story';
import { TitlePage } from '../src/game/pages/title';
import { emptySave, type SaveData } from '../src/game/save';
import { Surface } from '../src/render/surface';
import { ACTS, type Solution } from './lib/acts';
import { encodePng } from './lib/png';
import { store } from './lib/store';

const COLUMNS = 2;
const GAP = 4;
const sols = JSON.parse(readFileSync('.verify/solutions.json', 'utf8')) as Record<string, Solution>;
const silent = new Proxy({}, { get: () => (): void => {} }) as unknown as Audio;
let input = new Input();
let app = new App(input, silent, (): void => {});
let pictures: Surface[] = [];

/** A game somebody has been playing for a while: the first `done` levels are behind them. */
function begin(done: number, more: (s: SaveData) => void = (): void => {}): void {
    const save = emptySave(LEVELS.length);

    save.levels.forEach((l, i: number): void => {
        if (i >= done) return;
        Object.assign(l, { done: true, deaths: 3 + ((i * 7) % 19), bestTime: LEVELS[i].par + ((i * 5) % 9) - 3, flake: i % 3 === 0, flawless: i % 5 === 1, fast: (i * 5) % 9 < 3 });
    });
    save.unlocked = Math.min(LEVELS.length - 1, done);
    save.totalDeaths = save.levels.reduce((n: number, l): number => n + l.deaths, 0);
    save.totalTime = done * 71;
    save.runTime = save.totalTime;
    save.finished = done === LEVELS.length;
    save.causes = { spike: 30, fall: 40, crush: 6, bite: 2, saw: 9 };
    save.deeds = { lantern: 14, bonk: 1 };
    more(save);
    store.set('snowway.save.v1', JSON.stringify(save));
    input = new Input();
    app = new App(input, silent, (): void => {});
    for (const a of ACHIEVEMENTS) if (a.test(app.save)) app.save.achievements[a.id] = 1;
}

function show(page: Page): void {
    Object.assign(app, { _page: page, _wipe: null });
    input.flush();
}

function run(seconds: number): void {
    for (let t = 0; t < seconds; t += 1 / 60) app.update(1 / 60);
}

function press(code: string): void {
    input.keyDown(code);
    app.update(1 / 60);
    input.keyUp(code);
}

function shot(): void {
    app.draw();

    const s = new Surface(VIEW_W, VIEW_H);

    s.data.set(app.surface.data);
    pictures.push(s);
}

function sheet(name: string, scale = 2): void {
    const rows = Math.ceil(pictures.length / COLUMNS);
    const out = new Surface(COLUMNS * (VIEW_W + GAP) - GAP, rows * (VIEW_H + GAP) - GAP);

    pictures.forEach((p: Surface, k: number): void => {
        const x0 = (k % COLUMNS) * (VIEW_W + GAP);
        const y0 = Math.floor(k / COLUMNS) * (VIEW_H + GAP);

        for (let y = 0; y < VIEW_H; y++) out.data.set(p.data.subarray(y * VIEW_W, (y + 1) * VIEW_W), (y0 + y) * out.w + x0);
    });
    mkdirSync('shots', { recursive: true });
    writeFileSync(`shots/${name}.png`, encodePng(out, scale));
    console.log(`shots/${name}.png`, pictures.length, 'pictures');
    pictures = [];
}

/** Plays the found run of a level, all of it or a part. */
function play(page: PlayPage, part = 1): void {
    const { actions } = sols[String(page.session.index)];

    for (let f = 0; f < actions.length * 3 * part; f++) {
        const a = ACTS[actions[Math.floor(f / 3)] ?? 2];
        const set = (code: string, down: boolean): void => (down ? void input.keyDown(code) : input.keyUp(code));

        if (f % 3 === 0) input.keyUp('KeyX');
        set('ArrowRight', a.h > 0);
        set('ArrowLeft', a.h < 0);
        set('KeyZ', a.j);
        set('KeyX', a.t);
        app.update(1 / 60);
        if (page.session.phase !== 'play') break;
    }
    for (const code of ['ArrowRight', 'ArrowLeft', 'KeyZ', 'KeyX']) input.keyUp(code);
}

const SETS: Record<string, () => void> = {
    menu: (): void => {
        begin(0);
        run(1);
        shot();
        begin(35);
        run(2);
        shot();
        for (const [done, at] of [[3, 3], [8, 7], [13, 11], [18, 18], [23, 20], [28, 27], [35, 33], [18, 25]] as const) {
            begin(done);
            show(new LevelsPage(app, at));
            run(1);
            shot();
        }
        begin(18);
        show(new LevelsPage(app, 14));
        run(1);
        press('ArrowRight');
        run(0.12);
        shot();
        show(new SettingsPage(app));
        run(1);
        shot();
        sheet('menu');
    },
    wall: (): void => {
        begin(35, (s: SaveData): void => {
            s.levels.forEach((l): void => void Object.assign(l, { flake: true, flawless: true, fast: true, deaths: 40 }));
            s.totalDeaths = 612;
            s.runTime = 3000;
            s.upsideDeaths = 1;
            s.causes = { spike: 99, fall: 99, crush: 99, bite: 9, saw: 99, shot: 99, snow: 99, echo: 9, twin: 9, ball: 9 };
            s.deeds = { bonk: 1, stun: 1, lantern: 60, portal: 200 };
        });
        show(new BadgesPage(app));
        run(1);
        shot();
        begin(12);
        show(new BadgesPage(app));
        run(1);
        for (let k = 0; k < 14; k++) press('ArrowRight');
        run(0.3);
        shot();
        sheet('wall', 3);
    },
    play: (): void => {
        begin(20);

        let page = new PlayPage(app, 15);

        show(page);
        run(0.6);
        shot();
        for (let k = 0; k < 3; k++) {
            input.keyDown('ArrowRight');
            for (let t = 0; t < 400 && page.session.phase === 'play'; t++) app.update(1 / 60);
            input.keyUp('ArrowRight');
            run(0.3);
            if (k === 0) shot();
            while (page.session.phase !== 'play') app.update(1 / 60);
        }
        play(page);
        run(0.6);
        shot();
        run(0.8);
        shot();
        run(2.5);
        shot();
        run(5);
        shot();

        page = new PlayPage(app, 20);
        show(page);
        for (let k = 0; k < 900 && !page.session.hasCheckpoint; k++) if (k === 0) play(page, 0.62);
        shot();
        press('Escape');
        run(0.4);
        press('ArrowDown');
        run(0.2);
        shot();

        page = new PlayPage(app, 27);
        show(page);
        play(page, 0.55);
        shot();
        play(page, 0);
        app.save.achievements = {};
        app.keep();
        run(0.5);
        shot();
        sheet('play');
    },
    story: (): void => {
        begin(15);
        show(new StoryPage(app, 'interlude'));

        let t = 0;

        for (const at of [1.3, 3.2, 3.85, 4.8, 6.2, 6.9, 7.3, 9.2]) {
            run(at - t);
            t = at;
            shot();
        }
        sheet('story');
    },
    finale: (): void => {
        begin(35);
        show(new StoryPage(app, 'finale'));

        let t = 0;

        for (const at of [1.6, 4, 6.2, 8.2, 9.6, 11, 11.65, 12.4, 13.6, 16]) {
            run(at - t);
            t = at;
            shot();
        }
        sheet('finale');
    },
    touch: (): void => {
        begin(20);
        app.touch = true;
        run(1);
        shot();

        const page = new PlayPage(app, 15);

        show(page);
        play(page, 0.3);
        shot();
        press('Escape');
        run(0.3);
        shot();
        press('Escape');
        play(page, 0);
        show(new LevelsPage(app, 16));
        run(0.5);
        shot();
        sheet('touch');
    },
};

const names = process.argv.slice(2);

for (const name of names.length ? names : Object.keys(SETS)) SETS[name]();
