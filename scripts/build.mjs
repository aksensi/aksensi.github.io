import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const path of ['index.html', 'styles.css', 'editorial.css', 'refinement.css', 'content.js', 'app.js', 'outside.html', 'outside.css', 'outside.js', '404.html', '.nojekyll', 'assets']) {
  await cp(new URL(path, root), new URL(path, output), { recursive: true });
}
console.log(`Static site built: ${fileURLToPath(output)}`);
