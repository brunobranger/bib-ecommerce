# Backend

Express + TypeScript API for the BiB E-commerce demo. See the [root README](../README.md) for full project documentation, database schema, and deployment instructions.

## Quick start

1. Copy the environment template and fill in the values:
   ```bash
   cp .env.example .env
   ```
   Set `JWT_SECRET`, `POSTGRES_PASSWORD`, and `MP_ACCESS_TOKEN` (optional for local UI).
2. Start PostgreSQL:
   ```bash
   docker compose up -d postgres
   ```
3. Install dependencies and seed data:
   ```bash
   npm install
   npm run seed:config
   npm run seed:images
   npm run seed:cg   # optional: imports the Compra Gamer catalog
   ```
4. Start the API:
   ```bash
   npm run dev
   ```

The API creates and updates the SQL schema from `sql/schema.sql` when it connects. `sql/migration_order_payment_states.sql` documents the order/payment state migration for existing databases.

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start the API with nodemon + ts-node. |
| `npm run build` | Compile TypeScript and copy `src/images/` to `dist/images/`. |
| `npm start` | Run the compiled API from `dist/`. |
| `npm test` | Run Vitest tests. |
| `npm run seed:config` | Seed configuration tables. |
| `npm run seed:images` | Seed starter products from local images. |
| `npm run seed:cg` | Import Compra Gamer products and images. |
| `npm run make-admin -- <email>` | Promote a registered user to admin. |

## Environment variables

| Variable | Description |
|---|---|
| `PORT` | API port (default `3000`). |
| `FRONTEND_URL` | Public frontend origin used for Mercado Pago back URLs. |
| `DATABASE_URL` | PostgreSQL connection string. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | Local Docker Compose database settings. |
| `JWT_SECRET` | Secret used to sign JWT tokens. |
| `MP_ACCESS_TOKEN` | Mercado Pago private access token (backend only). |
| `BACKEND_URL` | Optional public backend URL used by seed scripts for image URLs. |

## Notes

- Product images are served from `/images` and are copied into `dist/images` during `npm run build`.
- Repository integration tests are skipped automatically when `DATABASE_URL` is not set (for example in CI).
- Mercado Pago webhook URL: `https://<your-api-host>/api/payments/webhook` (`orders` topic).
