# Kitcomart Customer API

This documentation describes the implemented `/api/v1` foundation, catalog, and cart endpoints. Checkout, orders, profile, addresses, and notifications are not yet available over REST.

## Audited architecture

- Next.js `16.2.12` App Router, React `19.2.4`, TypeScript `5.9.3`, Prisma `7.9.1`, Better Auth `1.7.30`, `@better-auth/expo` `1.7.30`, and Zod `4.4.3` are selected by the package manifest and lockfile.
- The customer storefront uses server-rendered repository reads and server-action mutations. The admin plane remains separate.
- Existing API routes include `/api/auth/[...all]`, `/api/contact`, `/api/db-health`, and `/api/uploadthing`, plus the versioned `/api/v1/health`, `/api/v1/home`, `/api/v1/categories`, `/api/v1/products`, and `/api/v1/products/{slug}` routes.
- Product visibility, category visibility, and banner scheduling are enforced by existing customer repositories. The new catalog handlers call those repositories/services and map results into explicit DTOs.
- The existing proxy redirects browser page requests without a session cookie. `/api/v1` now passes through so handlers can return JSON and apply explicit authorization.
- `src/lib/auth.ts` registers the Better Auth Expo plugin with `expo()` and configures the app's trusted origins. Native-client integration, secure storage/cookie forwarding, and callback/session lifecycle tests remain pending; no custom JWT contract is implemented.

## Implemented endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/v1/health` | Public liveness response only; it does not probe dependencies. |
| GET | `/api/v1/home` | Public active banners, customer categories, and homepage product sections. |
| GET | `/api/v1/categories` | Public active categories; optional `search`. |
| GET | `/api/v1/products` | Public product search/filter/sort/page. |
| GET | `/api/v1/products/{slug}` | Public active product detail by slug. |
| GET | `/api/v1/cart` | Get the authenticated customer's cart. |
| POST | `/api/v1/cart/items` | Add a product or selected variant to the cart. |
| PATCH | `/api/v1/cart/items` | Set a cart item's quantity. |
| DELETE | `/api/v1/cart/items` | Remove a cart item. |

Cart endpoints require an authenticated customer session. The mobile app forwards its Better Auth session cookie; cart ownership is resolved from that session. Cart prices and totals are calculated by the server.

## Notable limitations

- Catalog prices are serialized as two-decimal strings with `currency: "PKR"`; clients must not calculate authoritative totals.
- Product list `minPrice`/`maxPrice` filters and price sorting use regular catalog prices. For variant products, filtering matches an active variant's regular price; sale prices are returned separately.
- Variant stock counts are not exposed. Variant availability is a boolean. Simple products have no stock field, so availability is returned as `untracked` rather than invented.
- Categories are a small ordered taxonomy and currently return all matching active categories; category pagination is not implemented.
- No shared rate-limit store is configured. Add deployment-backed rate limiting before production traffic rather than relying on per-process memory.
- The existing `/api/db-health` route returns raw database error messages; it is not part of this versioned API and should not be exposed publicly without a separate hardening change.

See [openapi.yaml](./openapi.yaml) for the machine-readable OpenAPI 3.1 specification. See [AUDIT.md](./AUDIT.md) for the Phase Zero findings and implementation sequence. See [API_CONTRACTS.md](./API_CONTRACTS.md), [CATALOG.md](./CATALOG.md), and [ERROR_CODES.md](./ERROR_CODES.md) for the human-readable wire contracts.