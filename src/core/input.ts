/**
 * Every way to play, read as one set of buttons: keyboard, gamepad and the touch pad drawn on
 * phones. A press is remembered until something reads it, so a tap between two frames counts.
 */
export type Button = 'left' | 'right' | 'up' | 'down' | 'jump' | 'throw' | 'confirm' | 'back' | 'pause' | 'restart';

const KEYS: Readonly<Record<string, Button[]>> = {
    ArrowLeft: ['left'],
    KeyA: ['left'],
    ArrowRight: ['right'],
    KeyD: ['right'],
    ArrowUp: ['up', 'jump'],
    KeyW: ['up', 'jump'],
    ArrowDown: ['down'],
    KeyS: ['down'],
    Space: ['jump', 'confirm'],
    KeyZ: ['jump'],
    KeyC: ['jump'],
    KeyX: ['throw'],
    KeyK: ['throw'],
    Enter: ['confirm'],
    NumpadEnter: ['confirm'],
    Escape: ['back', 'pause'],
    Backspace: ['back'],
    KeyP: ['pause'],
    KeyR: ['restart'],
};

/** Standard gamepad layout: A jumps and confirms, X throws, B goes back, Start pauses, Select restarts. */
const PAD: Readonly<Record<number, Button[]>> = {
    0: ['jump', 'confirm'],
    1: ['back'],
    2: ['throw'],
    3: ['restart'],
    5: ['throw'],
    8: ['restart'],
    9: ['pause'],
    12: ['up'],
    13: ['down'],
    14: ['left'],
    15: ['right'],
};

export class Input {
    private readonly _down = new Set<string>();
    private readonly _pressed = new Set<Button>();
    private readonly _touch = new Map<number, Button>();
    private _padHeld = new Set<Button>();
    private _repeat = new Map<Button, number>();
    public lastDevice: 'keys' | 'pad' | 'touch' = 'keys';

    public keyDown(code: string): boolean {
        const buttons = KEYS[code];

        if (!buttons) return false;
        if (!this._down.has(code)) {
            this._down.add(code);
            for (const b of buttons) this._press(b);
        }
        this.lastDevice = 'keys';

        return true;
    }

    public keyUp(code: string): void {
        this._down.delete(code);
    }

    public touchDown(id: number, button: Button): void {
        this._touch.set(id, button);
        this._press(button);
        if (button === 'jump') this._press('confirm');
        this.lastDevice = 'touch';
    }

    public touchUp(id: number): void {
        this._touch.delete(id);
    }

    /** Reads the gamepads; call once a frame. */
    public poll(dt: number): void {
        const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
        const now = new Set<Button>();

        for (const pad of pads) {
            if (!pad || !pad.connected) continue;
            pad.buttons.forEach((b: GamepadButton, i: number): void => {
                if (b.pressed) for (const name of PAD[i] ?? []) now.add(name);
            });

            const [ax = 0, ay = 0] = pad.axes;

            if (ax < -0.45) now.add('left');
            if (ax > 0.45) now.add('right');
            if (ay < -0.6) now.add('up');
            if (ay > 0.6) now.add('down');
        }
        for (const b of now) {
            if (!this._padHeld.has(b)) {
                this._press(b);
                this.lastDevice = 'pad';
            }
        }
        this._padHeld = now;

        // Menus repeat a held direction, like any good menu.
        for (const b of ['left', 'right', 'up', 'down'] as const) {
            if (!this.held(b)) {
                this._repeat.delete(b);
                continue;
            }

            const t = (this._repeat.get(b) ?? -0.32) + dt;

            if (t >= 0.09) {
                this._repeat.set(b, 0);
                this._pressed.add(b);
            } else this._repeat.set(b, t);
        }
    }

    private _press(b: Button): void {
        this._pressed.add(b);
        this._repeat.set(b, -0.32);
    }

    public held(b: Button): boolean {
        if (this._padHeld.has(b)) return true;
        for (const t of this._touch.values()) if (t === b) return true;
        for (const code of this._down) if (KEYS[code]?.includes(b)) return true;

        return false;
    }

    /** True once per press; reading it uses it up. */
    public take(b: Button): boolean {
        const had = this._pressed.has(b);

        this._pressed.delete(b);

        return had;
    }

    public peek(b: Button): boolean {
        return this._pressed.has(b);
    }

    /** Forgets presses that nobody read: a screen that just opened does not act on the old ones. */
    public flush(): void {
        this._pressed.clear();
    }

    public releaseAll(): void {
        this._down.clear();
        this._touch.clear();
        this._padHeld.clear();
        this._pressed.clear();
    }
}
