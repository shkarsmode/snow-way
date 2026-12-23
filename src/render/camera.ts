import { EDGE_Y, HERO_W, VIEW_H, VIEW_W } from '../sim/consts';
import type { Compiled } from '../sim/world';

/** What the camera needs to know about whoever it follows. */
export interface Subject {
    readonly x: number;
    readonly y: number;
    readonly vx: number;
    readonly g: 1 | -1;
    readonly grounded: boolean;
    readonly facing: 1 | -1;
}

/** How far ahead of the hero the picture leans, and where on the screen he likes to be. */
const LOOK = 34;
const STAND_Y = 106;
const HANG_Y = 70;
const BAND = [44, 136] as const;

/**
 * Follows the hero through levels bigger than the screen. It keeps its distance to him, not its
 * own position: both move by whole pixels, and two roundings that disagree would make him shiver.
 * A level of one screen never moves.
 */
export class Camera {
    /** The top left corner of the picture, in level pixels. */
    public x = 0;
    public y = -EDGE_Y;

    private _offX = 0;
    private _offY = 0;
    private _look = 0;
    private _want = 0;
    private _lastX = 0;
    private _lastY = 0;

    /** Straight to the hero, without a ride: a new level, a new attempt. */
    public snap(level: Compiled, p: Subject): void {
        this._want = LOOK * p.facing;
        this._look = this._want;
        this._offX = HERO_W / 2 + this._look - VIEW_W / 2;
        this._offY = p.g === 1 ? -STAND_Y : -HANG_Y;
        this._lastX = p.x;
        this._lastY = p.y;
        this._place(level, p);
    }

    public update(dt: number, level: Compiled, p: Subject): void {
        const dx = p.x - this._lastX;
        const dy = p.y - this._lastY;

        this._lastX = p.x;
        this._lastY = p.y;
        // Through a portal: the picture stays where it was and then catches up.
        if (Math.abs(dx) > 24) this._offX -= dx;
        if (Math.abs(dy) > 24) this._offY -= dy;

        if (Math.abs(p.vx) > 30) this._want = LOOK * p.facing;
        this._look += (this._want - this._look) * (1 - Math.exp(-dt * 2.4));
        this._offX += (HERO_W / 2 + this._look - VIEW_W / 2 - this._offX) * (1 - Math.exp(-dt * 6));

        const onScreen = -this._offY;
        const astray = onScreen < BAND[0] || onScreen > BAND[1];

        if (p.grounded || astray) {
            const want = p.g === 1 ? -STAND_Y : -HANG_Y;

            this._offY += (want - this._offY) * (1 - Math.exp(-dt * (astray ? 9 : 4.5)));
        } else if (Math.abs(dy) <= 24) this._offY -= dy;
        this._place(level, p);
    }

    private _place(level: Compiled, p: Subject): void {
        const maxX = Math.max(0, level.w - VIEW_W);
        const maxY = Math.max(-EDGE_Y, level.h - VIEW_H + EDGE_Y);
        const x = p.x + Math.round(this._offX);
        const y = p.y + Math.round(this._offY);

        this.x = Math.max(0, Math.min(maxX, x));
        this.y = Math.max(-EDGE_Y, Math.min(maxY, y));
        // At the edge of the level the distance is what the edge makes it.
        if (this.x !== x) this._offX = this.x - p.x;
        if (this.y !== y) this._offY = this.y - p.y;
    }
}
