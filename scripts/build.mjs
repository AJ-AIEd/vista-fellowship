// Builds the static site into dist/ (the Vercel output directory).
import {build} from 'esbuild';
import {mkdir, copyFile, cp, readdir, rm} from 'node:fs/promises';

await rm('assets', {recursive: true, force: true});
await mkdir('assets', {recursive: true});
// local.js is the account-free workspace. Document import (pdf.js, mammoth) is split into
// chunks that load only when a teacher imports a file.
await build({entryPoints: ['src/local.js'], bundle: true, outdir: 'assets', format: 'esm', splitting: true, minify: true, platform: 'browser', target: 'es2022', entryNames: '[name]', chunkNames: 'chunk-[hash]', legalComments: 'none'});
await copyFile('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'assets/pdf.worker.min.mjs');
await rm('dist', {recursive: true, force: true});
await mkdir('dist', {recursive: true});
for (const name of await readdir('.')) if (/\.(html|css|ico|png|svg|webmanifest|txt)$/.test(name)) await copyFile(name, 'dist/' + name);
for (const name of ['assets', 'css', 'public']) await cp(name, 'dist/' + name, {recursive: true});
console.log('Built dist/');
