# Deora E-Commerce — Portfolio Case Study

## Project summary

Deora is a full-stack e-commerce application developed for a Sri Lankan dry foods and beverages business.

- **Storefront:** [deora.store](https://www.deora.store)
- **Repository:** [Deora Full-stack web development](https://github.com/gmljayadewa/Deora-Full-stack-web-development)
- **Stack:** Next.js, TypeScript, React, Tailwind CSS, Prisma, PostgreSQL and Vercel.

## Problem and implementation

An online shop needs more than product listings: the server must own prices, prevent overselling, protect customer data and process repeated requests safely.

| Challenge | Implementation |
| --- | --- |
| Price tampering | Read current catalogue prices on the server |
| Stock consistency | Conditional inventory decrement inside a transaction |
| Duplicate checkout | Unique per-user idempotency key and request fingerprint |
| Stale admin permissions | Look up the current role and session version in PostgreSQL |
| Manual bank payment | Owner-only slip upload and admin verification with payment audit records |
| Notification failures | Persist email jobs with bounded retries |

Card initiation remains disabled pending further PayHere lifecycle testing. Bank transfers require manual verification.

## Verification

The December 7, 2026 production CI run passed 158 automated tests in 22 files, TypeScript and ESLint. Local cleanup verification passed 165 tests in 24 files, including five PostgreSQL-backed route integration tests for concurrent purchases, duplicate checkout, rollback, cancellation and bank verification. TypeScript, ESLint and the production build also passed.

Tests exercise selected behavior, not every production scenario. Live deployment and customer usage are separate from these checks.

## Interview walkthrough

1. Trace checkout from API validation through the Prisma transaction.
2. Explain why a unique idempotency key is claimed before changing stock.
3. Explain how a conditional inventory update prevents overselling.
4. Describe how password reset invalidates old JWT sessions.
5. Explain how admin bank-slip approval keeps payment and order status consistent.

Related source: [order creation](src/app/api/orders/route.ts), [inventory service](src/services/inventory.service.ts), [authorization](src/lib/require-admin.ts), [integration tests](tests/integration/orders.integration.test.ts).

Describe the implementation and your own contribution accurately; distinguish AI-assisted work, tested behavior and unverified production outcomes.
