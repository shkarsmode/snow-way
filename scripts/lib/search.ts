import { HERO_H, HERO_W, PHYS, TILE } from '../../src/sim/consts';
import type { RoutePoint } from '../../src/sim/defs';
import { Cell, World, type Checkpoint, type Compiled } from '../../src/sim/world';
import { ACTS, MACRO } from './acts';

interface Node {
    readonly w: World;
    readonly held: boolean;
    readonly wp: number;
    /** Seconds spent at the current route point, for those that ask to stay. */
    readonly stay: number;
    readonly score: number;
    /** By plain ballistics he is falling to his death. */
    readonly falling: boolean;
    readonly parent: Node | null;
    readonly action: number;
}

export interface Options {
    readonly width?: number;
    /** Seconds of play after which the search gives up. */
    readonly limit?: number;
    readonly from?: Checkpoint | null;
    readonly deaths?: number;
    readonly macro?: number;
    /** Seconds of play without a new route point after which the search gives up. */
    readonly patience?: number;
    readonly log?: (line: string) => void;
    /** Told where and why a search ended without a run. */
    readonly stuck?: (line: string) => void;
}

export interface Found {
    readonly actions: number[];
    readonly seconds: number;
    /** What each lantern remembered on the way. */
    readonly checkpoints: Checkpoint[];
}

interface Way {
    readonly x: number;
    readonly y: number;
    readonly near: number;
    readonly hold: number;
    readonly toggled: boolean | undefined;
    readonly stand: boolean;
    /** A lantern stands there: the point counts when it is lit. */
    readonly lantern: number;
    /** The golden snowflake is there: the point counts when it is taken. */
    readonly flake: boolean;
    /** Where the reflection has to be at the same time. */
    readonly twin: readonly [number, number] | null;
}

function way(level: Compiled, p: RoutePoint): Way {
    // Arrays have an `at` of their own, so the plain form is told by what it is.
    const long = Array.isArray(p) ? null : (p as Exclude<RoutePoint, readonly [number, number]>);
    const [c, r] = long ? long.at : (p as readonly [number, number]);

    return {
        x: c * TILE + 4,
        y: r * TILE + 4,
        near: (long?.near ?? 1.1) * TILE,
        hold: long?.hold ?? 0,
        toggled: long?.toggled,
        stand: !!long?.stand,
        lantern: level.lanterns.findIndex((q): boolean => q.c === c && q.r === r),
        flake: level.flake?.[0] === c && level.flake[1] === r,
        twin: long?.twin ? [long.twin[0] * TILE + 4, long.twin[1] * TILE + 4] : null,
    };
}

function key(n: Node): string {
    const s = n.w.state;
    const p = s.player;
    let objs = '';
    let marked = 0;

    for (const o of s.objs) objs += `${o.fired ? 1 : 0}${o.inside ? 1 : 0}${o.x >> 2},${o.y >> 2};`;
    for (const t of s.marks) if (t >= 0) marked++;

    const q = s.twin;
    const twin = q ? `${q.x >> 1},${q.y >> 1},${Math.round(q.vy / 45)}` : '';
    const ball = s.ball ? `${s.ball.x >> 3},${s.ball.y >> 3}` : '';

    return `${n.wp}|${p.x >> 1},${p.y >> 1}|${Math.round(p.vx / 25)},${Math.round(p.vy / 45)}|${p.g}${p.grounded ? 1 : 0}${s.inverted ? 1 : 0}${s.toggled ? 1 : 0}${s.regrow > 0 ? 1 : 0}|${objs}|${marked}|${s.goal ? Math.round(s.goal.x) : 0}|${twin}|${ball}|${s.hit}|${n.stay > 0 ? Math.round(n.stay * 5) : 0}`;
}

/** Whether something in the air there would take him: a gravity beam that is not his, a portal. */
function saved(w: World, x: number, y: number, g: 1 | -1): boolean {
    const { objects, doors } = w.level;

    for (let i = 0; i < objects.length; i++) {
        const d = objects[i];

        if (d.kind === 'gravity' && d.dir !== g) {
            const [c0, r0, c1, r1] = d.zone;

            if (x < (c1 + 1) * TILE && x + HERO_W > c0 * TILE && y < (r1 + 1) * TILE && y + HERO_H > r0 * TILE) return true;
        } else if (d.kind === 'portal') {
            for (const q of doors[i] ?? []) if (x < q.x + q.w && x + HERO_W > q.x && y < q.y + q.h && y + HERO_H > q.y) return true;
        }
    }

    return false;
}

/**
 * Where a hero in the air is heading, by plain ballistics: false if he lands on something,
 * true if he falls into spikes or out of the level first. Air control can still save him, so
 * such runs are only given less room, never thrown away.
 */
function doomed(w: World): boolean {
    const p = w.state.player;

    if (p.grounded || w.level.def.flipJump) return false;

    const { cols, rows, h, cells } = w.level;
    const g = p.g;
    let x = p.x;
    let y = p.y;
    let vy = p.vy;

    for (let t = 0; t < 1.4; t += 1 / 60) {
        vy += (g * PHYS.gravityDown) / 60;
        if (vy * g > PHYS.maxFall) vy = g * PHYS.maxFall;
        x += p.vx / 60;
        y += vy / 60;
        if (y > h + 8 || y + HERO_H < -8) return true;
        if (saved(w, x, y, g)) return false;
        if (vy * g > 0 && w.solidAt(Math.round(x), Math.round(y) + g, g === 1 ? Math.round(y) : null, null, g)) return false;

        const c0 = Math.max(0, Math.floor(x / TILE));
        const c1 = Math.min(cols - 1, Math.floor((x + HERO_W - 1) / TILE));
        const r0 = Math.max(0, Math.floor(y / TILE));
        const r1 = Math.min(rows - 1, Math.floor((y + HERO_H - 1) / TILE));

        for (let r = r0; r <= r1; r++) {
            for (let c = c0; c <= c1; c++) {
                const cell = cells[r * cols + c];

                if (cell >= Cell.SpikeUp && cell <= Cell.SpikeRight) return true;
                if (cell === Cell.Spring) return false;
            }
        }
    }

    return false;
}

function trace(node: Node | null, last: number): number[] {
    const actions = [last];

    for (let n = node; n && n.action >= 0; n = n.parent) actions.push(n.action);

    return actions.reverse();
}

/**
 * Looks for a run from the start, or from a lantern, to the snowman: a beam of the most
 * promising tries, steered through the level's route points, played with the real physics.
 */
export function search(level: Compiled, options: Options = {}): Found | null {
    const { width = 260, limit = 90, from = null, deaths = 0, macro = MACRO, patience = 11, log, stuck } = options;
    const route = (level.def.route ?? []).map((p: RoutePoint): Way => way(level, p));
    const throws = !!level.def.throws;
    // A new attempt from a lantern goes on with the route from there.
    let first = 0;

    if (from) {
        const lamp = level.lanterns[from.lantern];
        const x = lamp.c * TILE + 4;
        const y = lamp.r * TILE + 4;
        let best = Infinity;

        route.forEach((q: Way, i: number): void => {
            const d = Math.hypot(q.x - x, q.y - y);

            if (d < best) {
                best = d;
                first = i;
            }
        });
        if (best > 24) throw new Error(`${level.def.name}: no route point at lantern ${from.lantern}`);
    }

    let farthest = first;
    let since = 0;
    let beam: Node[] = [{ w: World.create(level, deaths, from), held: false, wp: first, stay: 0, score: 0, falling: false, parent: null, action: -1 }];

    for (let depth = 0; depth < (limit * 120) / macro; depth++) {
        const next: Node[] = [];

        for (const node of beam) {
            for (let a = 0; a < ACTS.length; a++) {
                const act = ACTS[a];

                if (act.t && (!throws || node.w.state.regrow > 0)) continue;

                const w = node.w.clone();
                let dead = false;
                let { wp, stay } = node;

                for (let k = 0; k < macro; k++) {
                    w.step({ h: act.h, jump: act.j, jumpPressed: act.j && !node.held && k === 0, throwPressed: act.t && k === 0 });
                    w.events.length = 0;

                    // A route point counts when the hero passes it at any step, not only at the end.
                    const q = w.state.player;

                    while (wp < route.length) {
                        const r = route[wp];

                        if (r.lantern >= 0 ? !(w.state.lit & (1 << r.lantern)) : r.flake ? !w.state.flakeGot : Math.hypot(q.x + HERO_W / 2 - r.x, q.y + HERO_H / 2 - r.y) >= r.near) break;
                        if (r.toggled !== undefined && r.toggled !== w.state.toggled) break;
                        if (r.stand && !q.grounded) break;
                        if (r.twin && w.state.twin && Math.hypot(w.state.twin.x + HERO_W / 2 - r.twin[0], w.state.twin.y + HERO_H / 2 - r.twin[1]) >= r.near) break;
                        if (r.hold > stay) {
                            stay += 1 / 120;
                            break;
                        }
                        wp++;
                        stay = 0;
                    }
                    if (w.state.status === 'dead') {
                        dead = true;
                        break;
                    }
                    if (w.state.status === 'won') {
                        const checkpoints: Checkpoint[] = [];

                        for (let n: Node | null = node; n; n = n.parent) {
                            const c = n.w.state.checkpoint;

                            if (c && c !== from && !checkpoints.includes(c)) checkpoints.unshift(c);
                        }

                        return { actions: trace(node, a), seconds: w.state.t, checkpoints };
                    }
                }
                if (dead) continue;

                const p = w.state.player;
                const cx = p.x + HERO_W / 2;
                const cy = p.y + HERO_H / 2;
                const g = w.state.goal;
                const target: readonly [number, number] = wp < route.length ? [route[wp].x, route[wp].y] : g ? [g.x, g.y - 6] : [cx, cy];
                // Too high is hardly a problem, he will come down by himself; too low is.
                const over = (target[1] - cy) * p.g > 0;
                const also = wp < route.length ? route[wp].twin : null;
                const apart = also && w.state.twin ? 2 * Math.hypot(w.state.twin.x + HERO_W / 2 - also[0], (w.state.twin.y + HERO_H / 2 - also[1]) * 0.2) : 0;
                const score = wp * 10000 + stay * 500 - Math.hypot(cx - target[0], (cy - target[1]) * (over ? 0.3 : 1.4)) - apart;

                next.push({ w, held: act.j, wp, stay, score, falling: doomed(w), parent: node, action: a });
            }
        }
        const time = (depth * macro) / 120;

        if (!next.length) {
            stuck?.(`everyone died at ${time.toFixed(1)} s on the way to point ${farthest}: ${JSON.stringify(level.def.route?.[farthest] ?? 'the snowman')}`);

            return null;
        }
        for (const n of next) {
            if (n.wp <= farthest) continue;
            farthest = n.wp;
            since = time;
        }
        if (time - since > patience) {
            const near = next.reduce((a: Node, b: Node): Node => (b.score > a.score ? b : a)).w.state.player;

            stuck?.(`no way to point ${farthest}: ${JSON.stringify(level.def.route?.[farthest] ?? 'the snowman')}, closest ${(near.x / TILE).toFixed(1)}, ${(near.y / TILE).toFixed(1)}`);

            return null;
        }
        if (log && depth % 10 === 0) {
            const best = next.reduce((a: Node, b: Node): Node => (b.score > a.score ? b : a));
            const s = best.w.state;
            const p = s.player;

            log(`  t=${time.toFixed(2)} n=${next.length} wp=${best.wp}/${route.length} at ${(p.x / 8).toFixed(1)},${(p.y / 8).toFixed(1)} g=${p.g} gr=${p.grounded ? 1 : 0} tog=${s.toggled ? 1 : 0}`);
        }
        next.sort((x: Node, y: Node): number => y.score - x.score);

        // Half the beam is kept for runs standing on something, and little for those that fall:
        // runs in the air can look closer and still be lost, and they must not crowd out the
        // ones that wait safely.
        const seen = new Set<string>();
        const kinds: [Node[], Node[], Node[]] = [[], [], []];

        for (const n of next) {
            const k = key(n);

            if (seen.has(k)) continue;
            seen.add(k);
            kinds[n.w.state.player.grounded ? 0 : n.falling ? 2 : 1].push(n);
        }

        const share = [0.5, 0.36, 0.14].map((q: number): number => Math.floor(q * width));

        beam = kinds.flatMap((list: Node[], i: number): Node[] => list.slice(0, share[i]));
        // Whoever left room gives it to the best of the others.
        if (beam.length < width) {
            const rest = kinds.flatMap((list: Node[], i: number): Node[] => list.slice(share[i])).sort((x: Node, y: Node): number => y.score - x.score);

            beam.push(...rest.slice(0, width - beam.length));
        }
    }

    return null;
}
