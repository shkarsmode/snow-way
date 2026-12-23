// Bundles a TypeScript entry for Node and runs it: node scripts/run.mjs scripts/shot.ts [args]
import { build } from 'esbuild';
import { mkdirSync, rmSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const entry = process.argv[2];
// A file of its own for every process: several of them may run at the same time.
const out = resolve('.verify', `${basename(entry).replace(/\.ts$/, '')}-${process.pid}.mjs`);

mkdirSync('.verify', { recursive: true });
process.on('exit', () => rmSync(out, { force: true }));
await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'warning', target: 'node20' });
process.argv.splice(2, 1);
await import(pathToFileURL(out).href);
