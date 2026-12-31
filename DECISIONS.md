# Architecture Decisions

Short records of why things are built the way they are.
Format: decision, reason, trade-off.

## Data

### PostgreSQL instead of MongoDB

Finance data is relational (users, accounts, categories, transactions, budgets), and foreign keys plus ACID transactions keep references consistent. SQL aggregation powers budget-vs-actual and dashboard totals.
Trade-off: a migration from the original Mongoose models.

### Money is Decimal(12,2), never float

Exact decimals avoid rounding errors. The API returns numbers to the UI, and money math stays on the server.

### Categories and accounts are archived, not deleted

Transactions reference them with `onDelete: Restrict`, so history is never orphaned. Archived items cannot be used for new transactions.

## Budgets

### Monthly-only budgets with IST month boundaries

Simpler than weekly/yearly and enough for the product. Month boundaries are computed in IST (`getMonthRangeIST`), so a transaction at 11 pm on the 30th lands in the right month.

### Budget spend is derived from transactions

`spent` is never stored. Status uses exact paise comparison: `near_limit` from 80%, `exceeded` only when spent > limit.

## Accounts

### Account balance is derived

balance = openingBalance + income - expense, computed in one grouped query. There is no stored balance to drift out of sync.
Trade-off: a grouped query on every account read. Acceptable at this scale.

## Recurring payments

### Simple scheduled worker instead of BullMQ + Redis

The hard parts are idempotency, catch-up and date math, and none of that needs a queue. Redis would be a new service on a free-tier deploy.
Upgrade path: BullMQ + Redis once there is a real need for retries, many workers or rate limiting. The processing function stays the same.

### Idempotency lives in the database

`recurring_executions` has a unique constraint on (recurringPaymentId, scheduledFor). The execution insert, the generated transaction and the `nextDueDate` update share one DB transaction, so a double or concurrent run cannot create duplicates. Covered by a concurrency test.

### Catch-up processing

The worker handles every occurrence with `nextDueDate <= today`, so a missed day is processed on the next run.

### GitHub Actions triggers the worker

Free web services can sleep, so an in-process cron could miss runs. A daily workflow calls `POST /api/internal/recurring/run`, protected by a secret header (fails closed if the secret is unset).
Trade-off: scheduled runs can be delayed by many minutes, so a payment due today is created on the next daily run.

### Occurrences are computed from startDate, not by adding to the previous date

Jan 31 -> Feb 28 -> Mar 28 would drift permanently. `occurrenceAt(start, frequency, n)` clamps to month length, so it returns to the 31st in March.

### Recurring dates are calendar dates (`@db.Date`)

Avoids timezone drift. "Today" is evaluated in IST.

### frequency, startDate and type are immutable

The occurrence math derives from them. To change them, delete and recreate.

### Resume skips occurrences missed during a pause

Back-filling a month of transactions on resume would surprise the user.

### startDate cannot be in the past

Prevents accidental back-filling of old transactions.

### Deleting a recurring payment is a hard delete

Execution history cascades, but transactions it already created stay, because they are real financial records.

### Frequencies limited to weekly, monthly, yearly

Quarterly, custom cron, reminders and "remind only" mode are postponed (reminders belong to the Notifications module).

### Recurring page shows counts and next due, not a monthly total

A monthly total needs weekly/yearly amounts converted to a monthly figure. Money math stays on the server, so a total would come from a summary endpoint, not the UI.

## Investments

### Holdings are derived from buy/sell records

Quantity, average cost, current value and P/L are computed from `investment_transactions`; nothing is stored. Same reasoning as account balances.

### Weighted average cost, not FIFO

One running average is simple to explain and enough for a personal tracker. Realized P/L on a sell is `(se
ll price - average cost) x quantity`.
Trade-off: no tax-lot reporting. Upgrade path: FIFO lots if Reports/Export needs capital-gains figures.

### Quantity can never go negative, including backdated trades

Every create and delete replays the full history and rejects the change if any point goes below zero. Deleting an old buy that a later sell depends on is refused.

### Writes to one asset are serialized with a row lo ck

`SELECT ... FOR UPDATE` on the asset row inside the transaction, so two concurrent sells cannot both pass the check. Database CHECKs (quantity > 0, price >= 0) are the backstop. Covered by a concurrency test.

### Same-day trades follow the order they were entered

Dates have no time of day in the UI, so ties are broken by `createdAt`. Entering a sell before the same day's buy is rejected.

### Prices are entered by hand; investments are a separate ledger

No live prices. Buys and sells do not touch accounts or the `transactions` table, so income and expense totals stay clean.
Trade-off: investing money does not reduce an account balance. Revisit when Reports/Export needs it.

### Investment decimals differ from the money rule

Quantity is `Decimal(18,6)` and price `Decimal(14,4)` (crypto units, fund NAVs). The API still returns numbers; value, cost and P/L are rounded to 2 decimals on the server.

### Gold and fixed deposits use the `other` type in V1

The asset type enum is stock, etf, mutual_fund, crypto, other. Edit, FD interest and gold-specific handling are postponed.

### Archive instead of delete for investments

Investments with history are archived (`DELETE /:id`) and can be restored. Archived ones leave holdings and refuse new transactions. Individual transactions can still be deleted, but only if no later sell depends on them.
