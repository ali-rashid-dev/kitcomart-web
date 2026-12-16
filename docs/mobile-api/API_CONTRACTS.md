# API Contracts

Base path: `/api/v1`

## Response envelope

Success:

```json
{
  "success": true,
  "data": {},
  "meta": {},
  "requestId": "generated-uuid"
}
```

`meta` is omitted when an endpoint has no metadata. Every response includes `requestId`, the `X-Request-Id` header, and `Cache-Control: no-store`.

Error:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please check your submitted information.",
    "details": [{ "path": "limit", "message": "Must be a whole number" }]
  },
  "requestId": "generated-uuid"
}
```

Validation errors return `400`; unauthenticated cart requests return `401`; missing products/cart items return `404`; unavailable products or options return `409`; unexpected errors return a generic `500` message. Internal exception text is not returned.

## Currency and availability

Catalog response prices are decimal strings with exactly two fractional digits and `currency` is `PKR` where included. `price` is the product's regular catalog price; each variant carries its own `price`, `salePrice`, and `effectivePrice`. Variant `available` values reflect active status and positive variant stock. Product availability for a variant product reflects whether at least one active variant has stock. Simple product availability is `untracked` because the current schema has no simple-product stock field.

Cart response price and total fields in `CartDetails` and its lines are JSON numbers, as returned by the cart endpoints. `salePrice` is nullable when no sale price is set; the other price and total fields are numbers. Cart values do not use the catalog's decimal-string format.

Catalog endpoints are public and have no customer authentication requirement. Cart endpoints require a Better Auth customer session and resolve ownership from the authenticated user; guest-cart tokens are not accepted by the mobile API.