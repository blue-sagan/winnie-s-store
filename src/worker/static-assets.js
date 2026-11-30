const SPA_ROUTES = new Set(['/','/admin','/admin/login','/admin/setup','/admin/accept-invite','/admin/reset-password']);

export function staticObjectKey(pathname) {
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.includes('\\') || pathname.includes('\0')) return null;
  let normalized;
  try { normalized = decodeURIComponent(pathname); } catch { return null; }
  if (!normalized.startsWith('/') || normalized.includes('\\') || normalized.includes('\0')) return null;
  const segments = normalized.split('/').filter(Boolean);
  if (segments.some(segment => segment === '.' || segment === '..')) return null;
  const route = normalized.replace(/\/+$/, '') || '/';
  if (SPA_ROUTES.has(route)) return 'site/index.html';
  const relative = route.slice(1);
  if (!relative) return 'site/index.html';
  return 'site/' + relative;
}

export function staticContentType(key) {
  const extension = String(key || '').split('.').pop().toLowerCase();
  return ({
    html: 'text/html; charset=utf-8',
    js: 'application/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    svg: 'image/svg+xml',
    png: 'image/png',
    webmanifest: 'application/manifest+json',
    json: 'application/json',
    txt: 'text/plain; charset=utf-8',
    xml: 'application/xml; charset=utf-8',
    ico: 'image/x-icon',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif'
  })[extension] || 'application/octet-stream';
}

export function staticCacheControl(key) {
  const value = String(key || '');
  if (['site/index.html','site/404.html','site/manifest.webmanifest','site/sw.js','site/robots.txt','site/sitemap.xml'].includes(value) || value.endsWith('.html')) return 'no-cache';
  if (/\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/.test(value)) return 'public, max-age=31536000, immutable';
  return 'public, max-age=3600';
}

export async function serveStatic(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const url = new URL(request.url);
  const key = staticObjectKey(url.pathname);
  let object = key ? await env.MEDIA.get(key) : null;
  let status = 200;
  let servedKey = key;
  if (!object) {
    servedKey = 'site/404.html';
    object = await env.MEDIA.get(servedKey);
    status = 404;
  }
  if (!object) return new Response('Not found', { status: 404, headers: { 'X-Content-Type-Options': 'nosniff' } });
  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || staticContentType(servedKey));
  headers.set('Cache-Control', staticCacheControl(servedKey));
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(request.method === 'HEAD' ? null : object.body, { status, headers });
}
