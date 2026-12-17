# Gurk Collectibles web shop

Own web shop for Gurk Collectibles (Pokémon singles, graded and sealed, Grafton NSW). **Not launched.** It stays private and unindexed until the eBay business justifies it (rulebook C6, review mid-2027). Everything runs on free tiers until then.

## Stack
- Next.js (App Router) + TypeScript + Tailwind
- Planned: Cloudflare Workers hosting (OpenNext), Neon Postgres + Drizzle, Stripe Checkout, R2 for photos

## Phases
1. **Catalogue** (this) — home, shop + categories, product pages, about, shipping and returns, we buy collections, contact. Products come from the Inventory Sheet (In stock and Listed rows, never Keep (PC)); only safe fields are shown, never cost or notes.
2. **Google Sheet sync + admin dashboard** — `/admin` reads the Inventory Sheet (the Sheet stays master) and shows stock value, sales vs the sell-down plan, profit after fees and GST, sell-through, coins left and today's 5 items to list. `/admin/items` edits an item (name, condition, public Description column, up to 5 photos in order), adds another unit (copies the row as `<SKU>-2`, `-3`, ...), and removes an item from the site (status **Removed**: hidden, row kept, not counted as stock).
3. Checkout — Stripe (test mode until the live key is set), postage tiers, GST tax invoices, orders written back to the Sheet.
4. eBay link — sold on one channel ends the listing on the other.
5. Launch check.

## Run it
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # vitest
npm run build
```

## Test on GitHub
- **CI:** every PR and push to `main` runs type check, lint, tests and build (`.github/workflows/ci.yml`). Free for private repos within GitHub's monthly Actions minutes.
- **Codespaces:** Code → Codespaces → Create codespace on this branch. It installs everything; run `npm run dev` and the site opens in a browser tab. Free within the monthly Codespaces hours. Stop the codespace when done.

## Cloudflare (free Workers plan)
Built with [OpenNext](https://opennext.js.org/cloudflare). Config: `wrangler.jsonc`, `open-next.config.ts`.

Connect once in the Cloudflare dashboard: **Workers & Pages → Create → Import a repository → gurk-collectibles-web**, then set
- Build command: `npm run cf:build`
- Deploy command: `npx opennextjs-cloudflare deploy`
- Non-production branch deploy command: `npx opennextjs-cloudflare upload` (gives each PR branch its own preview URL)
- Settings → Variables and Secrets: add secret `PREVIEW_PASSWORD`

Locally: `npm run cf:preview` runs the Worker build on http://localhost:8787.

## Config (`.env.local`, see `.env.example`)
| Var | Use |
|---|---|
| `SITE_LIVE` | `true` only at launch. Otherwise pages are `noindex` and show a preview banner |
| `PREVIEW_PASSWORD` | Basic-auth password for the private preview (any username). Empty = open (local dev) |
| `ADMIN_PASSWORD` | Basic-auth password for `/admin`. Unset = `/admin` closed except in `next dev` |
| `INVENTORY_SOURCE_URL`, `INVENTORY_TOKEN` | Apps Script feed of the Sheet (setup steps in `scripts/apps-script/Code.gs`). Unset = sample data |
| `SITE_URL` | Public base URL for canonical links and the sitemap (default: the workers.dev address). Set to the domain once connected |
| `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` | Meta-tag verification codes for Search Console and Bing Webmaster Tools |
| `ABN` | Your ABN, shown in the footer, About page and tax invoice (read at runtime) |
| `FREE_SHIPPING_OVER` | Free postage when items total at least this, default `199`; `0` turns it off. Used by checkout and every message on the site |
| `AFTERPAY` | `true` after Afterpay is enabled in Stripe: shows "4 interest-free payments of $X" on product pages and the cart. Payment methods themselves (cards, Apple Pay, Google Pay, Afterpay) are switched on in the Stripe Dashboard; checkout uses whatever is enabled there. |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_…` while testing). Add as a Cloudflare **secret**, never commit it |
| `STRIPE_WEBHOOK_SECRET` | Signing secret (`whsec_…`) of the webhook below. Cloudflare secret |
| `CHECKOUT_OPEN` | `true` shows the cart and checkout (needs `STRIPE_SECRET_KEY`). Add as a secret so it can be flipped without a deploy. With `SITE_LIVE=true` it also needs a live key (`sk_live_` or `rk_live_`); with a test key buy buttons stay on eBay |
| `CHECKOUT_TEST_ON_LIVE` | `true` lets a test key open checkout on the public site, for a short owner test only. Remove it afterwards |
| `EBAY_ONLY_CATEGORIES` | Categories shown but sold on eBay only (default `none`: everything sells on the site; e.g. `coins` to send coins to eBay) |
| `PROMO_CODES` | Promo code box on Stripe Checkout (default on; `false` hides it). Make codes in Stripe → Product catalogue → Coupons |
| `POKEMONTCG_KEY` | Optional free pokemontcg.io key: raises the rate limit for Admin → Add card lookup |
| `FX_USD_AUD`, `FX_EUR_AUD` | Rates the card lookup uses to turn TCGplayer (USD) / Cardmarket (EUR) prices into AUD (defaults 1.52 / 1.77) |
| `PRICE_MARKUP` | Markup on the looked-up market price for the suggested list price (default `0.10`, rounded up to .99) |
| `SHIP_LETTER`, `SHIP_TRACKED`, `SHIP_SIGNATURE` | Postage charged per tier, GST-inclusive AUD (defaults 3.50 / 11 / 16) |

## Checkout (Stripe)
1. Stripe dashboard → Developers → Webhooks → Add endpoint: `https://<site>/api/stripe/webhook`, events
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`,
   `checkout.session.async_payment_failed` (the last one only matters if a delayed payment method such as bank debit is on).
2. Cloudflare → Worker → Settings → Variables and Secrets: add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CHECKOUT_OPEN=true`.
3. Flow: the cart re-reads the Sheet, checkout marks items **Reserved** for 30 minutes (all at once, under the Apps
   Script lock, before the Stripe session is made, so two buyers can't pay for the same one-off card), the webhook marks
   them **Sold** (price, date, Stripe fee, order id in Notes) or puts them back when the session expires (only rows
   still Reserved, so an item marked Sold or Removed by hand meanwhile stays that way).
   End the matching eBay listing the same day (rule C5). `/order/success` is the buyer's tax invoice.
4. Test card (test keys only): 4242 4242 4242 4242, any future date and CVC. The cart shows this note only while the key is a test key.

### Going live
Test and live mode in Stripe have separate keys and separate webhooks, so both secrets change together.
1. Stripe: finish account activation (business details, bank account for payouts) and check the public business name
   and statement descriptor under Settings → Business → Public details.
2. Stripe, with **Test mode off**: Developers → API keys → copy the live secret key (`sk_live_…`, or a restricted `rk_live_…`).
3. Stripe, with Test mode off: add the webhook from step 1 again (same URL and events) and copy its live `whsec_…`.
4. Cloudflare → Worker → Settings → Variables and Secrets: replace `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`
   with the live values (as secrets), keep `CHECKOUT_OPEN=true`, and delete `CHECKOUT_TEST_ON_LIVE` if set.
5. Buy one cheap item with a real card, check it shows as Sold in the Sheet and in `/admin/orders`, then refund it in Stripe.

## Google Shopping feed

`/feeds/google.xml` lists every item a shopper can buy here (priced, with a photo, not eBay-only) in
Google Merchant Center's RSS format. Add it in Merchant Center as a scheduled fetch (daily). Cost, notes
and market value never appear in it.

## Business rules baked in
- Prices are GST-inclusive AUD; GST shown as price ÷ 11 (rule P2).
- Postage tiers: under $20 letter, $20+ tracked, $100+ tracked with signature and insurance (rules D1, D2).
- Listing titles follow rule L1; SKUs match the tracker.
- Sample prices in `products.json` are about 6% under Collectr market value (rule P5) and are placeholders.
