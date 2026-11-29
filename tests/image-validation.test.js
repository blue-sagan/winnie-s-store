import test from 'node:test';
import assert from 'node:assert/strict';
import { imageExtension } from '../src/lib/image-validation.js';

test('accepts a JPEG only when the file signature matches', () => {
  assert.equal(imageExtension('image/jpeg', Uint8Array.from([0xff,0xd8,0xff,0xdb])), 'jpg');
});
test('accepts PNG, WebP and AVIF signatures', () => {
  assert.equal(imageExtension('image/png', Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])), 'png');
  assert.equal(imageExtension('image/webp', Uint8Array.from([0x52,0x49,0x46,0x46,0,0,0,0,0x57,0x45,0x42,0x50])), 'webp');
  assert.equal(imageExtension('image/avif', Uint8Array.from([0,0,0,0,0x66,0x74,0x79,0x70,0x61,0x76,0x69,0x66])), 'avif');
});
test('rejects unsupported MIME types and mismatched file signatures', () => {
  assert.equal(imageExtension('image/svg+xml', new Uint8Array([0x3c,0x73,0x76,0x67])), null);
  assert.equal(imageExtension('image/jpeg', new Uint8Array([0x3c,0x68,0x74,0x6d,0x6c])), null);
});
