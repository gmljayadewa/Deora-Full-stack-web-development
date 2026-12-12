# Deora — Release Notes

## Portfolio cleanup (December 2026)

- Remove unused source files and the unused native bcrypt dependency.
- Simplify redundant authentication checks, share contact submission logic, and improve formatting and comments without redesigning the storefront.
- Claim the checkout idempotency key before stock decrement, within the same transaction.
- Add PostgreSQL-backed integration tests and production build verification to CI.
- Keep existing review database tables, compatibility endpoints and disabled card flow; no database migration is part of this cleanup.

Local validation on the cleanup checkout: 165 tests across 24 files (including two contact regression tests and five PostgreSQL 16 integration tests), TypeScript, ESLint and production build passed. This is not a live production verification.

## Historical pre-launch release notes (December 2, 2026)

**Date:** 2 December 2026
**Status:** Release candidate — production verification pending

## Authentication and Security

- Authenticated checkout and verified customer identity.
- Read-only customer email during checkout.
- Order ownership and administrator authorization controls.
- Secure password reset and session invalidation.
- Login rate limiting and authentication input validation.
- Protected bank transfer slip access.

## Order and Payment Management

- Idempotent order creation.
- Transactional inventory updates.
- Bank transfer slip submission and administrative verification.
- Payment verification audit history.
- Cash on Delivery lifecycle and returned inventory management.
- WhatsApp ordering workflow.
- Card payments disabled for the initial release.

## Customer Experience

- Customer account and order management.
- Product reviews and administrative moderation.
- Promotional offers and customer service pages.
- Responsive account navigation.
- Mobile navigation that hides during downward scrolling.
- Improved checkout authentication redirects.

## Deo AI Assistant

- Database-backed product information.
- Product availability and pricing responses.
- Input validation and response safeguards.
- Explicit request timeouts and controlled failure handling.
- Improved customer chat interface.

## Reliability and Notifications

- Persistent order email notification queue.
- Customer and administrator order notifications.
- Bounded notification retry attempts.
- Database connection pool configuration.
- Controlled retry mechanism for transient database read failures.

## Validation Results

| Quality Gate | Result |
|---|---|
| TypeScript | Passed |
| ESLint | Passed |
| Vitest | 61/61 passed |
| Test files | 7/7 passed |
| Production build | Passed |
| Build page generation | 54/54 completed |
| Navbar regression | 10/10 passed |
| Checkout regression | 7/7 passed |

These results were recorded before final release cleanup.

## Pending Production Verification

- Production database backup and migration verification.
- Production environment configuration.
- Vercel deployment.
- Automated notification scheduler configuration.
- Live email delivery and retry verification.
- Production smoke testing.
- Continuous integration configuration verification.
- Client handover approval.

## Known Limitations

- Online card payments remain disabled.
- Bank transfers require manual administrative verification.
- COD payment confirmation depends on delivery confirmation.
- Automated notification scheduling is pending.
- Live database outage recovery has not been fully verified.
- Wishlist functionality is not included in this release.

Passing automated tests does not imply complete application test coverage.

## Final Post-cleanup Validation

- TypeScript and ESLint: Passed.
- Vitest: 61/61 passed.
- Production build: Passed.
- Page generation: 52/52 completed.
