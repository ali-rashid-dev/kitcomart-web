# Catalog API

## GET `/api/v1/health`

Returns process liveness only; it does not test PostgreSQL or other dependencies.

```json
{
  "success": true,
  "data": { "status": "ok", "apiVersion": "v1" },
  "requestId": "generated-uuid"
}
```

## GET `/api/v1/home`

Returns up to three currently scheduled promotional banners, active categories in configured order, the ten newest products, and the next ten products. The current website does not have a persisted featured-product field, so this endpoint does not label arbitrary products as featured.

## GET `/api/v1/categories`

Optional query: `search` (case-insensitive substring on category name, up to 100 characters). Returns all matching active categories ordered by `sortOrder`, then name. DTO fields: `id`, `name`, `slug`, `emoji`, and `imageUrl`.

## GET `/api/v1/products`

| Query | Meaning |
|---|---|
| `search` | Case-insensitive product name/description substring, up to 100 characters. |
| `category` | Category ID. |
| `brand` | Brand ID. |
| `minPrice`, `maxPrice` | Inclusive regular-price bounds; at most two decimal places. Variant products match if any active variant's regular price is in range. |
| `sort` | `newest` (default), `name_asc`, `price_asc`, or `price_desc`. Price sorting uses the parent product's regular catalog price. |
| `page` | One-based page, default `1`, maximum `10000`. |
| `limit` | Page size, default `20`, maximum `100`. |

Response data is an array of product DTOs. `meta.pagination` contains `page`, `limit`, `totalItems`, `totalPages`, `hasNextPage`, and `hasPreviousPage`.

## GET `/api/v1/products/{slug}`

Returns one active customer-visible product by slug, including active variants. A disabled product, disabled brand, or missing slug returns `404 PRODUCT_NOT_FOUND`.

Product DTOs include stable product/variant IDs, slug, name, description, regular and effective price strings, `currency`, image URLs, category and brand summaries, variant attribute maps, availability, and ISO timestamps. Exact stock quantities and raw Prisma records are not exposed.