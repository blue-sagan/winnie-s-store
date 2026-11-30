import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { removeProductOsBadge } from '../scripts/remove-productos-badge.mjs';

async function htmlFiles(directory) {
  const output = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) output.push(...await htmlFiles(path));
    else if (entry.isFile() && path.endsWith('.html')) output.push(path);
  }
  return output;
}

test('removes ProductOS badge script tags regardless of attributes or quote style', () => {
  const html = '<main>Store</main><script defer src="/productos-badge.js"></script><script src=\'/productos-badge.js?v=2\' async></script>';
  assert.equal(removeProductOsBadge(html), '<main>Store</main>');
});

test('does not inject the ProductOS badge into any published HTML page', async () => {
  const paths = ['index.html', ...await htmlFiles('public')];
  for (const path of paths) {
    const html = await readFile(path, 'utf8');
    assert.doesNotMatch(html, /productos-badge\.js|productos\.dev/i, `${path} must not include a platform badge`);
  }
});
