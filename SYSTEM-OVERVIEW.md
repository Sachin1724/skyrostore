# Skyrostore and Skyro Biller: what is built and how it fits together

Written 3 December 2026 from a read of both repositories. Nothing in this document has been run end to end against live databases. Where a statement rests on reading code only, it says so.

## 1. The two applications

| | Skyrostore | Skyro Biller |
|---|---|---|
| What it is | The online store, its admin console and the Medusa commerce backend | A Windows desktop app (Electron) for counter and B2B billing |
| Where | `D:\Client\Dinesh Sadangi\Skyrostore` | `D:\Client\Dinesh Sadangi\Skyrobiller` |
| Parts | Storefront (Next.js, port 3000), admin (Next.js, port 3001), backend (Medusa 2, port 9000), Redis | One app per billing computer, each with a local SQLite cache |
| Database | Supabase project `strkbffwkvbkyktaogrb` (Tokyo, `ap-northeast-1`), reached by the backend only | A separate Supabase project for billing (not created yet) |
| Invoice numbers | `SKYW`, issued by the store for web orders | `SKY` (invoices), `CN`, `DN`, `DC` (challans), `PI` (proformas), issued from one shared sequence |

They are deliberately two databases. The billing app ships a public Supabase key inside the installer. If it pointed at the store's database, that key could be used to read store tables that have row-level security off, which is how Medusa creates them. Keeping them apart removes that risk.

## 2. How they connect

```mermaid
flowchart LR
    PCS["Skyro Biller<br/>Counter PCs 1 to n<br/>Electron + local SQLite"]

    subgraph BillerCloud["Billing Supabase project (migrations 0001 to 0003)"]
        direction TB
        BAUTH["Auth<br/>one login per computer"]
        BDEV["devices + device_events<br/>approval, heartbeat, audit"]
        BDOC["documents + number_series<br/>shared invoice numbers"]
        BENT["customers, products, payments,<br/>drafts, company_profile"]
    end

    subgraph Store["Skyrostore"]
        direction TB
        ADM["Admin console :3001<br/>incl. Billing terminals"]
        SF["Storefront :3000"]
        MED["Medusa backend :9000"]
        RED[("Redis")]
        SDB[("Store Supabase project<br/>Tokyo")]
    end

    EXT["Razorpay, Shipmozo,<br/>Firebase Auth, Resend"]

    PCS -->|"sign in, issue numbers,<br/>realtime sync"| BAUTH
    BAUTH --> BDEV
    BDEV --> BDOC
    BDEV --> BENT
    PCS -->|"read orders and products"| MED
    PCS -.->|"stock deduction:<br/>endpoint NOT built yet"| MED
    ADM -->|"service key, server only"| BDEV
    ADM -->|"recent invoices"| BDOC
    ADM <--> MED
    SF <--> MED
    MED <--> RED
    MED <--> SDB
    MED <--> EXT
    SF <--> EXT
```

Solid lines exist in code. The dotted line is called by Skyro Biller but has no counterpart in the store yet (section 6).

## 3. Store database (Medusa, Supabase project `strkbffwkvbkyktaogrb`)

The store database holds Medusa's own tables (about 138 in `public`: products, orders, carts, customers, payments, regions, promotions and so on) plus the custom tables below. Custom modules keep references as plain text ids, not database foreign keys, so the arrows are logical links only. Only the key columns are drawn.

**Drone builder and compatibility**

```mermaid
erDiagram
    UAV_MODEL ||--o{ UAV_CONFIGURATION : "base model"
    UAV_CONFIGURATION ||--o{ UAV_CONFIGURATION_ITEM : "parts chosen"
    UAV_CONFIGURATION ||--o{ UAV_CONFIGURATION_SNAPSHOT : "frozen at order"
    UAV_CONFIGURATION_ITEM }o--|| PRODUCT_VARIANT : "variant"
    COMPATIBILITY_RULE }o--|| PRODUCT : "source and target"
```

**Manufacturing, quality and flight test**

```mermaid
erDiagram
    BOM ||--o{ BOM_ITEM : "lines"
    BOM_ITEM }o--|| PRODUCT_VARIANT : "variant"
    MANUFACTURING_JOB }o--|| ORDER : "order_id"
    MANUFACTURING_JOB }o--o| UAV_CONFIGURATION : "configuration"
    MANUFACTURING_JOB }o--o| BOM : "bom_id"
    MANUFACTURING_JOB ||--o{ MANUFACTURING_EVENT : "history"
    MANUFACTURING_JOB ||--o{ ASSEMBLY_RECORD : "manufacturing_order_id"
    MANUFACTURING_JOB ||--o{ COMPONENT_ALLOCATION : "manufacturing_order_id"
    MANUFACTURING_JOB ||--o{ FLIGHT_TEST : "tests"
    MANUFACTURING_JOB ||--o{ QUALITY_CHECK : "checks"
```

**Shopper-facing, analytics and payments**

```mermaid
erDiagram
    PRODUCT_REVIEW }o--|| PRODUCT : "product"
    PRODUCT_QUESTION }o--|| PRODUCT : "product"
    CUSTOMER_WISHLIST }o--|| PRODUCT : "product"
    SAVED_CART_ITEM }o--|| PRODUCT_VARIANT : "variant"
    RETURN_REQUEST }o--|| ORDER : "order_id"
    CHECKOUT_INVENTORY_HOLD }o--|| CART : "cart_id"
    ANALYTICS_EVENT }o--o| CUSTOMER : "customer_id"
    PAYMENT_ATTEMPT }o--o| ORDER : "order_id"
    AUDIT_LOG }o--o| USER : "actor_id"
    RAZORPAY_WEBHOOK_LOG {
        text event_id
        text event_type
        jsonb payload
        boolean processed
    }
```

How tables get created:

- **By migration** (`medusa db:migrate`): all Medusa tables and the custom modules (UAV, configurator, compatibility, manufacturing, flight test, quality, audit, analytics). This was run against the new project and completed.
- **At first use**: `product_review`, `product_question`, `customer_wishlist`, `newsletter_subscriber`, `saved_cart_item`, `return_request`, `abandoned_cart_email_sent` and `razorpay_webhook_log` are created by the code the first time a request needs them. Moving these into proper migrations is on the audit's list.

The new database currently holds only the structural setup from `bootstrap.ts`: the store (INR), a default sales channel, an India region and a publishable key. It has no admin user, products, shipping options or tax rates yet. Data from the old Supabase project (`xxzjpqfylkovbhtpthbw`, Mumbai) was not migrated, by decision.

## 4. Billing database (separate Supabase project, migrations 0001 to 0003)

```mermaid
erDiagram
    AUTH_USERS ||--|| DEVICES : "one computer per login"
    DEVICES ||--o{ DEVICE_EVENTS : "audit trail"
    DEVICES ||--o{ DOCUMENTS : "issued_by"
    DEVICES ||--o{ PAYMENTS : "recorded_by"
    NUMBER_SERIES ||--o{ DOCUMENTS : "series + financial year"
    DOCUMENTS ||--o{ DOCUMENTS : "credit/debit note points at its invoice"
    DOCUMENTS ||--o{ PAYMENTS : "invoice_number"

    DEVICES {
        uuid user_id PK
        text name
        text machine_id
        text status "pending, approved, revoked"
        timestamptz last_seen_at "0003"
        text app_version "0003"
        timestamptz approved_at "0003"
    }
    DEVICE_EVENTS {
        bigint id PK
        uuid device_user_id FK
        text event "registered, signed_in, approved, revoked, renamed, machine_mismatch, sync_error"
        jsonb detail
    }
    NUMBER_SERIES {
        text series PK
        text financial_year PK
        int last_seq
    }
    DOCUMENTS {
        uuid id PK
        text kind "invoice, credit_note, debit_note, challan, proforma"
        text number UK "max 16 characters"
        date issue_date
        numeric total
        text status "issued, cancelled"
        jsonb body
        text draft_id
    }
    PAYMENTS {
        text id PK
        text invoice_number FK
        numeric amount
        date paid_on
        text method
    }
    CUSTOMERS {
        text id PK
        text business_name
        text gstin
        text state_code
    }
    PRODUCTS {
        text id PK
        text sku UK
        text hsn_code
        numeric gst_rate
        numeric stock_qty
    }
    DRAFTS {
        text draft_id PK
        text kind "invoice, quotation"
        jsonb items_json
        boolean deleted
    }
    COMPANY_PROFILE {
        int id PK "always 1: one profile"
        jsonb body
    }
```

`customers`, `products`, `drafts` and `company_profile` are shared across counters with a last-write-wins stamp (`updated_ms`). `company_profile` is a single row (`id = 1`) holding the seller details as JSON.

Rules the database enforces, read from the migrations and not yet run:

- A computer sees and issues nothing until its `devices.status` is `approved`. It cannot approve itself.
- Numbers come only from `issue_document`, inside one locked transaction, so two computers cannot take the same number. A retry of the same draft returns its first number.
- Issued documents cannot be deleted. Only content edits and cancellation are allowed, and the number, date and issuer are protected by a trigger.
- A payment larger than the outstanding amount is refused.
- Every approve, revoke and rename is written to `device_events` by a trigger, whoever makes the change.

## 5. What is complete

### Skyrostore

| Area | State |
|---|---|
| Storefront: catalogue, search, builder with compatibility check, cart, checkout, accounts | Built earlier |
| Razorpay checkout with webhook, stock holds, auto-refund when stock is gone | Built earlier |
| Service worker (build assets and images only), offline page | Built, PR #4 |
| GSAP headline reveal | Built, PR #4 |
| Security audit (`SECURITY-AUDIT.md`) and hardening: fail-closed sign-in limits, constant-time secret checks, webhook and upload fixes, report-only CSP, Next.js 15.5.28 | Built, PR #5 |
| Cookie consent gate for GA4 and Meta; delivered and refund emails | Built, PR #5 |
| Admin: variant price and SKU editing, product delete (owner-only), packing slip and GST invoice print, monthly GST CSV | Built, PR #5 |
| `bootstrap.ts` for an empty database; Supabase MCP pointed at the new project | Built, PR #5 |
| Admin: Billing terminals (list, approve, revoke, rename, online or offline, activity log, recent invoices, pending badge) | Built, **uncommitted** |

### Skyro Biller

| Area | State |
|---|---|
| Shared cloud numbering, device approval, entity sync, realtime, offline guard, one-time upload of old bills (0001, 0002) | Committed |
| Indian GST upgrade: tax-inclusive pricing, freight, ship-to, PO, e-way bill, serials, delivery challan, proforma | Committed |
| Skyrostore link: catalogue pull, SKYW orders in GSTR-1, stock sync call | Committed (stock call has no endpoint, see below) |
| WhatsApp and email sharing, challan and proforma from a quotation | Committed |
| Terminal monitoring: heartbeat every 60 seconds, sign-in log (0003) | Written, **uncommitted** |

## 6. What is still open

1. **Stock deduction has no endpoint.** Skyro Biller calls `POST /admin/inventory/adjust-by-sku` when a counter invoice is issued or cancelled. The store backend has no such route (`apps/backend/src/api/admin` has no `inventory` folder). Until it exists, the website stock is not reduced and the biller shows a warning. The call sends a reference so a repeat can be ignored; the endpoint must honour that.
2. **The billing Supabase project does not exist yet.** Create it (Mumbai region recommended), then apply migrations 0001, 0002 and 0003 in order.
3. **Environment files.** Skyro Biller needs `.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (never the service key). The Skyrostore admin needs `BILLER_SUPABASE_URL` and `BILLER_SERVICE_KEY` in `apps/admin/.env`; both names are already in `apps/admin/.env.example`.
4. **The new store database needs its content.** Admin login, Razorpay keys (so the region gets a payment provider), shipping options and charges, GST handling, seller details and the real products.
5. **Untested SQL.** `supabase/tests/run.sh` runs migrations 0001 and 0003 and their tests on a throwaway Postgres in Docker. Docker was not running when 0003 was written. Run it before trusting 0003.
6. **Uncommitted work in both repositories**, listed in section 5.
7. **Open from the security audit:** the Medusa and Firebase dependency advisories (47 remain), the report-only CSP still to be enforced, runtime-created tables to move into migrations, and a restore test of the database backups.
8. **Region.** The new store database is in Tokyo. If most customers are in India, a Mumbai project would answer faster.

## 7. Bringing the two together, in order

1. Create the billing Supabase project; apply migrations 0001 to 0003; run `supabase/tests/run.sh`.
2. Create one Auth user per counter. Put the project URL and anon key in Skyro Biller's `.env` and rebuild it.
3. Put `BILLER_SUPABASE_URL` and `BILLER_SERVICE_KEY` in `apps/admin/.env`.
4. Sign in on a counter. It registers as pending and shows in Billing terminals, where an owner approves it.
5. Build the `adjust-by-sku` endpoint in the store backend so counter sales reduce website stock.
6. Fill the store database (item 4 above) and run a test purchase end to end.
