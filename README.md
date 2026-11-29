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
- Custom admin authentication: PBKDF2 password derivation, hashed random sessions, secure HttpOnly cookies, CSRF protection, login throttling, one-time administrator invitations, password-reset tokens and audit records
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
The initial D1 schema is in `migrations/0001_initial.sql`; follow-up schema changes are in `migrations/0002_public_order_rate_limits.sql` and `migrations/0003_admin_security.sql`. Apply all migrations in order with:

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

## Additional administrator accounts
Only an active owner can create administrator invitations. In Admin → Team, invite `superadmin@melyqratech.site` with the `Owner — full access` role to create the requested separate second administrator login. The invitation is single-use, expires after 72 hours, and the invited administrator creates their own password (minimum 14 characters). Do not share passwords. Owners can disable another administrator and revoke that administrator's active sessions.

## Administrator password reset and transactional email
Password reset is implemented with single-use, 30-minute tokens. It sends through Resend and remains disabled until the store has a verified sender domain and these Worker secrets are configured:
- `RESEND_API_KEY`: Resend API key, stored only as a Worker secret.
- `EMAIL_FROM`: sender identity on a domain verified in Resend, e.g. `Winnie's Store <support@your-verified-domain>`.

The GitHub Actions deployment workflow expects the matching repository secrets `RESEND_API_KEY` and `EMAIL_FROM`, as well as `CLOUDFLARE_API_TOKEN` and `ADMIN_SETUP_TOKEN`. Never paste secrets into chat, source files, or commit history. Copy `.dev.vars.example` to `.dev.vars` for local development and replace the placeholders only with local test values.

## Privacy, terms and discovery
- Public pages: `/privacy.html` and `/terms.html`; the policy reflects the current guest-checkout/no-online-payment state and the current data collected.
- Customer accounts are not currently offered. Customers can request access/correction/deletion of associated customer/order data using the published support email/phone; requests must be identity-verified and may be subject to legal retention requirements.
- `/404.html` is the custom not-found page. The Worker explicitly routes known SPA deep links while unknown paths use the 404 page.
- `/robots.txt` and `/sitemap.xml` are published. Verify the live domain in Google Search Console and submit the sitemap after production deployment.
- Browser favicon and Open Graph/social preview metadata are configured. The current Open Graph artwork is SVG; replace with a PNG/JPEG preview if a target social platform does not render SVG previews.

## Production controls still requiring owner configuration
- Add and verify the sender domain in Resend, then set the two email secrets above and test request → email delivery → expiry → password update → login end to end.
- Set GitHub repository secrets for the Cloudflare deploy workflow. No production deployment is performed automatically.
- Configure a daily off-site D1 export/restore drill and Cloudflare account billing alerts/limits. Cloudflare Worker observability logs/traces are enabled; no third-party analytics/error-monitoring vendor is configured yet.
- Daraja remains inactive. A real live payment cannot be tested until Safaricom production credentials, a registered Till/Paybill, callback endpoint and merchant approval are supplied. Never mark an order paid without verified callback reconciliation.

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
The storefront, cart, order-request API, admin sign-in, product entry, R2 product-image upload/delivery, order overview, administrator invitation and password-reset endpoints, public privacy/terms pages, custom 404, sitemap/robots, D1 schema and stock-reservation safeguards are implemented. Local API tests confirmed catalogue reads, database-priced order creation, stock reservation, rejection of an over-stock order, stock restoration on cancellation, and the public-order rate limit. Admin order transitions are restricted to valid forward steps. The production Worker is not deployed and no owner account, real product catalogue, Daraja credentials, delivery configuration, customer accounts/loyalty, or review moderation has been configured.
