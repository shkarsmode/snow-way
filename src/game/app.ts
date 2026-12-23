import type { Audio } from '../core/audio';
import type { Input } from '../core/input';
import { VIEW_H, VIEW_W } from '../sim/consts';
import { LEVELS } from '../sim/levels';
import { drawText, textWidth } from '../render/font';
import { INK } from '../render/palette';
import { Surface } from '../render/surface';
import { newlyEarned, type Achievement } from './achievements';
import { BadgesPage } from './pages/badges';
import { LevelsPage } from './pages/levels';
import type { Pad, Page, PageName, Shell } from './pages/page';
import { PlayPage } from './pages/play';
import { SettingsPage } from './pages/settings';
import { StoryPage } from './pages/story';
import { TitlePage } from './pages/title';
import { loadSave, storeSave, type SaveData } from './save';
import { drawBadge, panel, type Item } from './ui';

/** Which tune belongs to which world; the title has its own. */
const TUNES = [0, 1, 2, 4, 5, 6, 7] as const;
const TITLE_TUNE = 3;
/** The level after which the story takes a turn. */
const HALFWAY = 14;
/** Seconds the circle takes to close, and again to open. */
const WIPE = 0.3;
const TOAST = 3;

/** The game around the pages: which one is open, how one gives way to the next, the badges. */
export class App implements Shell {
    public readonly surface = new Surface(VIEW_W, VIEW_H);
    public save: SaveData;
    public touch = false;
    public portrait = false;
    public time = 0;

    private _page: Page;
    private _items: Item[] = [];
    private _level: number;
    private _toasts: { a: Achievement; t: number }[] = [];
    private _wipe: { t: number; cx: number; cy: number; mid: (() => void) | null } | null = null;
    private _pointer = { x: -1, y: -1 };
    /** Seconds since the mouse last moved. */
    private _still = 0;

    constructor(
        public readonly input: Input,
        public readonly audio: Audio,
        private readonly _fullscreen: () => void,
        private readonly _exit?: () => void,
    ) {
        this.save = loadSave(LEVELS.length);
        audio.setSfx(this.save.settings.sfx);
        audio.setMusic(this.save.settings.music);
        audio.play(TITLE_TUNE);
        this._level = this.save.unlocked;
        this._page = new TitlePage(this);
    }

    public get page(): Page {
        return this._page;
    }

    // ----------------------------------------------------------------------------- the shell

    private _go(next: () => void): void {
        if (this._wipe) return;

        // The circle closes in on the hero, and opens round him where he is next.
        this.audio.pressure = 0;
        this._wipe = { t: 0, mid: next, ...this._focus() };
    }

    /** Where the eyes are: on the hero in a level, in the middle anywhere else. */
    private _focus(): { cx: number; cy: number } {
        const [x, y] = this._page instanceof PlayPage ? this._page.session.heroCentre() : [VIEW_W / 2, VIEW_H / 2];

        return { cx: Math.max(0, Math.min(VIEW_W, x)), cy: Math.max(0, Math.min(VIEW_H, y)) };
    }

    public open(name: PageName): void {
        this._go((): void => {
            switch (name) {
                case 'levels':
                    this._page = new LevelsPage(this, this._level);
                    break;
                case 'badges':
                    this._page = new BadgesPage(this);
                    break;
                case 'settings':
                    this._page = new SettingsPage(this);
                    break;
                default:
                    this._page = new TitlePage(this);
                    break;
            }
            this.audio.play(TITLE_TUNE);
        });
    }

    public start(level: number): void {
        this._go((): void => {
            this._level = level;
            this._page = new PlayPage(this, level);
            this.audio.play(TUNES[LEVELS[level].world] ?? 0);
        });
    }

    public story(kind: 'interlude' | 'finale'): void {
        this._go((): void => {
            this._level = kind === 'interlude' ? HALFWAY + 1 : LEVELS.length - 1;
            if (kind === 'interlude') this.save.interlude = true;
            this.keep();
            this._page = new StoryPage(this, kind);
            this.audio.play(kind === 'interlude' ? 2 : TITLE_TUNE);
        });
    }

    public keep(): void {
        for (const a of newlyEarned(this.save)) {
            this.save.achievements[a.id] = Date.now();
            this._toasts.push({ a, t: 0 });
        }
        storeSave(this.save);
    }

    /** On with the game: the first level that is not cleared yet, or the scene before it. */
    public resume(): void {
        const next = this.save.levels.findIndex((l): boolean => !l.done);

        // Whoever stopped at the old ending has not seen what happened after it.
        if (next === HALFWAY + 1 && !this.save.interlude) this.story('interlude');
        else this.start(Math.max(0, next));
    }

    /** Past the title: the first thing on the screen is the circle opening on the hero. */
    public skipTitle(): void {
        if (this.save.finished) return;
        this.resume();
        if (this._wipe) this._wipe.t = WIPE;
    }

    public fullscreen(): void {
        this._fullscreen();
    }

    public get canExit(): boolean {
        return this._exit !== undefined;
    }

    public exit(): void {
        this._exit?.();
    }

    // ----------------------------------------------------------------------------- the pointer

    private _under(x: number, y: number): Item | undefined {
        return this._items.find((it: Item): boolean => x >= it.x && x < it.x + it.w && y >= it.y && y < it.y + it.h);
    }

    public pointerMove(x: number, y: number): void {
        if (x === this._pointer.x && y === this._pointer.y) return;
        this._pointer = { x, y };
        this._still = 0;
        if (!this._wipe) this._under(x, y)?.hover?.();
    }

    /** A hand over what can be clicked, and nothing over a level that is being played. */
    public get cursor(): 'pointer' | 'default' | 'none' {
        if (this._under(this._pointer.x, this._pointer.y)) return 'pointer';

        return this._page instanceof PlayPage && this._still > 1.2 ? 'none' : 'default';
    }

    /** A click or a tap: acts at once, on the press. */
    public pointerDown(x: number, y: number): void {
        this.audio.unlock();
        this._pointer = { x, y };
        if (this._wipe) return;

        const item = this._under(x, y);

        if (!item) return;
        this.audio.fx('select');
        item.act();
    }

    public wheel(way: 1 | -1): void {
        if (!this._wipe) this._page.wheel?.(way);
    }

    /** Where the touch pad's buttons are, in picture pixels. */
    public touchPad(): Pad[] {
        return this._page.pads?.() ?? [];
    }

    public blur(): void {
        this._page.blur?.();
        this.input.releaseAll();
    }

    // ----------------------------------------------------------------------------- per frame

    public update(dt: number): void {
        const { input } = this;

        input.poll(dt);
        this.time += dt;
        this._still += dt;
        this._toast(dt);

        if (this._wipe) {
            this._wipe.t += dt;
            if (this._wipe.t < WIPE) return;
            if (this._wipe.mid) {
                const { mid } = this._wipe;

                this._wipe.mid = null;
                mid();
                Object.assign(this._wipe, this._focus());
                // Whatever was pressed to get here belongs to the page before.
                input.flush();
            }
            if (this._wipe.t >= WIPE * 2) this._wipe = null;
        }
        this._page.update(dt);
    }

    /** One badge at a time: the next waits for its turn. */
    private _toast(dt: number): void {
        const [first] = this._toasts;

        if (!first) return;
        if (first.t === 0) this.audio.fx('achievement');
        first.t += dt;
        if (first.t >= TOAST) this._toasts.shift();
    }

    public draw(): void {
        const s = this.surface;

        this._items = this._page.draw(s);
        this._drawToast(s);
        if (this.touch && this.portrait && !(this._page instanceof PlayPage)) {
            drawText(s, 'TURN YOUR PHONE FOR A BIGGER VIEW', VIEW_W / 2, VIEW_H - 18, INK.gold, { align: 'center', shadow: INK.shadow });
        }
        this._drawWipe(s);
    }

    private _drawToast(s: Surface): void {
        const [first] = this._toasts;

        if (!first) return;

        const { a, t } = first;
        const k = t < 0.25 ? t / 0.25 : t > TOAST - 0.4 ? Math.max(0, (TOAST - t) / 0.4) : 1;
        const w = Math.max(textWidth(a.title), textWidth('ACHIEVEMENT')) + 38;
        const x = Math.round(VIEW_W / 2 - w / 2);
        const y = Math.round(-28 + k * 32);

        panel(s, x, y, w, 26, 0.95);
        drawBadge(s, x + 4, y + 3, 20, a.icon, true, false, this.time);
        drawText(s, 'ACHIEVEMENT', x + 30, y + 6, INK.textDim);
        drawText(s, a.title, x + 30, y + 15, INK.gold);
    }

    private _drawWipe(s: Surface): void {
        const w = this._wipe;

        if (!w) return;

        const k = w.t < WIPE ? 1 - w.t / WIPE : w.t / WIPE - 1;
        const { cx, cy } = w;
        const r = Math.max(0, k) * 330;

        for (let y = 0; y < VIEW_H; y++) {
            for (let x = 0; x < VIEW_W; x++) {
                const d = Math.hypot(x - cx, y - cy);

                if (d > r) s.px(x, y, INK.panel);
                else if (d > r - 1.5) s.px(x, y, INK.hero, 0.6);
            }
        }
    }
}
