# React Native Mobile App Migration Plan

## Purpose

This document defines an incremental plan for a customer-facing iOS and Android shopping app for kitcomart. It complements:

- [QUICK_COMMERCE_CONVERSION.md](./QUICK_COMMERCE_CONVERSION.md), which covers delivery, inventory, payments, fulfillment, and operations.
- [PRODUCTS_AND_VARIANTS_IMPROVEMENT.md](./PRODUCTS_AND_VARIANTS_IMPROVEMENT.md), which covers catalog quality and product/variant behavior.

The mobile app should reuse kitcomart server-side domain and data, not attempt to reuse the web UI. The existing Next.js storefront and admin remain supported.

## Goals and scope

### Initial product

Build a customer app with:

- Home, categories, product listing, search, and filters
- Product details and variant selection
- Guest and signed-in shopping carts
- Sign in, sign up, and account recovery
- Checkout and order placement
- Profile and delivery address
- Order history, order details, and in-app notifications

Use the existing delivery promise for the first release unless product requirements explicitly choose a quick-commerce pilot. Location-aware fulfillment, live rider tracking, substitutions, and delivery ETAs depend on the separate quick-commerce roadmap and should not be implied by the mobile UI before the backend supports them.

### Non-goals for the first release

- Replacing the customer website or building a mobile admin/rider application
- Duplicating business rules or connecting the app directly to PostgreSQL
- Offline checkout or authoritative offline prices/stock
- Promising real-time tracking, push notifications, payments, or location-based serviceability before their server/provider integrations exist

## Current starting point

- The project is a Next.js App Router application with TypeScript, Prisma/PostgreSQL, Better Auth, server actions, and repository/service layers.
- The customer web interface is built with web components and Tailwind/shadcn patterns. Rebuild screens with native components rather than trying to share DOM-based UI.
- Customer operations such as cart, checkout, profile, orders, and notifications currently call server actions. The API routes do not provide a complete customer REST API.
- Guest cart identity currently relies on the `blinkmart_cart_id` HTTP-only cookie. A native app cannot depend on the browser cookie flow.
- A guest-cart transfer service helper exists, but it is not called by the current sign-in or sign-up flows. Treat guest-to-account cart merge as unimplemented until it has an authenticated, tested entry point.
- Checkout currently requires an authenticated user. Guest browsing/cart can be supported, but guest order placement is not currently supported.
- Better Auth is configured for email/password and Google OAuth in the web application. A native session/token and OAuth redirect contract still needs to be selected and verified against the installed Better Auth version.
- Product and variant availability rules, variant retirement behavior, and stock consistency should follow the product/variant roadmap. Existing quick-commerce gaps remain backend/operations work, not app-only features.

## Current application analysis

Repository review date: 2026-12-11. This describes the current implementation, not a promised mobile capability.

### Existing customer experience

- Storefront routes cover home, product browsing/details, cart, checkout, login/signup/password recovery, profile, order list/detail, and in-app notifications. Supporting pages include about, contact, delivery information, FAQs, and legal content.
- Home and product pages load categories, products, brands, and active banners on the server through repositories. Product pages support search/filter inputs and product variants.
- The cart has guest and signed-in identities and supports add, quantity update, removal, and clear. Its web UI calls server actions; the server calculates cart totals and validates variant availability.
- Checkout submits delivery address fields to an authenticated server action. Orders have lifecycle status and address/item snapshots; customer order actions include list, detail, cancel, and reorder.
- Profile data stores one set of delivery-address fields. Notifications are persisted in-app records with read/dismiss actions; no device push-token registration is represented in the current schema.
- The admin plane is a separate web experience and is outside the first customer-app scope.

### Current backend boundary and gaps

The current API routes include Better Auth (`/api/auth/[...all]`), contact, UploadThing, and database health, plus a public versioned catalog API: `GET /api/v1/home`, `/api/v1/categories`, `/api/v1/products`, and `/api/v1/products/{slug}`. These routes provide home, category, product-list, and product-detail data. Cart, checkout, profile, order, and notification operations are not yet exposed as customer HTTP APIs. Some storefront page data is loaded directly from server-side repositories, while client mutations call Next.js server actions. A native app must not call those actions or access Prisma directly; build the remaining customer API handlers to authenticate, validate DTOs, call existing services, and enforce ownership.

| Existing behavior or data | Verified implementation detail | React Native consequence |
|---|---|---|
| Authentication | Better Auth client uses the web session flow; server session lookup reads request headers. Email/password and Google are configured. | Verify native token/session renewal, logout, and OAuth deep links against the installed Better Auth version before building account screens. |
| Guest cart | Browser action creates an opaque UUID in an HTTP-only `blinkmart_cart_id` cookie and stores it as the cart `sessionToken`. | Design a native guest-cart credential and scoped API; do not send the web cookie name or trust a cart ID as authorization. |
| Cart transfer | `handleGuestCartTransfer` and repository merge logic exist, but no current call site wires them into login/signup. | Add and test the API merge operation; define behavior for duplicate lines and stock changes. |
| Catalog | Public versioned `GET /api/v1/home`, `/api/v1/categories`, `/api/v1/products`, and `/api/v1/products/{slug}` routes provide home, category, product-list, and product-detail data. | Reuse these catalog endpoints; build the remaining customer APIs for cart, checkout, profile, orders, and notifications. |
| Inventory | `ProductVariant` has `stockQuantity`; `Product` has no simple-product stock field. The order service's explicit stock check is for variants. | Resolve simple-product availability/stock policy before presenting authoritative stock or promising mobile availability. |
| Checkout and payments | The place-order input contains delivery/address fields; the `Order` model has no payment method, payment status, or provider reference. | Preserve only confirmed checkout/payment behavior. Payment selection or online payment needs explicit product and backend work. |
| Profile and addresses | `UserProfile` stores one address; orders snapshot the submitted delivery address. | First release can edit/use one address; multiple saved addresses require a data/API change. |
| Notifications | User notifications are stored and managed in-app. No device-token model or push registration route is present. | In-app notifications can be exposed through the API; push remains a separate backend/provider project. |

### Recommended migration mapping

| Web surface | Native screen/flow | Server work required |
|---|---|---|
| Home, products, product detail | Shop tab, search, category/product lists, product detail and variant picker | Reuse the existing versioned catalog endpoints and DTOs; build the remaining customer APIs and preserve server-side availability and pricing. |
| Cart server actions | Cart tab and guest/account cart | Cart endpoints, guest credential lifecycle, ownership checks, and guest merge on sign-in. |
| Login/signup/password flows | Native account screens | Native-compatible Better Auth session and OAuth contract, secure credential storage, and recovery deep links. |
| Checkout action | Address review and place-order flow | Authenticated endpoint, current price/availability revalidation, retry/idempotency behavior, and documented payment scope. |
| Profile, orders, notifications | Account, order history/detail, in-app notification screens | Authenticated DTO endpoints with per-user ownership checks; preserve cancel/reorder rules. |
| Content/legal pages | Native informational screens or external links | Decide which content needs a native route; no need to port admin screens. |

The lowest-risk route is therefore a native client over a new customer API that delegates to the existing services, not a UI rewrite that reaches into the Next.js app or database. Keep API contracts explicit so web and mobile can continue to evolve independently.

## Recommended architecture

```text
Customer mobile app (React Native / TypeScript)
  - Native navigation and screens
  - API client, request validation, and UI state
  - Secure storage for credentials/session material
  - Non-authoritative cache for catalog and account data

Versioned customer API (Next.js route handlers or a dedicated service)
  - Authentication and authorization
  - Stable request/response contracts
  - Input validation, rate limiting, and error mapping
  - Calls existing domain services

Domain services and repositories
  - Catalog, cart, checkout/order, profile, and notifications
  - Authoritative prices, stock, permissions, and order state

PostgreSQL / Prisma
```

### App location and tooling

Start with a separate React Native application package in the repository only after verifying the package manager and native build setup. Expo with TypeScript is a reasonable default for accelerating iOS/Android delivery, subject to confirming compatibility with required native dependencies (OAuth, push, maps, and any payment SDK).

Keep the Next.js app independently deployable. Do not share web-only components. Share only small, environment-neutral domain types or schemas when their dependencies are genuinely compatible; the API contract, not shared implementation details, is the integration boundary.

## API contract to build before feature screens

Expose a stable `/api/v1` customer API. Route handlers should authenticate the caller, validate every payload, call existing services, and return explicit error codes. Do not expose Prisma models directly or accept client-calculated totals, stock, roles, or order status as authoritative.

| Area | Suggested operations | Notes |
|---|---|---|
| Auth | sign up, sign in/out, session, password reset, OAuth start/callback | Define native-compatible session renewal, revocation, and redirect handling first. |
| Catalog | home content, categories, product list/detail, search | Support filters, sort, pagination, and stable product/variant identifiers. |
| Cart | get, add, update quantity, remove, merge guest cart | Define anonymous cart credentials and authenticated cart merge behavior. |
| Profile | get/update profile, list/create/update/delete addresses | Current profile supports one address; multiple saved addresses require model/API work. |
| Checkout | validate cart/availability, place order | Server calculates totals and rechecks stock; order placement requires sign-in unless guest checkout is deliberately added. |
| Orders | list, detail, cancel where allowed | Return purchase-time snapshots and current permitted lifecycle state. |
| Notifications | list, mark read | Device registration and push delivery are separate additions. |

### Response conventions

- Return documented JSON DTOs rather than database records.
- Use consistent success and error shapes with machine-readable codes and field-level validation details.
- Use appropriate HTTP status codes for authentication, validation, unavailable products/variants, stock conflicts, missing resources, and unexpected server errors.
- Keep prices decimal-safe (for example, serialized decimal strings or integer minor units with an explicitly documented currency); do not use binary floating-point as the source of truth.
- Define pagination and API versioning before catalog/order lists are consumed by the app.
- Include request/correlation IDs in server logs and error responses where appropriate, without exposing secrets or sensitive provider data.

## Mobile authentication and guest identity

Before implementing the login screen, document and test the complete native auth lifecycle:

1. Email/password sign-up and sign-in from the app.
2. Google OAuth using the chosen supported native redirect/deep-link flow.
3. Session renewal, logout/revocation, expiry, and account switching.
4. Secure persistence using the platform keychain/keystore via a maintained React Native library; do not put long-lived credentials in ordinary app storage or logs.
5. Authenticated API requests without assuming browser cookies.

For guest carts, issue an opaque, unguessable guest-cart credential and scope it to cart endpoints. Store it using suitable secure storage, rotate/revoke it where practical, and merge it into the signed-in cart on login. Validate ownership server-side; never trust a cart ID alone as authorization. Preserve the current behavior that checkout requires sign-in unless product explicitly approves guest checkout and its order-contact/recovery requirements.

## Customer app navigation and screen flows

Recommended primary navigation:

- **Shop:** home, category/product lists, search, product detail
- **Cart:** guest or account cart, quantity changes, unavailable-item recovery
- **Orders:** authenticated order list and detail
- **Account:** sign-in/profile, addresses, notification preferences

Core flow:

1. Browse catalog without an account.
2. Select a product and, where needed, a purchasable variant.
3. Add the exact product/variant identifier to the cart; display server-returned price and availability.
4. Sign in when proceeding to checkout and merge guest cart.
5. Review the server-validated cart, address, and delivery terms.
6. Submit once with retry-safe behavior; show actionable stock/validation errors.
7. Display order confirmation and server-backed order details/status.

Include loading, empty, offline, expired-session, validation, unavailable-product, and retry states. Mobile cache may improve responsiveness but must not authorize checkout or override current server prices, stock, or order status.

## Cross-cutting requirements

### Reliability and security

- Require authentication and resource ownership for protected operations. Keep public catalog reads unauthenticated and limited to public data; allow guest-cart operations only with an opaque, scoped guest-cart credential and authorize each operation against that credential.
- Validate inputs server-side and apply request-size limits and rate limits to auth, search, cart, and order endpoints.
- Make order placement safe against duplicate taps/retries, using an idempotency strategy appropriate to the existing order service.
- Recheck prices, product/variant state, and stock on the server at cart validation and order placement.
- Never include database credentials or private provider keys in the app bundle.
- Use HTTPS in production; configure allowed origins for web clients without relying on CORS as mobile API authorization.
- Avoid logging access tokens, passwords, full addresses, or payment secrets.

### Accessibility, performance, and quality

- Support screen readers, dynamic text sizing, adequate touch targets, and platform navigation conventions.
- Optimize product imagery and paginate large lists; measure cold start and key-screen performance on representative devices.
- Test supported iOS/Android versions and real-device OAuth/deep-link behavior.
- Keep checkout usable on slow or intermittent networks and communicate when a request's outcome is unknown; provide a safe status refresh rather than blindly placing a duplicate order.

### Push notifications

Treat push as a separate capability from the existing in-app notification list. Add device registration, token lifecycle/removal, permission prompts, server-side user/device association, and deep links only when provider delivery and notification preferences are implemented. The app must remain usable when permission is denied or push delivery fails.

## Delivery phases

### Phase 0: contract and decisions

- Confirm launch scope: existing delivery model or quick-commerce pilot.
- Choose app tooling and repository/package layout.
- Verify Better Auth support and select native session/OAuth behavior.
- Define API DTOs, error codes, versioning, guest-cart credential, and order idempotency behavior.
- Identify address, simple-product stock, and catalog lifecycle dependencies from the existing roadmaps.

**Exit criteria:** API/auth decisions are documented; a native client can authenticate, call a protected test endpoint, and recover from expiry on iOS and Android.

### Phase 1: API foundation

- Build the remaining customer endpoints for cart, profile, checkout, orders, and notifications; reuse the existing versioned catalog endpoints.
- Reuse existing service and validation layers where possible; add service behavior only where mobile requirements expose a real gap.
- Add explicit API tests for auth, validation, ownership, guest-cart isolation/merge, stock conflicts, and error shapes.
- Keep server actions for the web storefront; do not make mobile depend on them.

**Exit criteria:** Contract tests cover the customer API and all critical operations remain server-authoritative.

### Phase 2: browse and cart

- Establish app shell/navigation, catalog browsing/search, product detail, and variant selection.
- Implement guest cart, signed-in cart, merge, and unavailable-item recovery.
- Verify displayed variant, price, and availability correspond to the cart line.

**Exit criteria:** A user can browse and build a correct cart on both platforms, with network errors and catalog changes handled clearly.

### Phase 3: account and purchase

- Implement email/password and Google auth, profile/address, cart review, and signed-in checkout.
- Handle validation, stock changes, duplicate submission, and uncertain network outcomes.
- Build order confirmation, history, and detail screens.

**Exit criteria:** A test purchase produces one server-authoritative order, and the same order is visible in web/admin and mobile.

### Phase 4: release readiness

- Add in-app notifications; add push only if backend/device delivery is ready.
- Complete accessibility, performance, privacy, analytics-consent, and crash monitoring reviews.
- Test account deletion/data handling requirements, store disclosures, production OAuth settings, and staged release/rollback.

**Exit criteria:** Release checklist, support/incident process, and platform store requirements are met; production API and app versions are observable.

### Later: quick-commerce capabilities

Location serviceability, location-specific availability, reservations, payment provider integration, expanded order events, picking/rider workflows, and live tracking should follow the corresponding quick-commerce phases. Do not present these as available until the server, data model, operations, and failure handling are implemented.

## Testing strategy

- **API:** contract/schema tests; auth and resource ownership; guest credential isolation; validation/error codes; idempotent order placement; cart merge; stock/price revalidation.
- **Domain regression:** existing product, cart, and order tests remain green; add tests where mobile API changes expose missing invariants.
- **App unit/component:** API client, session expiry, cart state, variant selection, form validation, and error rendering.
- **End-to-end:** guest browse → add to cart → sign in → merge → checkout → order detail; OAuth/deep links on real devices or suitable device farms.
- **Release checks:** iOS and Android builds, accessibility smoke tests, offline/slow-network behavior, and staged rollout monitoring.

## Decisions to record before implementation

| Decision | Recommended default |
|---|---|
| First release delivery model | Preserve current delivery promise; treat quick commerce as a separate rollout. |
| Client platform | React Native with TypeScript; evaluate Expo against required native SDKs before committing. |
| App deployment | Separate customer app package; keep web/admin deployment unchanged. |
| API boundary | Versioned customer HTTP API calling existing server-side services. |
| Guest checkout | Not in initial scope; sign-in remains required to place an order. |
| Native auth | Select a supported Better Auth/native token and OAuth redirect flow after version-specific verification. |
| Push notifications | Defer until device registration, provider delivery, and deep-link handling are ready. |

## Definition of done for the first mobile release

- iOS and Android users can browse products, choose variants, and manage guest/authenticated carts.
- Sign-up/sign-in and Google OAuth work through the agreed native session flow.
- Guest carts merge safely at sign-in; checkout clearly requires authentication.
- Server API owns prices, availability, validation, stock changes, and order creation.
- A completed purchase appears consistently in the web/admin experience and mobile order history.
- API and app tests cover core purchase behavior, retries, expired sessions, and stock changes.
- Accessibility, privacy, release monitoring, and store submission requirements are reviewed.
