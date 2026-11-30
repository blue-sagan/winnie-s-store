const starts = (bytes, signature) => signature.every((value, index2) => bytes[index2] === value);
const ascii = (bytes, start, end) => String.fromCharCode(...bytes.slice(start, end));
function imageExtension(mime, bytes) {
  if (!(bytes instanceof Uint8Array)) return null;
  if (mime === "image/jpeg" && bytes.length >= 3 && starts(bytes, [255, 216, 255])) return "jpg";
  if (mime === "image/png" && bytes.length >= 8 && starts(bytes, [137, 80, 78, 71, 13, 10, 26, 10])) return "png";
  if (bytes.length < 12) return null;
  if (mime === "image/webp" && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "webp";
  if (mime === "image/avif" && ascii(bytes, 4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(bytes, 8, 12))) return "avif";
  return null;
}
const SPA_ROUTES = /* @__PURE__ */ new Set(["/", "/admin", "/admin/setup", "/admin/accept-invite", "/admin/reset-password"]);
function staticObjectKey(pathname) {
  if (typeof pathname !== "string" || !pathname.startsWith("/") || pathname.includes("\\") || pathname.includes("\0")) return null;
  let normalized;
  try {
    normalized = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (!normalized.startsWith("/") || normalized.includes("\\") || normalized.includes("\0")) return null;
  const segments = normalized.split("/").filter(Boolean);
  if (segments.some((segment) => segment === "." || segment === "..")) return null;
  const route = normalized.replace(/\/+$/, "") || "/";
  if (SPA_ROUTES.has(route)) return "site/index.html";
  const relative = route.slice(1);
  if (!relative) return "site/index.html";
  return "site/" + relative;
}
function staticContentType(key) {
  const extension = String(key || "").split(".").pop().toLowerCase();
  return {
    html: "text/html; charset=utf-8",
    js: "application/javascript; charset=utf-8",
    css: "text/css; charset=utf-8",
    svg: "image/svg+xml",
    png: "image/png",
    webmanifest: "application/manifest+json",
    json: "application/json",
    txt: "text/plain; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    ico: "image/x-icon",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    avif: "image/avif"
  }[extension] || "application/octet-stream";
}
function staticCacheControl(key) {
  const value = String(key || "");
  if (["site/index.html", "site/404.html", "site/manifest.webmanifest", "site/sw.js", "site/robots.txt", "site/sitemap.xml"].includes(value) || value.endsWith(".html")) return "no-cache";
  if (/\/assets\/[^/]+-[A-Za-z0-9_-]{6,}\.(?:js|css)$/.test(value)) return "public, max-age=31536000, immutable";
  return "public, max-age=3600";
}
async function serveStatic(request, env) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const url = new URL(request.url);
  const key = staticObjectKey(url.pathname);
  let object = key ? await env.MEDIA.get(key) : null;
  let status = 200;
  let servedKey = key;
  if (!object) {
    servedKey = "site/404.html";
    object = await env.MEDIA.get(servedKey);
    status = 404;
  }
  if (!object) return new Response("Not found", { status: 404, headers: { "X-Content-Type-Options": "nosniff" } });
  const headers = new Headers();
  headers.set("Content-Type", object.httpMetadata?.contentType || staticContentType(servedKey));
  headers.set("Cache-Control", staticCacheControl(servedKey));
  headers.set("X-Content-Type-Options", "nosniff");
  return new Response(request.method === "HEAD" ? null : object.body, { status, headers });
}
function validateAnalyticsEvent(input) {
  const allowed = ["page_view", "add_to_cart", "checkout_started", "order_submitted"];
  const event_type = String(input?.event_type ?? "");
  const path = String(input?.path ?? "/");
  if (!allowed.includes(event_type) || !path.startsWith("/") || path.length > 160 || path.includes("?") || path.includes("#")) return { ok: false, error: "Invalid analytics event." };
  return { ok: true, value: { event_type, path } };
}
function validateAdminPassword(password) {
  return typeof password === "string" && password.length >= 14 && password.length <= 128;
}
function validateAdminInvitation(input) {
  const email = String(input?.email ?? "").trim().toLowerCase();
  const role = String(input?.role ?? "owner");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid administrator email address." };
  if (!["owner", "manager"].includes(role)) return { ok: false, error: "Choose an allowed administrator role." };
  return { ok: true, value: { email, role } };
}
const ORDER_TRANSITIONS = Object.freeze({
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["ready_for_collection", "out_for_delivery", "cancelled"],
  ready_for_collection: ["completed", "cancelled"],
  out_for_delivery: ["completed", "cancelled"],
  completed: [],
  cancelled: []
});
function canTransitionOrder(current, next) {
  return Boolean(ORDER_TRANSITIONS[current]?.includes(next));
}
function calculateDeliveryCharge(settings, subtotalMinor) {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0) throw new RangeError("Invalid subtotal");
  if (!settings?.delivery_enabled) return { allowed: false, feeMinor: 0, requiresQuote: false };
  const feeText = String(settings.delivery_fee_kes ?? "").trim();
  if (!feeText) return { allowed: true, feeMinor: 0, requiresQuote: true };
  const fee = Number(feeText);
  if (!Number.isSafeInteger(fee) || fee < 0 || fee > 1e6) return { allowed: false, feeMinor: 0, requiresQuote: false };
  const threshold = settings.free_delivery_threshold_kes === "" ? null : Number(settings.free_delivery_threshold_kes);
  if (threshold !== null && Number.isSafeInteger(threshold) && subtotalMinor >= threshold * 100) return { allowed: true, feeMinor: 0, requiresQuote: false };
  return { allowed: true, feeMinor: fee * 100, requiresQuote: false };
}
function validateStoreSettings(input) {
  const fields = ["delivery_areas", "delivery_note", "collection_instructions", "business_hours", "returns_policy", "privacy_policy", "terms"];
  if (!input || typeof input !== "object" || typeof input.delivery_enabled !== "boolean" || typeof input.collection_enabled !== "boolean") return { ok: false, error: "Choose valid fulfilment options." };
  if (!input.delivery_enabled && !input.collection_enabled) return { ok: false, error: "At least one fulfilment option must remain available." };
  const fee = String(input.delivery_fee_kes ?? "").trim();
  const threshold = String(input.free_delivery_threshold_kes ?? "").trim();
  if (fee && (!/^\d{1,7}$/.test(fee) || Number(fee) > 1e6)) return { ok: false, error: "Enter a whole-number delivery fee in KSh, or leave it blank so Winnie can quote after receiving the location." };
  if (threshold && (!/^\d{1,7}$/.test(threshold) || Number(threshold) > 1e6)) return { ok: false, error: "Enter a valid whole-number free-delivery threshold in KSh." };
  const value = { delivery_enabled: input.delivery_enabled, collection_enabled: input.collection_enabled, delivery_fee_kes: fee, free_delivery_threshold_kes: threshold };
  for (const field of fields) {
    const text = String(input[field] ?? "");
    if (text.length > 1e4) return { ok: false, error: "One of the policy fields is too long." };
    value[field] = text;
  }
  return { ok: true, value };
}
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const uuid = () => crypto.randomUUID();
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const token = (size = 32) => {
  const b = crypto.getRandomValues(new Uint8Array(size));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};
const hash = async (value) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
const derive = async (password, salt) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 31e4 }, key, 256));
};
const equal = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};
const cookie = (header, key) => (header || "").split(";").map((x) => x.trim()).find((x) => x.startsWith(key + "="))?.slice(key.length + 1);
const phone = (input) => {
  const digits = String(input || "").replace(/\D/g, "");
  const n = digits.startsWith("254") ? digits.slice(3) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[17]\d{8}$/.test(n) ? "+254" + n : null;
};
const slug = (input) => input.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const body = async (request) => {
  if (!(request.headers.get("content-type") || "").includes("application/json")) throw Error("Expected JSON.");
  const raw = await request.text();
  if (raw.length > 2e4) throw Error("Request too large.");
  return JSON.parse(raw);
};
async function adminSession(request, env) {
  const raw = cookie(request.headers.get("cookie"), "winnie_session");
  if (!raw) return null;
  return env.DB.prepare("SELECT s.id AS session_id,s.csrf_hash,s.expires_at,u.id,u.email,u.role FROM admin_sessions s JOIN admin_users u ON u.id=s.admin_user_id WHERE s.token_hash=? AND s.expires_at>? AND u.is_active=1").bind(await hash(raw), (/* @__PURE__ */ new Date()).toISOString()).first();
}
async function csrf(request, session) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return false;
  const supplied = request.headers.get("x-csrf-token");
  return Boolean(supplied && equal(await hash(supplied), session.csrf_hash));
}
async function audit(env, actor, action, type, id, details = {}) {
  await env.DB.prepare("INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id,details_json) VALUES(?,?,?,?,?,?)").bind(uuid(), actor, action, type, id || null, JSON.stringify(details)).run();
}
async function throttle(env, key, max, windowMs) {
  const keyHash = await hash(key), windowStart = Math.floor(Date.now() / windowMs) * windowMs;
  const row = await env.DB.prepare("INSERT INTO api_rate_limits(key_hash,window_start,hits) VALUES(?,?,1) ON CONFLICT(key_hash) DO UPDATE SET window_start=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN excluded.window_start ELSE api_rate_limits.window_start END,hits=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN 1 ELSE api_rate_limits.hits+1 END RETURNING hits").bind(keyHash, windowStart).first();
  return row?.hits || max + 1;
}
async function api(request, env) {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  if (method === "GET" && path === "/api/health") return json({ ok: true, service: "winnies-store-api" });
  if (method === "GET" && path === "/api/storefront/settings") {
    const row = await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='fulfillment_policies'").first();
    const s = row ? JSON.parse(row.value_json) : { delivery_enabled: false, collection_enabled: true };
    return json({ settings: { delivery_enabled: Boolean(s.delivery_enabled), collection_enabled: s.collection_enabled !== false, delivery_fee_kes: s.delivery_fee_kes ?? "", free_delivery_threshold_kes: s.free_delivery_threshold_kes ?? "", delivery_areas: s.delivery_areas || "", delivery_note: s.delivery_note || "", collection_instructions: s.collection_instructions || "", business_hours: s.business_hours || "", returns_policy: s.returns_policy || "", privacy_policy: s.privacy_policy || "", terms: s.terms || "" } }, 200, { "cache-control": "public, max-age=60, s-maxage=60" });
  }
  if (method === "GET" && path === "/api/products") {
    const rows = await env.DB.prepare("SELECT p.id AS product_id,v.id AS variant_id,p.name,p.description,COALESCE(p.image_url,CASE WHEN p.image_key IS NOT NULL THEN '/media/'||p.image_key END) AS image_url,v.pack_label,v.price_minor,v.stock FROM products p JOIN product_variants v ON v.product_id=p.id WHERE p.is_published=1 AND v.is_active=1 AND v.stock>0 ORDER BY p.sort_order,p.name,v.price_minor").all();
    return json({ products: rows.results || [] }, 200, { "cache-control": "public, max-age=60, s-maxage=60" });
  }
  if (method === "POST" && path === "/api/auth/setup") {
    if (!env.ADMIN_SETUP_TOKEN) return json({ error: "Initial admin setup is disabled. Configure the one-time setup secret." }, 503);
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_users").first();
    if (total.n) return json({ error: "Initial setup has already been completed." }, 409);
    if (!equal(request.headers.get("x-setup-token") || "", env.ADMIN_SETUP_TOKEN)) return json({ error: "Invalid setup token." }, 401);
    const data = await body(request), email = String(data.email || "").trim().toLowerCase(), password = String(data.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14 || password.length > 128) return json({ error: "Use a valid email and a password of at least 14 characters." }, 400);
    const salt = token(24), id = uuid(), passwordHash = await derive(password, salt);
    const created = await env.DB.prepare("INSERT INTO admin_users(id,email,password_hash,password_salt,role) SELECT ?,?,?,?,'owner' WHERE NOT EXISTS (SELECT 1 FROM admin_users)").bind(id, email, passwordHash, salt).run();
    if (!created.meta.changes) return json({ error: "Initial admin setup has already been completed." }, 409);
    await audit(env, id, "initial_admin_created", "admin_user", id, { email });
    return json({ ok: true, message: "Owner account created. You can now sign in." }, 201);
  }
  if (method === "POST" && path === "/api/auth/accept-invite") {
    const inviteToken = request.headers.get("x-invite-token") || "";
    if (inviteToken.length < 32) return json({ error: "This invitation link is invalid or expired." }, 401);
    const data = await body(request), password = String(data.password || ""), invite = await env.DB.prepare("SELECT id,email,role FROM admin_invitations WHERE token_hash=? AND used_at IS NULL AND expires_at>?").bind(await hash(inviteToken), (/* @__PURE__ */ new Date()).toISOString()).first();
    if (!invite) return json({ error: "This invitation link is invalid or expired." }, 401);
    if (password.length < 14 || password.length > 128) return json({ error: "Use a unique password of at least 14 characters." }, 400);
    const salt = token(24), id = uuid(), passwordHash = await derive(password, salt), now = (/* @__PURE__ */ new Date()).toISOString();
    const results = await env.DB.batch([
      env.DB.prepare("INSERT INTO admin_users(id,email,password_hash,password_salt,role) SELECT ?,?,?,?,? WHERE EXISTS (SELECT 1 FROM admin_invitations WHERE id=? AND token_hash=? AND used_at IS NULL AND expires_at>?) AND NOT EXISTS (SELECT 1 FROM admin_users WHERE email=?)").bind(id, invite.email, passwordHash, salt, invite.role, invite.id, await hash(inviteToken), now, invite.email),
      env.DB.prepare("UPDATE admin_invitations SET used_at=? WHERE id=? AND token_hash=? AND used_at IS NULL AND expires_at>? AND EXISTS (SELECT 1 FROM admin_users WHERE id=? AND email=?)").bind(now, invite.id, await hash(inviteToken), now, id, invite.email)
    ]);
    if (!results[0]?.meta?.changes) return json({ error: "This invitation has already been used, expired or the account exists." }, 409);
    await audit(env, id, "admin_invitation_accepted", "admin_user", id, { email: invite.email, role: invite.role });
    return json({ ok: true, message: "Administrator account created. You can now sign in." }, 201);
  }
  if (method === "POST" && path === "/api/auth/password-reset/request") {
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Password reset email is not configured yet. Contact the store owner for assistance." }, 503);
    const data = await body(request), email = String(data.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    const ipKey = await hash("password-reset:" + String(request.headers.get("cf-connecting-ip") || "unknown")), windowStart = Math.floor(Date.now() / 9e5) * 9e5;
    const limit = await env.DB.prepare("INSERT INTO api_rate_limits(key_hash,window_start,hits) VALUES(?,?,1) ON CONFLICT(key_hash) DO UPDATE SET window_start=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN excluded.window_start ELSE api_rate_limits.window_start END,hits=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN 1 ELSE api_rate_limits.hits+1 END RETURNING hits").bind(ipKey, windowStart).first();
    if (!limit || limit.hits > 5) return json({ error: "Too many password reset requests. Please wait 15 minutes and try again." }, 429, { "retry-after": "900" });
    const user = await env.DB.prepare("SELECT id,email FROM admin_users WHERE email=? AND is_active=1").bind(email).first();
    if (user) {
      const resetToken = token(), resetId = uuid(), expires = new Date(Date.now() + 30 * 60 * 1e3).toISOString();
      await env.DB.batch([env.DB.prepare("UPDATE password_reset_tokens SET used_at=? WHERE admin_user_id=? AND used_at IS NULL").bind((/* @__PURE__ */ new Date()).toISOString(), user.id), env.DB.prepare("INSERT INTO password_reset_tokens(id,admin_user_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(resetId, user.id, await hash(resetToken), expires)]);
      const resetUrl = url.origin + "/admin/reset-password#token=" + resetToken;
      const sent = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [user.email], subject: "Winnie's Store administrator password reset", html: "<p>A password reset was requested for your Winnie's Store administrator account.</p><p><a href='" + resetUrl + "'>Reset your password</a></p><p>This link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.</p>" }) });
      if (!sent.ok) {
        await env.DB.prepare("UPDATE password_reset_tokens SET used_at=? WHERE id=?").bind((/* @__PURE__ */ new Date()).toISOString(), resetId).run();
        console.error(JSON.stringify({ event: "password_reset_email_failed", status: sent.status }));
        return json({ ok: true, message: "If an active administrator account matches that address, a reset link has been sent." });
      }
    }
    return json({ ok: true, message: "If an active administrator account matches that address, a password reset link has been sent." });
  }
  if (method === "POST" && path === "/api/auth/password-reset/confirm") {
    const resetToken = request.headers.get("x-reset-token") || "";
    if (resetToken.length < 32) return json({ error: "This reset link is invalid or expired." }, 401);
    const data = await body(request), password = String(data.password || "");
    if (!validateAdminPassword(password)) return json({ error: "Use a unique password between 14 and 128 characters." }, 400);
    const reset = await env.DB.prepare("SELECT id,admin_user_id FROM password_reset_tokens WHERE token_hash=? AND used_at IS NULL AND expires_at>?").bind(await hash(resetToken), (/* @__PURE__ */ new Date()).toISOString()).first();
    if (!reset) return json({ error: "This reset link is invalid or expired." }, 401);
    const salt = token(24), passwordHash = await derive(password, salt), now = (/* @__PURE__ */ new Date()).toISOString();
    const results = await env.DB.batch([env.DB.prepare("UPDATE admin_users SET password_hash=?,password_salt=? WHERE id=? AND is_active=1 AND EXISTS (SELECT 1 FROM password_reset_tokens WHERE id=? AND used_at IS NULL AND expires_at>?)").bind(passwordHash, salt, reset.admin_user_id, reset.id, now), env.DB.prepare("UPDATE password_reset_tokens SET used_at=? WHERE id=? AND used_at IS NULL AND expires_at>?").bind(now, reset.id, now), env.DB.prepare("DELETE FROM admin_sessions WHERE admin_user_id=?").bind(reset.admin_user_id)]);
    if (!results[0]?.meta?.changes || !results[1]?.meta?.changes) return json({ error: "This reset link has already been used or expired." }, 409);
    await audit(env, reset.admin_user_id, "admin_password_reset", "admin_user", reset.admin_user_id);
    return json({ ok: true, message: "Password updated. Sign in with your new password." });
  }
  if (method === "POST" && path === "/api/auth/login") {
    const data = await body(request), email = String(data.email || "").trim().toLowerCase(), password = String(data.password || "");
    const emailKey = await hash(email), ipKey = await hash(request.headers.get("cf-connecting-ip") || "unknown"), since = new Date(Date.now() - 15 * 60 * 1e3).toISOString();
    const attempts = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE email_key=? AND ip_key=? AND succeeded=0 AND created_at>?").bind(emailKey, ipKey, since).first();
    if (attempts.n >= 8) return json({ error: "Too many sign-in attempts. Please wait 15 minutes and try again." }, 429, { "retry-after": "900" });
    const user = await env.DB.prepare("SELECT id,email,password_hash,password_salt,role FROM admin_users WHERE email=? AND is_active=1").bind(email).first();
    const valid = Boolean(user && equal(await derive(password, user.password_salt), user.password_hash));
    await env.DB.prepare("INSERT INTO login_attempts(id,email_key,ip_key,succeeded) VALUES(?,?,?,?)").bind(uuid(), emailKey, ipKey, valid ? 1 : 0).run();
    if (!valid) return json({ error: "Email or password is incorrect." }, 401);
    const sessionToken = token(), csrfToken = token(24), expires = new Date(Date.now() + 8 * 60 * 60 * 1e3).toISOString();
    await env.DB.prepare("INSERT INTO admin_sessions(id,admin_user_id,token_hash,csrf_hash,expires_at) VALUES(?,?,?,?,?)").bind(uuid(), user.id, await hash(sessionToken), await hash(csrfToken), expires).run();
    await env.DB.prepare("UPDATE admin_users SET last_login_at=? WHERE id=?").bind((/* @__PURE__ */ new Date()).toISOString(), user.id).run();
    const response = json({ ok: true, user: { email: user.email, role: user.role } }, 200, { "set-cookie": "winnie_session=" + sessionToken + "; HttpOnly; Secure; SameSite=Strict; Path=/; Expires=" + new Date(expires).toUTCString() });
    response.headers.append("set-cookie", "winnie_csrf=" + csrfToken + "; Secure; SameSite=Strict; Path=/; Expires=" + new Date(expires).toUTCString());
    return response;
  }
  if (method === "POST" && path === "/api/auth/logout") {
    const session2 = await adminSession(request, env);
    if (session2 && !await csrf(request, session2)) return json({ error: "Invalid security token." }, 403);
    if (session2) await env.DB.prepare("DELETE FROM admin_sessions WHERE id=?").bind(session2.session_id).run();
    const response = json({ ok: true }, 200, { "set-cookie": "winnie_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0" });
    response.headers.append("set-cookie", "winnie_csrf=; Secure; SameSite=Strict; Path=/; Max-Age=0");
    return response;
  }
  if (method === "POST" && path === "/api/telemetry") {
    const data = await body(request), validated = validateAnalyticsEvent(data);
    if (!validated.ok) return json({ error: validated.error }, 400);
    const ip = String(request.headers.get("cf-connecting-ip") || "unknown"), hits = await throttle(env, "telemetry:" + ip, 60, 6e4);
    if (hits > 60) return json({ error: "Event limit reached." }, 429, { "retry-after": "60" });
    await env.DB.prepare("INSERT INTO store_analytics_events(id,event_type,page_path,ip_hash) VALUES(?,?,?,?)").bind(uuid(), validated.value.event_type, validated.value.path, await hash(ip)).run();
    if (hits === 1) await env.DB.prepare("DELETE FROM store_analytics_events WHERE created_at<datetime('now','-90 days')").run();
    return json({ ok: true }, 202);
  }
  if (method === "POST" && path === "/api/client-error") {
    const data = await body(request), ip = String(request.headers.get("cf-connecting-ip") || "unknown"), hits = await throttle(env, "client-error:" + ip, 20, 6e4);
    if (hits > 20) return json({ ok: false }, 429);
    const message = String(data.message || "Client error").replace(/\s+/g, " ").slice(0, 300), stack = String(data.stack || "").replace(/https?:[^ ]+/g, "[url]").replace(/(token|password|secret)[^ ]*/gi, "[redacted]").slice(0, 1800);
    console.error(JSON.stringify({ event: "client_runtime_error", message, stack }));
    return json({ ok: true }, 202);
  }
  if (method === "POST" && path === "/api/orders") {
    const data = await body(request), customer = data.customer || {}, name = String(customer.name || "").trim(), mobile = phone(customer.phone), email = String(customer.email || "").trim().toLowerCase(), fulfillment = customer.delivery === "delivery" ? "delivery" : "collection", address = String(customer.address || "").trim(), notes = String(customer.notes || "").trim();
    if (name.length < 2 || name.length > 100 || !mobile || email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || fulfillment === "delivery" && address.length < 4) return json({ error: "Please check your name, Kenyan phone number and delivery details." }, 400);
    const ipHash = await hash(request.headers.get("cf-connecting-ip") || "unknown"), windowStart = Math.floor(Date.now() / 6e4) * 6e4;
    const rate = await env.DB.prepare("INSERT INTO api_rate_limits(key_hash,window_start,hits) VALUES(?,?,1) ON CONFLICT(key_hash) DO UPDATE SET window_start=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN excluded.window_start ELSE api_rate_limits.window_start END,hits=CASE WHEN api_rate_limits.window_start<excluded.window_start THEN 1 ELSE api_rate_limits.hits+1 END RETURNING hits").bind(ipHash, windowStart).first();
    if (!rate || rate.hits > 10) return json({ error: "Too many order requests. Please wait a minute and try again." }, 429, { "retry-after": "60" });
    if (rate.hits === 1) await env.DB.prepare("DELETE FROM api_rate_limits WHERE window_start<?").bind(windowStart - 864e5).run();
    if (!Array.isArray(data.items) || data.items.length < 1 || data.items.length > 20) return json({ error: "Your bag is empty or has too many different items." }, 400);
    const quantities = /* @__PURE__ */ new Map();
    for (const item of data.items) {
      const id = String(item.variant_id || ""), qty = Number(item.quantity);
      if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 99) return json({ error: "One of the items in your bag is invalid." }, 400);
      quantities.set(id, (quantities.get(id) || 0) + qty);
    }
    const lines = [];
    for (const [id, qty] of quantities) {
      const item = await env.DB.prepare("SELECT v.id,v.pack_label,v.price_minor,v.stock,p.name FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=? AND v.is_active=1 AND p.is_published=1").bind(id).first();
      if (!item || item.stock < qty) return json({ error: "A selected pack is no longer available in that quantity. Refresh your bag." }, 409);
      lines.push({ ...item, qty, total: item.price_minor * qty });
    }
    const subtotal = lines.reduce((sum, item) => sum + item.total, 0);
    if (!Number.isSafeInteger(subtotal)) return json({ error: "Order total is invalid." }, 400);
    const settingsRow = await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='fulfillment_policies'").first();
    const settings = settingsRow ? JSON.parse(settingsRow.value_json) : { delivery_enabled: false, collection_enabled: true, delivery_fee_kes: "", free_delivery_threshold_kes: "" };
    if (fulfillment === "delivery" && !settings.delivery_enabled) return json({ error: "Delivery is not currently available. Please choose collection." }, 400);
    if (fulfillment === "collection" && !settings.collection_enabled) return json({ error: "Collection is not currently available. Please choose delivery." }, 400);
    const delivery = fulfillment === "delivery" ? calculateDeliveryCharge(settings, subtotal) : { allowed: true, feeMinor: 0, requiresQuote: false };
    if (!delivery.allowed) return json({ error: "Delivery is not configured yet." }, 400);
    const deliveryFeeMinor = fulfillment === "delivery" && delivery.requiresQuote ? null : delivery.feeMinor;
    const total = subtotal + (deliveryFeeMinor ?? 0);
    if (!Number.isSafeInteger(total)) return json({ error: "Order total is invalid." }, 400);
    const existing = await env.DB.prepare("SELECT id FROM customers WHERE phone=?").bind(mobile).first(), customerId = existing?.id || uuid(), orderId = uuid();
    const orderNumber = "WNS-" + (/* @__PURE__ */ new Date()).toISOString().slice(2, 10).replaceAll("-", "") + "-" + token(4).toUpperCase();
    const statements = [existing ? env.DB.prepare("UPDATE customers SET full_name=?,email=COALESCE(?,email) WHERE id=?").bind(name, email || null, customerId) : env.DB.prepare("INSERT INTO customers(id,full_name,phone,email) VALUES(?,?,?,?)").bind(customerId, name, mobile, email || null)];
    statements.push(env.DB.prepare("INSERT INTO orders(id,order_number,customer_id,fulfillment_method,delivery_address,customer_notes,subtotal_minor,delivery_fee_minor,total_minor) VALUES(?,?,?,?,?,?,?,?,?)").bind(orderId, orderNumber, customerId, fulfillment, address || null, notes || null, subtotal, deliveryFeeMinor, total));
    for (const line of lines) statements.push(env.DB.prepare("INSERT INTO order_items(id,order_id,variant_id,product_name_snapshot,pack_label_snapshot,unit_price_minor,quantity,line_total_minor) VALUES(?,?,?,?,?,?,?,?)").bind(uuid(), orderId, line.id, line.name, line.pack_label, line.price_minor, line.qty, line.total));
    try {
      await env.DB.batch(statements);
    } catch (error) {
      if (String(error.message).includes("INSUFFICIENT_STOCK")) return json({ error: "A pack has just sold out. Refresh your bag and try again." }, 409);
      throw error;
    }
    return json({ ok: true, order_number: orderNumber, subtotal_minor: subtotal, delivery_fee_minor: deliveryFeeMinor, delivery_quote_required: delivery.requiresQuote === true, total_minor: total, payment: "not_collected", message: "Order request received. Winnie will confirm availability, delivery charge and delivery arrangements with you." }, 201);
  }
  const session = await adminSession(request, env);
  if (path.startsWith("/api/admin/") || path === "/api/auth/me") {
    if (!session) return json({ error: "Please sign in to continue." }, 401);
    if (method !== "GET" && !await csrf(request, session)) return json({ error: "Your security token has expired. Refresh and try again." }, 403);
    if (method === "GET" && path === "/api/auth/me") return json({ user: { id: session.id, email: session.email, role: session.role } });
    if (method === "GET" && path === "/api/admin/users") {
      if (session.role !== "owner") return json({ error: "Only an owner can manage administrator accounts." }, 403);
      const users = await env.DB.prepare("SELECT id,email,role,is_active,created_at,last_login_at FROM admin_users ORDER BY created_at").all();
      return json({ users: users.results || [] });
    }
    if (method === "POST" && path === "/api/admin/invitations") {
      if (session.role !== "owner") return json({ error: "Only an owner can invite administrators." }, 403);
      const data = await body(request), validated = validateAdminInvitation(data);
      if (!validated.ok) return json({ error: validated.error }, 400);
      const existing = await env.DB.prepare("SELECT id FROM admin_users WHERE email=?").bind(validated.value.email).first();
      if (existing) return json({ error: "An administrator with this email already exists." }, 409);
      const pending = await env.DB.prepare("SELECT id FROM admin_invitations WHERE email=? AND used_at IS NULL AND expires_at>?").bind(validated.value.email, (/* @__PURE__ */ new Date()).toISOString()).first();
      if (pending) return json({ error: "A valid invitation already exists for this email." }, 409);
      const inviteToken = token(), id = uuid(), expires = new Date(Date.now() + 72 * 60 * 60 * 1e3).toISOString();
      await env.DB.prepare("INSERT INTO admin_invitations(id,email,role,token_hash,expires_at,created_by) VALUES(?,?,?,?,?,?)").bind(id, validated.value.email, validated.value.role, await hash(inviteToken), expires, session.id).run();
      await audit(env, session.id, "admin_invitation_created", "admin_invitation", id, { email: validated.value.email, role: validated.value.role });
      return json({ ok: true, email: validated.value.email, role: validated.value.role, expires_at: expires, invite_url: url.origin + "/admin/accept-invite#invite=" + inviteToken }, 201);
    }
    if (method === "POST" && path.startsWith("/api/admin/users/") && path.endsWith("/disable")) {
      if (session.role !== "owner") return json({ error: "Only an owner can manage administrator accounts." }, 403);
      const targetId = path.split("/")[4];
      if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === session.id) return json({ error: "You cannot disable this account." }, 400);
      const target = await env.DB.prepare("SELECT role FROM admin_users WHERE id=?").bind(targetId).first();
      if (!target) return json({ error: "Administrator not found." }, 404);
      await env.DB.batch([env.DB.prepare("UPDATE admin_users SET is_active=0 WHERE id=?").bind(targetId), env.DB.prepare("DELETE FROM admin_sessions WHERE admin_user_id=?").bind(targetId)]);
      await audit(env, session.id, "admin_user_disabled", "admin_user", targetId);
      return json({ ok: true });
    }
    if (method === "GET" && path === "/api/admin/analytics") {
      const since = new Date(Date.now() - 30 * 864e5).toISOString();
      const [totals, daily] = await Promise.all([env.DB.prepare("SELECT event_type,COUNT(*) AS total FROM store_analytics_events WHERE created_at>=? GROUP BY event_type ORDER BY event_type").bind(since).all(), env.DB.prepare("SELECT date(created_at) AS day,event_type,COUNT(*) AS total FROM store_analytics_events WHERE created_at>=? GROUP BY date(created_at),event_type ORDER BY day DESC,event_type").bind(since).all()]);
      return json({ totals: totals.results || [], daily: daily.results || [], period_days: 30 });
    }
    if (method === "GET" && path === "/api/admin/settings") {
      const row = await env.DB.prepare("SELECT value_json FROM store_settings WHERE key='fulfillment_policies'").first();
      return json({ settings: row ? JSON.parse(row.value_json) : { delivery_enabled: false, collection_enabled: true, delivery_fee_kes: "", free_delivery_threshold_kes: "", delivery_areas: "", delivery_note: "", collection_instructions: "", business_hours: "", returns_policy: "", privacy_policy: "", terms: "" } });
    }
    if (method === "PUT" && path === "/api/admin/settings") {
      if (!["owner", "manager"].includes(session.role)) return json({ error: "You do not have permission to change store settings." }, 403);
      const result = validateStoreSettings(await body(request));
      if (!result.ok) return json({ error: result.error }, 400);
      await env.DB.prepare("INSERT INTO store_settings(key,value_json,updated_at,updated_by) VALUES('fulfillment_policies',?,?,?) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at,updated_by=excluded.updated_by").bind(JSON.stringify(result.value), (/* @__PURE__ */ new Date()).toISOString(), session.id).run();
      await audit(env, session.id, "store_settings_updated", "store_settings", "fulfillment_policies", { delivery_enabled: result.value.delivery_enabled, collection_enabled: result.value.collection_enabled });
      return json({ ok: true, settings: result.value });
    }
    if (method === "GET" && path === "/api/admin/overview") {
      const [products, orders] = await Promise.all([
        env.DB.prepare("SELECT p.id AS product_id,v.id AS variant_id,p.name,p.description,COALESCE(p.image_url,CASE WHEN p.image_key IS NOT NULL THEN '/media/'||p.image_key END) AS image_url,v.pack_label,v.price_minor,v.stock,v.is_active FROM products p JOIN product_variants v ON v.product_id=p.id ORDER BY p.created_at DESC").all(),
        env.DB.prepare("SELECT o.id,o.order_number,o.status,o.total_minor,o.created_at,o.fulfillment_method,o.delivery_address,o.customer_notes,c.full_name AS customer_name,c.phone AS customer_phone,c.email AS customer_email FROM orders o JOIN customers c ON c.id=o.customer_id ORDER BY o.created_at DESC LIMIT 100").all()
      ]);
      return json({ user: { id: session.id, email: session.email, role: session.role }, products: products.results || [], orders: orders.results || [] });
    }
    if (method === "POST" && path === "/api/admin/uploads") {
      if (!["owner", "manager"].includes(session.role)) return json({ error: "You do not have permission to upload images." }, 403);
      const form = await request.formData(), file = form.get("image");
      if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024) return json({ error: "Choose an image smaller than 5 MB." }, 400);
      const bytes = new Uint8Array(await file.arrayBuffer()), extension = imageExtension(file.type, bytes);
      if (!extension) return json({ error: "Use a valid JPEG, PNG, WebP or AVIF image." }, 415);
      const key = "products/" + uuid() + "." + extension;
      await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" } });
      await audit(env, session.id, "product_image_uploaded", "media", key, { contentType: file.type, size: file.size });
      return json({ ok: true, image_key: key }, 201);
    }
    if (method === "POST" && path === "/api/admin/products") {
      if (!["owner", "manager"].includes(session.role)) return json({ error: "You do not have permission to manage products." }, 403);
      const data = await body(request), name = String(data.name || "").trim(), description = String(data.description || "").trim(), pack = String(data.pack_label || "").trim(), price = Number(data.price_minor), stock = Number(data.stock), imageKey = data.image_key ? String(data.image_key) : null;
      if (name.length < 2 || name.length > 100 || !pack || pack.length > 40 || imageKey && !/^products\/[a-f0-9-]+\.(jpg|png|webp|avif)$/i.test(imageKey) || !Number.isSafeInteger(price) || price < 1 || price > 1e8 || !Number.isSafeInteger(stock) || stock < 0 || stock > 1e6) return json({ error: "Enter a product name, pack label, valid price and stock quantity." }, 400);
      if (imageKey && !await env.MEDIA.head(imageKey)) return json({ error: "The uploaded image could not be found. Please upload it again." }, 400);
      const existingProduct = await env.DB.prepare("SELECT id,image_key FROM products WHERE name=? COLLATE NOCASE ORDER BY created_at LIMIT 1").bind(name).first();
      const productId = existingProduct?.id || uuid(), variantId = uuid();
      const statements = [];
      if (!existingProduct) statements.push(env.DB.prepare("INSERT INTO products(id,name,slug,description,image_key,is_published) VALUES(?,?,?,?,?,1)").bind(productId, name, slug(name) + "-" + productId.slice(0, 6), description, imageKey));
      else if (imageKey && !existingProduct.image_key) statements.push(env.DB.prepare("UPDATE products SET image_key=?,description=CASE WHEN description='' THEN ? ELSE description END,updated_at=? WHERE id=?").bind(imageKey, description, (/* @__PURE__ */ new Date()).toISOString(), productId));
      statements.push(env.DB.prepare("INSERT INTO product_variants(id,product_id,pack_label,price_minor,stock) VALUES(?,?,?,?,?)").bind(variantId, productId, pack, price, stock));
      statements.push(env.DB.prepare("INSERT INTO inventory_movements(id,variant_id,quantity_delta,reason,created_by) VALUES(?,?,?,?,?)").bind(uuid(), variantId, stock, "initial_stock", session.id));
      await env.DB.batch(statements);
      await audit(env, session.id, "product_variant_created", "product_variant", variantId, { productId, name, pack, price, stock });
      return json({ ok: true, product_id: productId, variant_id: variantId }, 201);
    }
    const variantMatch = path.match(/^\/api\/admin\/variants\/([0-9a-f-]{36})$/i);
    if (method === "PUT" && variantMatch) {
      if (!["owner", "manager"].includes(session.role)) return json({ error: "You do not have permission to edit products." }, 403);
      const data = await body(request), name = String(data.name || "").trim(), description = String(data.description || "").trim(), pack = String(data.pack_label || "").trim(), price = Number(data.price_minor), stock = Number(data.stock), active = data.is_active !== false, imageKey = data.image_key ? String(data.image_key) : null;
      if (name.length < 2 || name.length > 100 || !pack || pack.length > 40 || imageKey && !/^products\/[a-f0-9-]+\.(jpg|png|webp|avif)$/i.test(imageKey) || !Number.isSafeInteger(price) || price < 1 || price > 1e8 || !Number.isSafeInteger(stock) || stock < 0 || stock > 1e6) return json({ error: "Enter a valid name, pack size, price and stock." }, 400);
      if (imageKey && !await env.MEDIA.head(imageKey)) return json({ error: "The uploaded image could not be found." }, 400);
      const current = await env.DB.prepare("SELECT v.stock,p.id AS product_id FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=?").bind(variantMatch[1]).first();
      if (!current) return json({ error: "Product pack not found." }, 404);
      const delta = stock - current.stock;
      const statements = [env.DB.prepare("UPDATE products SET name=?,description=?,image_key=COALESCE(?,image_key),updated_at=? WHERE id=?").bind(name, description, imageKey, (/* @__PURE__ */ new Date()).toISOString(), current.product_id), env.DB.prepare("UPDATE product_variants SET pack_label=?,price_minor=?,stock=?,is_active=? WHERE id=?").bind(pack, price, stock, active ? 1 : 0, variantMatch[1])];
      if (delta) statements.push(env.DB.prepare("INSERT INTO inventory_movements(id,variant_id,quantity_delta,reason,created_by) VALUES(?,?,?,?,?)").bind(uuid(), variantMatch[1], delta, "admin_stock_adjustment", session.id));
      try {
        await env.DB.batch(statements);
      } catch (error) {
        if (String(error.message).includes("UNIQUE")) return json({ error: "That pack size already exists for this product." }, 409);
        throw error;
      }
      await audit(env, session.id, "product_variant_updated", "product_variant", variantMatch[1], { name, pack, price, stock, stockDelta: delta, active });
      return json({ ok: true });
    }
    const match = path.match(/^\/api\/admin\/orders\/([0-9a-f-]{36})\/status$/i);
    if (method === "POST" && match) {
      if (!["owner", "manager"].includes(session.role)) return json({ error: "You do not have permission to update orders." }, 403);
      const data = await body(request), allowed = ["confirmed", "processing", "ready_for_collection", "out_for_delivery", "completed", "cancelled"];
      if (!allowed.includes(data.status)) return json({ error: "Invalid order status." }, 400);
      const current = await env.DB.prepare("SELECT status FROM orders WHERE id=?").bind(match[1]).first();
      if (!current) return json({ error: "Order not found." }, 404);
      if (!canTransitionOrder(current.status, data.status)) return json({ error: "That order status change is not allowed." }, 409);
      const result = await env.DB.prepare("UPDATE orders SET status=?,updated_at=? WHERE id=? AND status=?").bind(data.status, (/* @__PURE__ */ new Date()).toISOString(), match[1], current.status).run();
      if (!result.meta.changes) return json({ error: "Order changed in another session. Refresh and try again." }, 409);
      await audit(env, session.id, "order_status_updated", "order", match[1], { from: current.status, to: data.status });
      return json({ ok: true });
    }
  }
  return json({ error: "Not found." }, 404);
}
const index = { async fetch(request, env) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) {
    try {
      return await api(request, env);
    } catch (error) {
      console.error(JSON.stringify({ event: "api_error", path: url.pathname, message: error.message }));
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  }
  if (url.pathname.startsWith("/media/")) {
    let key;
    try {
      key = decodeURIComponent(url.pathname.slice("/media/".length));
    } catch {
      return new Response("Not found", { status: 404 });
    }
    if (!/^products\/[a-f0-9-]+\.(jpg|png|webp|avif)$/i.test(key)) return new Response("Not found", { status: 404 });
    const object = await env.MEDIA.get(key);
    if (!object) return new Response("Not found", { status: 404 });
    return new Response(object.body, { headers: { "Content-Type": object.httpMetadata?.contentType || "application/octet-stream", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  }
  const response = await serveStatic(request, env), headers = new Headers(response.headers);
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  headers.set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
} };
const workerEntry = index ?? {};
export {
  workerEntry as default
};
//# sourceMappingURL=index.js.map
