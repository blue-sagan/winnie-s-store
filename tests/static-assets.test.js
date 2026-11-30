import test from 'node:test';
import assert from 'node:assert/strict';
import { staticObjectKey, staticContentType, staticCacheControl, serveStatic } from '../src/worker/static-assets.js';

test('maps the store and admin SPA entry routes to the same index document', () => {
  for (const path of ['/', '/admin', '/admin/', '/admin/login', '/admin/login/', '/admin/setup', '/admin/accept-invite', '/admin/reset-password']) {
    assert.equal(staticObjectKey(path), 'site/index.html');
  }
});

test('maps static files to the isolated site prefix in the shared R2 bucket', () => {
  assert.equal(staticObjectKey('/icons/icon-192.png'), 'site/icons/icon-192.png');
  assert.equal(staticObjectKey('/assets/storefront.js'), 'site/assets/storefront.js');
  assert.equal(staticObjectKey('/privacy.html'), 'site/privacy.html');
});

test('rejects traversal and malformed static paths', () => {
  assert.equal(staticObjectKey('/../products/private.png'), null);
  assert.equal(staticObjectKey('/%2e%2e/products/private.png'), null);
  assert.equal(staticObjectKey('/'), 'site/index.html');
});

test('returns accurate content types for web app assets', () => {
  assert.equal(staticContentType('site/index.html'), 'text/html; charset=utf-8');
  assert.equal(staticContentType('site/manifest.webmanifest'), 'application/manifest+json');
  assert.equal(staticContentType('site/icons/icon-192.png'), 'image/png');
  assert.equal(staticContentType('site/assets/app.css'), 'text/css; charset=utf-8');
});

test('avoids stale caching for HTML and service-worker control files', () => {
  for (const path of ['site/index.html', 'site/manifest.webmanifest', 'site/sw.js', 'site/robots.txt']) {
    assert.equal(staticCacheControl(path), 'no-cache');
  }
  assert.match(staticCacheControl('site/assets/app-a1b2c3.js'), /immutable/);
});

test('serves static assets from R2 and returns a real 404 for unknown paths', async () => {
  const objects = new Map([
    ['site/index.html', { body: 'storefront', httpMetadata: { contentType: 'text/html; charset=utf-8' } }],
    ['site/404.html', { body: 'not found', httpMetadata: { contentType: 'text/html; charset=utf-8' } }]
  ]);
  const env = { MEDIA: { get: async key => objects.get(key) || null } };
  const home = await serveStatic(new Request('https://store.test/'), env);
  assert.equal(home.status, 200);
  assert.equal(await home.text(), 'storefront');
  const missing = await serveStatic(new Request('https://store.test/not-a-real-page'), env);
  assert.equal(missing.status, 404);
  assert.equal(await missing.text(), 'not found');
});
