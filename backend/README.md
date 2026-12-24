# Backend local setup

1. Copy `.env.example` to `.env` (`cp .env.example .env`) and set `JWT_SECRET`. Set `MP_ACCESS_TOKEN` to the private token for the selected Mercado Pago environment.
2. Start PostgreSQL: `docker compose up -d postgres`
3. Install dependencies: `npm install`
4. Seed the starter catalog: `npm run seed`
5. Start the API: `npm run dev`

The API creates the SQL schema when it connects. PostgreSQL is available at `localhost:5432`; the default local database/user are `bib_ecommerce`, with password `CHANGE_ME`. Change these values in `.env` before exposing the database beyond your machine.

Mercado Pago Checkout Pro Orders are created by the backend when checkout is confirmed; the buyer is redirected to the returned `checkout_url`. Set `FRONTEND_URL` to the public frontend origin when deploying. For asynchronous payment updates, configure the `orders` webhook topic in the Mercado Pago application to call `https://<your-api-host>/api/payments/webhook`. Never put `MP_ACCESS_TOKEN` in frontend variables.

To promote a registered account to admin, run `npm run make-admin -- <email>`.
