# Orders, Payments and Inventory

## Supported checkout methods

`POST /api/orders` maps `COD`, `BANK`, and `WHATSAPP` to `CASH_ON_DELIVERY`, `BANK_TRANSFER`, and `WHATSAPP`. The order API rejects unsupported methods, including `CARD`.

## Stock consistency

`decrementStock()` uses a conditional `updateMany` requiring `quantity >= requested quantity`. The order and stock updates are executed within the same Prisma transaction. The order is created first to claim its per-user unique idempotency key. Stock is then conditionally decremented, and any failure rolls back the new order and all stock changes. A concurrent duplicate request returns the saved order when the fingerprint matches.

`restoreStock()` increments stock for items supplied to it. In the PayHere notification route, a failed/cancelled pending card order restores stock in a transaction.

## Card-payment lifecycle

```text
POST /api/payment/initiate
  -> feature flag + authentication
  -> validate cart, prices and stock
  -> create pending order/payment; decrement stock
  -> return PayHere initiation details

POST /api/payment/notify
  -> verify merchant, signature, amount, currency
  -> success: confirm order + mark payment paid
  -> failure/cancel: cancel pending order + mark failed + restore stock
  -> duplicate/state conflicts: controlled branches
```

## Known limitations / pre-release review

- A customer abandoning PayHere without a callback may leave stock reserved; implement or verify pending-payment expiry before enabling live card payments.
- Chargebacks are logged for manual review, not fully automated.
- Non-card cancellation and concurrent duplicate cancellation are covered by the PostgreSQL integration suite; live operation still requires smoke testing.
- Concurrent non-card checkout is covered by the PostgreSQL integration suite. Test duplicate/out-of-order card webhooks before enabling live card payments.
- A successful code review does not prove real PayHere webhook delivery.
