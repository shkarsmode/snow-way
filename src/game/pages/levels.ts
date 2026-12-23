import { VIEW_H, VIEW_W } from '../../sim/consts';
import { LEVELS } from '../../sim/levels';
import { drawHero } from '../../render/art';
import { Backdrop } from '../../render/backdrop';
import { drawText, textWidth } from '../../render/font';
import { formatTime } from '../../render/hud';
import { INK, PALETTES } from '../../render/palette';
import { blend, dither, type Surface } from '../../render/surface';
import { drawLock, drawMedals, frame, panel, shade, type Item } from '../ui';
import { back } from './badges';
import type { Page, Shell } from './page';

export const WORLDS = ['SNOWFIELD', 'ICE CAVE', 'THE PEAK', 'THE LIFT', 'CRYSTAL DEPTHS', 'BLIZZARD', 'THE SUMMIT'] as const;

const EACH = 5;
const W = 46;
const H = 40;
const GAP = 9;
const LEFT = Math.round((VIEW_W - EACH * W - (EACH - 1) * GAP) / 2);
const TOP = 60;

/** One world at a time, with its own view behind it, and the hero hopping from level to level. */
export class LevelsPage implements Page {
    private _cursor: number;
    private readonly _view = new Backdrop();
    /** The hero on top of the chosen level: where he is, where he jumped from, how far along. */
    private _x: number;
    private _fromX: number;
    private _hop = 1;

    constructor(
        private readonly _shell: Shell,
        at: number,
    ) {
        this._cursor = Math.min(at, LEVELS.length - 1);
        this._x = this._spot(this._cursor);
        this._fromX = this._x;
        this._view.show(this._seen(this._world), true);
    }

    private get _world(): number {
        return Math.floor(this._cursor / EACH);
    }

    /** Worlds nobody has reached stay a secret: the last known one is shown instead. */
    private _seen(world: number): number {
        return Math.min(world, Math.floor(this._shell.save.unlocked / EACH));
    }

    private _spot(level: number): number {
        return LEFT + (level % EACH) * (W + GAP) + W / 2;
    }

    private _to(level: number): void {
        const next = Math.max(0, Math.min(LEVELS.length - 1, level));

        if (next === this._cursor) return;

        const jumped = Math.floor(next / EACH) !== this._world;

        this._cursor = next;
        this._fromX = jumped ? (this._spot(next) > VIEW_W / 2 ? VIEW_W + 12 : -12) : this._x;
        this._hop = 0;
        this._view.show(this._seen(this._world));
        this._shell.audio.fx('move');
    }

    private _start(level: number): void {
        if (level <= this._shell.save.unlocked) {
            this._shell.audio.fx('select');
            this._shell.start(level);
        } else this._shell.audio.fx('bump');
    }

    public wheel(way: 1 | -1): void {
        this._turn(way);
    }

    /** To the same place in the world before or after. */
    private _turn(way: 1 | -1): void {
        const world = Math.max(0, Math.min(WORLDS.length - 1, this._world + way));

        this._to(world * EACH + (this._cursor % EACH));
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;

        this._view.update(dt);
        if (input.take('left')) this._to(this._cursor - 1);
        if (input.take('right')) this._to(this._cursor + 1);
        if (input.take('up')) this._turn(-1);
        if (input.take('down')) this._turn(1);
        if (input.take('confirm')) this._start(this._cursor);
        if (input.take('back')) {
            audio.fx('back');
            this._shell.open('title');
        }
        this._hop = Math.min(1, this._hop + dt / 0.24);
        this._x = this._fromX + (this._spot(this._cursor) - this._fromX) * this._hop;
    }

    public draw(s: Surface): Item[] {
        const { save, time, touch } = this._shell;
        const world = this._world;
        const known = world * EACH <= save.unlocked;
        const items: Item[] = [];

        this._view.draw(s, time);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, known ? 0.22 : 0.7);
        shade(s, 48, 0, 0.5);

        const recs = save.levels.slice(world * EACH, world * EACH + EACH);

        drawText(s, `WORLD ${world + 1}`, VIEW_W / 2, 8, INK.gold, { align: 'center', shadow: INK.shadow });
        drawText(s, known ? WORLDS[world] : '? ? ?', VIEW_W / 2, 17, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        if (known) {
            drawText(s, `${recs.filter((r): boolean => r.done).length}/${EACH} DONE   * ${recs.filter((r): boolean => r.flake).length}/${EACH}`, VIEW_W / 2, 32, INK.text, {
                align: 'center',
                shadow: INK.shadow,
                alpha: 0.85,
            });
        }

        for (let i = 0; i < EACH; i++) {
            const level = world * EACH + i;

            items.push(this._tile(s, level, LEFT + i * (W + GAP), TOP));
        }
        this._hero(s);
        this._details(s);

        // To the worlds on both sides, and to any of them by its dot.
        if (world > 0) items.push(this._arrow(s, 12, '{', -1));
        if (world < WORLDS.length - 1) items.push(this._arrow(s, VIEW_W - 12, '}', 1));
        for (let k = 0; k < WORLDS.length; k++) {
            const x = VIEW_W / 2 + (k - (WORLDS.length - 1) / 2) * 13;
            const open = k * EACH <= save.unlocked;

            s.disc(x, 164, k === world ? 3 : 2, k === world ? INK.gold : open ? INK.text : 0x5a5190, k === world ? 1 : 0.7);
            items.push({ x: x - 6, y: 156, w: 13, h: 16, act: (): void => this._to(k * EACH + (this._cursor % EACH)) });
        }
        items.push(back(s, touch, (): void => this._shell.open('title')));

        return items;
    }

    private _tile(s: Surface, level: number, x: number, y0: number): Item {
        const { save, time } = this._shell;
        const rec = save.levels[level];
        const open = level <= save.unlocked;
        const on = level === this._cursor;
        const y = y0 - (on ? 2 : 0);
        const pal = PALETTES[Math.floor(level / EACH)];

        if (open) {
            // A window into the world: its sky, and a strip of its ground.
            for (let yy = 0; yy < H - 11; yy++) {
                const at = (yy / (H - 11)) * (pal.sky.length - 1);
                const k = Math.floor(at);

                for (let xx = 1; xx < W - 1; xx++) {
                    const up = at - k > dither(x + xx, y + yy) ? Math.min(k + 1, pal.sky.length - 1) : k;

                    s.px(x + xx, y + yy, on ? pal.sky[up] : blend(pal.sky[up], INK.shadow, 0.35));
                }
            }
            s.rect(x + 1, y + H - 11, W - 2, 11, pal.rockDark);
            s.rect(x, y + 1, 1, H - 2, pal.rockLight);
            s.rect(x + W - 1, y + 1, 1, H - 2, pal.rockDark);
            s.rect(x + 1, y + H - 12, W - 2, 1, pal.snow);
            for (let xx = 1; xx < W - 1; xx += 3) s.px(x + xx + ((level * 7 + xx) % 3), y + H - 11, pal.snowShade);

            const fresh = !rec.done && Math.sin(time * 5) > 0;

            drawText(s, String(level + 1), x + W / 2 + 1, y + 8, rec.done ? INK.text : fresh ? INK.goldLight : INK.gold, { align: 'center', scale: 3, shadow: INK.shadow });
            drawMedals(s, x + W / 2, y + H - 8, 13, rec);
        } else {
            panel(s, x, y, W, H, 0.78);
            drawLock(s, x + W / 2 - 3, y + H / 2 - 4);
        }
        // Snow on top of every one of them: something for the hero to stand on.
        s.rect(x, y - 1, W, 2, open ? pal.snow : 0x6d64a3);
        for (let xx = 1; xx < W - 1; xx += 4) s.px(x + xx + ((level * 5 + xx) % 3), y + 1, open ? pal.snowShade : 0x4a4180);
        if (on) frame(s, x - 1, y - 2, W + 2, H + 3, INK.gold);

        return {
            x: x - 2,
            y: y0 - 6,
            w: W + 4,
            h: H + 8,
            act: (): void => {
                this._to(level);
                this._start(level);
            },
            hover: (): void => this._to(level),
        };
    }

    private _hero(s: Surface): void {
        const k = this._hop;
        const { save, time } = this._shell;
        const y = TOP - 11 - Math.sin(k * Math.PI) * 14;
        const way = this._spot(this._cursor) >= this._fromX ? 1 : -1;

        drawHero(
            s,
            Math.round(this._x - 3),
            Math.round(y),
            {
                body: k < 1 ? 'stretch' : time % 3.1 < 0.12 ? 'blink' : 'normal',
                legs: k < 0.5 ? -1 : k < 1 ? 5 : 4,
                bob: 0,
                ballX: 0,
                ballY: 0,
                carrying: true,
                tail: k < 1 ? 2.6 : 0,
                flutter: time * 9,
                hat: save.finished && save.settings.hat,
            },
            way,
            false,
        );
    }

    private _details(s: Surface): void {
        const { save, touch } = this._shell;
        const c = this._cursor;
        const rec = save.levels[c];
        const open = c <= save.unlocked;

        panel(s, LEFT, 110, VIEW_W - LEFT * 2, 36, 0.9);
        if (!open) {
            drawText(s, 'LOCKED', VIEW_W / 2, 118, INK.textDim, { align: 'center' });
            drawText(s, `FINISH LEVEL ${save.unlocked + 1} FIRST`, VIEW_W / 2, 130, INK.textDim, { align: 'center' });

            return;
        }

        const name = `${String(c + 1).padStart(2, '0')}  ${LEVELS[c].name}`;

        drawText(s, name, LEFT + 8, 116, INK.text);
        drawText(s, touch ? 'TAP TO PLAY' : 'SPACE PLAY', VIEW_W - LEFT - 8, 116, INK.gold, { align: 'right' });

        const facts: [string, string][] = [
            ['BEST', rec.bestTime === null ? '-' : formatTime(rec.bestTime)],
            ['PAR', formatTime(LEVELS[c].par)],
            ['DEATHS', String(rec.deaths)],
        ];
        let x = LEFT + 8;

        for (const [what, value] of facts) {
            drawText(s, what, x, 127, 0x8078b5);
            x += textWidth(what) + 5;
            drawText(s, value, x, 127, INK.text);
            x += textWidth(value) + 14;
        }
        drawText(s, '* SECRET SNOWFLAKE   @ NO DEATHS   } UNDER PAR', LEFT + 8, 137, 0x6d64a3);
    }

    private _arrow(s: Surface, x: number, glyph: string, way: 1 | -1): Item {
        const y = TOP + H / 2;
        const push = Math.round(Math.abs(Math.sin(this._shell.time * 3)) * 1.4) * way;

        s.disc(x, y, 8, INK.panel, 0.6);
        drawText(s, glyph, x + push, y - 2, INK.gold, { align: 'center', shadow: INK.shadow });

        return { x: x - 12, y: y - 22, w: 24, h: 44, act: (): void => this._turn(way) };
    }
}
