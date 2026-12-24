# BiB E-commerce

Full-stack PC hardware store demo built with React, TypeScript, Express, and PostgreSQL. The storefront UI, routes, and product catalog are in Spanish, while the codebase, API, and documentation are in English.

The app includes:
- Product catalog with categories, subcategories, search, sorting, and locally served images.
- User registration/login with JWT and address management.
- Persistent shopping cart with stock validation.
- Checkout with pickup or home delivery, bank transfer, and Mercado Pago Checkout Pro.
- Order lifecycle with stock reservation, 30-minute Mercado Pago payment expiration, transfer receipt submission, and order cancellation.
- Admin panel for managing products and stock.
- Backend tests with Vitest and GitHub Actions CI.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, React Router |
| Backend | Node.js 22, Express, TypeScript, `pg`, JWT, bcrypt |
| Database | PostgreSQL 17 |
| Payments | Mercado Pago Checkout Pro (test or production token) |
| Deployment | Supabase (PostgreSQL), Render (API), Vercel (frontend) |
| Testing / CI | Vitest, GitHub Actions |

## Project structure

```text
.
├── .github/workflows/ci.yml   # CI: type-checks and backend tests
├── backend/
│   ├── compose.yaml            # Local PostgreSQL service
│   ├── sql/schema.sql          # Idempotent database schema
│   ├── sql/migration_order_payment_states.sql
│   └── src/
│       ├── controllers/        # Request handlers
│       ├── repositories/       # SQL queries
│       ├── routes/             # Express routes
│       ├── middleware/         # Auth middleware
│       ├── scripts/            # Seeds and admin promotion
│       ├── images/             # Locally served product images
│       └── index.ts            # Express app entry point
└── frontend/
    ├── src/                    # React application
    ├── vercel.json             # SPA rewrites for Vercel
    └── vite.config.ts
```

## Requirements

- Node.js 22 or newer (Vitest 5 requires Node 22+).
- npm.
- Docker (recommended for local PostgreSQL).

## Local development

### 1. Backend environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env` and set at least:

```env
PORT=3000
FRONTEND_URL=http://localhost:5173
DATABASE_URL=postgresql://bib_ecommerce:YOUR_PASSWORD@localhost:5432/bib_ecommerce
POSTGRES_DB=bib_ecommerce
POSTGRES_USER=bib_ecommerce
POSTGRES_PASSWORD=YOUR_PASSWORD
POSTGRES_PORT=5432
JWT_SECRET=change-me-to-a-long-random-string
MP_ACCESS_TOKEN=
```

`MP_ACCESS_TOKEN` can be left empty if you are not testing Mercado Pago.

### 2. Start PostgreSQL

From `backend/` (Docker Compose reads `backend/.env`):

```bash
cd backend
docker compose up -d postgres
```

The backend creates or updates the database schema automatically when it connects.

### 3. Install dependencies and seed data

```bash
cd backend
npm install
npm run seed:config
npm run seed:images
npm run seed:cg
```

- `seed:config` loads shipping carriers, payment methods, bank details, installments, and store config.
- `seed:images` loads the 10 starter products from `backend/src/images/`.
- `seed:cg` imports the Compra Gamer catalog and downloads its images into `backend/src/images/cg/` (already included in the repository; existing files are reused).

To test Mercado Pago locally, set `MP_ACCESS_TOKEN` and expose the backend with a tunnel so Mercado Pago can reach `/api/payments/webhook`.

### 4. Run the backend

```bash
cd backend
npm run dev
```

The API runs at `http://localhost:3000`. Health check: `GET http://localhost:3000/api/categories`.

### 5. Run the frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. By default it calls `http://localhost:3000/api`; to override it, create `frontend/.env`:

```env
VITE_API_URL=http://localhost:3000/api
```

### 6. Create an admin user

Register a normal account through the UI, then run:

```bash
cd backend
npm run make-admin -- you@example.com
```

## Environment variables

### Backend

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | API port (default `3000`; Render injects it automatically). |
| `FRONTEND_URL` | Yes in production | Public frontend origin used for Mercado Pago back URLs, e.g. `https://your-app.vercel.app`. Do not include `/api`. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Local Docker only | Used by `compose.yaml` to start the local database. |
| `JWT_SECRET` | Yes | Secret used to sign authentication tokens. Use a long random value. |
| `MP_ACCESS_TOKEN` | For Mercado Pago | Private Mercado Pago access token. Never expose it in the frontend. |
| `BACKEND_URL` | Optional | Public backend origin used by seed scripts to build image URLs. Defaults to `http://localhost:PORT`. |

### Frontend

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL **including `/api`**, without a trailing slash, e.g. `https://your-api.onrender.com/api`. Vite embeds it at build time; redeploy after changing it. |

## Available scripts

### Backend (`backend/`)

| Script | Description |
|---|---|
| `npm run dev` | Start the API with nodemon + ts-node. |
| `npm run build` | Compile TypeScript and copy `src/images/` to `dist/images/`. |
| `npm start` | Run the compiled API from `dist/`. |
| `npm test` | Run Vitest tests. |
| `npm run seed:config` | Seed configuration tables. |
| `npm run seed:images` | Seed starter local-image products. |
| `npm run seed:cg` | Import Compra Gamer products and download images. |
| `npm run make-admin -- <email>` | Promote a user to admin. |

### Frontend (`frontend/`)

| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server. |
| `npm run build` | Type-check with `tsc -b` and build production assets. |
| `npm run preview` | Preview the production build. |

## Tests and CI

```bash
cd backend && npm test
cd backend && npm run build
cd frontend && npm run build
```

The backend has unit tests and repository integration tests. Integration tests run only when `DATABASE_URL` is set; in CI they are skipped because no database service is available. GitHub Actions runs both jobs on Node 22.

## API overview

All API routes are under `/api`.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/products` | List/filter products (`category`, `subcategory`, `search`, `sort`). |
| GET | `/products/slug/:slug` | Product detail by slug. |
| POST/PUT/PATCH/DELETE | `/products/...` | Admin product management. |
| GET | `/categories` | Category tree derived from products. |
| POST | `/auth/register`, `/auth/login` | Register/login. |
| GET/PUT | `/users/me` | Current user profile. |
| GET/POST/PUT/DELETE | `/users/addresses...` | Address management. |
| GET/POST/PUT/DELETE | `/cart...` | Shopping cart operations. |
| GET/POST | `/orders...` | Create/list/view orders. |
| POST | `/orders/:orderNumber/transfer-receipt` | Submit transfer receipt. |
| POST | `/payments/create-order` | Create a Mercado Pago payment order and return `checkoutUrl`. |
| GET | `/payments/orders/:orderNumber` | Sync/check payment order status. |
| POST | `/payments/webhook` | Mercado Pago webhook. |
| GET | `/shipping-carriers` | Shipping carriers and prices. |
| GET | `/payment-methods`, `/payment-methods/bank-deposit` | Payment methods and bank details. |
| GET | `/installments` | Installment options. |
| GET | `/store-config` | Store configuration values. |

## Payment and order flow

- **Mercado Pago:** orders are created as `pending_payment` with a 30-minute `payment_expires_at`. Expiration is evaluated lazily on status checks/order creation; expired orders are cancelled and reserved stock is restored. Confirmed provider payments move the order to `confirmed`.
- **Bank transfer:** orders are created as `awaiting_transfer`. After the customer submits the receipt they move to `transfer_submitted` for review.
- **Cancellation:** cancelling an order restores stock (it does not repopulate the cart).
- **Credit card:** direct card processing is disabled; use Mercado Pago or bank transfer.
- Payment stock validation and reservation happen inside a database transaction.

## Database schema

The schema is defined in `backend/sql/schema.sql` and is idempotent: the backend runs it on every startup. `backend/sql/migration_order_payment_states.sql` documents the order/payment state migration for existing databases.

```mermaid
erDiagram
    users ||--o{ user_addresses : has
    users ||--o| carts : owns
    carts ||--o{ cart_items : contains
    products ||--o{ cart_items : referenced_by
    users ||--o{ orders : places
    orders ||--o{ order_items : contains
    products ||--o{ order_items : referenced_by

    users {
        text id PK
        text client_number
        text full_name
        text email
        text password
        text phone
        text clase_fiscal
        text tipo_documento
        text dni
        text province
        text address
        text postal_code
        text role
        timestamptz created_at
        timestamptz updated_at
    }

    user_addresses {
        text id PK
        text user_id FK
        text label
        text street
        text number
        text floor
        text apartment
        text city
        text zip_code
        text province
        boolean is_default
        timestamptz created_at
    }

    products {
        text id PK
        text name
        text slug
        numeric price
        numeric price_list
        integer stock
        text category
        text subcategory
        text image_url
        text_array images
        boolean is_active
        timestamptz creation_date
        jsonb specs
    }

    carts {
        text id PK
        text user_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    cart_items {
        text id PK
        text cart_id FK
        text product_id FK
        text name
        text slug
        text image_url
        numeric price
        numeric price_list
        integer quantity
        integer stock
        text category
        timestamptz created_at
    }

    orders {
        text id PK
        text order_number
        text user_id FK
        text shipping_option
        text carrier
        numeric shipping_cost
        text delivery_street
        text delivery_city
        text delivery_zip
        text delivery_name
        text delivery_phone
        text payment_method
        numeric subtotal
        numeric total
        text mp_order_id
        text mp_checkout_url
        text mp_idempotency_key
        text status
        timestamptz payment_expires_at
        text cancelled_reason
        timestamptz created_at
        timestamptz updated_at
    }

    order_items {
        text id PK
        text order_id FK
        text product_id FK
        text name
        text slug
        text image_url
        numeric price
        integer quantity
    }

    shipping_carriers {
        text id PK
        text name
        numeric price
        boolean is_active
        integer sort_order
        timestamptz created_at
    }

    payment_methods {
        text id PK
        text label
        text description
        boolean is_active
        integer sort_order
        timestamptz created_at
    }

    bank_details {
        text id PK
        text bank
        text account_type
        text cbu
        text alias
        text holder
        text cuit
        boolean is_active
        timestamptz created_at
    }

    installments {
        text id PK
        text label
        numeric delta
        boolean is_active
        integer sort_order
        timestamptz created_at
    }

    store_config {
        text key PK
        text value
        text description
        timestamptz updated_at
    }
```

`shipping_carriers`, `payment_methods`, `bank_details`, `installments`, and `store_config` are standalone configuration tables with no foreign keys.

## Deployment

The recommended setup is **Supabase** for PostgreSQL, **Render** for the backend, and **Vercel** for the frontend.

### 1. Supabase (PostgreSQL)

1. Create a Supabase project and save the database password.
2. Go to **Project Settings → Database → Connection string** and copy the **Session pooler** URI (recommended for Render, since the direct host may be IPv6-only).
3. If Render reports `self-signed certificate in certificate chain`, change `sslmode=require` to `sslmode=no-verify` in `DATABASE_URL`.
4. Run the schema:
   - Either let the backend apply `backend/sql/schema.sql` on startup,
   - Or paste it into the Supabase SQL Editor.
5. Enabling Row Level Security is safe: the backend connects directly as the `postgres` role, which bypasses RLS. No RLS policies are required for this app.
6. Free projects may pause after inactivity; open the project to reactivate it.

### 2. Render (backend)

1. Create a **Web Service** pointing to this repository.
2. Settings:
   - Root Directory: `backend`
   - Runtime: Node
   - Node version: set `NODE_VERSION=22` (or add a Node version file)
   - Build Command: `npm ci && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/categories`
3. Environment variables:

| Variable | Value |
|---|---|
| `DATABASE_URL` | Supabase Session pooler URI (with `?sslmode=no-verify` if needed). |
| `JWT_SECRET` | Long random secret. |
| `MP_ACCESS_TOKEN` | Mercado Pago access token (backend only). |
| `FRONTEND_URL` | Vercel production URL, e.g. `https://your-app.vercel.app`. |
| `NODE_VERSION` | `22` |

`PORT` is provided automatically by Render. The build copies `backend/src/images` to `dist/images`, and the product images are committed to the repository, so `/images/...` works in production.

Render free web services spin down after inactivity; the first request may take 30–60 seconds.

### 3. Vercel (frontend)

1. Import this repository as a new project.
2. Settings:
   - Root Directory: `frontend`
   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Environment variable (Production):
   ```env
   VITE_API_URL=https://your-backend.onrender.com/api
   ```
   Include `/api` and no trailing slash. Redeploy after changing it.
4. `frontend/vercel.json` rewrites all paths to `/index.html`, so refreshing routes such as `/productos` or `/carrito` does not return 404.
5. After Vercel deploys, update `FRONTEND_URL` on Render to the final Vercel URL and redeploy the backend.

### 4. Seed the production database

Point your local `backend/.env` at Supabase, set the public backend URL for image URLs, and run the seeds:

```env
DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=no-verify
BACKEND_URL=https://your-backend.onrender.com
```

```bash
cd backend
npm run seed:config
npm run seed:images
npm run seed:cg
npm run make-admin -- you@example.com
```

With `BACKEND_URL` pointing to Render, seeded product image URLs reference `https://your-backend.onrender.com/images/...`, which Render serves from `dist/images/`.

### 5. Mercado Pago webhook

In the Mercado Pago developer panel, configure the `orders` webhook topic to call:

```text
https://your-backend.onrender.com/api/payments/webhook
```

Use the test token for a demo environment. Never put `MP_ACCESS_TOKEN` in frontend variables.

## Troubleshooting

| Symptom | Cause / Fix |
|---|---|
| Home is empty and `/api/products` returns `[]` | The database has no seeded data. Point local `DATABASE_URL` to the production database and run the seed scripts. |
| `self-signed certificate in certificate chain` | Supabase pooler certificate verification failed. Use `sslmode=no-verify` in `DATABASE_URL` (or configure a CA certificate in `db.ts`). |
| 404 when refreshing routes on Vercel | Ensure `frontend/vercel.json` exists and Vercel Root Directory is `frontend`. |
| Product images return 404 in production | Ensure the backend was rebuilt after images were committed (`npm run build` copies `src/images` to `dist/images`) and seeds used `BACKEND_URL` pointing to the public backend. |
| `Map.groupBy is not a function` in CI | Node version is too old. Use Node 22+. |
| Mercado Pago redirects to the wrong URL | Set `FRONTEND_URL` to the public frontend origin (no `/api`) and redeploy. |
| Login/API calls fail from Vercel | Verify `VITE_API_URL` includes `/api` and redeploy the frontend; verify the backend is awake. |
