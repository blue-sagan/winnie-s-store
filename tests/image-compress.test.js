import test from 'node:test';
import assert from 'node:assert/strict';
import { compressProductImage } from '../src/lib/image-compress.js';

test('leaves non-image or missing upload values unchanged', async () => {
  assert.equal(await compressProductImage(null), null);
  const file = { type: 'text/plain', size: 12 };
  assert.equal(await compressProductImage(file), file);
});