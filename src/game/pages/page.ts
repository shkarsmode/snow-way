import type { Audio } from '../../core/audio';
import type { Button, Input } from '../../core/input';
import type { Surface } from '../../render/surface';
import type { SaveData } from '../save';
import type { Item } from '../ui';

export type PageName = 'title' | 'levels' | 'badges' | 'settings';

/** A spot of the touch pad drawn on phones, in picture pixels. */
export interface Pad {
    readonly button: Button;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}

/** What a page can ask of the game around it. */
export interface Shell {
    readonly input: Input;
    readonly audio: Audio;
    readonly surface: Surface;
    readonly time: number;
    readonly touch: boolean;
    save: SaveData;
    open(page: PageName): void;
    start(level: number): void;
    story(kind: 'interlude' | 'finale'): void;
    /** Looks for new badges and stores the save. */
    keep(): void;
    fullscreen(): void;
    /** On with the first level that is not cleared yet. */
    resume(): void;
    /** The game was opened from somewhere, and can be left. */
    readonly canExit: boolean;
    exit(): void;
}

/** One screen of the game. */
export interface Page {
    update(dt: number): void;
    /** Draws itself and says what on it can be clicked. */
    draw(s: Surface): Item[];
    pads?(): Pad[];
    /** The window has lost the player. */
    blur?(): void;
    wheel?(way: 1 | -1): void;
}

/** Walks a vertical menu with the keys. */
export function walk(shell: Shell, count: number, cursor: number): number {
    let c = cursor;

    if (shell.input.take('up')) c = (c + count - 1) % count;
    if (shell.input.take('down')) c = (c + 1) % count;
    if (c !== cursor) shell.audio.fx('move');

    return c;
}

/** The mouse has found another entry. */
export function pick(shell: Shell, from: number, to: number): number {
    if (from !== to) shell.audio.fx('move');

    return to;
}
