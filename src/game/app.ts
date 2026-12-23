import type { Audio } from '../core/audio';
import type { Button, Input } from '../core/input';
import { MAP_Y, VIEW_H, VIEW_W } from '../sim/consts';
import type { LevelDef } from '../sim/defs';
import { LEVELS } from '../sim/levels';
import { compile, World, type DeathCause } from '../sim/world';
import { drawHero, drawSnowman, Sprite } from '../render/art';
import { drawBackground } from '../render/background';
import { drawText, textWidth } from '../render/font';
import { drawHud, formatTime } from '../render/hud';
import { INK, PALETTES } from '../render/palette';
import { Scene } from '../render/scene';
import { Surface } from '../render/surface';
import { ACHIEVEMENTS, newlyEarned, type Achievement } from './achievements';
import { emptySave, loadSave, storeSave, type SaveData } from './save';
import { Session, type ClearResult, type Ghost } from './session';

type Screen = 'title' | 'levels' | 'achievements' | 'settings' | 'play' | 'end';

interface Item {
    readonly label: string;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly act: () => void;
}

const WORLD_NAMES = ['SNOWFIELD', 'ICE CAVE', 'THE PEAK'];

/** A little stage for the title screen: a ledge, the hero and the snowman he is looking for. */
const TITLE_LEVEL: LevelDef = {
    name: 'TITLE',
    world: 0,
    par: 0,
    map: [
        ...Array.from({ length: 15 }, (): string => '........................................'),
        '.................S....G.................',
        '..............##########................',
        '...........################.............',
        '.........####################...........',
        '........######################..........',
        '.......########################.........',
        '.......########################.........',
    ],
};

export class App {
    public readonly surface = new Surface(VIEW_W, VIEW_H);
    public save: SaveData;
    public screen: Screen = 'title';
    public touch = false;
    public portrait = false;
    public time = 0;

    private _menu = 0;
    private _levelCursor = 0;
    private _achCursor = 0;
    private _setCursor = 0;
    private _resetArmed = false;
    private _session: Session | null = null;
    private _paused = false;
    private _pauseCursor = 0;
    private _clearT = -1;
    private _fakeT = -1;
    private _intro = 0;
    private _toasts: { a: Achievement; t: number }[] = [];
    private _wipe: { t: number; cx: number; cy: number; mid: (() => void) | null } | null = null;
    private _items: Item[] = [];
    private _pointer = { x: -1, y: -1 };
    private _endT = 0;
    private readonly _title: { world: World; scene: Scene };
    private _logo: Sprite | null = null;

    constructor(
        private readonly _input: Input,
        private readonly _audio: Audio,
        private readonly _fullscreen: () => void,
    ) {
        this.save = loadSave(LEVELS.length);
        this._audio.setSfx(this.save.settings.sfx);
        this._audio.setMusic(this.save.settings.music);

        const world = World.create(compile(TITLE_LEVEL, -1), 0);
        const scene = new Scene();

        scene.newLevel();
        scene.reset(world);
        this._title = { world, scene };
        this._levelCursor = Math.min(this.save.unlocked, LEVELS.length - 1);
        this._audio.play(3);
    }

    // ----------------------------------------------------------------------------- flow

    private _go(next: () => void, cx = VIEW_W / 2, cy = VIEW_H / 2): void {
        if (this._wipe) return;
        this._wipe = { t: 0, cx, cy, mid: next };
    }

    private _startLevel(index: number): void {
        this._go((): void => {
            this._session = new Session(index, {
                sound: (name: string, power?: number): void => this._audio.fx(name, power),
                died: (cause: DeathCause, upside: boolean): boolean => this._died(cause, upside),
                cleared: (r: ClearResult): void => this._cleared(r),
                fake: (): void => void (this._fakeT = 0),
            });
            this._fakeT = -1;
            this.screen = 'play';
            this._paused = false;
            this._clearT = -1;
            this._intro = 0;
            this._levelCursor = index;
            this._audio.play(LEVELS[index].world);
            this._input.flush();
        });
    }

    private _toTitle(): void {
        this._go((): void => {
            this.screen = 'title';
            this._session = null;
            this._audio.play(3);
            this._input.flush();
        });
    }

    private _to(screen: Screen): void {
        this._go((): void => {
            this.screen = screen;
            this._resetArmed = false;
            this._input.flush();
            if (screen === 'levels' || screen === 'title') this._audio.play(3);
        });
    }

    private _died(cause: DeathCause, upside: boolean): boolean {
        const s = this.save;
        const first = s.totalDeaths === 0;
        const index = this._session?.index ?? 0;

        s.totalDeaths++;
        s.causes[cause] = (s.causes[cause] ?? 0) + 1;
        if (upside) s.upsideDeaths++;
        s.levels[index].deaths++;
        this._earn();
        storeSave(s);

        return first;
    }

    private _cleared(r: ClearResult): void {
        const s = this.save;
        const rec = s.levels[r.level];

        rec.done = true;
        rec.flake ||= r.flake;
        rec.flawless ||= r.flawless;
        rec.fast ||= r.fast;
        rec.bestTime = rec.bestTime === null ? r.attemptTime : Math.min(rec.bestTime, r.attemptTime);
        s.unlocked = Math.max(s.unlocked, Math.min(LEVELS.length - 1, r.level + 1));
        s.totalTime += r.levelTime;
        if (!s.finished) {
            s.runTime += r.levelTime;
            if (s.levels.every((l) => l.done)) s.finished = true;
        }
        this._clearT = 0;
        // A jump pressed on the way into the snowman must not skip what comes next.
        this._input.flush();
        this._earn();
        storeSave(s);
    }

    private _earn(): void {
        for (const a of newlyEarned(this.save)) {
            this.save.achievements[a.id] = Date.now();
            this._toasts.push({ a, t: 0 });
            this._audio.fx('achievement');
        }
    }

    // ----------------------------------------------------------------------------- input from the page

    public pointerMove(x: number, y: number): void {
        if (x === this._pointer.x && y === this._pointer.y) return;
        this._pointer = { x, y };

        const i = this._items.findIndex((it: Item): boolean => x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h);

        if (i >= 0) this._hover(i);
    }

    /** A click or a tap: acts at once, on the press. */
    public pointerDown(x: number, y: number): void {
        this._audio.unlock();
        this._pointer = { x, y };

        const item = this._items.find((it: Item): boolean => x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h);

        if (item) {
            this._audio.fx('select');
            item.act();
        }
    }

    private _hover(i: number): void {
        switch (this.screen) {
            case 'title':
                if (this._menu !== i) this._audio.fx('move');
                this._menu = i;
                break;
            case 'levels':
                if (i < LEVELS.length) {
                    if (this._levelCursor !== i) this._audio.fx('move');
                    this._levelCursor = i;
                }
                break;
            case 'achievements':
                if (i < ACHIEVEMENTS.length) this._achCursor = i;
                break;
            case 'settings':
                if (this._setCursor !== i) this._audio.fx('move');
                this._setCursor = i;
                break;
            default:
                if (this._paused) this._pauseCursor = i;
                break;
        }
    }

    /** Where the touch pad's buttons are, in picture pixels. */
    public touchPad(): { button: Button; x: number; y: number; w: number; h: number }[] {
        if (this.screen !== 'play' || this._paused || this._clearT >= 0) return [];

        return [
            { button: 'left', x: 0, y: 112, w: 44, h: 68 },
            { button: 'right', x: 44, y: 112, w: 44, h: 68 },
            { button: 'jump', x: 240, y: 104, w: 80, h: 76 },
            { button: 'pause', x: 140, y: 0, w: 40, h: 22 },
        ];
    }

    public blur(): void {
        if (this.screen === 'play' && this._session?.phase === 'play' && this._clearT < 0) this._paused = true;
        this._input.releaseAll();
    }

    // ----------------------------------------------------------------------------- update

    public update(dt: number): void {
        const input = this._input;

        input.poll(dt);
        this.time += dt;
        // One badge at a time: the next waits for its turn.
        if (this._toasts.length) this._toasts[0].t += dt;
        if (this._toasts.length && this._toasts[0].t >= 3) this._toasts.shift();

        if (this._wipe) {
            this._wipe.t += dt;
            if (this._wipe.t >= 0.3 && this._wipe.mid) {
                const mid = this._wipe.mid;

                this._wipe.mid = null;
                mid();
                // Whatever was pressed to get here belongs to the screen before.
                input.flush();
            }
            if (this._wipe.t >= 0.6) this._wipe = null;
            if (this._wipe && this._wipe.t < 0.3) return;
        }

        switch (this.screen) {
            case 'title':
                this._updateTitle(dt);
                break;
            case 'levels':
                this._updateLevels();
                break;
            case 'achievements':
                this._updateAchievements();
                break;
            case 'settings':
                this._updateSettings();
                break;
            case 'play':
                this._updatePlay(dt);
                break;
            case 'end':
                this._endT += dt;
                if (this._endT > 2 && (input.take('confirm') || input.take('jump') || input.take('back'))) this._toTitle();
                break;
        }
    }

    private _menuNav(count: number, cursor: number, horizontal = false): number {
        const input = this._input;
        const prev = horizontal ? 'left' : 'up';
        const next = horizontal ? 'right' : 'down';
        let c = cursor;

        if (input.take(prev)) c = (c + count - 1) % count;
        if (input.take(next)) c = (c + 1) % count;
        if (c !== cursor) this._audio.fx('move');

        return c;
    }

    private _titleItems(): { label: string; act: () => void }[] {
        const next = this.save.levels.findIndex((l) => !l.done);
        const started = this.save.totalDeaths > 0 || this.save.levels.some((l) => l.done);

        return [
            { label: started ? 'CONTINUE' : 'PLAY', act: (): void => this._startLevel(next < 0 ? 0 : next) },
            { label: 'LEVELS', act: (): void => this._to('levels') },
            { label: 'ACHIEVEMENTS', act: (): void => this._to('achievements') },
            { label: 'SETTINGS', act: (): void => this._to('settings') },
        ];
    }

    private _updateTitle(dt: number): void {
        const items = this._titleItems();

        this._menu = this._menuNav(items.length, this._menu);
        if (this._input.take('confirm')) {
            this._audio.fx('select');
            items[this._menu].act();
        }
        this._input.take('jump');

        const t = this._title;

        t.world.step({ h: 0, jump: false, jumpPressed: false });
        t.world.events.length = 0;
        t.scene.update(dt, t.world);
    }

    private _updateLevels(): void {
        const input = this._input;
        let c = this._levelCursor;

        if (input.take('left')) c = Math.max(0, c - 1);
        if (input.take('right')) c = Math.min(LEVELS.length - 1, c + 1);
        if (input.take('up')) c = Math.max(0, c - 5);
        if (input.take('down')) c = Math.min(LEVELS.length - 1, c + 5);
        if (c !== this._levelCursor) this._audio.fx('move');
        this._levelCursor = c;
        if (input.take('confirm') || input.take('jump')) {
            if (c <= this.save.unlocked) {
                this._audio.fx('select');
                this._startLevel(c);
            } else this._audio.fx('bump');
        }
        if (input.take('back')) {
            this._audio.fx('back');
            this._toTitle();
        }
    }

    private _updateAchievements(): void {
        const input = this._input;
        let c = this._achCursor;

        if (input.take('left')) c = Math.max(0, c - 1);
        if (input.take('right')) c = Math.min(ACHIEVEMENTS.length - 1, c + 1);
        if (input.take('up')) c = Math.max(0, c - 6);
        if (input.take('down')) c = Math.min(ACHIEVEMENTS.length - 1, c + 6);
        if (c !== this._achCursor) this._audio.fx('move');
        this._achCursor = c;
        if (input.take('back') || input.take('confirm')) {
            this._audio.fx('back');
            this._toTitle();
        }
    }

    private _settingsItems(): { label: string; act: () => void }[] {
        const s = this.save.settings;
        const onOff = (b: boolean): string => (b ? 'ON' : 'OFF');

        return [
            {
                label: `SOUND   ${onOff(s.sfx)}`,
                act: (): void => {
                    s.sfx = !s.sfx;
                    this._audio.setSfx(s.sfx);
                    storeSave(this.save);
                },
            },
            {
                label: `MUSIC   ${onOff(s.music)}`,
                act: (): void => {
                    s.music = !s.music;
                    this._audio.setMusic(s.music);
                    storeSave(this.save);
                },
            },
            {
                label: `TIMER   ${onOff(s.timer)}`,
                act: (): void => {
                    s.timer = !s.timer;
                    storeSave(this.save);
                },
            },
            { label: 'FULLSCREEN', act: (): void => this._fullscreen() },
            {
                label: this._resetArmed ? 'SURE? PRESS AGAIN' : 'RESET PROGRESS',
                act: (): void => {
                    if (!this._resetArmed) {
                        this._resetArmed = true;

                        return;
                    }

                    const settings = this.save.settings;

                    this.save = emptySave(LEVELS.length);
                    this.save.settings = settings;
                    storeSave(this.save);
                    this._resetArmed = false;
                    this._levelCursor = 0;
                },
            },
            { label: 'BACK', act: (): void => this._toTitle() },
        ];
    }

    private _updateSettings(): void {
        const items = this._settingsItems();
        const before = this._setCursor;

        this._setCursor = this._menuNav(items.length, this._setCursor);
        if (before !== this._setCursor) this._resetArmed = false;
        if (this._input.take('confirm') || this._input.take('jump')) {
            this._audio.fx('select');
            items[this._setCursor].act();
        }
        if (this._input.take('back')) {
            this._audio.fx('back');
            this._toTitle();
        }
    }

    private _pauseItems(): { label: string; act: () => void }[] {
        const index = this._session?.index ?? 0;

        return [
            { label: 'RESUME', act: (): void => void (this._paused = false) },
            { label: 'RESTART LEVEL', act: (): void => this._startLevel(index) },
            { label: 'LEVELS', act: (): void => this._to('levels') },
            { label: 'MENU', act: (): void => this._toTitle() },
        ];
    }

    private _updatePlay(dt: number): void {
        const input = this._input;
        const session = this._session;

        if (!session) return;
        this._intro += dt;

        if (this._paused) {
            const items = this._pauseItems();

            this._pauseCursor = this._menuNav(items.length, this._pauseCursor);
            if (input.take('confirm')) {
                this._audio.fx('select');
                items[this._pauseCursor].act();
            }
            if (input.take('pause')) {
                this._paused = false;
                input.flush();
            }

            return;
        }
        if (input.take('pause') && this._clearT < 0) {
            this._paused = true;
            this._pauseCursor = 0;
            this._audio.fx('back');
            input.flush();

            return;
        }

        session.update(dt, input);
        if (this._fakeT >= 0) this._fakeT += dt;

        if (this._clearT >= 0) {
            this._clearT += dt;

            const replay = this._replayLength(session);
            const cardAt = 1.25 + replay;

            if (this._clearT - dt < 1.25 && this._clearT >= 1.25) input.flush();

            if (this._clearT > 1.25 && this._clearT < cardAt && (input.take('jump') || input.take('confirm'))) this._clearT = cardAt;
            if (this._clearT >= cardAt + 0.3) {
                if (input.take('jump') || input.take('confirm')) this._next(session.index);
                else if (input.take('restart')) this._startLevel(session.index);
                else if (input.take('back')) this._to('levels');
            }
            if (this._clearT > 0.5 && this._clearT < 0.55) this._audio.fx('win');
        }
    }

    private _next(index: number): void {
        if (index + 1 >= LEVELS.length) {
            this._go((): void => {
                this.screen = 'end';
                this._endT = 0;
                this._session = null;
                this._audio.play(2);
            });

            return;
        }
        this._startLevel(index + 1);
    }

    private _replayLength(session: Session): number {
        if (session.ghosts.length < 2) return 0;

        const longest = Math.max(...session.ghosts.map((g: Ghost): number => g.frames.length / 4));

        return Math.min(6, longest / 60 / Math.max(1, longest / 60 / 5)) + 0.4;
    }

    // ----------------------------------------------------------------------------- drawing

    public draw(): void {
        const s = this.surface;

        this._items = [];
        switch (this.screen) {
            case 'title':
                this._drawTitle(s);
                break;
            case 'levels':
                this._drawLevels(s);
                break;
            case 'achievements':
                this._drawAchievements(s);
                break;
            case 'settings':
                this._drawSettings(s);
                break;
            case 'play':
                this._drawPlay(s);
                break;
            case 'end':
                this._drawEnd(s);
                break;
        }
        this._drawToasts(s);
        if (this.touch && this.portrait && this.screen !== 'play') {
            drawText(s, 'TURN YOUR PHONE FOR A BIGGER VIEW', VIEW_W / 2, VIEW_H - 18, INK.gold, { align: 'center', shadow: INK.shadow });
        }
        if (this._wipe) this._drawWipe(s);
    }

    private _backdrop(s: Surface): void {
        const t = this._title;

        t.scene.draw(s, t.world, this.time);
    }

    private _drawLogo(s: Surface, cx: number, y: number): void {
        if (!this._logo) this._logo = makeLogo('SNOW WAY');

        const logo = this._logo;

        logo.blit(s, Math.round(cx - logo.w / 2), Math.round(y + Math.sin(this.time * 1.6) * 1.2));
    }

    private _list(s: Surface, items: { label: string; act: () => void }[], cursor: number, top: number, gap = 11): void {
        items.forEach((it, i: number): void => {
            const on = i === cursor;
            const w = textWidth(it.label);
            const x = VIEW_W / 2;
            const y = top + i * gap;

            if (on) {
                drawText(s, it.label, x, y, INK.gold, { align: 'center', shadow: INK.shadow, wave: 0.7, time: this.time });
                const a = this.time * 4;

                drawText(s, '*', x - w / 2 - 8 + Math.round(Math.sin(a) * 1), y, INK.gold, { shadow: INK.shadow });
            } else drawText(s, it.label, x, y, INK.text, { align: 'center', shadow: INK.shadow, alpha: 0.75 });
            this._items.push({ label: it.label, x: x - w / 2 - 10, y: y - 3, w: w + 20, h: gap, act: it.act });
        });
    }

    private _drawTitle(s: Surface): void {
        this._backdrop(s);
        this._drawLogo(s, VIEW_W / 2, 18);
        drawText(s, 'THE MOST ANNOYING WALK IN THE SNOW', VIEW_W / 2, 50, INK.textDim, { align: 'center', shadow: INK.shadow });
        this._list(s, this._titleItems(), this._menu, 66);

        const deaths = this.save.totalDeaths;
        const done = this.save.levels.filter((l) => l.done).length;

        drawText(s, `${done}/${LEVELS.length} CLEARED   ${deaths} DEATHS`, 6, VIEW_H - 9, INK.textDim, { shadow: INK.shadow, alpha: 0.8 });
        drawText(s, this.touch ? 'TAP TO CHOOSE' : '{ } MOVE   SPACE JUMP   R RESTART   ESC PAUSE', VIEW_W - 6, VIEW_H - 9, INK.textDim, {
            align: 'right',
            shadow: INK.shadow,
            alpha: 0.8,
        });
    }

    private _panel(s: Surface, x: number, y: number, w: number, h: number, a = 0.82): void {
        s.rect(x + 1, y, w - 2, h, INK.panel, a);
        s.rect(x, y + 1, 1, h - 2, INK.panel, a);
        s.rect(x + w - 1, y + 1, 1, h - 2, INK.panel, a);
        s.rect(x + 1, y, w - 2, 1, 0x2a2152, a);
    }

    private _drawLevels(s: Surface): void {
        this._backdrop(s);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.45);
        drawText(s, 'LEVELS', VIEW_W / 2, 8, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });

        const left = 64;

        for (let w = 0; w < 3; w++) {
            const rowY = 30 + w * 36;

            drawText(s, `${w + 1} ${WORLD_NAMES[w]}`, left, rowY, w === Math.floor(this._levelCursor / 5) ? INK.gold : INK.textDim, { shadow: INK.shadow });
            for (let i = 0; i < 5; i++) {
                const index = w * 5 + i;
                const x = left + i * 40;
                const y = rowY + 9;
                const rec = this.save.levels[index];
                const open = index <= this.save.unlocked;
                const on = index === this._levelCursor;
                const lift = on ? Math.round(Math.abs(Math.sin(this.time * 5)) * 1) : 0;

                this._panel(s, x, y - lift, 34, 22, open ? 0.92 : 0.5);
                if (on) {
                    s.rect(x, y - lift - 1, 34, 1, INK.gold);
                    s.rect(x, y - lift + 22, 34, 1, INK.gold);
                    s.rect(x - 1, y - lift, 1, 22, INK.gold);
                    s.rect(x + 34, y - lift, 1, 22, INK.gold);
                }
                if (open) {
                    drawText(s, String(index + 1), x + 17, y - lift + 4, rec.done ? INK.text : INK.textDim, { align: 'center', scale: 2 });
                    medal(s, x + 7, y - lift + 16, '*', rec.flake ? INK.gold : 0x3a3166);
                    medal(s, x + 15, y - lift + 16, '@', rec.flawless ? INK.spikeLight : 0x3a3166);
                    medal(s, x + 23, y - lift + 16, '}', rec.fast ? INK.hero : 0x3a3166);
                } else {
                    drawLock(s, x + 14, y - lift + 7);
                }
                this._items.push({ label: String(index), x, y, w: 34, h: 22, act: (): void => (open ? this._startLevel(index) : this._audio.fx('bump')) });
            }
        }

        const c = this._levelCursor;
        const rec = this.save.levels[c];
        const open = c <= this.save.unlocked;

        this._panel(s, 64, 142, 192, 30, 0.9);
        drawText(s, open ? `${String(c + 1).padStart(2, '0')}  ${LEVELS[c].name}` : 'LOCKED', 70, 147, open ? INK.text : INK.textDim);
        if (open) {
            drawText(s, `BEST ${rec.bestTime === null ? '-' : formatTime(rec.bestTime)}   PAR ${formatTime(LEVELS[c].par)}   DEATHS ${rec.deaths}`, 70, 156, INK.textDim);
            drawText(s, '* SECRET  @ NO DEATHS  } UNDER PAR', 70, 164, 0x6d64a3);
        }
        drawText(s, 'ESC BACK', VIEW_W - 6, VIEW_H - 8, INK.textDim, { align: 'right', alpha: 0.7 });
    }

    private _drawAchievements(s: Surface): void {
        this._backdrop(s);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.5);

        const got = ACHIEVEMENTS.filter((a) => this.save.achievements[a.id]).length;

        drawText(s, 'ACHIEVEMENTS', VIEW_W / 2, 8, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        drawText(s, `${got}/${ACHIEVEMENTS.length}`, VIEW_W / 2, 22, INK.gold, { align: 'center', shadow: INK.shadow });

        const cols = 6;
        const size = 24;
        const gap = 8;
        const left = Math.round(VIEW_W / 2 - (cols * size + (cols - 1) * gap) / 2);

        ACHIEVEMENTS.forEach((a: Achievement, i: number): void => {
            const x = left + (i % cols) * (size + gap);
            const y = 34 + Math.floor(i / cols) * (size + gap);
            const has = !!this.save.achievements[a.id];
            const on = i === this._achCursor;

            badge(s, x, y, size, has ? a.icon : '?', has, on, this.time);
            this._items.push({ label: a.id, x, y, w: size, h: size, act: (): void => void (this._achCursor = i) });
        });

        const a = ACHIEVEMENTS[this._achCursor];
        const has = !!this.save.achievements[a.id];

        this._panel(s, 40, 142, 240, 28, 0.9);
        drawText(s, a.title, VIEW_W / 2, 148, has ? INK.gold : INK.text, { align: 'center' });
        drawText(s, a.desc, VIEW_W / 2, 158, INK.textDim, { align: 'center' });
        drawText(s, 'ESC BACK', VIEW_W - 6, VIEW_H - 8, INK.textDim, { align: 'right', alpha: 0.7 });
    }

    private _drawSettings(s: Surface): void {
        this._backdrop(s);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.45);
        drawText(s, 'SETTINGS', VIEW_W / 2, 18, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        this._list(s, this._settingsItems(), this._setCursor, 50, 13);
        drawText(s, 'YOUR PROGRESS IS SAVED IN THIS BROWSER', VIEW_W / 2, VIEW_H - 18, INK.textDim, { align: 'center', alpha: 0.7 });
    }

    private _drawPlay(s: Surface): void {
        const session = this._session;

        if (!session) return;

        const world = session.world;

        session.scene.draw(s, world, this.time);
        if (this._clearT >= 1.25) this._drawGhosts(s, session);
        if (this.save.settings.timer || this._clearT < 0) {
            drawHud(s, {
                level: session.index + 1,
                name: LEVELS[session.index].name,
                deaths: this.save.totalDeaths,
                time: session.levelTime,
                flake: world.state.flakeGot,
                alpha: this._clearT >= 0 ? Math.max(0, 1 - this._clearT * 2) : 1,
            });
        }

        // The level's name, big, as it starts.
        if (this._intro < 1.6 && session.attempts === 1 && this._clearT < 0) {
            const k = this._intro < 0.2 ? this._intro / 0.2 : this._intro > 1.3 ? (1.6 - this._intro) / 0.3 : 1;
            const name = LEVELS[session.index].name;

            drawText(s, `LEVEL ${session.index + 1}`, VIEW_W / 2, 44, INK.gold, { align: 'center', shadow: INK.shadow, alpha: k });
            drawText(s, name, VIEW_W / 2, 52, INK.text, { align: 'center', scale: 3, shadow: INK.shadow, alpha: k });
        }

        const r = session.remark;

        if (r && r.t < 1.8 && this._clearT < 0) {
            const drop = Math.max(0, 0.12 - r.t) * 70;
            const a = r.t > 1.4 ? (1.8 - r.t) / 0.4 : 1;

            drawText(s, r.text, VIEW_W / 2, 40 - drop, INK.text, { align: 'center', scale: 2, shadow: INK.shadow, alpha: a });
        }

        if (this.touch && this._clearT < 0 && !this._paused) this._drawPad(s);
        if (this._fakeT >= 0 && this._fakeT < 2.4) this._drawFakeClear(s, session);
        if (this._paused) this._drawPause(s, session);
        if (this._clearT >= 0) this._drawClear(s, session);
    }

    private _drawGhosts(s: Surface, session: Session): void {
        const replay = this._replayLength(session);

        if (replay <= 0) return;

        const t = this._clearT - 1.25;

        if (t > replay) return;

        const longest = Math.max(...session.ghosts.map((g: Ghost): number => g.frames.length / 4));
        const speed = Math.max(1, longest / 60 / 5);
        const k = Math.floor(t * 60 * speed);
        const tries = session.ghosts.length;

        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.25);
        session.ghosts.forEach((g: Ghost, i: number): void => {
            const n = g.frames.length / 4;

            if (n === 0) return;

            const f = Math.min(k, n - 1);
            const x = g.frames[f * 4];
            const y = g.frames[f * 4 + 1];
            const facing = g.frames[f * 4 + 2] as 1 | -1;
            const gy = g.frames[f * 4 + 3];
            const last = i === tries - 1;

            if (k >= n && g.died) return;

            const px = f > 0 ? g.frames[(f - 1) * 4] : x;
            const py = f > 0 ? g.frames[(f - 1) * 4 + 1] : y;
            const moving = Math.abs(x - px) > 0.2;
            const air = Math.abs(y - py) > 0.2;

            drawHero(
                s,
                x,
                y + MAP_Y,
                { body: 'normal', legs: air ? (y < py === gy > 0 ? -1 : 5) : moving ? Math.floor(f / 4) % 4 : 4, bob: 0, ballX: 0, ballY: 0, carrying: true, tail: moving ? 2 : 0, flutter: f * 0.3 },
                facing,
                gy < 0,
                last ? {} : { alpha: 0.38, tint: 0xbfeee0 },
            );
            if (k === n && g.died) session.scene.burst(x + 3, y + 4, 0.5);
        });
        drawText(s, `EVERY TRY AT ONCE: ${tries}`, VIEW_W / 2, 40, INK.text, { align: 'center', shadow: INK.shadow });
        drawText(s, this.touch ? 'TAP TO SKIP' : 'SPACE SKIP', VIEW_W / 2, 48, INK.textDim, { align: 'center', shadow: INK.shadow, alpha: 0.7 });
    }

    private _drawClear(s: Surface, session: Session): void {
        const r = session.result;

        if (!r) return;

        const cardAt = 1.25 + this._replayLength(session);
        const t = this._clearT - cardAt;

        if (t < 0) return;

        const slide = Math.max(0, 1 - t / 0.25);
        const w = 176;
        const h = 92;
        const x = Math.round(VIEW_W / 2 - w / 2);
        const y = Math.round(VIEW_H / 2 - h / 2 + slide * slide * 120);

        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.35 * (1 - slide));
        this._panel(s, x, y, w, h, 0.95);
        drawText(s, 'DELIVERED!', VIEW_W / 2, y + 7, INK.gold, { align: 'center', scale: 2, wave: 0.8, time: this.time });
        drawText(s, `${String(r.level + 1).padStart(2, '0')}  ${LEVELS[r.level].name}`, VIEW_W / 2, y + 22, INK.textDim, { align: 'center' });

        const rows: [string, string][] = [
            ['DEATHS', String(r.deaths)],
            ['TIME', formatTime(r.attemptTime)],
            ['PAR', formatTime(LEVELS[r.level].par)],
        ];

        rows.forEach(([k, v]: [string, string], i: number): void => {
            drawText(s, k, x + 26, y + 34 + i * 9, INK.textDim);
            drawText(s, v, x + w - 26, y + 34 + i * 9, INK.text, { align: 'right' });
        });
        medal(s, x + 52, y + 66, '*', r.flake ? INK.gold : 0x3a3166);
        medal(s, x + 88, y + 66, '@', r.flawless ? INK.spikeLight : 0x3a3166);
        medal(s, x + 124, y + 66, '}', r.fast ? INK.hero : 0x3a3166);

        const last = r.level + 1 >= LEVELS.length;

        drawText(s, `${this.touch ? 'TAP' : 'SPACE'} ${last ? 'FINISH' : 'NEXT'}   R RETRY   ESC LEVELS`, VIEW_W / 2, y + h - 10, INK.text, {
            align: 'center',
            alpha: 0.6 + 0.4 * Math.abs(Math.sin(this.time * 3)),
        });
        this._items.push({ label: 'next', x, y, w, h, act: (): void => this._next(r.level) });
    }

    /** The same card as a real clear, for a moment. Then it falls off the screen. */
    private _drawFakeClear(s: Surface, session: Session): void {
        const t = this._fakeT;
        const w = 176;
        const h = 92;
        const x = Math.round(VIEW_W / 2 - w / 2);
        const slideIn = Math.max(0, 1 - t / 0.25);
        const fall = t > 1.3 ? (t - 1.3) * (t - 1.3) * 260 : 0;
        const y = Math.round(VIEW_H / 2 - h / 2 + slideIn * slideIn * 120 + fall);

        this._panel(s, x, y, w, h, 0.95);
        drawText(s, 'DELIVERED!', VIEW_W / 2, y + 7, INK.gold, { align: 'center', scale: 2, wave: 0.8, time: this.time });
        drawText(s, `${String(session.index + 1).padStart(2, '0')}  ${LEVELS[session.index].name}`, VIEW_W / 2, y + 22, INK.textDim, { align: 'center' });
        drawText(s, 'DEATHS', x + 26, y + 34, INK.textDim);
        drawText(s, String(session.deaths), x + w - 26, y + 34, INK.text, { align: 'right' });
        drawText(s, 'TIME', x + 26, y + 43, INK.textDim);
        drawText(s, formatTime(session.levelTime), x + w - 26, y + 43, INK.text, { align: 'right' });
        if (t > 1.0) drawText(s, 'JUST KIDDING', VIEW_W / 2, y + 62, INK.warn, { align: 'center', scale: 2 });
    }

    private _drawPause(s: Surface, session: Session): void {
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.62);
        drawText(s, 'PAUSED', VIEW_W / 2, 36, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        drawText(s, `${session.deaths} DEATHS HERE   ${formatTime(session.levelTime)}`, VIEW_W / 2, 54, INK.textDim, { align: 'center' });
        this._list(s, this._pauseItems(), this._pauseCursor, 74);
    }

    private _drawPad(s: Surface): void {
        const a = 0.22;

        s.disc(22, 150, 13, 0xffffff, a * 0.5);
        drawText(s, '{', 22, 148, 0xffffff, { align: 'center', alpha: 0.6 });
        s.disc(62, 150, 13, 0xffffff, a * 0.5);
        drawText(s, '}', 62, 148, 0xffffff, { align: 'center', alpha: 0.6 });
        s.disc(288, 146, 17, 0xffffff, a * 0.5);
        drawText(s, '^', 288, 144, 0xffffff, { align: 'center', alpha: 0.6 });
        drawText(s, '||', VIEW_W / 2, 4, 0xffffff, { align: 'center', alpha: 0.35 });
    }

    private _drawEnd(s: Surface): void {
        const t = this._endT;
        const pal = PALETTES[2];

        // Under the aurora at last: the snowman finished, the hero next to him.
        drawBackground(s, 2, pal, this.time, 0);
        s.rect(0, 150, VIEW_W, 30, pal.rock);
        s.rect(0, 150, VIEW_W, 2, pal.snow);
        s.rect(0, 152, VIEW_W, 1, pal.snowShade);

        const sx = 240;
        const sy = 150;
        const fall = t > 4.2 ? t - 4.2 : 0;

        drawSnowman(s, sx, sy, { head: fall === 0 });
        drawHero(s, 220, sy - 8, { body: 'normal', legs: 4, bob: 0, ballX: 0, ballY: 0, carrying: false, tail: 0, flutter: 0 }, 1, false);
        if (fall > 0) {
            // The head rolls off. Of course it does.
            const hx = sx + 2 + fall * 34;
            const hy = Math.min(sy - 4, sy - 17 + fall * fall * 60);

            s.disc(hx, hy, 3.2, INK.ball);
            s.px(Math.round(hx) + 1, Math.round(hy) - 1, INK.coal);
            if (t > 5.2) drawText(s, '...CLOSE ENOUGH.', sx - 10, sy - 34, INK.text, { align: 'center', shadow: INK.shadow });
        }

        const lines = [
            ['YOU DELIVERED THE SNOWBALL.', INK.gold],
            ['', 0],
            [`DEATHS      ${this.save.totalDeaths}`, INK.text],
            [`TIME        ${formatTime(this.save.totalTime)}`, INK.text],
            [`SNOWFLAKES  ${this.save.levels.filter((l) => l.flake).length}/${LEVELS.length}`, INK.text],
            [`RANK        ${rank(this.save.totalDeaths)}`, INK.hero],
            ['', 0],
            ['THANKS FOR PLAYING', INK.textDim],
        ] as const;

        lines.forEach(([text, colour], i: number): void => {
            const k = Math.min(1, Math.max(0, (t - i * 0.25) * 3));

            if (text) drawText(s, text, 40, 30 + i * 10, colour, { shadow: INK.shadow, alpha: k });
        });
        if (t > 2) drawText(s, 'SPACE MENU', 40, VIEW_H - 14, INK.textDim, { alpha: 0.5 + 0.5 * Math.abs(Math.sin(this.time * 3)) });
        this._items.push({ label: 'end', x: 0, y: 0, w: VIEW_W, h: VIEW_H, act: (): void => (this._endT > 2 ? this._toTitle() : undefined) });
    }

    private _drawToasts(s: Surface): void {
        this._toasts.slice(0, 1).forEach((toast): void => {
            const t = toast.t;
            const k = t < 0.25 ? t / 0.25 : t > 2.6 ? Math.max(0, (3 - t) / 0.4) : 1;
            const w = Math.max(textWidth(toast.a.title), textWidth('ACHIEVEMENT')) + 34;
            const x = Math.round(VIEW_W / 2 - w / 2);
            const y = Math.round(-28 + k * 32);

            this._panel(s, x, y, w, 24, 0.95);
            badge(s, x + 4, y + 3, 18, toast.a.icon, true, false, this.time);
            drawText(s, 'ACHIEVEMENT', x + 27, y + 5, INK.textDim);
            drawText(s, toast.a.title, x + 27, y + 13, INK.gold);
        });
    }

    private _drawWipe(s: Surface): void {
        const w = this._wipe;

        if (!w) return;

        const k = w.t < 0.3 ? 1 - w.t / 0.3 : (w.t - 0.3) / 0.3;
        const r = Math.max(0, k) * 200;

        for (let y = 0; y < VIEW_H; y++) {
            for (let x = 0; x < VIEW_W; x++) {
                const dx = x - w.cx;
                const dy = y - w.cy;
                const d = Math.sqrt(dx * dx + dy * dy);

                if (d > r) s.px(x, y, INK.panel);
                else if (d > r - 1.5) s.px(x, y, INK.hero, 0.6);
            }
        }
    }
}

// --------------------------------------------------------------------------------- little pieces

function rank(deaths: number): string {
    if (deaths < 30) return 'SUSPICIOUSLY GOOD';
    if (deaths < 120) return 'STUBBORN';
    if (deaths < 300) return 'SNOW VETERAN';

    return 'CERTIFIED RAGE';
}

function medal(s: Surface, cx: number, cy: number, glyph: string, colour: number): void {
    drawText(s, glyph, cx, cy - 2, colour, { align: 'center' });
}

function drawLock(s: Surface, x: number, y: number): void {
    s.rect(x - 1, y + 3, 7, 5, 0x5a5190);
    s.rect(x, y, 1, 3, 0x5a5190);
    s.rect(x + 4, y, 1, 3, 0x5a5190);
    s.rect(x + 1, y - 1, 3, 1, 0x5a5190);
    s.px(x + 2, y + 5, INK.panel);
}

function badge(s: Surface, x: number, y: number, size: number, icon: string, has: boolean, on: boolean, time: number): void {
    const frame = has ? INK.gold : 0x3a3166;

    s.rect(x + 1, y, size - 2, size, has ? 0x2b2050 : 0x1a1338);
    s.rect(x, y + 1, size, size - 2, has ? 0x2b2050 : 0x1a1338);
    s.rect(x + 1, y, size - 2, 1, frame);
    s.rect(x + 1, y + size - 1, size - 2, 1, frame);
    s.rect(x, y + 1, 1, size - 2, frame);
    s.rect(x + size - 1, y + 1, 1, size - 2, frame);
    if (has) s.rect(x + 2, y + 2, size - 4, 1, 0xfff3c2, 0.5);
    drawText(s, icon, x + size / 2, y + size / 2 - (size > 20 ? 5 : 2), has ? INK.goldLight : 0x5a5190, { align: 'center', scale: size > 20 ? 2 : 1 });
    if (on) {
        const k = Math.abs(Math.sin(time * 4));

        s.rect(x - 2, y - 2, size + 4, 1, INK.hero, 0.6 + 0.4 * k);
        s.rect(x - 2, y + size + 1, size + 4, 1, INK.hero, 0.6 + 0.4 * k);
        s.rect(x - 2, y - 1, 1, size + 2, INK.hero, 0.6 + 0.4 * k);
        s.rect(x + size + 1, y - 1, 1, size + 2, INK.hero, 0.6 + 0.4 * k);
    }
}

/** The title, in chunky letters with snow lying on every top edge. */
function makeLogo(text: string): Sprite {
    const scale = 4;
    const w = textWidth(text, scale) + 4;
    const h = 5 * scale + 6;
    const sp = new Sprite(w, h);
    const body = new Sprite(w, h);
    const writer = {
        rect(x: number, y: number, rw: number, rh: number, rgb: number): void {
            for (let yy = 0; yy < rh; yy++) for (let xx = 0; xx < rw; xx++) body.px(x + xx, y + yy, rgb);
        },
        px(x: number, y: number, rgb: number): void {
            body.px(x, y, rgb);
        },
    } as unknown as Surface;

    drawText(writer, text, 2, 3, INK.hero, { scale });

    const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && body.data[y * w + x] >= 0;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!at(x, y)) {
                // A dark rim all round, for the letters to sit on any background.
                if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) sp.px(x, y, INK.shadow);
                continue;
            }

            const top = !at(x, y - 1) || !at(x, y - 2);
            const bottomEdge = !at(x, y + 1);
            let c: number = INK.hero;

            if (bottomEdge || !at(x, y + 2)) c = INK.heroShade;
            if (!at(x - 1, y)) c = INK.heroLight;
            if (top) c = INK.ball;
            sp.px(x, y, c);
        }
    }

    // Drips of snow here and there below the caps.
    for (let x = 0; x < w; x++) {
        for (let y = 1; y < h - 3; y++) {
            if (at(x, y) && !at(x, y - 1) && (x * 7 + y * 3) % 5 === 0) sp.px(x, y + 2, INK.ballShade);
        }
    }

    return sp;
}

