// The picture's size is a constant all over the game. This esbuild plugin builds it with another one.
import { readFile } from 'node:fs/promises';

/** `WxH` in picture pixels; the smallest level grows to a screen of that size. */
export function view(size) {
    const [w, h] = size.split('x').map(Number);

    if (!(w >= 320 && h >= 176)) throw new Error(`a view of ${size}?`);

    const values = { VIEW_W: w, VIEW_H: h, SCREEN_COLS: Math.floor(w / 8), SCREEN_ROWS: Math.floor(h / 8) };

    return {
        name: 'view',
        setup(build) {
            build.onLoad({ filter: /[\\/]sim[\\/]consts\.ts$/ }, async ({ path }) => {
                let contents = await readFile(path, 'utf8');

                for (const [name, value] of Object.entries(values)) {
                    const line = new RegExp(`export const ${name} = \\d+;`);

                    if (!line.test(contents)) throw new Error(`no ${name} in ${path}`);
                    contents = contents.replace(line, `export const ${name} = ${value};`);
                }

                return { contents, loader: 'ts' };
            });
        },
    };
}
