import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);

await rm(dist, { recursive: true, force: true });
await mkdir(dist);
await Promise.all([
  cp(new URL('public/', root), dist, { recursive: true }),
  cp(new URL('src/', root), new URL('src/', dist), { recursive: true }),
  cp(new URL('index.html', root), new URL('index.html', dist)),
]);
