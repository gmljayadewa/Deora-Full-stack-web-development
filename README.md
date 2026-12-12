# Deora — E-Commerce Platform

A full-stack e-commerce application for a Sri Lankan dry foods and beverages business.

**Live storefront:** [deora.store](https://www.deora.store)

**Stack:** Next.js, TypeScript, React, PostgreSQL (Neon), Prisma and Tailwind CSS.

## Application preview

[![Deora storefront homepage](docs/screenshots/homepage.webp)](https://www.deora.store)

| Product catalogue | Admin dashboard (privacy redacted) |
| --- | --- |
| ![Deora product catalogue with search and filters](docs/screenshots/catalogue.webp) | ![Deora admin dashboard with customer and financial details hidden](docs/screenshots/admin-dashboard.png) |

The storefront and catalogue images are live application screenshots. The dashboard preview is based on the original screenshot, with AI-assisted privacy editing to replace customer, order and financial details with placeholders.

## Features

- Product catalogue, shopping cart and authenticated checkout.
- Registration, email verification, JWT sessions and password reset.
- Cash on delivery, bank transfer (with protected slip upload and admin verification), and WhatsApp order methods.
- Server-side price calculation, transactional inventory updates and idempotent order creation.
- Admin product, inventory, order, review, blog and reporting workflows.
- Database-backed product assistant and a persistent order email queue.

PayHere card initiation is implemented behind a feature flag and remains disabled by default. Automatic expiry of abandoned card orders and complete card-payment lifecycle verification are still needed before enabling it.

## Architecture

```text
Next.js storefront and admin UI
  -> API routes (validation, authentication, authorization)
  -> Prisma transactions and inventory service
  -> PostgreSQL
```

The backend calculates prices from database records. Order creation claims a unique per-user idempotency key, then updates stock within the same transaction. A failed stock update rolls back the order, payment and inventory changes. Admin authorization checks the current database role, not just the JWT claim.

## Local development

Requirements: Node.js 24, npm and a development-only PostgreSQL database.

Create an ignored `.env` file **before** installing packages; Prisma generation reads `DATABASE_URL`.

```bash
npm ci
npm run dev
```

Prepare the development database separately. Review the migration history and existing data before applying migrations; do not run development or seed commands against production. See the [deployment guide](docs/DEPLOYMENT.md) and [testing guide](docs/TESTING.md).

## Quality checks

```bash
npx next typegen
npx tsc --noEmit
npm run lint
npm test
npm run build
```

The [December 7 production CI run](https://github.com/gmljayadewa/Deora-Full-stack-web-development/actions/runs/47799369836) passed 158 tests across 22 files as well as TypeScript and ESLint. Local cleanup verification passed 165 tests across 24 files (including five PostgreSQL integration tests), TypeScript, ESLint and the production build. CI now includes the integration suite and build check. Run `npm run test:integration` against an isolated local `deora_test` database as described in the [testing guide](docs/TESTING.md).

These checks do not establish live payment, migration, email delivery or full end-to-end coverage. The production URL is separate from this branch's verification.

## Documentation

- [API reference](API_DOCUMENTATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Order and payment flow](docs/ORDER_PAYMENT_FLOW.md)
- [Authentication and security](docs/SECURITY.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Testing guide](docs/TESTING.md)
- [Engineering decisions and limitations](docs/ENGINEERING_NOTES.md)
- [Portfolio case study](PORTFOLIO_CASE_STUDY.md)
- [Release notes](RELEASE_NOTES.md)
