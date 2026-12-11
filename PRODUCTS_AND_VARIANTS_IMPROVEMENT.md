# Product and Product Variant Improvement Guide

## Purpose

This guide assesses kitcomart current product catalog and variant implementation, then recommends practical improvements for data quality, admin workflows, storefront buying, and inventory integrity. It is based on the current codebase and is intended as an incremental roadmap, not a proposal to replace the existing stack.

## Executive summary

kitcomart already has a working product catalog and purchasable variants:

- Products have names, slugs, descriptions, images, brand/category links, active state, and regular/sale prices.
- Variant products have SKU, attribute maps, per-variant prices, stock quantities, images, and active state.
- The admin form can create/edit variants and upload product/variant images.
- Customer product cards and product pages support variant selection and variant-specific pricing and stock.
- Cart lines identify a product and optional variant.
- Order items save product/variant identifiers and purchase-time SKU, attributes, price, quantity, and image snapshots.

The largest improvement opportunities are:

1. Make product information richer and more consistent, beyond a single description and image.
2. Replace fixed variant attribute fields with category-aware, reusable variant definitions.
3. Make variant lifecycle changes safe for existing carts and historical orders.
4. Make stock, availability, and pricing authoritative and consistent across admin, product cards, product pages, cart, and checkout.
5. Improve admin usability for maintaining many variants and identifying catalog quality problems.
6. Add robust tests around the whole product-to-order flow.

Recommended approach: improve the current catalog in small phases, preserve existing product URLs and order snapshots, and migrate data only when a specific feature needs it.

## Current implementation

### Product data

The `Product` model in [prisma/schema.prisma](./prisma/schema.prisma) currently stores:

- Name and unique slug
- Optional description and one image URL
- Required regular price and optional sale price
- Enabled/disabled state
- Optional brand and category
- A `variantsEnabled` flag

There is no product-level stock field, image gallery, barcode, unit/pack size field, product attribute schema, or persisted review data in this model.

### Variant data

`ProductVariant` stores:

- Globally unique SKU
- Flexible JSON attributes and a normalized `attributesKey`
- Regular and sale prices
- Integer stock quantity
- Optional image URL
- Active/disabled state

The database enforces unique SKUs and unique normalized attribute combinations per product. The form validation allows up to 100 variants for one product.

### Admin experience

The product form in [product-form-page.tsx](./src/app/(admin-plane)/admin/products/_components/product-form-page.tsx):

- Supports creating and editing simple or variant products.
- Offers a fixed set of variant attribute fields: weight, volume, color, size, flavor, and packaging.
- Requires SKU and price for each variant and includes sale price, stock, image, and active state.
- Stores the selected non-empty fields as an attribute map.

This means the database accepts flexible attributes, but the current admin UI limits normal data entry to those six fields. Different product categories may need different attributes, and the same concept can be entered inconsistently (for example `1 L`, `1000ml`, and `1 litre`).

The admin detail view shows variant SKU, attributes, price, stock, and active status, but does not provide a compact bulk-edit or stock-adjustment workflow.

### Customer experience

- Product cards show an availability state, variant count, and the cheapest active, in-stock variant price with a "From" label for variant products.
- Variant products open an option picker from the card.
- Product detail pages let shoppers select attribute values and see the selected variant's price, SKU, and available stock.
- The selected variant image can be used in the product gallery, but each product and variant has only one stored image URL.
- Product data is mapped for UI use by [data.ts](./src/components/products/data.ts); product selection is handled in [ProductPurchaseExperience.tsx](./src/components/products/ProductPurchaseExperience.tsx).

### Cart and order implications

- Cart items refer to the product and optionally a variant.
- Variant IDs are included in cart identity, so separate options of one product remain separate cart lines.
- Order items preserve purchase-time SKU and variant attributes as snapshots.
- The variant-to-cart relation cascades on variant deletion. The order-item variant relation uses `SetNull`, while its order snapshot fields remain.
- Product updates reconcile submitted variant lists in [product.repository.ts](./src/repositories/product.repository.ts). Variants omitted from an update are deleted, so removing one in the form can remove cart lines that reference it.

That last behavior is an important lifecycle risk: disabling or retiring an option is usually safer than deleting it, especially when it appears in a cart or a previous order.

## Main gaps and recommended improvements

### Priority 0: establish consistent product and variant rules

1. **Define which fields belong to the parent product and which belong to a sellable variant.**
   - Parent product: common catalog identity, brand, category, shared description, and default media.
   - Variant: sellable SKU, selectable attributes, price, availability, and option-specific media.
   - Explicitly define whether a variant product's parent price/sale price is fallback-only or a separately managed "starting at" price. Avoid two competing sources of truth.

2. **Document and validate product type invariants.**
   - A simple product must have the inventory and price behavior expected by cart and checkout.
   - A variant product must have at least one active, valid variant to be purchasable.
   - Decide whether an enabled product with no in-stock variants should appear as unavailable, be hidden, or remain discoverable for restock notifications.
   - Ensure switching from variants to a simple product cannot leave orphaned or misleading variant data.

3. **Keep variant identity stable.**
   - Prefer deactivation/archival over deleting variants that have historical orders or carts.
   - If hard deletion remains possible, show a clear impact warning and explicitly handle affected cart lines.
   - Preserve order snapshots; do not reconstruct historical order details from current product or variant values.

4. **Use one availability policy everywhere.**
   - Align product listing, product detail, cart, and checkout behavior for disabled products, inactive variants, and insufficient stock.
   - Avoid displaying stock as purchasable when it is only a stale catalog value.
   - Return a clear, recoverable error if inventory changes after a shopper adds an item.

### Priority 1: improve catalog content

Add a gradual product-content model, based on category needs:

- Short description and longer product description
- Product images/gallery with ordering and alternative text
- Unit of measure and net quantity (for example `500 g`, `1 L`, `6 count`)
- Barcode/GTIN where available
- Manufacturer/origin and brand details
- Ingredients, nutrition, allergen, storage, and usage information where relevant
- Search keywords/tags
- Optional category-specific specifications

Do not make every field mandatory for every category. Define field requirements by category, and distinguish customer-facing copy from internal catalog notes.

Image improvements should include:

- Multiple product images with a primary image
- Optional variant-specific image overrides
- Image ordering and meaningful alt text
- Consistent validation for supported URLs and image types
- Missing-image/admin quality indicators

### Priority 1: make variants category-aware and easier to manage

Replace the fixed six-field attribute set with a reusable attribute definition approach:

- Define allowed attributes by category (for example, size/color for apparel; weight/pack size for groceries).
- Define each attribute's label, input type, option values, sort order, and whether it is required.
- Normalize values consistently (units, capitalization, whitespace) before generating `attributesKey`.
- Reject duplicate normalized attribute names and combinations with field-specific feedback.
- Use typed fields for data that drives calculations or filtering, such as numeric net quantity and unit; keep display labels separate.

If introducing attribute-definition tables is too large for the first iteration, begin with category-specific form configuration and shared normalization utilities, while keeping the current JSON payload compatible.

Improve variant editing:

- Provide a variant table with inline price, sale price, stock, SKU, and active-state editing.
- Support duplicate-variant and bulk import/export workflows with server-side validation.
- Make add, archive, and delete actions explicit.
- Warn before removing an option that has cart references.
- Show per-variant image preview and validation errors.
- Keep keyboard and screen-reader labels tied to variant rows.

### Priority 1: improve pricing and availability presentation

- Display a correct "From" price based on a documented rule (for example, lowest active and purchasable option).
- Show the selected option's final price, discount, unit price, and availability together.
- Keep sale price less than regular price, and standardize zero/empty input behavior.
- Validate the same price rules on the server even if the form already validates them.
- Show unavailable options as disabled, with clear labels; do not silently select an option that differs from the shopper's choice.
- Show a stock quantity to customers only if the business intends to expose precise counts; otherwise use simple low-stock/in-stock labels.
- Add unit price (price per kg/litre/count) for comparable grocery sizes.

### Priority 2: improve discovery and product trust

- Add filters for the actual category attributes shoppers use.
- Support sorting by price, popularity, newest, and in-stock status.
- Add related products and alternatives for out-of-stock variants.
- Persist real product ratings and verified reviews before presenting ratings as catalog facts. The current `ProductRating` component is presentational; the Prisma schema has no review/rating model.
- Add metadata/structured product data and ensure canonical URL behavior when product names or slugs change.
- Ensure search and product listing remain paginated and performant as the catalog grows.

## Suggested data model direction

Do not add all of these fields at once. Add only what the UI, operations, and integrations can maintain reliably.

### Product

Keep the current product as the canonical catalog identity, then consider adding:

- `shortDescription`
- `barcode` (nullable, unique where present)
- `unitOfMeasure` and `netQuantity` for simple products
- `searchKeywords` or a related tag model
- Product media relation for ordered images and alt text
- Product completeness/publishing metadata if draft review is needed

### Product attributes

For category-driven specifications, consider:

- `CategoryAttribute` definition: category, key, label, type, required flag, option list, and display order
- Product-level attribute values for specifications shared by all options
- Variant-level typed values for selectable attributes

Avoid putting frequently filtered or calculated values only into unindexed arbitrary JSON. JSON can remain useful for flexible descriptive metadata, but normalized fields should power SKU uniqueness, filters, unit-price calculations, and inventory.

### Product variant

Keep SKU, price, sale price, active state, and option identity. Consider:

- Typed option values or a stable relation to attribute definitions
- Unit quantity and unit code for comparison pricing
- Barcode/GTIN
- Multiple variant media through a relation if one image becomes limiting
- Inventory movement records rather than treating `stockQuantity` as an unexplained number
- `archivedAt` or an explicit lifecycle status if inactive and retired options need different meanings

### Inventory

Today stock is stored directly on `ProductVariant`; the product model has no corresponding stock field for simple items. If both simple and variant products need reliable stock control, standardize stock handling instead of adding unrelated stock logic to each path.

For a basic single-location catalog, introduce an inventory record keyed by product and optional variant, with quantity, reserved quantity, and audit history. For multi-location fulfillment, key inventory by fulfillment location as well. Use atomic updates and transactions for checkout; do not treat a client-side availability value as authoritative.

## Recommended implementation phases

### Phase 1: clarify rules and prevent destructive catalog edits

- Write product/variant invariants and price/availability rules.
- Add tests around product type switching and active/inactive variant handling.
- Change variant removal UX to make deletion impact clear.
- Prefer archiving/deactivation for variants referenced by carts or historical orders.
- Confirm order snapshots retain all values required for historical display.

**Exit criteria**

- Product type and availability rules are documented and consistent.
- Removing a variant cannot silently discard a shopper's cart line.
- Historical orders retain the original product and variant descriptions, SKU, and price.

### Phase 2: improve admin product quality

- Add required-field and completeness guidance per category.
- Add short description, unit quantity, barcode, and additional product media where useful.
- Add category-specific attribute definitions or configuration.
- Improve inline variant editing, duplicate detection feedback, and image previews.
- Add a safe import/export template if catalog size warrants it.

**Exit criteria**

- Admins can create and edit realistic products without inventing inconsistent attribute formats.
- Validation errors point to the exact product field or variant row.
- Product quality gaps can be identified before a product is published.

### Phase 3: consistent storefront option selection

- Improve product card option labels and the variant quick-add dialog.
- Show unit size, price, discount, and availability for each option.
- Improve combination selection for products with multiple attributes.
- Add accessible unavailable states and explicit selection feedback.
- Make product image/gallery and selected variant media consistent.

**Exit criteria**

- The selected SKU, displayed price, displayed stock state, and cart variant ID always refer to the same option.
- Shoppers can understand and recover from an unavailable option.
- Product cards and detail pages show consistent effective prices.

### Phase 4: inventory and catalog scale

- Add inventory audit and adjustment workflows.
- Add stock reservation or equivalent checkout concurrency handling.
- Add low-stock reporting and availability-aware search.
- Add measured caching/indexing and catalog performance improvements.
- Add reviews, comparison, and personalization only after product data quality is dependable.

**Exit criteria**

- Concurrent purchases cannot oversell inventory.
- Stock changes are attributable and auditable.
- Customer availability and admin inventory views agree.

## Testing recommendations

Use the existing product validation tests as a base and add coverage for:

- Case/whitespace-normalized SKU and attribute-combination uniqueness
- Required and category-specific attributes
- Product with variants versus simple-product invariants
- Parent price and variant price presentation when no variants are in stock
- Sale-price bounds and rounding
- Variant option selection across multiple attributes
- Disabled product, inactive variant, and out-of-stock behavior
- Cart line behavior when a variant is deactivated, archived, or removed
- Product update preserving IDs for retained variants
- Order snapshot display after a variant or product is changed
- Atomic inventory changes and concurrent checkout
- Image upload completion, failure, and missing media states
- Product search/filter performance for a growing catalog

## Acceptance checklist

- Product parent fields and variant fields have a clear source-of-truth policy.
- Attribute names and values normalize consistently and have category-aware validation.
- Admins can safely retire variants without unintentionally deleting cart lines.
- Variant edits preserve identity for existing variants.
- Order history remains stable after catalog edits.
- Simple and variant products both have a well-defined stock/availability policy.
- Product cards, variant picker, cart, and checkout agree on price and availability.
- Product content supports the information customers need for the relevant categories.
- Accessibility and mobile usability are verified for admin editing and customer selection.
- Tests cover validation, variant lifecycle, price presentation, and inventory behavior.

## Relevant implementation files

- Product and variant schema: [prisma/schema.prisma](./prisma/schema.prisma)
- Product validation: [src/validations/product.ts](./src/validations/product.ts)
- Product validation tests: [src/validations/product.test.ts](./src/validations/product.test.ts)
- Product service: [src/services/product.service.ts](./src/services/product.service.ts)
- Product repository: [src/repositories/product.repository.ts](./src/repositories/product.repository.ts)
- Admin product form: [src/app/(admin-plane)/admin/products/_components/product-form-page.tsx](./src/app/(admin-plane)/admin/products/_components/product-form-page.tsx)
- Admin product details: [src/app/(admin-plane)/admin/products/_components/product-details-page.tsx](./src/app/(admin-plane)/admin/products/_components/product-details-page.tsx)
- Customer product mapping: [src/components/products/data.ts](./src/components/products/data.ts)
- Customer product card: [src/components/products/ProductCard.tsx](./src/components/products/ProductCard.tsx)
- Customer product purchase flow: [src/components/products/ProductPurchaseExperience.tsx](./src/components/products/ProductPurchaseExperience.tsx)
- Customer product detail route: [src/app/(app)/products/[slug]/page.tsx](./src/app/(app)/products/[slug]/page.tsx)
- Variant migration: [prisma/migrations/20261022110000_add_product_variants/migration.sql](./prisma/migrations/20261022110000_add_product_variants/migration.sql)
