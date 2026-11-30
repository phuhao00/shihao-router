# Shihao Router consumer app

Standalone to-C frontend + BFF for Shihao Router.

## Run locally

1. Proxy already on `http://127.0.0.1:4000`
2. Copy `.env.example` to `.env.local` and fill values (Stripe can stay empty until billing tests)
3. `npm install`
4. `npx prisma db push` (creates tables in Postgres schema `shihao`)
5. `npm run dev` -> `http://localhost:3000`
6. Optional Stripe: `stripe listen --forward-to localhost:3000/api/billing/webhook`

Admin UI remains at `http://127.0.0.1:4000/ui`.
