// Bundles a TypeScript entry for Node and runs it: node scripts/run.mjs [--view=640x224] scripts/shot.ts [args]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { view } from './lib/view.mjs';

const size = process.argv[2].startsWith('--view=') ? process.argv.splice(2, 1)[0].slice(7) : null;
const entry = process.argv[2];
// A file of its own for every process: several of them may run at the same time.
const out = resolve('.verify', `${basename(entry).replace(/\.ts$/, '')}-${process.pid}.mjs`);

mkdirSync('.verify', { recursive: true });
process.on('exit', () => rmSync(out, { force: true }));
await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning', target: 'node20', plugins: size ? [view(size)] : [] });
process.argv.splice(2, 1);
await import(pathToFileURL(out).href);
