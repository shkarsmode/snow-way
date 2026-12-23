import { VIEW_H, VIEW_W } from '../../sim/consts';
import type { LevelDef } from '../../sim/defs';
import { LEVELS } from '../../sim/levels';
import { compile, NO_INPUT, World } from '../../sim/world';
import type { Sprite } from '../../render/art';
import { drawText } from '../../render/font';
import { INK } from '../../render/palette';
import { Scene } from '../../render/scene';
import type { Surface } from '../../render/surface';
import { drawList, makeLogo, panel, shade, type Entry, type Item } from '../ui';
import { pick, walk, type Page, type Shell } from './page';

/** A little stage for the title: a ledge, the hero and the snowman he is looking for. */
const HILL: LevelDef = {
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

let logo: Sprite | null = null;

export class TitlePage implements Page {
    private _cursor = 0;
    private readonly _world = World.create(compile(HILL, -1), 0);
    private readonly _scene = new Scene();

    constructor(private readonly _shell: Shell) {
        this._scene.hat = _shell.save.finished && _shell.save.settings.hat;
        this._scene.newLevel();
        this._scene.reset(this._world);
    }

    private _entries(): Entry[] {
        const { save, canExit } = this._shell;
        const started = save.totalDeaths > 0 || save.levels.some((l): boolean => l.done);
        const entries: Entry[] = [
            { label: save.finished ? 'PLAY AGAIN' : started ? 'CONTINUE' : 'PLAY', act: (): void => this._shell.resume() },
            { label: 'LEVELS', act: (): void => this._shell.open('levels') },
            { label: 'ACHIEVEMENTS', act: (): void => this._shell.open('badges') },
            { label: 'SETTINGS', act: (): void => this._shell.open('settings') },
        ];

        if (canExit) entries.push({ label: 'EXIT', act: (): void => this._shell.exit() });

        return entries;
    }

    public update(dt: number): void {
        const { input, audio } = this._shell;
        const entries = this._entries();

        this._cursor = walk(this._shell, entries.length, this._cursor);
        if (input.take('confirm')) {
            audio.fx('select');
            entries[this._cursor].act();
        } else if (input.take('back')) this._shell.exit();
        this._world.step(NO_INPUT);
        this._world.events.length = 0;
        this._scene.update(dt, this._world);
    }

    public draw(s: Surface): Item[] {
        const { save, time, touch } = this._shell;

        this._scene.draw(s, this._world, time);
        logo ??= makeLogo('SNOW WAY');
        logo.blit(s, Math.round(VIEW_W / 2 - logo.w / 2), Math.round(18 + Math.sin(time * 1.6) * 1.2));
        drawText(s, 'THE MOST ANNOYING WALK IN THE SNOW', VIEW_W / 2, 50, INK.textDim, { align: 'center', shadow: INK.shadow });

        const entries = this._entries();
        const gap = entries.length > 4 ? 10 : 11;

        panel(s, VIEW_W / 2 - 44, 62, 88, entries.length * gap + 3, 0.4);
        shade(s, 160, VIEW_H, 0.6);

        const items = drawList(s, entries, this._cursor, 66, gap, time, (i: number): void => void (this._cursor = pick(this._shell, this._cursor, i)));
        const done = save.levels.filter((l): boolean => l.done).length;

        drawText(s, `${done}/${LEVELS.length} CLEARED   ${save.totalDeaths} DEATHS`, 6, VIEW_H - 9, INK.textDim, { shadow: INK.shadow, alpha: 0.8 });
        drawText(s, touch ? 'TAP TO CHOOSE' : '{ } MOVE   SPACE JUMP   R RETRY   ESC PAUSE', VIEW_W - 6, VIEW_H - 9, INK.textDim, {
            align: 'right',
            shadow: INK.shadow,
            alpha: 0.8,
        });

        return items;
    }
}
