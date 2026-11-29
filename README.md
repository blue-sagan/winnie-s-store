# Winnie's Store

Premium Kenyan Mwea Pishori rice e-commerce for **Winnie wa Mwea Pishori**.

**From Mwea With Love – Quality Rice, Honest Prices, Family Always.**

## Business details
- Location: Mwea, Kirinyaga County, Kenya
- WhatsApp: +254 724 631605
- Email: kathuriwinfred1984@gmail.com
- Instagram: https://www.instagram.com/winnybaibe_?hvrq=a29tMnU4bmd2NGdk
- Facebook: https://www.facebook.com/share/1MkHbvqkex/
- Currency: KES (prices are stored as integer minor units)

## Architecture
- React + Vite customer storefront and admin workspace
- Cloudflare Workers API and static asset delivery
- Cloudflare D1 database: `winnie-store`
- Cloudflare R2 media bucket: `winnie-store-assets`
- Custom admin authentication: PBKDF2 password derivation, hashed random sessions, secure HttpOnly cookies, CSRF protection, login throttling and audit records
- PWA app shell with offline fallback; checkout/API requests remain online-only

## Local development
Requires Node.js 22.18+.

```bash
npm install
npm test
npm run dev
```

The Cloudflare project uses `cloudflare.config.ts`; do not add a Wrangler configuration file. Run `cf dev` for the Worker + Vite development environment.

## Database
The initial D1 schema is in `migrations/0001_initial.sql`. The two tracked migrations have been applied to the provisioned MELYQRA D1 database and verified. For a fresh environment, apply the migrations in order with:

```bash
cf d1 migrations apply <DATABASE_ID>
```

## First owner account
Admin access is invitation-only; there is no public admin registration.

1. Configure the Worker secret `ADMIN_SETUP_TOKEN` with a cryptographically random value of at least 32 bytes. Never commit or reuse it.
2. Give the owner the one-time setup URL `https://YOUR-STORE-DOMAIN/admin/setup#setup=YOUR_ONE_TIME_SETUP_SECRET` over a private channel.
3. Winnie sets her own password on that page (minimum 14 characters). The browser sends the token only in the `X-Setup-Token` header; it is not sent in the URL request.
4. The endpoint only works while the admin table is empty. After the owner account is created, setup permanently closes.
5. Sign in at `/admin`.

## Store operations and safeguards
- Product prices, pack labels and stock are entered by the owner in the admin area; no prices or stock are pre-filled.
- Order totals are calculated from current database prices, never from browser-supplied amounts.
- Order items retain immutable product/pack/price snapshots.
- Stock is reserved transactionally when an order request is accepted; cancelling an order restores stock through a database trigger.
- Customer checkout creates an order request only. No payment is collected or marked paid.
- Daraja STK Push must remain disabled until Safaricom credentials, callback URL, and server-to-server transaction verification are configured and tested.
- Delivery fees, service areas, business hours, collection instructions, returns/refunds, privacy and terms are configurable in Admin → Settings. Delivery is disabled until a real whole-KSh fee is entered and saved.
- Product names can share multiple pack variants; each variant has independently editable pack label, price, stock and active state. Product photographs can be uploaded or replaced from the admin catalogue.
- Never put Cloudflare, Daraja, or setup secrets in browser code or Git.

## Current scope
The storefront, cart, order-request API, admin sign-in, product entry, R2 product-image upload/delivery, order overview, D1 schema, and stock-reservation safeguards are implemented. Local API tests confirmed catalogue reads, database-priced order creation, stock reservation, rejection of an over-stock order, stock restoration on cancellation, and the public-order rate limit. Admin order transitions are restricted to valid forward steps. The production Worker is not deployed and no owner account, real product catalogue, Daraja credentials, delivery configuration, customer accounts/loyalty, or review moderation has been configured.
