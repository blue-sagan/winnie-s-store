import test from 'node:test';
import assert from 'node:assert/strict';
import { exportState } from '../src/lib/backup.js';

test('recognizes a completed D1 export and its signed download URL', () => {
  assert.deepEqual(exportState({ success: true, result: { status: 'complete', result: { filename: 'backup.sql', signed_url: 'https://example.invalid/signed' } } }), { done: true, filename: 'backup.sql', signedUrl: 'https://example.invalid/signed' });
});

test('returns the bookmark for an active D1 export', () => {
  assert.deepEqual(exportState({ success: true, result: { status: 'active', at_bookmark: 'bookmark-1' } }), { done: false, bookmark: 'bookmark-1' });
});

test('fails closed when the D1 export reports an error or malformed response', () => {
  assert.throws(() => exportState({ success: true, result: { status: 'error', error: 'export failed' } }), /export failed/);
  assert.throws(() => exportState({ success: false }), /unsuccessful/);
});