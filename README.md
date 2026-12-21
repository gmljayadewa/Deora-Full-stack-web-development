# Deora — E-Commerce Platform

A full-stack e-commerce application for a Sri Lankan dry foods and beverages business.

**Live storefront:** [deora.store](https://www.deora.store)

**Stack:** Next.js, TypeScript, React, PostgreSQL (Neon), Prisma and Tailwind CSS.

## Application preview

[![Deora storefront homepage](docs/screenshots/homepage.webp)](https://www.deora.store)

| Product catalogue | Admin dashboard (privacy redacted) |
| --- | --- |
| ![Deora product catalogue with search and filters](docs/screenshots/catalogue.webp) | ![Deora admin dashboard with customer and financial details hidden](docs/screenshots/admin-dashboard.png) |

The storefront and catalogue images are live application screenshots. The admin dashboard preview is based on the updated interface, with AI-assisted privacy editing and fictional demonstration metrics. No actual business or customer data is displayed.
## Features

- Product catalogue, shopping cart and authenticated checkout.
- Registration, email verification, JWT sessions and password reset.
- Cash on delivery, bank transfer (with protected slip upload and admin verification), and WhatsApp order methods.
- Server-side price calculation, transactional inventory updates and idempotent order creation.
- Protected admin console with payment, order and stock overview, a seven-day payment chart with an automatically scaled LKR axis, and operational alerts.
- Admin product, inventory, order, review, blog, promotion, newsletter and reporting workflows.
- Shipping rate management by district, delivery method and package-weight band, product shipping weights, COD eligibility and server-side shipping quotes.
- Manual courier tracking management with tracking information available to the authenticated order owner.
- Database-backed product assistant and a persistent order email queue.

PayHere card initiation is implemented behind a feature flag and remains disabled by default. Automatic expiry of abandoned card orders and complete card-payment lifecycle verification are still needed before enabling it.

### Shipping rollout

Zone-based pricing is available behind the server-side `SHIPPING_ZONE_RATES_ENABLED` flag. When the flag is not `true`, checkout retains the existing LKR 400 flat delivery fee. Before enabling zone pricing, configure measured product weights, packaging allowances and approved courier rates for the supported districts, weight bands and payment methods. Test the full checkout flow with an isolated development database first. Do not treat sample rates as actual courier tariffs. The current production flag value and configured courier rates are operational settings, not assumptions made by this README.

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

The [December 21 admin and shipping release CI run](https://github.com/gmljayadewa/Deora-Full-stack-web-development/actions/runs/50828269427) for production commit `fdb6d5f` completed successfully: TypeScript, ESLint, automated tests, the isolated PostgreSQL integration suite and the production build all passed.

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
