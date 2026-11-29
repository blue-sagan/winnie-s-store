# Winnie's Store

Premium Kenyan Mwea Pishori rice e-commerce for **Winnie wa Mwea Pishori**.

**Brand line:** From Mwea With Love – Quality Rice, Honest Prices, Family Always.

## Infrastructure
- Cloudflare account: MELYQRA
- Cloudflare D1 database: `winnie-store`
- Cloudflare R2 bucket: `winnie-store-assets`
- Primary region: APAC
- Application architecture: Cloudflare Workers + D1 + R2 (KV/Queues only where justified)

## Business details
- Location: Mwea, Kirinyaga County, Kenya
- WhatsApp: +254 724 631605
- Email: kathuriwinfred1984@gmail.com
- Instagram: https://www.instagram.com/winnybaibe_?hvrq=a29tMnU4bmd2NGdk
- Facebook: https://www.facebook.com/share/1MkHbvqkex/

## Important implementation rules
- Use KSh (KES); store monetary values as integer minor units.
- Do not invent product prices, available pack sizes, stock, delivery charges, testimonials, certifications, or business history.
- Admin-managed product catalogue and inventory.
- Verify payment callbacks server-side before marking an order paid.
- Never expose payment secrets in browser code.
- Build and test before production deployment.
