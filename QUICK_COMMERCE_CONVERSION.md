# kitcomart to Quick-Commerce Conversion Analysis

## 1. Executive summary

The project is already a substantial full-stack grocery e-commerce application. It has a Next.js 16 storefront and admin plane, Prisma/PostgreSQL persistence, Better Auth authentication, guest and logged-in carts, variants and inventory, checkout, order history, notifications, advertising banners, reports, and responsive grocery-focused UI components.

It is not yet a complete quick-commerce platform. The main conversion gap is operational: the application currently promises delivery within 24 hours, while a quick-commerce system must verify delivery eligibility from the customer's location, reserve and allocate inventory from a nearby fulfillment location, support fast checkout and payment, and expose live preparation/delivery progress.

Recommended target:

- 10-60 minute delivery where coverage and inventory allow
- One or more dark stores/fulfillment centers
- Location-based catalog and stock
- Live ETA and order tracking
- Fast cart and checkout
- Online payment plus cash/card-on-delivery
- Operational picking, rider assignment, and exceptions
- Promotions, refunds, substitutions, and low-stock behavior
- Real-time notifications

The existing architecture can support this conversion. The work is primarily data-model, fulfillment, checkout, and operations expansion rather than a rewrite.

## 2. Current implementation assessment

### Customer storefront

- Home page with categories, products, promotions, scheduled ad banners, and fresh/repeat shopping sections
- Product list and search with category and brand filters
- Product detail pages with variants
- Guest cart using an HTTP-only cookie and server-side cart data
- Logged-in user profile and saved delivery address
- Checkout with address capture
- Order history and order details
- In-app order and promotional notifications
- Authentication, Google OAuth, password recovery, informational pages

### Admin operations

- Dashboard metrics and reports
- Product, variant, category, and brand management
- Customer management
- Order filtering and status updates
- Advertising and homepage management
- Promotion notification broadcasting
- Revenue and sales reporting

### Technical architecture

- Next.js App Router with route groups for storefront, auth, and admin
- React 19 and TypeScript
- Prisma 7 with PostgreSQL
- Server actions and repository/service layering
- Zod input validation
- Better Auth
- Resend and React Email
- UploadThing for media
- Tailwind CSS 4 and shadcn-style components
- Recharts, TanStack Query, and React Hook Form

### Existing strengths

- Variant-level SKU, price, sale price, image, and stock
- Transactional variant stock decrement
- Eligible stock restoration on cancellation
- Purchase-time order item snapshots
- Guest and authenticated cart support
- Server-side authorization for the admin area
- Reusable repository, service, validation, and domain-type layers
- Variant and order unit tests

## 3. Quick-commerce gaps

| Area | Current state | Required change |
|---|---|---|
| Delivery promise | Fixed 24-hour delivery | Dynamic ETA by address and fulfillment location |
| Fulfillment | No warehouse/dark-store concept | Store/fulfillment-center inventory and allocation |
| Coverage | No geospatial serviceability check | Delivery zones, latitude/longitude, postal/area validation |
| Cart | Persistent server-side cart | Faster reserve/check-in-stock behavior and guest-to-user merge |
| Checkout | Address form and order placement only | Address selection, payment, coupons, contactless delivery, substitution preference |
| Payment | No payment model or provider integration | Payment intent, status, refund support, COD rules |
| Orders | Six broad lifecycle states | Picking and rider states with timestamps and exceptions |
| Inventory | Single product/variant stock | Fulfillment-location stock, safety stock, reservations, restock and audit |
| Search/discovery | Basic search and filters | Availability-aware search, ranking, recently bought, autocomplete |
| Customer experience | 24-hour delivery copy | ETA countdown, tracking timeline/map, replacement/cancellation choices |
| Admin | Manual status and stock management | Picking queue, packing, rider assignment, SLA and exception dashboards |
| Promotions | Ad banners and notification broadcasts | Coupons, cart rules, free delivery, minimum order and first-order offers |
| Reviews/support | Product rating UI exists with limited commerce behavior | Verified reviews, substitutions, refunds and support ticketing |
| Multi-channel operations | Web app only | Optional vendor/store app or real-time admin operations view |

## 4. Target customer journey

1. User enables or selects a precise delivery location.
2. The application determines whether the location is serviceable and selects the nearest suitable fulfillment center.
3. Products are filtered and ranked according to stock and ETA at that location.
4. User adds items to a cart.
5. Stock is checked before cart totals, checkout, and payment.
6. Checkout collects a saved or new address, payment method, delivery instructions, and substitution preference.
7. Inventory is reserved atomically and a payment is authorized/initiated.
8. The order transitions through:
   - PLACED
   - CONFIRMED
   - ASSIGNED_TO_STORE
   - PICKING
   - PACKED
   - ASSIGNED_TO_RIDER
   - OUT_FOR_DELIVERY
   - DELIVERED or FAILED
9. The customer receives real-time status, ETA, and delay notifications.
10. Delivery issues can produce partial fulfillment, refund, replacement, cancellation, or support case flows.

## 5. Data model changes

The following additions are recommendations and should be added through Prisma migrations.

### Delivery location and serviceability

Add:

- `Address` model instead of storing delivery fields only on `UserProfile` and `Order`
- Address label, latitude, longitude, landmark, and default address
- `DeliveryZone` or `FulfillmentZone`
- zone name, polygon/center/radius, active status, and minimum order
- `FulfillmentLocation` (dark store, depot, or vendor)
- location name, address, coordinates, status, capacity, and operating hours

Also replace the fixed checkout copy and single order `deliverySlot` with a location-calculated ETA.

### Fulfillment inventory

Add `Inventory` or `FulfillmentInventory`:

- fulfillment location
- product and optional variant
- quantity on hand
- reserved quantity
- safety stock
- last restocked date
- unique location-product-variant constraint

Keep an inventory audit model for quantity changes, reason, actor, source, and timestamp.

The current variant `stockQuantity` can remain as a temporary compatibility field during migration, but quick-commerce operations should read and reserve location-specific stock.

### Cart reservation

Add an optional reservation model or reservation fields:

- cart/order/cart item reference
- inventory reference
- quantity
- expiresAt
- status

At checkout:

- expire stale reservations
- reserve only currently available stock
- select a location and remaining ETA
- return precise quantity/out-of-stock conflicts

For high-volume operations, a short reservation TTL and transactional inventory updates are required.

### Order payments

Add `Payment`:

- order
- provider
- provider reference
- amount, currency, method
- status
- authorized/paid/failed/refunded timestamps
- failure reason

Add `Refund`:

- payment and order
- amount and reason
- status
- provider reference
- audit actor and timestamp

Add order fields:

- payment method/status
- fulfillment location
- rider/courier reference
- ETA and actual delivery timestamps
- delivery fee breakdown
- discount and tax breakdown
- cancellation/refund reason
- substitution preference

### Promotions

Add `Coupon` and `CouponRedemption`:

- code
- percentage or fixed amount
- minimum subtotal
- maximum discount
- usage limits
- validity
- first-order-only
- service zone restriction
- per-user redemption tracking

Optionally add `CartRule` for free delivery and bundle promotions.

### Riders and delivery

Add `Rider` or `Courier`:

- identity/status
- current location
- active assignment count
- phone and service zone

Add order assignment and event history models instead of deriving every timeline event only from the current status.

### Status expansion

Keep the existing lifecycle for compatibility and extend it:

- `ASSIGNED_TO_STORE`
- `PICKING`
- `PACKED`
- `ASSIGNED_TO_RIDER`
- `OUT_FOR_DELIVERY`
- `DELIVERED`
- `FAILED`
- `PARTIALLY_REFUNDED`
- `REFUNDED`
- `CANCELLED`

Replace code that creates a synthetic timeline with persisted status events.

## 6. Checkout and payment changes

### Delivery location

- Add location permission and map/manual address selection
- Detect serviceability before showing checkout
- Return no-coverage and outside-hours states
- Estimate ETA from the selected fulfillment location
- Support multiple saved addresses

### Checkout

- Collapse the 24-hour section into an ETA/arrival window
- Preselect saved address and payment option
- Validate phone and delivery instructions
- Show live subtotal, delivery fee, discount, tax, and total
- Block checkout if reservation expires or stock changes
- Support substitutions or "do not substitute"
- Provide a clear minimum order and serviceability state

### Payment

Integrate one provider initially, for example a hosted checkout or payment SDK, and add:

- idempotency keys
- server-created payment intent
- signed webhook verification
- atomic payment status updates
- COD enablement rules
- refunds and partial refunds
- retry-safe order creation

Never rely on a browser return URL for final payment confirmation.

## 7. Inventory and fulfillment changes

### Store allocation

For each order:

1. Resolve delivery address to an active zone.
2. Find candidate fulfillment locations.
3. Check location inventory and opening capacity.
4. Select the best location by stock coverage, ETA, and existing load.
5. Reserve stock atomically.
6. Calculate ETA.
7. Confirm or release reservation based on payment and order state.

### Picking operations

Add:

- Store/order picking queue sorted by SLA
- Item-level pick, substitute, missing, and damaged states
- Batch and barcode/SKU scan support
- Store manager stock adjustments
- Low-stock and out-of-stock dashboards
- Reconciliation for orders and refunds

### Stock behavior

- Decrement simple-product stock in addition to variants
- Stop hard-coded disabled product and brand stock assumptions
- Add safety stock to prevent overselling
- Use atomic transactions for order and stock updates
- Add restock and inventory adjustment audit records

## 8. Customer experience changes

Priority UX additions:

- Persistent delivery-location selector
- Availability-aware search results
- ETA on product cards and cart
- Sticky add-to-cart actions on mobile
- Skeleton and error states for all network operations
- Live ETA and order timeline
- Rider status and map when assigned
- In-app and push notifications
- Recent/repeat ordering
- Wishlist/favorites
- Verified ratings and reviews
- Replacement/refund request flow
- Support/contact options tied to an order

Remove or replace:

- 24-hour delivery claims
- "Secure 1-Click Order" unless the backend and payment flow support it securely
- Fixed delivery-slot language
- Placeholder "Deal of the Day" behavior if no backing deal model exists

## 9. Admin and operations changes

Add dedicated quick-commerce views:

- Current orders grouped by SLA and status
- Store-specific picking queue
- Product availability and low-stock alerts
- Inventory transfer/restock workflows
- Rider assignment and availability
- Delay, failed delivery, cancellation, refund, and substitution queues
- Zone/serviceability management
- Coupons and campaign controls
- Store operating hours and temporary closures
- Real-time KPI refresh

Dashboard metrics should include:

- orders placed, confirmed, delivered, cancelled
- median/percentile delivery time
- on-time delivery rate
- gross merchandise value and net revenue
- refund and cancellation rate
- inventory fill rate and substitutions
- low-stock and out-of-stock products
- rider utilization

## 10. API and server-action boundaries

Keep the existing repository/service/action structure, but add service methods around:

- serviceability and ETA calculation
- fulfillment-location selection
- inventory reservation and release
- payment intent and webhook processing
- coupon evaluation
- persisted order events
- rider assignment
- refund and partial refund
- delivery exceptions

Recommended action groups:

- `serviceability.actions.ts`
- `inventory.actions.ts`
- `payment.actions.ts`
- `promotion.actions.ts`
- `fulfillment.actions.ts`
- `rider.actions.ts`
- `support.actions.ts`

For real-time status, use Server-Sent Events or WebSockets/Pusher-style infrastructure. Do not make the browser responsible for authoritative order state.

## 11. Security and reliability

- Re-run all authorization and serviceability checks on the server
- Require admin/store/rider-specific roles rather than a single `ADMIN`
- Verify payment webhooks cryptographically
- Use idempotency keys for payment, order, refund, and stock operations
- Use transactions for stock reservation and order creation
- Prevent coupon and price manipulation in browser payloads
- Store only snapshots in order items
- Add rate limiting to login, OTP, coupon, payment, and order actions
- Add CSRF protection where needed and retain secure cookies
- Encrypt provider secrets and rider/customer-sensitive fields where required
- Add audit logs for product, inventory, payment, refund, and status changes
- Mask credentials and payment details in logs
- Set database statement and connection limits appropriate for serverless

## 12. Observability and operations

Add:

- structured application logs
- request trace and order IDs
- payment and webhook event logs
- inventory mismatch alerts
- delivery SLA alerts
- failed action and database monitoring
- uptime checks for checkout and payment
- performance monitoring
- scheduled jobs for reservations, abandoned payments, and notification retries

The existing `/api/db-health` route is useful for database diagnostics but should not be the only health check.

## 13. Testing and quality changes

Use the existing service tests and add:

- serviceability boundary tests
- zone and ETA tests
- location inventory allocation tests
- reservation expiry tests
- concurrent stock checkout tests
- payment state machine tests
- webhook replay tests
- refund and partial refund tests
- order status transition tests
- coupon eligibility and stacking tests
- cancellation/restock tests
- guest cart merge tests
- checkout authorization tests
- admin role tests
- store and rider role tests
- end-to-end checkout and delivery tests

Baseline lint currently reports 44 ESLint errors plus warnings across the project. These should be resolved or converted to an intentional scoped baseline before a production quick-commerce launch.

The dominant lint categories include:

- React state updates inside effects
- explicit `any` usage
- unescaped JSX text
- unused imports and variables

## 14. Recommended implementation phases

### Phase 1: data and target-model foundations

- Add fulfillment locations, zones, addresses, and location inventory
- Expand Prisma models and migrations
- Add inventory audit and order event models
- Replace fixed 24-hour delivery fields in domain types
- Add a serviceability/ETA service
- Define the expanded order status model

Exit criteria:

- A location resolves to a serviceable fulfillment location
- Product availability is location-specific
- Order timeline events are persisted

### Phase 2: operational inventory

- Add store-level stock
- Add reservation and release logic
- Migrate existing global stock
- Create picking queue
- Add stock adjustment and low-stock controls
- Add store and rider roles

Exit criteria:

- Concurrent checkout cannot oversell
- Reservation expiry returns inventory
- Cancellation/restock works for reservations and variants

### Phase 3: fast checkout and payments

- Location/address UX
- ETA and fee calculation
- Payment provider integration
- Coupon engine
- Atomic order confirmation
- Guest cart merge

Exit criteria:

- Payment confirmation and order creation are retry-safe
- Checkout works for guest and logged-in users
- COD and online payment rules are enforced

### Phase 4: delivery operations

- Store picking workflow
- Rider assignment
- Live ETA/status
- Delivery exceptions
- Partial delivery, refund and substitution flows
- Push/in-app notification templates

Exit criteria:

- Every order has a complete persisted event timeline
- Store and rider can perform authorized workflow actions
- Delayed/failed orders can be resolved safely

### Phase 5: growth and optimization

- Availability-aware ranking and search
- Wishlist, repeat, reviews
- Campaigns and coupon personalization
- Real-time admin analytics
- Cache and database tuning
- Mobile/PWA improvements
- Multi-store scaling

Exit criteria:

- Core KPIs and SLAs are visible
- Conversion, cancellation, and refund funnels are measurable
- Operational load tests pass

## 15. Files most relevant to conversion

- [prisma/schema.prisma](/home/ali-rashid/project/kitcomart/prisma/schema.prisma)
- [src/app/(app)/checkout/page.tsx](/home/ali-rashid/project/kitcomart/src/app/(app)/checkout/page.tsx)
- [src/app/(app)/checkout/actions.ts](/home/ali-rashid/project/kitcomart/src/app/(app)/checkout/actions.ts)
- [src/repositories/order.repository.ts](/home/ali-rashid/project/kitcomart/src/repositories/order.repository.ts)
- [src/services/order.service.ts](/home/ali-rashid/project/kitcomart/src/services/order.service.ts)
- [src/lib/orders/types.ts](/home/ali-rashid/project/kitcomart/src/lib/orders/types.ts)
- [src/lib/orders/eligibility.ts](/home/ali-rashid/project/kitcomart/src/lib/orders/eligibility.ts)
- [src/lib/cart/store.ts](/home/ali-rashid/project/kitcomart/src/lib/cart/store.ts)
- [src/app/(app)/cart/actions.ts](/home/ali-rashid/project/kitcomart/src/app/(app)/cart/actions.ts)
- [src/app/(admin-plane)/admin/orders/actions.ts](/home/ali-rashid/project/kitcomart/src/app/(admin-plane)/admin/orders/actions.ts)
- [src/app/(admin-plane)/admin/dashboard/page.tsx](/home/ali-rashid/project/kitcomart/src/app/(admin-plane)/admin/dashboard/page.tsx)
- [src/proxy.ts](/home/ali-rashid/project/kitcomart/src/proxy.ts)

## 16. Suggested target architecture

```text
Customer Web App
  - Next.js storefront
  - Checkout and payment
  - Live order tracking

Operations Web App
  - Store picking
  - Inventory
  - Rider assignment
  - Exceptions and refunds

Next.js Server Actions / API
  - Auth and authorization
  - Zone/ETA resolution
  - Inventory reservation
  - Payments/webhooks
  - Coupons and order state

Domain Services
  - serviceability
  - fulfillment allocation
  - inventory
  - order/payment state machines
  - promotions
  - notifications

PostgreSQL / Prisma
  - transactional stock and payments
  - persisted order events
  - locations and inventory

External Providers
  - payment gateway
  - maps/geocoding
  - SMS/push/email
  - courier/rider service
```

## 17. Success criteria

The conversion should be considered complete for a pilot launch when:

- every catalog item has location-specific availability
- checkout validates serviceability and stock before payment
- payment, order creation, and stock reservation are retry-safe
- concurrent orders cannot oversell
- store staff can pick and pack orders
- rider assignment and live status are supported
- customers see a location-calculated ETA
- cancellations, substitutions, refunds, and failed deliveries are handled
- admin roles and audit trails are enforced
- core order, inventory, payment, and notification alerts are observable
- automated tests cover stock, payment, and order state transitions
- lint errors and build failures are removed or explicitly tracked
