# Testing and Release Verification

## Unit and mocked API tests

Set a development-only `DATABASE_URL` and test JWT secret before running:

```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm test
npm run build
```

The standard suite covers auth, input validation, catalogue logic and other business rules. The integration suite is skipped unless its dedicated database URL is explicitly set.

## PostgreSQL integration tests

Use a disposable local PostgreSQL database named **deora_test**. The integration suite refuses other database names or non-loopback hosts. Never use production credentials.

Example using a local PostgreSQL instance and a newly created test database:

```bash
export DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/deora_test
export DEORA_INTEGRATION_DB_URL="$DATABASE_URL"
npx prisma db push
npm run test:integration
```

The database schema is created from `prisma/schema.prisma` for the isolated tests. This does not rehearse the historical data-dependent SQL migrations or database-specific SKU triggers. Do not use `db push` on production. A separate migration rehearsal against a representative development copy is required for production releases.

The integration tests call the real order and bank-slip route handlers, verify signed sessions, and use PostgreSQL with no database mocks. Next.js request-cookie context is simulated. They cover:

- Two customers competing for one stock unit.
- Concurrent checkout using the same key and rejection of a changed payload.
- Complete rollback when an item has insufficient stock.
- Concurrent cancellation without double inventory restoration.
- Slip ownership, admin-only approval and concurrent payment verification.

GitHub Actions provisions PostgreSQL 16, runs the unit and integration suites, validates types and lint, then builds the application.

## Focused manual smoke tests (development only)

- Registration, verification, login, logout, password reset and old-session invalidation
- Admin-only access to admin pages and protected API endpoints
- Product listing, cart changes and Buy Now
- COD, bank transfer and WhatsApp order placement
- Inventory decrement, out-of-stock rejection and cancellation restoration
- PayHere sandbox success/failure/duplicate notification, if card payments are enabled
- Production flag `false`: card option hidden and initiation endpoint returns `403`

## Release blockers

Any failing build, broken login, incorrect role authorization, production database mismatch, stock inconsistency or accidental live card-payment enablement should block deployment.

## Evidence

Record the date, Git commit, environment, test results and any failed cases. Do not claim full end-to-end coverage solely from unit tests.
