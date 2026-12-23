import { Audio } from './core/audio';
import { Input, type Button } from './core/input';
import { App } from './game/app';
import { VIEW_H, VIEW_W } from './sim/consts';

/** The size of the picture. A host whose size is a whole multiple of it shows square pixels, edge to edge. */
export const PICTURE = { width: VIEW_W, height: VIEW_H } as const;

export interface MountOptions {
    /** There is somewhere to go back to: the menus get an EXIT, and Escape on the title does the same. */
    readonly onExit?: () => void;
    /** What F and the settings do. Without it the whole page goes full screen. */
    readonly onFullscreen?: () => void;
    /** Goes past the title, straight into the first level that is not cleared yet. */
    readonly skipTitle?: boolean;
}

export interface Mounted {
    readonly app: App;
    focus(): void;
    /** Stops the game, the sound included, and takes its canvas away. */
    dispose(): void;
}

/** Narrower than this, in CSS pixels, is a phone. */
const PHONE = 600;

function pageFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch((): void => {});
}

/** A field that is being typed in, or a button about to be pressed with the keyboard, keeps its keys. */
function belongsToPage(e: KeyboardEvent): boolean {
    const el = e.target;

    if (!(el instanceof HTMLElement)) return false;
    if (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;

    return /^(BUTTON|A)$/.test(el.tagName) && /^(Space|Enter|NumpadEnter)$/.test(e.code);
}

/**
 * Puts the game into an element of any page and fills it. While it is there the keys it knows
 * are its own: the page around it does not hear them.
 */
export function mount(host: HTMLElement, options: MountOptions = {}): Mounted {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    const frame = document.createElement('canvas');
    const input = new Input();
    const audio = new Audio();
    const fullscreen = options.onFullscreen ?? pageFullscreen;
    const app = new App(input, audio, fullscreen, options.onExit);
    const life = new AbortController();
    const { signal } = life;

    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', 'Snow Way, a pixel platformer');
    canvas.style.cssText = 'display:block;outline:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent';
    frame.width = VIEW_W;
    frame.height = VIEW_H;

    const frameCtx = frame.getContext('2d') as CanvasRenderingContext2D;
    const image = frameCtx.createImageData(VIEW_W, VIEW_H);
    const pixels = new Uint32Array(image.data.buffer);

    app.touch = matchMedia('(pointer: coarse)').matches;
    if (options.skipTitle) app.skipTitle();
    host.append(canvas);

    // ------------------------------------------------------------------------- the picture

    /**
     * Its place on the canvas: whole-pixel scale when that fills enough of the host. On a phone
     * held upright it lies on its side, as big as it gets: turning the phone is enough, with
     * the rotation lock on too.
     */
    const view = { x: 0, y: 0, scale: 1, turned: false };

    function layout(): void {
        const dpr = window.devicePixelRatio || 1;
        const w = host.clientWidth;
        const h = host.clientHeight;

        if (!w || !h) return;

        view.turned = app.touch && h > w && w < PHONE;

        const [across, down] = view.turned ? [h, w] : [w, h];
        const fit = Math.min((across * dpr) / VIEW_W, (down * dpr) / VIEW_H);
        // A host is measured in whole CSS pixels, which can be a hair less than it really is.
        const whole = Math.floor(fit + 0.01);

        view.scale = whole >= 2 && whole / fit > 0.86 ? whole : fit;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        view.x = Math.round((across * dpr - VIEW_W * view.scale) / 2);
        view.y = Math.round((down * dpr - VIEW_H * view.scale) / 2);
        app.portrait = h > w && !view.turned;
        ctx.imageSmoothingEnabled = false;
        // A new size has wiped the canvas: no black flash until the next frame.
        show();
    }

    function show(): void {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#120c2a';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (view.turned) ctx.setTransform(0, 1, -1, 0, canvas.width, 0);
        ctx.drawImage(frame, view.x, view.y, Math.round(VIEW_W * view.scale), Math.round(VIEW_H * view.scale));
    }

    function toPicture(e: PointerEvent): [number, number] {
        const box = canvas.getBoundingClientRect();
        const k = canvas.width / (box.width || 1);
        const right = (e.clientX - box.left) * k;
        const down = (e.clientY - box.top) * k;
        const [x, y] = view.turned ? [down, canvas.width - right] : [right, down];

        return [Math.floor((x - view.x) / view.scale), Math.floor((y - view.y) / view.scale)];
    }

    const sizes = new ResizeObserver(layout);

    sizes.observe(host);
    // Another zoom, or another screen: the same size, but not the same pixels.
    window.addEventListener('resize', layout, { signal });

    // ------------------------------------------------------------------------- keyboard

    window.addEventListener(
        'keydown',
        (e: KeyboardEvent): void => {
            // Ctrl+R reloads the page. It is not a restart.
            if (e.ctrlKey || e.metaKey || e.altKey || belongsToPage(e)) return;
            audio.unlock();
            if (e.code === 'KeyF' && !e.repeat) fullscreen();
            if (e.code === 'KeyM' && !e.repeat) {
                app.save.settings.music = !app.save.settings.music;
                audio.setMusic(app.save.settings.music);
                app.keep();
            }
            if (!input.keyDown(e.code) && e.code !== 'KeyF' && e.code !== 'KeyM') return;
            e.preventDefault();
            e.stopImmediatePropagation();
        },
        { capture: true, signal },
    );
    window.addEventListener('keyup', (e: KeyboardEvent): void => input.keyUp(e.code), { capture: true, signal });
    window.addEventListener('blur', (): void => app.blur(), { signal });
    document.addEventListener(
        'visibilitychange',
        (): void => {
            audio.suspend(document.hidden);
            if (document.hidden) app.blur();
        },
        { signal },
    );

    // ------------------------------------------------------------------------- mouse and touch

    const fingers = new Map<number, Button>();

    function padButton(x: number, y: number): Button | null {
        const hit = app.touchPad().find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);

        return hit ? hit.button : null;
    }

    canvas.addEventListener(
        'pointerdown',
        (e: PointerEvent): void => {
            e.preventDefault();
            canvas.focus({ preventScroll: true });
            audio.unlock();
            if (e.pointerType === 'touch' && !app.touch) {
                app.touch = true;
                layout();
            }

            const [x, y] = toPicture(e);

            if (e.pointerType === 'touch') {

                const b = padButton(x, y);

                if (b) {
                    fingers.set(e.pointerId, b);
                    input.touchDown(e.pointerId, b);

                    return;
                }
            }
            app.pointerDown(x, y);
        },
        { signal },
    );
    canvas.addEventListener(
        'pointermove',
        (e: PointerEvent): void => {
            const [x, y] = toPicture(e);

            if (e.pointerType === 'touch' && fingers.has(e.pointerId)) {
                // Sliding a thumb from one arrow to the other works like on a real pad.
                const b = padButton(x, y);

                if (b && b !== fingers.get(e.pointerId)) {
                    input.touchUp(e.pointerId);
                    fingers.set(e.pointerId, b);
                    input.touchDown(e.pointerId, b);
                }

                return;
            }
            if (e.pointerType === 'mouse') app.pointerMove(x, y);
        },
        { signal },
    );

    const lift = (e: PointerEvent): void => {
        if (!fingers.delete(e.pointerId)) return;
        input.touchUp(e.pointerId);
        // Browsers let a touch start the sound only when the finger comes up again.
        audio.unlock();
    };

    canvas.addEventListener('pointerup', lift, { signal });
    canvas.addEventListener('pointercancel', lift, { signal });
    canvas.addEventListener('contextmenu', (e: Event): void => e.preventDefault(), { signal });

    /** A trackpad sends dozens of these for one push: one turn at a time. */
    let wheeled = 0;

    canvas.addEventListener(
        'wheel',
        (e: WheelEvent): void => {
            e.preventDefault();
            if (Math.abs(e.deltaY) < 8 || e.timeStamp - wheeled < 220) return;
            wheeled = e.timeStamp;
            app.wheel(e.deltaY > 0 ? 1 : -1);
        },
        { passive: false, signal },
    );

    // ------------------------------------------------------------------------- the loop

    let last = performance.now();
    let next = 0;

    function tick(now: number): void {
        // Asked for first: an exit from inside the game stops the loop for good.
        next = requestAnimationFrame(tick);

        const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));

        last = now;
        app.update(dt);
        app.draw();
        if (canvas.style.cursor !== app.cursor) canvas.style.cursor = app.cursor;
        pixels.set(app.surface.data);
        frameCtx.putImageData(image, 0, 0);
        show();
    }

    layout();
    next = requestAnimationFrame(tick);
    canvas.focus({ preventScroll: true });

    return {
        app,
        focus: (): void => canvas.focus({ preventScroll: true }),
        dispose: (): void => {
            life.abort();
            sizes.disconnect();
            cancelAnimationFrame(next);
            input.releaseAll();
            audio.dispose();
            canvas.remove();
        },
    };
}
