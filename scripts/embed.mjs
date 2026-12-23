// Builds the game as modules another site can import, readable and with types, and the pictures
// that stand in for it while it loads: node scripts/embed.mjs <folder> [folder for the pictures]
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { view } from './lib/view.mjs';

/** The wide picture of the billboard, in its own pixels. */
const WIDE = '560x200';

const [folder, pictures = folder] = process.argv.slice(2);

if (!folder) throw new Error('Where to?');

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const dirty = git('status', '--porcelain', 'src') ? ' with changes that are not committed' : '';
const header = (what) => `/*
 * Snow Way ${version}, ${what}
 * Built from https://github.com/shkarsmode/snow-way at ${git('rev-parse', '--short', 'HEAD')}${dirty} by scripts/embed.mjs.
 * Change it there and build it again, not here.
 */`;

mkdirSync(folder, { recursive: true });
mkdirSync(pictures, { recursive: true });

async function bundle(entry, name, what, types, plugins = []) {
    await build({
        entryPoints: [entry],
        outfile: join(folder, `${name}.js`),
        bundle: true,
        format: 'esm',
        target: 'es2022',
        charset: 'utf8',
        legalComments: 'none',
        logLevel: 'warning',
        banner: { js: header(what) },
        plugins,
    });
    writeFileSync(join(folder, `${name}.d.ts`), `${header(what)}\n${readFileSync(types, 'utf8')}`);
    console.log(join(folder, `${name}.js`));
}

await bundle('src/mount.ts', 'snow-way.engine', 'the game.', 'scripts/embed/game.d.ts');
await bundle('src/billboard/index.ts', 'snow-way-billboard.engine', 'the wide picture in which it plays itself.', 'scripts/embed/billboard.d.ts', [view(WIDE)]);

const raw = mkdtempSync(join(tmpdir(), 'snow-way-'));

execFileSync(process.execPath, ['scripts/run.mjs', `--view=${WIDE}`, 'scripts/embed/pictures.ts', raw], { stdio: 'inherit' });
for (const file of readdirSync(raw)) {
    const [name, size] = file.split('.');
    const [width, height] = size.split('x').map(Number);
    const { size: bytes } = await sharp(readFileSync(join(raw, file)), { raw: { width, height, channels: 4 } })
        .webp({ lossless: true, effort: 6 })
        .toFile(join(pictures, `${name}.webp`));

    console.log(join(pictures, `${name}.webp`), `${width}x${height}, ${bytes} bytes`);
}
rmSync(raw, { recursive: true });
