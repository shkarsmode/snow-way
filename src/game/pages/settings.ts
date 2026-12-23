import { VIEW_H, VIEW_W } from '../../sim/consts';
import { LEVELS } from '../../sim/levels';
import { Backdrop } from '../../render/backdrop';
import { drawText } from '../../render/font';
import { INK } from '../../render/palette';
import type { Surface } from '../../render/surface';
import { emptySave } from '../save';
import { drawList, type Entry, type Item } from '../ui';
import { pick, walk, type Page, type Shell } from './page';

export class SettingsPage implements Page {
    private _cursor = 0;
    /** The reset asks twice. */
    private _armed = false;
    private readonly _view = new Backdrop();

    constructor(private readonly _shell: Shell) {
        this._view.show(Math.floor(_shell.save.unlocked / 5), true);
    }

    private _entries(): Entry[] {
        const { save, audio } = this._shell;
        const s = save.settings;
        const onOff = (b: boolean): string => (b ? 'ON' : 'OFF');
        const entries: Entry[] = [
            {
                label: `SOUND   ${onOff(s.sfx)}`,
                act: (): void => {
                    s.sfx = !s.sfx;
                    audio.setSfx(s.sfx);
                    this._shell.keep();
                },
            },
            {
                label: `MUSIC   ${onOff(s.music)}`,
                act: (): void => {
                    s.music = !s.music;
                    audio.setMusic(s.music);
                    this._shell.keep();
                },
            },
            {
                label: `TIMER   ${onOff(s.timer)}`,
                act: (): void => {
                    s.timer = !s.timer;
                    this._shell.keep();
                },
            },
            { label: 'FULLSCREEN', act: (): void => this._shell.fullscreen() },
        ];

        if (save.finished) {
            entries.push({
                label: `THE HAT   ${onOff(s.hat)}`,
                act: (): void => {
                    s.hat = !s.hat;
                    this._shell.keep();
                },
            });
        }
        entries.push(
            {
                label: this._armed ? 'SURE? PRESS AGAIN' : 'RESET PROGRESS',
                act: (): void => {
                    if (!this._armed) {
                        this._armed = true;

                        return;
                    }

                    const fresh = emptySave(LEVELS.length);

                    fresh.settings = s;
                    this._shell.save = fresh;
                    this._shell.keep();
                    this._armed = false;
                },
            },
            { label: 'BACK', act: (): void => this._shell.open('title') },
        );

        return entries;
    }

    private _to(cursor: number): void {
        if (cursor !== this._cursor) this._armed = false;
        this._cursor = cursor;
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;
        const entries = this._entries();

        this._view.update(dt);
        this._to(walk(this._shell, entries.length, Math.min(this._cursor, entries.length - 1)));
        if (input.take('confirm')) {
            audio.fx('select');
            entries[this._cursor].act();
        }
        if (input.take('back')) {
            audio.fx('back');
            this._shell.open('title');
        }
    }

    public draw(s: Surface): Item[] {
        const { time } = this._shell;

        this._view.draw(s, time);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.5);
        drawText(s, 'SETTINGS', VIEW_W / 2, 18, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        drawText(s, 'YOUR PROGRESS IS SAVED IN THIS BROWSER', VIEW_W / 2, VIEW_H - 18, INK.textDim, { align: 'center', shadow: INK.shadow });

        return drawList(s, this._entries(), this._cursor, 48, 14, time, (i: number): void => this._to(pick(this._shell, this._cursor, i)));
    }
}
