import { Audio } from './core/audio';
import { Input, type Button } from './core/input';
import { App } from './game/app';
import { VIEW_H, VIEW_W } from './sim/consts';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
const frame = document.createElement('canvas');

frame.width = VIEW_W;
frame.height = VIEW_H;

const frameCtx = frame.getContext('2d') as CanvasRenderingContext2D;
const image = frameCtx.createImageData(VIEW_W, VIEW_H);
const pixels = new Uint32Array(image.data.buffer);

const input = new Input();
const audio = new Audio();

function toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.().catch((): void => {});
}

const app = new App(input, audio, toggleFullscreen);

app.touch = matchMedia('(pointer: coarse)').matches;
if (import.meta.env.DEV) (window as unknown as { snow: App }).snow = app;

/** The picture's place on the page: whole-pixel scale when it fills enough of the window. */
const view = { x: 0, y: 0, scale: 1 };

function layout(): void {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const fit = Math.min((w * dpr) / VIEW_W, (h * dpr) / VIEW_H);
    const whole = Math.floor(fit);
    const scale = whole >= 2 && whole / fit > 0.86 ? whole : fit;

    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    view.scale = scale;
    app.portrait = h > w;
    view.x = Math.round((canvas.width - VIEW_W * scale) / 2);
    view.y = Math.round((canvas.height - VIEW_H * scale) / 2);
    ctx.imageSmoothingEnabled = false;
}

window.addEventListener('resize', layout);
layout();

function toPicture(e: PointerEvent): [number, number] {
    const dpr = window.devicePixelRatio || 1;

    return [Math.floor((e.clientX * dpr - view.x) / view.scale), Math.floor((e.clientY * dpr - view.y) / view.scale)];
}

// ----------------------------------------------------------------------------- keyboard

window.addEventListener('keydown', (e: KeyboardEvent): void => {
    audio.unlock();
    if (e.code === 'KeyF' && !e.repeat) toggleFullscreen();
    if (e.code === 'KeyM' && !e.repeat) {
        app.save.settings.music = !app.save.settings.music;
        audio.setMusic(app.save.settings.music);
        app.keep();
    }
    if (input.keyDown(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e: KeyboardEvent): void => input.keyUp(e.code));
window.addEventListener('blur', (): void => app.blur());
document.addEventListener('visibilitychange', (): void => {
    audio.suspend(document.hidden);
    if (document.hidden) app.blur();
});

// ----------------------------------------------------------------------------- mouse and touch

const fingers = new Map<number, Button>();

function padButton(x: number, y: number): Button | null {
    const hit = app.touchPad().find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);

    return hit ? hit.button : null;
}

canvas.addEventListener('pointerdown', (e: PointerEvent): void => {
    e.preventDefault();
    canvas.focus();
    audio.unlock();

    const [x, y] = toPicture(e);

    if (e.pointerType === 'touch') {
        app.touch = true;

        const b = padButton(x, y);

        if (b) {
            fingers.set(e.pointerId, b);
            input.touchDown(e.pointerId, b);

            return;
        }
    }
    app.pointerDown(x, y);
});

canvas.addEventListener('pointermove', (e: PointerEvent): void => {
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
});

const lift = (e: PointerEvent): void => {
    if (fingers.has(e.pointerId)) {
        fingers.delete(e.pointerId);
        input.touchUp(e.pointerId);
    }
};

canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('contextmenu', (e: Event): void => e.preventDefault());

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
    { passive: false },
);

// ----------------------------------------------------------------------------- the loop

let last = performance.now();

function tick(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));

    last = now;
    app.update(dt);
    app.draw();
    if (canvas.style.cursor !== app.cursor) canvas.style.cursor = app.cursor;
    pixels.set(app.surface.data);
    frameCtx.putImageData(image, 0, 0);
    ctx.fillStyle = '#120c2a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frame, view.x, view.y, Math.round(VIEW_W * view.scale), Math.round(VIEW_H * view.scale));
    requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
canvas.focus();
