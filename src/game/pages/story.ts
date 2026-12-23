import { VIEW_H, VIEW_W } from '../../sim/consts';
import type { LevelDef, WorldId } from '../../sim/defs';
import { LEVELS } from '../../sim/levels';
import { compile, World } from '../../sim/world';
import { drawHat, drawHead, drawHero, drawMelting, drawSnowman } from '../../render/art';
import { drawText, textWidth } from '../../render/font';
import { formatTime } from '../../render/hud';
import { INK } from '../../render/palette';
import { Scene } from '../../render/scene';
import type { Surface } from '../../render/surface';
import type { SaveData } from '../save';
import { panel, type Item } from '../ui';
import type { Page, Shell } from './page';

const SKY = '........................................';

const stage = (world: WorldId, ground: readonly string[]): LevelDef => ({
    name: 'STORY',
    world,
    par: 0,
    map: [...Array.from({ length: 22 - ground.length - 1 }, (): string => SKY), SKY.replace('....', '...S'), ...ground],
});

/** The peak where the first fifteen levels end: flat, so that things can roll. */
const PEAK = stage(2, ['########################################', '########################################', '########################################']);
/** The very top of the mountain, above the clouds. */
const TOP = stage(6, [
    '............################............',
    '.........######################.........',
    '.......##########################.......',
    '.....#############################......',
    '....################################....',
]);

/** Fades something in at `at` and, with `until`, out again. */
function fade(t: number, at: number, until = Infinity): number {
    return Math.max(0, Math.min(1, (t - at) * 3, (until - t) * 3));
}

function bubble(s: Surface, x: number, y: number, text: string): void {
    const w = textWidth(text) + 6;
    const left = Math.round(Math.max(3, Math.min(VIEW_W - w - 3, x - w / 2)));

    s.rect(left, y, w, 9, INK.text);
    s.rect(left + 1, y + 9, w - 2, 1, INK.textDim);
    s.px(Math.round(x), y + 10, INK.text);
    drawText(s, text, left + 3, y + 2, INK.panel);
}

export function rank(deaths: number): string {
    if (deaths < 100) return 'SUSPICIOUSLY GOOD';
    if (deaths < 300) return 'STUBBORN';
    if (deaths < 700) return 'SNOW VETERAN';

    return 'CERTIFIED RAGE';
}

/** A few seconds without buttons: what happens after level 15, and after the last one. */
export class StoryPage implements Page {
    private _t = 0;
    private readonly _world: World;
    private readonly _scene = new Scene();

    constructor(
        private readonly _shell: Shell,
        private readonly _kind: 'interlude' | 'finale',
    ) {
        this._world = World.create(compile(_kind === 'interlude' ? PEAK : TOP, _kind === 'interlude' ? 14 : LEVELS.length - 1), 0);
        // Only the scenery is wanted: the actors are drawn here.
        this._world.state.status = 'dead';
        this._scene.newLevel();
        this._scene.reset(this._world);
    }

    /** When the last words are up and the next press leaves. */
    private get _end(): number {
        return this._kind === 'interlude' ? 8 : 14.6;
    }

    private _press(): void {
        if (this._t < this._end) this._t = this._end;
        else if (this._t > this._end + 0.4) {
            if (this._kind === 'interlude') this._shell.start(15);
            else this._shell.open('title');
        }
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;
        const before = this._t;

        this._t += dt;
        this._scene.update(dt, this._world);

        const cue = (at: number, sound: string): void => {
            if (before < at && this._t >= at) audio.fx(sound);
        };

        if (this._kind === 'interlude') {
            cue(3.6, 'pop');
            cue(4.05, 'land');
            cue(4.5, 'say');
            cue(5.9, 'say');
            cue(6.75, 'jump');
        } else {
            for (const at of [1.2, 3.4, 5.6, 7.4]) cue(at, 'say');
            cue(11.4, 'jump');
            cue(11.9, 'flake');
        }
        if (input.take('confirm') || input.take('back')) this._press();
    }

    public draw(s: Surface): Item[] {
        this._scene.draw(s, this._world, this._shell.time);
        if (this._kind === 'interlude') this._interlude(s, this._t);
        else this._finale(s, this._t);
        if (this._t > this._end + 0.4) {
            const word = this._shell.touch ? 'TAP' : 'SPACE';

            drawText(s, `${word} ${this._kind === 'interlude' ? 'AFTER IT!' : 'MENU'}`, VIEW_W / 2, VIEW_H - 12, INK.text, {
                align: 'center',
                shadow: INK.shadow,
                alpha: 0.55 + 0.45 * Math.abs(Math.sin(this._shell.time * 3)),
            });
        }

        return [{ x: 0, y: 0, w: VIEW_W, h: VIEW_H, act: (): void => this._press() }];
    }

    private _hero(s: Surface, x: number, y: number, facing: 1 | -1, run: number, o: { air?: number; hat?: boolean; carrying?: boolean } = {}): void {
        drawHero(
            s,
            Math.round(x),
            Math.round(y),
            {
                body: this._t % 2.7 < 0.12 ? 'blink' : 'normal',
                legs: o.air ? (o.air < 0 ? -1 : 5) : run ? Math.floor(run) % 4 : 4,
                bob: 0,
                ballX: 0,
                ballY: 0,
                carrying: o.carrying ?? false,
                tail: run || o.air ? 2.6 : 0,
                flutter: this._t * 10,
                hat: o.hat ?? false,
            },
            facing,
            false,
        );
    }

    /** He did it. For about three seconds. */
    private _interlude(s: Surface, t: number): void {
        const { save } = this._shell;
        const ground = 19 * 8;
        const sx = 236;
        const falling = Math.max(0, t - 3.6);
        const shake = t > 2.9 && t < 3.6 ? Math.round(Math.sin(t * 34)) : 0;

        // The hero: a hop of joy, a long look, and off after it.
        const run = Math.max(0, t - 6.4);
        const hx = 206 + run * 82;
        const over = (hx - 214) / 34;
        const jump = over > 0 && over < 1 ? Math.sin(over * Math.PI) * 26 : 0;
        const joy = t > 1.1 && t < 1.5 ? Math.sin(((t - 1.1) / 0.4) * Math.PI) * 10 : 0;

        drawSnowman(s, sx, ground, { head: falling === 0, wobble: shake });
        if (falling > 0) {
            // The hat stays behind and comes down on his shoulders.
            drawHat(s, sx, Math.min(ground - 13, ground - 18 + falling * falling * 60));

            const x = sx + 3 + falling * 40;
            const drop = ground - 4;
            const first = Math.min(1, falling / 0.42);
            const y = first < 1 ? ground - 16 + (drop - ground + 16) * first * first : drop - Math.abs(Math.sin((falling - 0.42) * 5)) * 9 * Math.exp(-(falling - 0.42) * 1.6);

            if (x < VIEW_W + 8) drawHead(s, x, y, falling * 9);
        }
        if (hx < VIEW_W + 10) this._hero(s, hx, ground - 8 - joy - jump, 1, run * 12, { air: jump ? (over < 0.5 ? -1 : 1) : joy ? -1 : 0 });
        if (t > 4.5 && t < 5.7) bubble(s, sx, ground - 32, 'MY HEAD.');
        if (t > 5.9 && t < 7.2) bubble(s, sx, ground - 32, 'WELL?');

        const flakes = save.levels.slice(0, 15).filter((l): boolean => l.flake).length;
        const lines: [string, number, number][] = [
            ['YOU DELIVERED THE SNOWBALL.', INK.gold, 0.3],
            [`DEATHS      ${save.totalDeaths}`, INK.text, 0.8],
            [`TIME        ${formatTime(save.totalTime)}`, INK.text, 1.0],
            [`SNOWFLAKES  ${flakes}/15`, INK.text, 1.2],
        ];

        panel(s, 18, 25, 134, 57, 0.62 * fade(t, 0.3));
        lines.forEach(([text, colour, at]: [string, number, number], i: number): void => {
            drawText(s, text, 28, 34 + i * 11 + (i ? 4 : 0), colour, { shadow: INK.shadow, alpha: fade(t, at) });
        });
        if (t > this._end) {
            const k = fade(t, this._end);

            drawText(s, '20 MORE LEVELS.', VIEW_W / 2, 96, INK.text, { align: 'center', scale: 2, shadow: INK.shadow, alpha: k });
            drawText(s, 'THOSE WERE THE EASY ONES.', VIEW_W / 2, 112, INK.textDim, { align: 'center', shadow: INK.shadow, alpha: k });
        }
    }

    /** He did it again. Then the sun came up. */
    private _finale(s: Surface, t: number): void {
        const ground = 17 * 8;
        const sx = 178;
        const heroX = 146;
        const melt = Math.max(0, Math.min(1, (t - 6.2) / 4));
        const k = melt * melt * (3 - 2 * melt);

        // It gets warmer.
        s.rect(0, 0, VIEW_W, VIEW_H, 0xffe2a0, 0.1 * Math.min(1, t / 8));

        const top = drawMelting(s, sx, ground, k);
        const fly = Math.max(0, Math.min(1, (t - 11.4) / 0.5));

        if (t > 5 && melt < 1) {
            // Drops run down him.
            for (let i = 0; i < 5; i++) {
                const run = (t * (0.7 + i * 0.13) + i * 0.37) % 1;

                s.px(sx - 5 + i * 2.6, top + 4 + run * (ground - top - 4), 0x8fd6f4, 0.9);
            }
        }
        // The hat sinks with him, lies there for a while, and then finds another head.
        if (fly <= 0) drawHat(s, sx, Math.min(ground - 2, top));
        else if (fly < 1) drawHat(s, sx + (heroX + 3 - sx) * fly, ground - 2 + (6 - 14) * fly - Math.sin(fly * Math.PI) * 20);

        const wave = t > 1.4 && t < 1.8 ? Math.sin(((t - 1.4) / 0.4) * Math.PI) * 8 : 0;

        this._hero(s, heroX, ground - 8 - wave, t > 12 && t < 12.7 ? -1 : 1, 0, { air: wave ? -1 : 0, hat: fly >= 1 });

        const words: [string, number, number][] = [
            ['I AM WHOLE.', 1.2, 2.9],
            ['WHAT A LOVELY SUN.', 3.4, 5.2],
            ['WAIT.', 5.6, 6.8],
            ['NOT AGAI', 7.4, 8.8],
        ];

        for (const [text, from, to] of words) if (t > from && t < to) bubble(s, sx, Math.round(top) - 18, text);
        drawText(s, 'YOU DID IT', VIEW_W / 2, 34, INK.text, { align: 'center', scale: 3, shadow: INK.shadow, alpha: fade(t, 0.3, 4.4) });
        drawText(s, 'SEE YOU NEXT WINTER.', VIEW_W / 2, 26, INK.text, { align: 'center', scale: 2, shadow: INK.shadow, alpha: fade(t, 12.8) });
        if (t > this._end) this._score(s, this._shell.save, fade(t, this._end));
    }

    private _score(s: Surface, save: SaveData, k: number): void {
        const rows: [string, string][] = [
            ['DEATHS', String(save.totalDeaths)],
            ['TIME', formatTime(save.totalTime)],
            ['SNOWFLAKES', `${save.levels.filter((l): boolean => l.flake).length}/${LEVELS.length}`],
            ['RANK', rank(save.totalDeaths)],
        ];
        const w = 170;
        const x = Math.round((VIEW_W - w) / 2);
        const y = 44 + Math.round((1 - k) * 10);

        panel(s, x, y, w, 64, 0.8 * k);
        rows.forEach(([what, value]: [string, string], i: number): void => {
            drawText(s, what, x + 12, y + 8 + i * 10, INK.textDim, { alpha: k });
            drawText(s, value, x + w - 12, y + 8 + i * 10, i === 3 ? INK.hero : INK.text, { align: 'right', alpha: k });
        });
        drawText(s, 'THE HAT IS YOURS NOW.', VIEW_W / 2, y + 51, INK.gold, { align: 'center', alpha: k });
    }
}
