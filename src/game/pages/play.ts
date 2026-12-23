import { TILE, VIEW_H, VIEW_W } from '../../sim/consts';
import { LEVELS } from '../../sim/levels';
import { whiteness } from '../../sim/motion';
import type { DeathCause } from '../../sim/world';
import { drawText, type TextStyle } from '../../render/font';
import { drawHud, formatTime } from '../../render/hud';
import { INK } from '../../render/palette';
import { dither, Surface } from '../../render/surface';
import { Replay } from '../replay';
import type { Deed } from '../save';
import { Session, type ClearResult } from '../session';
import { drawList, drawMedals, panel, type Entry, type Item } from '../ui';
import { pick, walk, type Pad, type Page, type Shell } from './page';

/** Seconds from the throw of the snowball to the replay. */
const CHEER = 1.25;
const CARD_W = 176;
const CARD_H = 92;

/** A visit to a level: the game itself, the pause, the replay and the card at the end. */
export class PlayPage implements Page {
    private readonly _session: Session;
    private _paused = false;
    private _cursor = 0;
    private _intro = 0;
    /** Seconds since the level was cleared, since the card came up, and since the lying card did. */
    private _clearT = -1;
    private _cardT = -1;
    private _fakeT = -1;
    private _replay: Replay | null = null;
    /** The last picture before a cut, and how far it has dissolved. */
    private readonly _before = new Surface(VIEW_W, VIEW_H);
    private _cut = 1;

    constructor(
        private readonly _shell: Shell,
        index: number,
    ) {
        this._session = new Session(index, {
            sound: (name: string, power?: number): void => _shell.audio.fx(name, power),
            died: (cause: DeathCause, upside: boolean): boolean => this._died(cause, upside),
            cleared: (r: ClearResult): void => this._cleared(r),
            fake: (): void => void (this._fakeT = 0),
            did: (what: Deed): void => {
                const { deeds } = _shell.save;

                deeds[what] = (deeds[what] ?? 0) + 1;
                _shell.keep();
            },
        });
        this._session.scene.hat = _shell.save.finished && _shell.save.settings.hat;
        this._session.scene.touch = _shell.touch;
    }

    public get session(): Session {
        return this._session;
    }

    // ----------------------------------------------------------------------------- what is kept

    private _died(cause: DeathCause, upside: boolean): boolean {
        const { save } = this._shell;
        const first = save.totalDeaths === 0;

        save.totalDeaths++;
        save.causes[cause] = (save.causes[cause] ?? 0) + 1;
        if (upside) save.upsideDeaths++;
        save.levels[this._session.index].deaths++;
        this._shell.keep();

        return first;
    }

    private _cleared(r: ClearResult): void {
        const { save, input } = this._shell;
        const rec = save.levels[r.level];

        rec.done = true;
        rec.flake ||= r.flake;
        rec.flawless ||= r.flawless;
        rec.fast ||= r.fast;
        rec.bestTime = rec.bestTime === null ? r.attemptTime : Math.min(rec.bestTime, r.attemptTime);
        save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length - 1, r.level + 1));
        save.totalTime += r.levelTime;
        if (!save.finished) {
            save.runTime += r.levelTime;
            if (save.levels.every((l): boolean => l.done)) save.finished = true;
        }
        this._clearT = 0;
        // A jump pressed on the way into the snowman must not skip what comes next.
        input.flush();
        this._shell.keep();
    }

    // ----------------------------------------------------------------------------- per frame

    public pads(): Pad[] {
        if (this._paused || this._clearT >= 0) return [];

        const pads: Pad[] = [
            { button: 'left', x: 0, y: 112, w: 44, h: 68 },
            { button: 'right', x: 44, y: 112, w: 44, h: 68 },
            { button: 'jump', x: 252, y: 104, w: 68, h: 76 },
            { button: 'pause', x: 140, y: 0, w: 40, h: 22 },
        ];

        if (this._session.level.def.throws) pads.push({ button: 'throw', x: 196, y: 116, w: 56, h: 64 });

        return pads;
    }

    public blur(): void {
        if (this._session.phase === 'play' && this._clearT < 0) this._pause();
    }

    private _pause(): void {
        this._paused = true;
        this._cursor = 0;
        this._shell.audio.pressure = 0;
    }

    private _entries(): Entry[] {
        const session = this._session;
        const entries: Entry[] = [{ label: 'RESUME', act: (): void => void (this._paused = false) }];

        if (session.hasCheckpoint) {
            entries.push({
                label: 'BACK TO THE LANTERN',
                act: (): void => {
                    this._paused = false;
                    session.respawn();
                },
            });
        }
        entries.push(
            { label: 'RESTART LEVEL', act: (): void => this._shell.start(session.index) },
            { label: 'LEVELS', act: (): void => this._shell.open('levels') },
            { label: 'MENU', act: (): void => this._shell.open('title') },
        );
        if (this._shell.canExit) entries.push({ label: 'EXIT', act: (): void => this._shell.exit() });

        return entries;
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;
        const session = this._session;

        this._intro += dt;
        this._cut = Math.min(1, this._cut + dt / 0.35);

        if (this._paused) {
            const entries = this._entries();

            this._cursor = walk(this._shell, entries.length, this._cursor);
            if (input.take('confirm')) {
                audio.fx('select');
                entries[this._cursor].act();
                input.flush();
            } else if (input.take('pause')) {
                this._paused = false;
                input.flush();
            }

            return;
        }
        if (input.take('pause') && this._clearT < 0) {
            this._pause();
            audio.fx('back');
            input.flush();

            return;
        }

        session.update(dt, input);
        audio.pressure = this._clearT < 0 ? session.pressure : 0;
        if (this._fakeT >= 0) this._fakeT += dt;
        if (this._clearT >= 0) this._afterwards(dt);
    }

    /** From the snowman's new head to the next level: a cheer, the replay, the card. */
    private _afterwards(dt: number): void {
        const { input, audio } = this._shell;
        const session = this._session;
        const before = this._clearT;

        this._clearT += dt;
        if (before < 0.5 && this._clearT >= 0.5) audio.fx('win');
        if (this._clearT < CHEER) return;

        if (before < CHEER) {
            input.flush();
            // One try is no crowd.
            if (session.ghosts.length > 1) {
                this._dissolve();
                this._replay = new Replay(session);
            } else this._cardT = 0;

            return;
        }
        if (this._replay && this._cardT < 0) {
            this._replay.update(dt);
            if (input.take('confirm') || input.take('jump')) {
                this._dissolve();
                this._replay = null;
                this._cardT = 0;
                input.flush();
            } else if (this._replay.done) this._cardT = 0;

            return;
        }
        this._cardT += dt;
        if (this._cardT < 0.3) return;
        if (input.take('confirm') || input.take('jump')) this._next();
        else if (input.take('restart')) this._shell.start(session.index);
        else if (input.take('back')) this._shell.open('levels');
    }

    /** The picture on the screen now will melt into the next one. */
    private _dissolve(): void {
        this._before.data.set(this._shell.surface.data);
        this._cut = 0;
    }

    private _next(): void {
        const { index } = this._session;

        this._shell.audio.fx('select');
        if (index === 14) this._shell.story('interlude');
        else if (index + 1 >= LEVELS.length) this._shell.story('finale');
        else this._shell.start(index + 1);
    }

    // ----------------------------------------------------------------------------- drawing

    public draw(s: Surface): Item[] {
        const { save, time, touch } = this._shell;
        const session = this._session;
        const { def } = session.level;
        const { state } = session.world;
        const items: Item[] = [];
        const playing = this._clearT < 0;
        const white = def.whiteout ? whiteness(def.whiteout, state.t) > 0.45 : false;

        if (this._replay) this._replay.draw(s, time);
        else session.scene.draw(s, session.world, time);

        if (this._clearT < 0.5) {
            drawHud(s, {
                level: session.index + 1,
                name: def.name,
                // The name has said its word after a while, and the corner belongs to the level.
                nameAlpha: this._paused ? 1 : Math.max(0, Math.min(1, 5.5 - this._intro)),
                deaths: save.totalDeaths,
                time: save.settings.timer ? session.levelTime : null,
                flake: state.flakeGot,
                alpha: playing ? 1 : Math.max(0, 1 - this._clearT * 2),
                dark: white,
            });
        }
        // The pause has words of its own.
        if (playing && !this._paused) {
            this._drawWords(s, white);
            if (touch) this._drawPads(s);
        }
        if (this._replay && this._cardT < 0) {
            drawText(s, `EVERY TRY AT ONCE: ${this._replay.tries}`, VIEW_W / 2, 10, INK.text, { align: 'center', shadow: INK.shadow });
            drawText(s, touch ? 'TAP TO SKIP' : 'SPACE SKIP', VIEW_W / 2, 19, INK.textDim, { align: 'center', shadow: INK.shadow, alpha: 0.8 });
            items.push({
                x: 0,
                y: 0,
                w: VIEW_W,
                h: VIEW_H,
                act: (): void => {
                    this._dissolve();
                    this._replay = null;
                    this._cardT = 0;
                },
            });
        }
        if (this._cut < 1) {
            for (let y = 0; y < VIEW_H; y++) {
                for (let x = 0; x < VIEW_W; x++) if (dither(x, y) > this._cut) s.data[y * VIEW_W + x] = this._before.data[y * VIEW_W + x];
            }
        }
        if (this._fakeT >= 0 && this._fakeT < 2.4) this._drawLyingCard(s);
        if (this._paused) items.push(...this._drawPause(s));
        if (this._cardT >= 0) items.push(...this._drawCard(s));

        return items;
    }

    /** What pops up in the middle of the game: the level's name, a lantern's word, a remark. */
    private _drawWords(s: Surface, white: boolean): void {
        const session = this._session;
        // In a whiteout letters are dark, or nobody could read them.
        const ink = (rgb: number): number => (white ? INK.panel : rgb);
        const style: TextStyle = { align: 'center', shadow: white ? 0xffffff : INK.shadow };
        const { index, scene, remark } = session;

        if (this._intro < 1.6 && session.attempts === 1) {
            const k = this._intro < 0.2 ? this._intro / 0.2 : this._intro > 1.3 ? (1.6 - this._intro) / 0.3 : 1;

            drawText(s, `LEVEL ${index + 1}`, VIEW_W / 2, 44, ink(INK.gold), { ...style, alpha: k });
            drawText(s, LEVELS[index].name, VIEW_W / 2, 52, ink(INK.text), { ...style, scale: 3, alpha: k });
        }

        const lit = session.world.state.checkpoint;

        if (lit && session.litT < 1.3) {
            const { c, r, g } = session.level.lanterns[lit.lantern];
            const t = session.litT;

            drawText(s, 'CHECKPOINT', c * TILE + 4 - scene.camera.x, r * TILE + (g === 1 ? -17 : 20) - Math.min(4, t * 14) * g - scene.camera.y, ink(INK.goldLight), {
                ...style,
                alpha: Math.min(1, (1.3 - t) * 3),
            });
        }
        if (remark && remark.t < 1.8) {
            const drop = Math.max(0, 0.12 - remark.t) * 70;

            drawText(s, remark.text, VIEW_W / 2, 40 - drop, ink(INK.text), { ...style, scale: 2, alpha: remark.t > 1.4 ? (1.8 - remark.t) / 0.4 : 1 });
        }
    }

    private _drawPads(s: Surface): void {
        const { input } = this._shell;
        const spot = (x: number, y: number, r: number, on: boolean): void => {
            s.disc(x, y, r, INK.shadow, 0.22);
            s.disc(x, y, r, 0xffffff, on ? 0.3 : 0.12);
            s.ring(x, y, r, 0xffffff, 0.35);
        };

        spot(22, 150, 14, input.held('left'));
        drawText(s, '{', 22, 148, 0xffffff, { align: 'center', alpha: 0.75 });
        spot(64, 150, 14, input.held('right'));
        drawText(s, '}', 64, 148, 0xffffff, { align: 'center', alpha: 0.75 });
        spot(290, 144, 19, input.held('jump'));
        drawText(s, '^', 290, 139, 0xffffff, { align: 'center', scale: 2, alpha: 0.75 });
        if (this._session.level.def.throws) {
            const ready = this._session.world.state.regrow <= 0;

            spot(232, 155, 14, input.held('throw'));
            s.disc(232, 155, 4, INK.ball, ready ? 0.9 : 0.3);
            s.px(233, 157, INK.ballShade, 0.8);
        }
        s.rect(VIEW_W / 2 - 3, 4, 2, 7, 0xffffff, 0.45);
        s.rect(VIEW_W / 2 + 1, 4, 2, 7, 0xffffff, 0.45);
    }

    private _drawPause(s: Surface): Item[] {
        const session = this._session;

        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.66);
        drawText(s, 'PAUSED', VIEW_W / 2, 32, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        drawText(s, `${session.deaths} DEATHS HERE   ${formatTime(session.levelTime)}`, VIEW_W / 2, 50, INK.textDim, { align: 'center' });
        if (session.level.def.throws || session.hasCheckpoint) {
            const keys = this._shell.touch ? '' : `${session.level.def.throws ? 'X THROW   ' : ''}${session.hasCheckpoint ? 'R BACK TO THE LANTERN' : ''}`.trim();

            drawText(s, keys, VIEW_W / 2, VIEW_H - 16, INK.textDim, { align: 'center', alpha: 0.8 });
        }

        return drawList(s, this._entries(), this._cursor, 72, 13, this._shell.time, (i: number): void => void (this._cursor = pick(this._shell, this._cursor, i)));
    }

    private _cardHead(s: Surface, x: number, y: number): void {
        const { index } = this._session;

        panel(s, x, y, CARD_W, CARD_H, 0.95);
        drawText(s, 'DELIVERED!', VIEW_W / 2, y + 7, INK.gold, { align: 'center', scale: 2, wave: 0.8, time: this._shell.time });
        drawText(s, `${String(index + 1).padStart(2, '0')}  ${LEVELS[index].name}`, VIEW_W / 2, y + 22, INK.textDim, { align: 'center' });
    }

    private _row(s: Surface, x: number, y: number, what: string, value: string): void {
        drawText(s, what, x + 26, y, INK.textDim);
        drawText(s, value, x + CARD_W - 26, y, INK.text, { align: 'right' });
    }

    private _drawCard(s: Surface): Item[] {
        const r = this._session.result;

        if (!r) return [];

        const { time, touch } = this._shell;
        const slide = Math.max(0, 1 - this._cardT / 0.25);
        const x = Math.round(VIEW_W / 2 - CARD_W / 2);
        const y = Math.round(VIEW_H / 2 - CARD_H / 2 + slide * slide * 120);
        const ready = this._cardT > 0.3;

        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.35 * (1 - slide));
        this._cardHead(s, x, y);
        this._row(s, x, y + 34, 'DEATHS', String(r.deaths));
        this._row(s, x, y + 43, 'TIME', formatTime(r.attemptTime));
        this._row(s, x, y + 52, 'PAR', formatTime(LEVELS[r.level].par));
        drawMedals(s, VIEW_W / 2, y + 65, 36, r);

        const last = r.level + 1 >= LEVELS.length;

        drawText(s, touch ? `TAP ${last ? 'TO FINISH' : 'FOR THE NEXT ONE'}` : `SPACE ${last ? 'FINISH' : 'NEXT'}   R RETRY   ESC LEVELS`, VIEW_W / 2, y + CARD_H - 11, INK.text, {
            align: 'center',
            alpha: 0.6 + 0.4 * Math.abs(Math.sin(time * 3)),
        });
        if (!ready) return [];

        const items: Item[] = [{ x, y, w: CARD_W, h: CARD_H, act: (): void => this._next() }];

        if (touch) {
            // No keys to press there: two words under the card instead.
            drawText(s, 'RETRY', x + 30, y + CARD_H + 9, INK.text, { align: 'center', shadow: INK.shadow });
            drawText(s, 'LEVELS', x + CARD_W - 30, y + CARD_H + 9, INK.text, { align: 'center', shadow: INK.shadow });
            items.push(
                { x, y: y + CARD_H, w: CARD_W / 2, h: 26, act: (): void => this._shell.start(r.level) },
                { x: x + CARD_W / 2, y: y + CARD_H, w: CARD_W / 2, h: 26, act: (): void => this._shell.open('levels') },
            );
        }

        return items;
    }

    /** The same card as a real clear, for a moment. Then it falls off the screen. */
    private _drawLyingCard(s: Surface): void {
        const t = this._fakeT;
        const slide = Math.max(0, 1 - t / 0.25);
        const fall = t > 1.3 ? (t - 1.3) * (t - 1.3) * 260 : 0;
        const x = Math.round(VIEW_W / 2 - CARD_W / 2);
        const y = Math.round(VIEW_H / 2 - CARD_H / 2 + slide * slide * 120 + fall);

        this._cardHead(s, x, y);
        this._row(s, x, y + 34, 'DEATHS', String(this._session.deaths));
        this._row(s, x, y + 43, 'TIME', formatTime(this._session.levelTime));
        if (t > 1.0) drawText(s, 'JUST KIDDING', VIEW_W / 2, y + 62, INK.warn, { align: 'center', scale: 2 });
    }
}
