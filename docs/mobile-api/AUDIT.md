# Phase Zero Repository Audit

Audit date: 2026-12-11. Findings are based on the current repository and installed dependencies; this is not a claim that later mobile API phases are implemented.

## Architecture summary

The app is a Next.js 16 App Router TypeScript application using React 19, Prisma 7/PostgreSQL, Better Auth 1.7.30, and Zod 4. Customer reads are served by server components and repository/service functions. Customer mutations use Next.js server actions. Admin pages/actions are in a separate route group and use their own authorization checks. Prisma access is generally isolated in `src/repositories/`; business rules are in `src/services/` and `src/lib/orders/`.

## Relevant existing files and reusable functions

| Area | Existing implementation |
|---|---|
| Framework routing | `src/app/`, `src/proxy.ts`; Next.js 16 route handler params are promises. |
| Authentication | `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/api/auth/[...all]/route.ts`; `auth.api.getSession({ headers })` is used by existing server actions. |
| Customer auth checks | `src/lib/authz.ts` provides `getSession` and `requireAdmin`; it does not provide customer API authorization. |
| Catalog | `src/repositories/product.repository.ts`: `listCustomerProducts`, `findCustomerProductBySlug`, `countCustomerProducts`; `src/repositories/category.repository.ts`: `listCustomerCategories`; `src/repositories/brand.repository.ts`: `listCustomerBrands`; `src/repositories/ad-banner.repository.ts`: `getActiveAdBanners`. |
| Catalog services | `src/services/product.service.ts`: `getCustomerProducts`, `getCustomerProductBySlug`, `getCustomerProductsCount`; `src/services/brand.service.ts`: `getEnabledBrands`. |
| Cart | `src/app/(app)/cart/actions.ts`, `src/services/cart.service.ts`, `src/repositories/cart.repository.ts`; helper `handleGuestCartTransfer` exists but current auth pages do not call it. |
| Checkout/orders | `src/app/(app)/checkout/actions.ts`, `src/services/order.service.ts`, `src/repositories/order.repository.ts`, `src/validations/order.ts`. Order creation is transactional and conditionally decrements variant stock. |
| Profile/notifications | `src/app/(app)/profile/actions.ts`, `src/services/profile.service.ts`, `src/app/(app)/notification/actions.ts`, `src/services/notification.service.ts`. |
| Existing tests | Node's built-in `node:test` through `tsx`; pure validation tests and database-backed service integration tests coexist. |

## Existing API routes

- `/api/auth/[...all]`: Better Auth handler.
- `/api/contact`: contact submission.
- `/api/db-health`: repeated database probes; current error payload can include raw database messages.
- `/api/uploadthing`: UploadThing handler.
- `/api/v1/home`, `/api/v1/categories`, `/api/v1/products`, and `/api/v1/products/{slug}`: public versioned catalog endpoints.
- `/api/v1/health`: public API liveness endpoint.

The versioned API currently covers public health and catalog reads plus authenticated cart operations. Checkout, order, profile, and notification API operations remain unimplemented. See the [API README](./README.md) for the current endpoint inventory.

## Existing behavior and missing API functionality

- Email/password signup, login, reset, and Google OAuth are configured for the web through Better Auth. There were no v1 auth/session/logout endpoints or native client integration.
- Mobile cart endpoints require an authenticated customer session and use the existing cart service. Guest-cart credentials are intentionally not exposed until a scoped, expiring, revocable native credential design is implemented.
- Web guest carts use an HTTP-only `blinkmart_cart_id` cookie containing a UUID, stored raw in `Cart.sessionToken`. The cookie has a 30-day lifetime; the database cart itself has no expiration field. A token is not accepted as a cart ID alone by design, but there is no separate scoped native credential, hash-at-rest strategy, or revocation mechanism.
- `handleGuestCartTransfer` looks up the guest cart by token and merges through `mergeCarts`. The merge loops item-by-item, does not revalidate stock/quantity, is not transactional, and deletes the guest cart after processing. It has no call site in current signup/login.
- Checkout requires an authenticated user. Server totals are calculated in order creation. Variant stock is rechecked and decremented transactionally; simple products have no stock field. Order placement has no idempotency key/record, so client retries can create duplicate orders.
- `UserProfile` stores one delivery address. Orders preserve an address snapshot. Multiple saved addresses need a schema/API design before implementation.
- Notifications are persisted in-app records. There is no device token or push-provider model.
- `Order` has no payment method, payment status, or payment-provider reference. The order input currently captures delivery/address fields; do not infer online payment support from storefront copy.
- No shared rate-limit backend is configured. An in-memory limiter would not reliably protect a horizontally scaled/serverless deployment.

## Better Auth native compatibility

`package.json` selects Better Auth `1.7.30` and `@better-auth/expo` `1.7.30`. `src/lib/auth.ts` registers `expo()` and trusts the app's `kitcomartapp://` origins, plus Expo development origins in development. This is the server-side foundation only: native-client integration, secure storage/cookie forwarding, and callback/session lifecycle tests remain pending. The native authentication phase must verify those flows against the configured server integration; it must not treat the plugin or trusted origins as proof of a working mobile client. The web session remains cookie-based; this audit does not define a custom JWT.

## Schema and deployment changes

- No database migration is required for Phase 1 or catalog Phase 2.
- A separate native guest credential table/fields with hash, expiry, and revocation are likely required for a secure native guest-cart design; preserve browser cookie behavior and migrate only after merge semantics are tested.
- Multiple addresses require a new address model and a compatibility plan for `UserProfile` and order snapshots.
- Retry-safe checkout likely needs an idempotency record with a unique scoped key and payload/result semantics, created transactionally with the order.
- Simple-product inventory requires a product/stock policy decision and schema change before exposing a definitive availability value.
- Push requires device registrations/provider configuration. Payment-provider state requires an explicit payment integration design.
- Production search/cart/checkout rate limiting requires a shared store or platform-level control not present in this repository.

## Risks to existing functionality

- The existing proxy redirects paths without a browser session cookie. `/api/v1` now passes through so route handlers can return JSON; protected future endpoints must enforce authentication and ownership themselves. Other API paths are unchanged.
- Catalog DTOs omit raw Prisma relations and exact stock counts. Simple product availability is `untracked`; clients must not infer stock.
- Price filters and price sorting use regular prices, not sale-effective prices. This is documented to avoid silently misrepresenting the behavior.
- The API does not add CORS as an authorization control; mobile authentication must be explicit.
- No customer API tests existed. New route tests are pure schema/DTO/helper tests; database-backed behavior still needs endpoint integration tests against a configured test database.

## Recommended sequence and current status

1. **Foundation and catalog:** shared envelopes/errors/request IDs, validation, auth helpers, pagination, home/categories/products endpoints, catalog DTO docs. Implemented in this change; no schema migration.
2. **Native authentication:** integrate the mobile client with the configured Expo server plugin, define secure storage/session behavior, and test callback/session lifecycle and device OAuth flows. Cart endpoints depend on this session integration.
3. **Cart:** authenticated mobile cart endpoints are implemented. Remaining work includes native-session integration tests, guest credentials and safe merge/revocation semantics, and browser regression coverage.
4. **Profile and addresses:** expose current single-address profile first; add multiple-address schema only after compatibility design.
5. **Checkout and orders:** validation, transactional price/stock rules, idempotency, history/detail/cancel/reorder endpoints.
6. **Notifications/release readiness:** in-app API first, then push as a separate provider-backed feature; add shared rate limiting, monitoring, contract tests, and security review.

Do not mark later phases complete until their tests exercise ownership, expiry/revocation, retries, and web/admin compatibility.