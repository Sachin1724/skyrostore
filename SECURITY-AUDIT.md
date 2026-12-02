# Security and architecture audit

Date: 2026-12-02. Commit: d1902f3 plus working-tree changes.
Method: single-pass source review by one reviewer. This is **not** the multi-agent, six-phase `security-audit` workflow: there was no independent verification of findings and no sandboxed execution. Treat every item as source-grounded but unverified at runtime. Scope: payment, authentication, admin authorization, rate limiting, browser headers. Not covered: Medusa core, the Firebase auth module (`modules/firebase-auth`), shipping integrations, e2e behaviour, deployment infrastructure.

## Architecture as built

Browser → nginx → Next.js storefront (server routes under `src/app/api/*` proxy to Medusa) and Next.js admin (same pattern) → Medusa server/worker → Postgres (Supabase), Redis. Customers and staff hold an httpOnly JWT cookie (`customer_token`, `admin_token`, SameSite=Lax) that only the Next.js server reads and forwards as a bearer token. Medusa is the authority: it enforces auth, ownership and roles, so the Next.js admin screens are display-only gating. Redis backs cache, event bus, workflow engine, locking and rate-limit counters.

What is sound:

- Payment confirmation is double-checked. The browser path verifies the Razorpay HMAC (constant time); the webhook verifies the raw body HMAC. A payment is bound to a cart only through the session's `razorpay_order_id`, so a valid signature for one cart cannot complete another. Stock hold is released before completion, and paid-but-out-of-stock auto-refunds.
- Order, return and review ownership is enforced server-side (`require-order-owner`, `customer_id` checks, 404 not 403).
- Owner-only routes (refund, settings, promotions, users, invites) are gated in the backend, not just hidden in the UI.
- Production boot refuses weak or missing secrets. Client-IP forwarding is trusted only with a shared secret, and nginx overwrites `X-Real-IP`/`X-Forwarded-For` from `$remote_addr`.
- The anonymous visitor id cannot impersonate `cus_` or `user_` ids.
- Medusa's default `/store` auth middleware populates `auth_context` on all store routes, so routes that read `auth_context` without an explicit matcher still work as intended.

## Findings

No critical or high findings from this pass. Items are ordered by priority.

| # | Severity | Where | Issue | Fix |
|---|----------|-------|-------|-----|
| 1 | Medium | `apps/storefront/next.config.ts` | CSP is only `frame-ancestors`. There is no `script-src`, so any XSS has no second line of defence. The file already notes this as a deliberate gap for Razorpay/Firebase. | Ship a report-only CSP first (`Content-Security-Policy-Report-Only`), collect violations on staging through a full checkout and sign-in, then enforce with a nonce. |
| 2 | Low | `backend/src/api/middlewares/rate-limit.ts` | Counter is read-then-write, and the limiter fails open if the cache errors. A burst can exceed the limit, and a Redis outage removes brute-force protection on sign-in. | For `auth-*` buckets use Redis `INCR` with expiry, and fail closed (429) on cache error. Leave other buckets fail-open. |
| 3 | Low | `backend/src/api/webhooks/razorpay/route.ts` | If `x-razorpay-event-id` is missing the idempotency key falls back to `event_Date.now()`, which never dedupes. The signature still protects authenticity and `confirmRazorpayCart` is idempotent per cart, so impact is duplicate analytics rows. | Reject (400) a signed event with no event id. |
| 4 | Low | same file | `CREATE TABLE IF NOT EXISTS razorpay_webhook_log` runs on every webhook, and insert errors are swallowed with `.catch(() => {})`. A broken log table silently disables idempotency. | Move to a migration; log insert failures to Sentry. |
| 5 | Low | `storefront/src/app/api/revalidate/route.ts`, `backend/.../rate-limit.ts` | Shared secrets (`REVALIDATE_SECRET`, `STOREFRONT_PROXY_SECRET`) are compared with `!==` / `===`, not constant time. Network timing attack is impractical but the fix is one line. | `crypto.timingSafeEqual` on equal-length buffers. |
| 6 | Low | `admin/src/app/api/uploads/route.ts` | Upload type check uses the browser-declared `file.type`. Admin-only and SVG is excluded, so the blast radius is staff-controlled content. | Sniff the magic bytes (PNG, JPEG, WebP, `%PDF`) before forwarding. |
| 7 | Info | `storefront/src/app/api/auth/login/route.ts`, admin login | `request.json()` is not guarded; malformed JSON returns a 500 instead of a 400. Wrong credentials correctly return a generic 401. | `.catch(() => ({}))` as the Firebase route already does. |
| 8 | Info | cookies | `SameSite=Lax` on session cookies is adequate because state changes are POST/PUT/DELETE. Do not add state-changing GET routes. | Keep as policy. |

## Not verified, needs an owner check

- Redis and Postgres are reachable only from the private network (no public port in `docker-compose.yml` / cloud firewall).
- `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` list only your real origins in production.
- Razorpay dashboard: webhook secret matches `RAZORPAY_WEBHOOK_SECRET`, and `payment.captured` is the subscribed event.
- Backups (`backups/` is git-ignored) are encrypted and stored off-box.

## Service worker (added with this audit)

`apps/storefront/public/sw.js` caches only content-hashed `/_next/static/*` (cache-first) and images (stale-while-revalidate, capped at 120). Pages, `/api/*`, cart, checkout, account and all cross-origin calls bypass it, so no price, stock, cart or session is ever served from cache. Offline navigation falls back to `/offline.html`. It registers in production only. The risk to watch is a worker serving a broken build: bump `VERSION` in `sw.js` to purge, and `/sw.js` is served `no-cache` so a fix rolls out on next visit.
