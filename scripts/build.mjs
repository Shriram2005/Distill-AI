import { cp, copyFile, mkdir } from 'node:fs/promises';

await mkdir('dist/fonts', { recursive: true });
await cp('public', 'dist', { recursive: true });
for (const weight of [400, 500, 700]) {
  await copyFile('node_modules/@fontsource/dm-sans/files/dm-sans-latin-' + weight + '-normal.woff2', 'dist/fonts/dm-' + weight + '.woff2');
}
await copyFile('node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2', 'dist/fonts/instrument-italic.woff2');
for (const family of ['dm-sans', 'instrument-serif']) {
  await copyFile('node_modules/@fontsource/' + family + '/LICENSE', 'dist/fonts/' + family + '-LICENSE.txt');
}
console.log('Built Distill into dist/');
