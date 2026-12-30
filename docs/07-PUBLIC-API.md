# SelfX Public API

## Store access and plan control

Public API access is a Store module controlled by the Store's active plan. A
Platform role manager enables the `PUBLIC_API` feature on a plan in Platform
Plans; assigning or changing that plan updates access through the same
entitlement system used by other Store modules. Store users open Developer / API
from the Store dashboard. Store Admins with
`developer_api.manage` can create, update scopes on, revoke and delete revoked
Store API keys, and manage webhooks;
roles with only `developer_api.view` can inspect keys, usage and webhook state
without mutation controls. Platform roles continue to use the cross-Store
administration console. The existing shared Store Admin and Store Staff roles
remain the only Store roles; Staff can be granted view access by an authorized
Platform role manager.

Store API endpoints infer the active Store from the authenticated dashboard
session. They do not accept a client-selected Store ID for authorization. API
keys remain owned by that Store, and each API request checks that the Store is
active and still has the `PUBLIC_API` plan feature. Removing the feature blocks
key use without deleting keys or usage history; restoring the feature restores
access to unexpired, unrevoked keys.

This guide documents the first developer-facing SelfX Public API surface.

The Public API is a governed subset of SelfX. External applications authenticate with scoped SelfX API keys and call SelfX only. Clients must never call FASHN, Google Virtual Try-On or other AI providers directly with provider credentials.

## Base URL

Use the deployed SelfX API origin for the environment you are integrating with.

```text
https://api.selfx.example
```

All endpoints below are versioned under:

```text
/api/v1/public
```

## OpenAPI Contract

The Public API exposes a machine-readable OpenAPI contract for SDK generation,
API client import and compatibility checks:

```text
/api/v1/public/openapi.json
```

Interactive Public API docs are available at:

```text
/api/v1/public/docs
```

These public docs include only external developer-facing Public API routes. The
internal SelfX dashboard/admin API remains separate.

## Authentication

Send the API key on every request using the preferred header:

```http
x-selfx-api-key: selfx_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Also supported:

```http
x-api-key: selfx_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
Authorization: Bearer selfx_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

API keys are scoped and tied to one Store. A key can only access sessions, uploads, runs and usage for its Store.

## Rate Limits

SelfX applies rate limits per API key and per route category. These buckets are separate, so frequent status polling does not consume the Try-On creation limit.

Default limits:

| Category | Routes | Limit |
| --- | --- | --- |
| Identity | `GET /me` | `60/min`, `600/hour` |
| Uploads | `POST /uploads` | `30/min`, `300/hour` |
| Try-On create | `POST /try-ons` | `10/min`, `100/hour` |
| Try-On status | `GET /try-ons/:runId` | `120/min`, `2000/hour` |
| Downloads | `GET /try-ons/:runId/download` | `60/min`, `300/hour` |
| Usage | `GET /usage` | `30/min`, `300/hour` |
| Webhook management | `GET/POST/PATCH/DELETE /webhooks` | `30/min`, `300/hour` |

When a key exceeds a bucket, SelfX returns `429 Too Many Requests` with `Retry-After` plus rate-limit headers such as `X-RateLimit-Bucket`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, `X-RateLimit-Remaining-Minute` and `X-RateLimit-Remaining-Hour`.

## Scopes

| Scope | Allows |
| --- | --- |
| `tryon:create` | Upload person, garment or jewellery images and create Try-On runs |
| `tryon:read` | Poll Try-On run status and retrieve signed result URLs |
| `usage:read` | Read usage rollups for the current API key |
| `webhooks:manage` | Create, update, disable and list webhook endpoints |

## Retention And Privacy

Public API person images, garment uploads, jewellery uploads and generated result assets follow SelfX sensitive-image retention rules. These assets are session-bound and expire no later than the active SelfX retention period.

Responses do not expose provider credentials, provider prediction IDs, raw Base64 images or unrestricted public asset URLs. Completed result responses return SelfX result download URLs that require the same Public API key and stream the image as an attachment.

## 1. Inspect Credential

Use this endpoint to confirm that a key is valid and see its Store context.

```bash
curl -sS \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  https://api.selfx.example/api/v1/public/me
```

Example response:

```json
{
  "authenticated": true,
  "keyPrefix": "selfx_test_abcd1234",
  "environment": "TEST",
  "scopes": ["tryon:create", "tryon:read", "usage:read"],
  "store": {
    "id": "0198a9b3-d0bc-7000-8000-000000000001",
    "name": "Demo Store"
  },
  "serverTime": "2026-08-29T12:00:00.000Z"
}
```

## 2. Upload Person Image

Upload the user/model image first. If `sessionId` is omitted, SelfX creates a Store-scoped Try-On session and makes this person image the current person for that session.

```bash
curl -sS \
  -X POST \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -F "purpose=PERSON" \
  -F "image=@./person.png;type=image/png" \
  https://api.selfx.example/api/v1/public/uploads
```

Example response:

```json
{
  "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
  "assetId": "0198a9b3-d0bc-7000-8000-000000000201",
  "purpose": "PERSON",
  "contentType": "image/png",
  "sizeBytes": 245120,
  "width": 1080,
  "height": 1440,
  "expiresAt": "2026-09-05T12:00:00.000Z",
  "serverTime": "2026-08-29T12:00:00.000Z"
}
```

## 3. Upload Product Image

Upload the garment or jewellery product image into the same session. Garment
Try-On uses `purpose=GARMENT`. Jewellery Try-On uses `purpose=JEWELLERY`;
SelfX still stores it as a session-bound Try-On input asset and the run's
`tryOnVertical` plus `jewelleryType` decide the provider route.

```bash
curl -sS \
  -X POST \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -F "purpose=GARMENT" \
  -F "sessionId=0198a9b3-d0bc-7000-8000-000000000101" \
  -F "image=@./garment.png;type=image/png" \
  https://api.selfx.example/api/v1/public/uploads
```

Jewellery upload example:

```bash
curl -sS \
  -X POST \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -F "purpose=JEWELLERY" \
  -F "sessionId=0198a9b3-d0bc-7000-8000-000000000101" \
  -F "image=@./ring.png;type=image/png" \
  https://api.selfx.example/api/v1/public/uploads
```

Example response:

```json
{
  "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
  "assetId": "0198a9b3-d0bc-7000-8000-000000000202",
  "purpose": "GARMENT",
  "contentType": "image/png",
  "sizeBytes": 185320,
  "width": 900,
  "height": 1200,
  "expiresAt": "2026-09-05T12:01:00.000Z",
  "serverTime": "2026-08-29T12:01:00.000Z"
}
```

Supported image types:

- `image/jpeg`
- `image/png`
- `image/webp`

Unsupported formats, corrupt images, MIME/signature mismatches and oversized files are rejected before generation.

## 4. Create Try-On

Create a Try-On run using uploaded assets. `clientRequestId` is required and idempotent per API key. If the same key sends the same `clientRequestId` again, SelfX returns the original run.

Garment requests may omit `tryOnVertical`; SelfX treats them as `GARMENT`.

```bash
curl -sS \
  -X POST \
  -H "content-type: application/json" \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -d '{
    "clientRequestId": "order-1001-look-1",
    "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
    "personAssetId": "0198a9b3-d0bc-7000-8000-000000000201",
    "garmentAssetId": "0198a9b3-d0bc-7000-8000-000000000202",
    "garmentIntent": "TOP",
    "category": "TOP",
    "garmentPhotoType": "FLAT_LAY",
    "generationProfile": "BALANCED",
    "catalogSource": "SHOPIFY",
    "externalProductId": "gid://shopify/Product/1001",
    "externalVariantId": "gid://shopify/ProductVariant/2001",
    "sku": "LINEN-BLUE-XL",
    "productName": "Blue Linen Shirt",
    "price": "2499.00",
    "currency": "INR"
  }' \
  https://api.selfx.example/api/v1/public/try-ons
```

Jewellery Try-On uses the same endpoint with explicit jewellery fields:

```bash
curl -sS \
  -X POST \
  -H "content-type: application/json" \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -d '{
    "clientRequestId": "order-1001-ring-1",
    "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
    "personAssetId": "0198a9b3-d0bc-7000-8000-000000000201",
    "tryOnVertical": "JEWELLERY",
    "jewelleryAssetId": "0198a9b3-d0bc-7000-8000-000000000203",
    "jewelleryType": "RING",
    "catalogSource": "CUSTOM_API",
    "externalProductId": "merchant-ring-1001",
    "sku": "RING-GOLD-7",
    "productName": "Gold Ring",
    "price": "5499.00",
    "currency": "INR"
  }' \
  https://api.selfx.example/api/v1/public/try-ons
```

Example queued response:

```json
{
  "id": "0198a9b3-d0bc-7000-8000-000000000301",
  "status": "QUEUED",
  "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
  "tryOnVertical": "GARMENT",
  "personAssetId": "0198a9b3-d0bc-7000-8000-000000000201",
  "garmentAssetId": "0198a9b3-d0bc-7000-8000-000000000202",
  "productReference": {
    "catalogSource": "SHOPIFY",
    "externalProductId": "gid://shopify/Product/1001",
    "externalVariantId": "gid://shopify/ProductVariant/2001",
    "sku": "LINEN-BLUE-XL",
    "productName": "Blue Linen Shirt",
    "price": "2499.00",
    "currency": "INR"
  },
  "createdAt": "2026-08-29T12:02:00.000Z",
  "updatedAt": "2026-08-29T12:02:00.000Z"
}
```

Optional generation fields:

| Field | Values | Default |
| --- | --- | --- |
| `garmentIntent` | `AUTO`, `TOP`, `BOTTOM`, `ONE_PIECE`, `FULL_OUTFIT` | `AUTO` |
| `category` | `AUTO`, `TOP`, `BOTTOM`, `ONE_PIECE` | Derived from `garmentIntent` or `AUTO` |
| `garmentPhotoType` | `AUTO`, `FLAT_LAY`, `ON_MODEL` | `AUTO` |
| `generationProfile` | `PERFORMANCE`, `BALANCED`, `QUALITY` | `BALANCED` |
| `modelCoverage` | `UPPER_BODY`, `LOWER_BODY`, `FULL_BODY`, `UNKNOWN` | omitted |

Jewellery fields:

| Field | Values | Default |
| --- | --- | --- |
| `tryOnVertical` | `GARMENT`, `JEWELLERY` | `GARMENT` |
| `jewelleryAssetId` | Session asset ID from `purpose=JEWELLERY` upload | Required when `tryOnVertical=JEWELLERY` |
| `jewelleryType` | `RING`, `BRACELET`, `NECKLACE`, `EARRING` | Required when `tryOnVertical=JEWELLERY` |

Optional product reference fields:

| Field | Meaning |
| --- | --- |
| `catalogSource` | `SELFX_CATALOG`, `STORE_CATALOG`, `SHOPIFY`, `WOOCOMMERCE`, `CUSTOM_API` or `PUBLIC_API` |
| `externalProductId` | Product identifier from the merchant's catalog system |
| `externalVariantId` | Variant identifier from the merchant's catalog system |
| `sku` | Merchant SKU |
| `productName` | Display product name for support/reporting |
| `price` | Display price as a decimal string with up to 2 decimal places |
| `currency` | 3-letter currency code; SelfX stores it uppercase |

These fields are metadata only. They help SelfX report usage, debug support
cases and send useful webhook payloads without forcing the Store to use SelfX
catalog IDs. The API key's Store scope remains the authorization boundary.

## 5. Poll Try-On Status

Poll the run until it becomes `COMPLETED` or `FAILED`.

```bash
curl -sS \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  https://api.selfx.example/api/v1/public/try-ons/0198a9b3-d0bc-7000-8000-000000000301
```

Example completed response:

```json
{
  "id": "0198a9b3-d0bc-7000-8000-000000000301",
  "status": "COMPLETED",
  "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
  "tryOnVertical": "GARMENT",
  "personAssetId": "0198a9b3-d0bc-7000-8000-000000000201",
  "garmentAssetId": "0198a9b3-d0bc-7000-8000-000000000202",
  "productReference": {
    "catalogSource": "SHOPIFY",
    "externalProductId": "gid://shopify/Product/1001",
    "externalVariantId": "gid://shopify/ProductVariant/2001",
    "sku": "LINEN-BLUE-XL",
    "productName": "Blue Linen Shirt",
    "price": "2499.00",
    "currency": "INR"
  },
  "createdAt": "2026-08-29T12:02:00.000Z",
  "updatedAt": "2026-08-29T12:02:18.000Z",
  "result": {
    "assetId": "0198a9b3-d0bc-7000-8000-000000000401",
    "readUrl": "https://api.selfx.example/api/v1/public/try-ons/0198a9b3-d0bc-7000-8000-000000000301/download",
    "contentType": "image/png",
    "sizeBytes": 312420,
    "width": 1080,
    "height": 1440,
    "expiresAt": "2026-09-05T12:02:18.000Z"
  }
}
```

Example failed response:

```json
{
  "id": "0198a9b3-d0bc-7000-8000-000000000301",
  "status": "FAILED",
  "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
  "createdAt": "2026-08-29T12:02:00.000Z",
  "updatedAt": "2026-08-29T12:03:30.000Z",
  "errorCode": "TRYON_FAILED",
  "errorMessage": "Try-On generation failed."
}
```

## 6. Read Usage

Usage is currently operational counting, not final billing calculation. Pricing and billing rules will be decided separately.

```bash
curl -sS \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  "https://api.selfx.example/api/v1/public/usage?range=7d&limit=10"
```

Example response:

```json
{
  "range": {
    "preset": "7d",
    "from": "2026-08-22T12:00:00.000Z",
    "to": "2026-08-29T12:00:00.000Z"
  },
  "store": {
    "id": "0198a9b3-d0bc-7000-8000-000000000001",
    "name": "Demo Store"
  },
  "keyPrefix": "selfx_test_abcd1234",
  "totals": {
    "runsCreated": 42,
    "queuedRuns": 1,
    "processingRuns": 2,
    "completedRuns": 37,
    "failedRuns": 2,
    "generatedLooks": 37,
    "downloadsCompleted": 8
  },
  "providerUsage": [
    {
      "provider": "fashn",
      "providerModel": "tryon-v1.6",
      "runsCreated": 42,
      "completedRuns": 37,
      "failedRuns": 2
    }
  ],
  "catalogSourceUsage": [
    {
      "catalogSource": "SHOPIFY",
      "runsCreated": 28,
      "completedRuns": 25,
      "failedRuns": 1,
      "generatedLooks": 25,
      "downloadsCompleted": 5
    },
    {
      "catalogSource": "CUSTOM_API",
      "runsCreated": 14,
      "completedRuns": 12,
      "failedRuns": 1,
      "generatedLooks": 12,
      "downloadsCompleted": 3
    }
  ],
  "productUsage": [
    {
      "catalogSource": "SHOPIFY",
      "externalProductId": "gid://shopify/Product/1001",
      "externalVariantId": "gid://shopify/ProductVariant/2001",
      "sku": "LINEN-BLUE-XL",
      "productName": "Blue Linen Shirt",
      "price": "2499.00",
      "currency": "INR",
      "runsCreated": 12,
      "completedRuns": 11,
      "failedRuns": 1,
      "generatedLooks": 11,
      "downloadsCompleted": 4
    }
  ]
}
```

Supported usage query parameters:

| Parameter | Values |
| --- | --- |
| `range` | `today`, `7d`, `30d`, `90d`, `custom` |
| `from` | ISO timestamp, required for complete custom ranges |
| `to` | ISO timestamp, required for complete custom ranges |
| `limit` | 1 to 20 provider rows |
| `catalogSource` | Optional source filter, such as `SHOPIFY`, `CUSTOM_API` or `STORE_CATALOG` |
| `productQuery` | Optional product-name, SKU, external product ID or external variant ID search |

The usage response includes catalog-source and product-reference rollups when
Try-On runs carry product metadata. These are operational analytics only;
pricing and invoicing remain separate.

## 7. Manage Webhooks

Webhook endpoints let SelfX notify an integration when a Public API Try-On run
finishes. Webhook management requires the `webhooks:manage` scope.

Supported events:

- `try_on.completed`
- `try_on.failed`

Create an endpoint:

```bash
curl -sS \
  -X POST \
  -H "content-type: application/json" \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -d '{
    "url": "https://merchant.example.com/selfx/webhooks",
    "subscribedEvents": ["try_on.completed", "try_on.failed"]
  }' \
  https://api.selfx.example/api/v1/public/webhooks
```

Example response:

```json
{
  "id": "0198a9b3-d0bc-7000-8000-000000000501",
  "url": "https://merchant.example.com/selfx/webhooks",
  "status": "ACTIVE",
  "subscribedEvents": ["try_on.completed", "try_on.failed"],
  "createdAt": "2026-08-29T12:00:00.000Z",
  "updatedAt": "2026-08-29T12:00:00.000Z",
  "secret": "whsec_DyYz6psXVO2u-SelfXExampleSecret"
}
```

The `secret` is shown only once when the endpoint is created. Store it securely
in the receiving integration.

List endpoints:

```bash
curl -sS \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  https://api.selfx.example/api/v1/public/webhooks
```

Update an endpoint:

```bash
curl -sS \
  -X PATCH \
  -H "content-type: application/json" \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -d '{
    "enabled": true,
    "subscribedEvents": ["try_on.completed"]
  }' \
  https://api.selfx.example/api/v1/public/webhooks/0198a9b3-d0bc-7000-8000-000000000501
```

Disable an endpoint:

```bash
curl -sS \
  -X DELETE \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  https://api.selfx.example/api/v1/public/webhooks/0198a9b3-d0bc-7000-8000-000000000501
```

SelfX preserves delivery history when an endpoint is disabled.

## Webhook Delivery

SelfX sends JSON webhook events with stable event metadata and a signed payload.

Example payload:

```json
{
  "id": "0198a9b3-d0bc-7000-8000-000000000601",
  "type": "try_on.completed",
  "apiVersion": "2026-08-29",
  "createdAt": "2026-08-29T12:02:18.000Z",
  "data": {
    "object": "try_on",
    "run": {
      "id": "0198a9b3-d0bc-7000-8000-000000000301",
      "status": "COMPLETED",
      "sessionId": "0198a9b3-d0bc-7000-8000-000000000101",
      "personAssetId": "0198a9b3-d0bc-7000-8000-000000000201",
      "garmentAssetId": "0198a9b3-d0bc-7000-8000-000000000202",
      "productReference": {
        "catalogSource": "SHOPIFY",
        "externalProductId": "gid://shopify/Product/1001",
        "externalVariantId": "gid://shopify/ProductVariant/2001",
        "sku": "LINEN-BLUE-XL",
        "productName": "Blue Linen Shirt",
        "price": "2499.00",
        "currency": "INR"
      },
      "createdAt": "2026-08-29T12:02:00.000Z",
      "updatedAt": "2026-08-29T12:02:18.000Z",
      "result": {
        "assetId": "0198a9b3-d0bc-7000-8000-000000000401",
        "readUrl": "https://api.selfx.example/api/v1/public/try-ons/0198a9b3-d0bc-7000-8000-000000000301/download",
        "contentType": "image/png",
        "expiresAt": "2026-09-05T12:02:18.000Z"
      }
    }
  }
}
```

Webhook requests include these headers:

| Header | Meaning |
| --- | --- |
| `selfx-event-id` | Stable SelfX event ID |
| `selfx-event-type` | Event type, such as `try_on.completed` |
| `selfx-delivery-id` | Delivery attempt ID |
| `selfx-api-version` | Public API event version |
| `selfx-timestamp` | Unix timestamp in seconds |
| `selfx-signature` | `v1=` HMAC-SHA256 signature |

To verify a delivery, compute HMAC-SHA256 using the endpoint secret over:

```text
selfx-timestamp + "." + raw_request_body
```

The result must match the hex value after `v1=` in `selfx-signature`.

Webhook delivery is retried by the SelfX worker when a merchant endpoint is
temporarily unavailable or returns a non-2xx response. Retries resend the same
event payload with the same `selfx-event-id`; they do not create another Try-On,
call the AI provider again or create additional provider cost.

Default retry behavior:

| Setting | Default |
| --- | --- |
| `SELFX_WEBHOOK_RETRY_ENABLED` | `true` |
| `SELFX_WEBHOOK_RETRY_INTERVAL_MS` | `60000` |
| `SELFX_WEBHOOK_RETRY_MAX_ATTEMPTS` | `5` |
| `SELFX_WEBHOOK_RETRY_BATCH_SIZE` | `25` |

Receivers should treat `selfx-event-id` as the idempotency key and safely ignore
duplicate events they have already processed.

## Result Downloads

Completed Try-On responses include a `result.readUrl` that points to SelfX:

```text
/api/v1/public/try-ons/:runId/download
```

Call it with a Public API key that has `tryon:read`.

```bash
curl -L \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -o selfx-look.png \
  https://api.selfx.example/api/v1/public/try-ons/0198a9b3-d0bc-7000-8000-000000000301/download
```

SelfX streams the result with `Content-Disposition: attachment` and records a single `PUBLIC_API_DOWNLOAD_COMPLETED` usage event per API key and Try-On run.

## Error Shape

SelfX API errors use a stable JSON envelope.

```json
{
  "error": {
    "code": "PUBLIC_API_SCOPE_DENIED",
    "message": "Public API key does not include the required scope."
  }
}
```

Common error cases:

| HTTP | Example code | Meaning |
| --- | --- | --- |
| 401 | `PUBLIC_API_KEY_MISSING` | No API key was supplied |
| 401 | `PUBLIC_API_KEY_INVALID` | API key is malformed or unknown |
| 401 | `PUBLIC_API_KEY_REVOKED` | API key was revoked |
| 401 | `PUBLIC_API_KEY_EXPIRED` | API key expired |
| 403 | `PUBLIC_API_SCOPE_DENIED` | Key lacks the required scope |
| 403 | `PUBLIC_API_STORE_INACTIVE` | Store is not active |
| 429 | `PUBLIC_API_RATE_LIMIT_EXCEEDED` | API key exceeded the route-category rate limit |
| 400 | `PUBLIC_API_UPLOAD_MULTIPART_INVALID` | Upload request shape is invalid |
| 400 | `PUBLIC_API_UPLOAD_IMAGE_INVALID` | Image failed technical validation |
| 400 | `PUBLIC_API_WEBHOOK_URL_INVALID` | Webhook URL is not a valid HTTPS URL |
| 400 | `PUBLIC_API_WEBHOOK_EVENTS_INVALID` | Webhook subscribed events are invalid |
| 404 | `TRY_ON_SESSION_NOT_FOUND` | Session or asset is outside the key's Store scope |
| 404 | `PUBLIC_API_TRYON_NOT_FOUND` | Try-On run is not visible to this key's Store |
| 404 | `PUBLIC_API_TRYON_RESULT_NOT_FOUND` | Try-On result is not available for download |
| 404 | `PUBLIC_API_WEBHOOK_ENDPOINT_NOT_FOUND` | Webhook endpoint is not visible to this key's Store |

## Full Minimal Flow

```bash
export SELFX_API_KEY="selfx_test_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
export SELFX_API_BASE="https://api.selfx.example"

curl -sS -H "x-selfx-api-key: $SELFX_API_KEY" \
  "$SELFX_API_BASE/api/v1/public/me"

curl -sS -X POST -H "x-selfx-api-key: $SELFX_API_KEY" \
  -F "purpose=PERSON" \
  -F "image=@./person.png;type=image/png" \
  "$SELFX_API_BASE/api/v1/public/uploads"

curl -sS -X POST -H "x-selfx-api-key: $SELFX_API_KEY" \
  -F "purpose=GARMENT" \
  -F "sessionId=$SESSION_ID" \
  -F "image=@./garment.png;type=image/png" \
  "$SELFX_API_BASE/api/v1/public/uploads"

curl -sS -X POST \
  -H "content-type: application/json" \
  -H "x-selfx-api-key: $SELFX_API_KEY" \
  -d "{
    \"clientRequestId\": \"integration-test-001\",
    \"sessionId\": \"$SESSION_ID\",
    \"personAssetId\": \"$PERSON_ASSET_ID\",
    \"garmentAssetId\": \"$GARMENT_ASSET_ID\",
    \"garmentIntent\": \"TOP\",
    \"category\": \"TOP\",
    \"garmentPhotoType\": \"FLAT_LAY\",
    \"generationProfile\": \"BALANCED\",
    \"catalogSource\": \"CUSTOM_API\",
    \"externalProductId\": \"merchant-product-1001\",
    \"externalVariantId\": \"blue-xl\",
    \"sku\": \"LINEN-BLUE-XL\",
    \"productName\": \"Blue Linen Shirt\",
    \"price\": \"2499.00\",
    \"currency\": \"INR\"
  }" \
  "$SELFX_API_BASE/api/v1/public/try-ons"

curl -sS -H "x-selfx-api-key: $SELFX_API_KEY" \
  "$SELFX_API_BASE/api/v1/public/try-ons/$RUN_ID"

curl -L -H "x-selfx-api-key: $SELFX_API_KEY" \
  -o selfx-look.png \
  "$SELFX_API_BASE/api/v1/public/try-ons/$RUN_ID/download"

curl -sS -H "x-selfx-api-key: $SELFX_API_KEY" \
  "$SELFX_API_BASE/api/v1/public/usage?range=7d"
```

## Current Limitations

- Public API usage reports operational counts only. Pricing, invoices and billing calculations are intentionally deferred.
- SelfX catalog lookup by Public API is not exposed yet. Public API Try-On creation uses uploaded person and product input assets plus optional product reference metadata.
- Jewellery Try-On requires the Store jewellery capability and a configured jewellery provider adapter.
- Webhook retries require the SelfX worker process to be running.
