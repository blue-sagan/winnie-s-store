import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('HTML head uses real markup lines rather than escaped newline text', async () => {
  const html = await read('../index.html');
  assert.equal(html.includes(String.fromCharCode(92) + 'n    <meta'), false);
  assert.match(html, /<link rel="manifest" href="\/manifest.webmanifest"/);
});

test('PWA manifest declares standalone scope and installable PNG icon sizes', async () => {
  const manifest = JSON.parse(await read('../public/manifest.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.start_url, '/');
  for (const size of ['192x192', '512x512']) {
    const icon = manifest.icons.find(item => item.sizes === size && item.type === 'image/png');
    assert.ok(icon, `missing PNG icon ${size}`);
    assert.match(icon.purpose, /any/);
    await access(new URL(`../public${icon.src}`, import.meta.url));
  }
});

test('service worker precaches the PWA entry point, manifest and app icons', async () => {
  const worker = await read('../public/sw.js');
  for (const path of ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png']) {
    assert.ok(worker.includes(path), `service worker shell is missing ${path}`);
  }
  assert.match(worker, /url\.pathname\.startsWith\('\/api\/'\)/);
});

test('Android wrapper is HTTPS-only and keeps a secure WebView boundary', async () => {
  const manifest = await read('../android/app/src/main/AndroidManifest.xml');
  const activity = await read('../android/app/src/main/java/ke/co/winniestore/app/MainActivity.kt');
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(manifest, /usesCleartextTraffic="false"/);
  assert.match(activity, /safeBrowsingEnabled = true/);
  assert.match(activity, /MIXED_CONTENT_NEVER_ALLOW/);
  assert.match(activity, /https:\/\/winniesstore\.melyqratech\.site/);
});
test('store metadata, SEO sitemap and Android wrapper use the production custom domain', async () => {
  const html = await read('../index.html');
  const robots = await read('../public/robots.txt');
  const sitemap = await read('../public/sitemap.xml');
  const activity = await read('../android/app/src/main/java/ke/co/winniestore/app/MainActivity.kt');
  const domain = 'https://winniesstore.melyqratech.site';
  assert.match(html, new RegExp(domain.replaceAll('.', '\\.')));
  assert.match(html, /rel="canonical" href="https:\/\/winniesstore\.melyqratech\.site\//);
  assert.ok(!html.includes('winnies-store.melyqrapay.workers.dev'));
  assert.ok(robots.includes(domain + '/sitemap.xml'));
  assert.ok(sitemap.includes(domain + '/'));
  assert.ok(!sitemap.includes('winnies-store.melyqrapay.workers.dev'));
  assert.ok(activity.includes(domain + '/'));
  assert.ok(activity.includes('winniesstore.melyqratech.site'));
  assert.ok(!activity.includes('winnies-store.melyqrapay.workers.dev'));
});
