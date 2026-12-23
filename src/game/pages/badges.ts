import { VIEW_H, VIEW_W } from '../../sim/consts';
import { Backdrop } from '../../render/backdrop';
import { drawText } from '../../render/font';
import { INK } from '../../render/palette';
import type { Surface } from '../../render/surface';
import { ACHIEVEMENTS, type Achievement } from '../achievements';
import { drawBadge, panel, type Item } from '../ui';
import type { Page, Shell } from './page';

const COLUMNS = 9;
const SIZE = 24;
const GAP = 6;
const LEFT = Math.round((VIEW_W - COLUMNS * SIZE - (COLUMNS - 1) * GAP) / 2);
const TOP = 29;

/** The wall of badges. */
export class BadgesPage implements Page {
    private _cursor = 0;
    private readonly _view = new Backdrop();

    constructor(private readonly _shell: Shell) {
        this._view.show(Math.floor(_shell.save.unlocked / 5), true);
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;
        const last = ACHIEVEMENTS.length - 1;
        let c = this._cursor;

        this._view.update(dt);
        if (input.take('left')) c = Math.max(0, c - 1);
        if (input.take('right')) c = Math.min(last, c + 1);
        if (input.take('up') && c >= COLUMNS) c -= COLUMNS;
        if (input.take('down') && c + COLUMNS <= last) c += COLUMNS;
        if (c !== this._cursor) audio.fx('move');
        this._cursor = c;
        if (input.take('back') || input.take('confirm')) {
            audio.fx('back');
            this._shell.open('title');
        }
    }

    public draw(s: Surface): Item[] {
        const { save, time, touch } = this._shell;
        const got = ACHIEVEMENTS.filter((a: Achievement): boolean => !!save.achievements[a.id]).length;
        const items: Item[] = [];

        this._view.draw(s, time);
        s.rect(0, 0, VIEW_W, VIEW_H, INK.shadow, 0.55);
        drawText(s, 'ACHIEVEMENTS', VIEW_W / 2, 8, INK.text, { align: 'center', scale: 2, shadow: INK.shadow });
        drawText(s, `${got}/${ACHIEVEMENTS.length}`, VIEW_W - 8, 10, INK.gold, { align: 'right', shadow: INK.shadow });

        ACHIEVEMENTS.forEach((a: Achievement, i: number): void => {
            const x = LEFT + (i % COLUMNS) * (SIZE + GAP);
            const y = TOP + Math.floor(i / COLUMNS) * (SIZE + GAP);
            const choose = (): void => void (this._cursor = i);

            drawBadge(s, x, y, SIZE, a.icon, !!save.achievements[a.id], i === this._cursor, time);
            items.push({ x: x - GAP / 2, y: y - GAP / 2, w: SIZE + GAP, h: SIZE + GAP, act: choose, hover: choose });
        });

        const a = ACHIEVEMENTS[this._cursor];
        const has = !!save.achievements[a.id];

        panel(s, 40, 150, 240, 24, 0.92);
        drawText(s, a.title, VIEW_W / 2, 154, has ? INK.gold : INK.text, { align: 'center' });
        drawText(s, a.desc, VIEW_W / 2, 164, INK.textDim, { align: 'center' });
        items.push(back(s, touch, (): void => this._shell.open('title')));

        return items;
    }
}

/** The way out of a page, in its corner. */
export function back(s: Surface, touch: boolean, act: () => void): Item {
    drawText(s, touch ? '{ BACK' : '{ ESC', 8, 10, INK.textDim, { shadow: INK.shadow });

    return { x: 0, y: 0, w: 50, h: 24, act };
}
