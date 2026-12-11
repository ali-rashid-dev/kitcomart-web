# Error Codes

| HTTP | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Query/request values failed Zod validation; `details` contains field paths and messages. |
| 401 | `UNAUTHORIZED` | Authentication is required for a protected customer route. |
| 403 | `FORBIDDEN` | The authenticated account is banned, missing, or not a customer account. |
| 404 | `PRODUCT_NOT_FOUND` | No customer-visible product exists for the requested slug. |
| 500 | `INTERNAL_ERROR` | Unexpected server failure; details are logged only as a request ID and error class. |

Each error includes a generated `requestId` and matching `X-Request-Id` response header. Never treat error messages as authorization or business-rule signals; use stable `code` values.