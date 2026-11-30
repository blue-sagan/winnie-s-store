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
- Production storefront: https://winniesstore.melyqratech.site
- Cloudflare Workers API; public site files are stored in the existing R2 bucket under `site/`, while product photos use the separate `products/` prefix
- Cloudflare D1 database: `winnie-store`
- Cloudflare R2 media bucket: `winnie-store-assets`
- Custom admin authentication: PBKDF2 password derivation, hashed random sessions, secure HttpOnly cookies, CSRF protection, login throttling, one-time administrator invitations, password-reset tokens and audit records
- Installable PWA app shell with offline fallback; checkout/API requests remain online-only
- Android WebView app package in `android/`, using the same production URL and backend

## Local development
Requires Node.js 22.18+.

```bash
npm install
npm test
npm run dev
```

The Cloudflare project uses `cloudflare.config.ts`; do not add a Wrangler configuration file. Run `cf dev` for the Worker + Vite development environment.

## Database
The initial D1 schema is in `migrations/0001_initial.sql`; follow-up schema changes are in `migrations/0002_public_order_rate_limits.sql`, `migrations/0003_admin_security.sql` and `migrations/0004_privacy_analytics.sql`. Apply all migrations in order with:

```bash
cf d1 migrations apply <DATABASE_ID>
```

## First owner account
Admin access is invitation-only; there is no public admin registration.

1. Configure the Worker secret `ADMIN_SETUP_TOKEN` with a cryptographically random value of at least 32 bytes. Never commit or reuse it.
2. Give the owner the one-time setup URL `https://YOUR-STORE-DOMAIN/admin/setup#setup=YOUR_ONE_TIME_SETUP_SECRET` over a private channel.
3. Winnie sets her own password on that page (minimum 14 characters). The browser sends the token only in the `X-Setup-Token` header; it is not sent in the URL request.
4. The endpoint only works while the admin table is empty. After the owner account is created, setup permanently closes.
5. Sign in at `/admin/login` (the shorter `/admin` URL also works). If no owner account exists yet, the login screen explains that the one-time owner setup must be completed before credentials can work.

## Additional administrator accounts
Only an active owner can create administrator invitations. In Admin → Team, invite `superadmin@melyqratech.site` with the `Owner — full access` role to create the requested separate second administrator login. The invitation is single-use, expires after 72 hours, and the invited administrator creates their own password (minimum 14 characters). Do not share passwords. Owners can disable another administrator and revoke that administrator's active sessions.

## Administrator password reset and transactional email
Password reset is implemented with single-use, 30-minute tokens. It sends through Resend and remains disabled until the store has a verified sender domain and these Worker secrets are configured:
- `RESEND_API_KEY`: Resend API key, stored only as a Worker secret.
- `EMAIL_FROM`: sender identity on a domain verified in Resend, e.g. `Winnie's Store <support@your-verified-domain>`.

The current production deployment has `ADMIN_SETUP_TOKEN` configured directly in Cloudflare. The GitHub Actions deployment workflow expects repository secrets `CLOUDFLARE_API_TOKEN` (Workers Scripts Edit + D1 Edit, scoped to MELYQRA), `ADMIN_SETUP_TOKEN`, `RESEND_API_KEY`, and `EMAIL_FROM`. The daily backup workflow uses a separate `CLOUDFLARE_BACKUP_TOKEN` with D1 Edit permission. Never paste secrets into chat, source files, or commit history. Copy `.dev.vars.example` to `.dev.vars` for local development and replace the placeholders only with local test values.

## Privacy, terms and discovery
- Public pages: `/privacy.html` and `/terms.html`; the policy reflects the current guest-checkout/no-online-payment state and the current data collected.
- Customer accounts are not currently offered. Customers can request access/correction/deletion of associated customer/order data using the published support email/phone; requests must be identity-verified and may be subject to legal retention requirements.
- `/404.html` is the custom not-found page. The Worker explicitly routes known SPA deep links while unknown paths use the 404 page.
- `/robots.txt` and `/sitemap.xml` are published. Verify `winniesstore.melyqratech.site` in Google Search Console and submit `/sitemap.xml`.
- Browser favicon and Open Graph/social preview metadata are configured. The Open Graph and canonical URLs use the production custom domain. The current Open Graph artwork is SVG; replace with a PNG/JPEG preview if a target social platform does not render SVG previews.
- First-party aggregate analytics record page views, add-to-cart, checkout-start and order-submitted events with a 90-day retention window; Admin → Analytics shows the last 30 days. Browser runtime exceptions are sent to Cloudflare Worker observability logs with basic secret/URL redaction. Product image uploads are resized to a maximum 1,800 px and converted to WebP in browsers that support it; unsupported browsers fall back to the original upload.

## Production controls still requiring owner configuration
- Add and verify the sender domain in Resend, then set the two email secrets above and test request → email delivery → expiry → password update → login end to end.
- Set GitHub repository secrets for the Cloudflare deploy workflow. No production deployment is performed automatically.
- A scheduled GitHub Actions workflow now exports the production D1 database daily at 03:30 UTC and stores the SQL dump as a GitHub Actions artifact for 30 days. Configure the separate `CLOUDFLARE_BACKUP_TOKEN` repository secret with D1 Edit permission; download and periodically test restoring a backup in a separate non-production D1 database. Cloudflare Worker observability logs/traces are enabled; no third-party analytics/error-monitoring vendor is required for the current first-party instrumentation.
- Set Cloudflare account billing alerts/spend controls in the Cloudflare dashboard and any Resend usage limits in Resend. The app currently has no third-party AI API spend and no live payment provider calls.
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
The storefront, cart, order-request API, admin sign-in, product entry, R2 product-image upload/delivery, order overview, administrator invitation and password-reset endpoints, public privacy/terms pages, custom 404, sitemap/robots, D1 schema and stock-reservation safeguards are implemented. Local API tests confirmed catalogue reads, database-priced order creation, stock reservation, rejection of an over-stock order, stock restoration on cancellation, and the public-order rate limit. Admin order transitions are restricted to valid forward steps. The production Worker is deployed at `https://winniesstore.melyqratech.site`; D1 migrations 0001–0004 are applied, the R2-backed public site is live, and the custom domain is attached. The first owner account, real product catalogue, delivery configuration, verified email sender and Daraja credentials are not yet configured. Customer accounts/loyalty and review moderation are outside the current scope.

## Install Winnie’s Store as an app

### Installable web app (PWA)
The storefront is configured as an installable PWA with a standalone display mode, Android-sized PNG icons and an offline app-shell fallback. The production storefront is live at https://winniesstore.melyqratech.site:
- **Android / Chrome:** open the store URL, open the browser menu and choose **Install app** or **Add to Home screen**.
- **iPhone / iPad:** open the store in Safari, tap **Share**, then **Add to Home Screen**.

The storefront and product catalogue can be cached for a return visit; checkout, stock checks, administration and order submission still require an internet connection.

### Native Android APK
The `android/` folder contains a lightweight Android WebView app. It opens the same HTTPS store URL and uses the same Cloudflare API and database, so there is one catalogue and one order history. It supports admin image selection, Android back navigation and external links. It blocks clear-text traffic, mixed content and invalid TLS certificates.

A GitHub Actions workflow named **Build Winnie's Store Android APK** builds a directly installable debug APK whenever the Android wrapper/PWA shell changes on `main`. It can also be run manually:
1. Open GitHub → **Actions** → **Build Winnie's Store Android APK**.
2. Select **Run workflow** and keep version `1.0.0` (or choose a version).
3. When the build finishes, download the `winnies-store-android-1.0.0` artifact and extract `app-debug.apk`.
4. Transfer the APK to the Android device and install it. Android may ask you to allow installs from the file manager/browser used to open it.

The Android application ID is `ke.co.winniestore.app`. The workflow artifact is a debug-signed testing APK, not a Play Store release; a separately protected release-signing key and Play listing are required before public store distribution. The Android wrapper points to `https://winniesstore.melyqratech.site/` and uses the production Worker. The APK does not create a second database or bypass the existing server-side order and admin checks.
## Repository hygiene

The ProductOS attribution badge is not part of this store. `npm run build` removes any injected badge script before compiling; a Git pre-commit hook also strips it from HTML and stages the cleanup before each commit. The verification workflow checks that published HTML stays badge-free. Run `npm run prepare` after cloning to activate the local Git hook.
