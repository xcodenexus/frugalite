# Financial calculation rules

All transaction amounts are stored as PostgreSQL `numeric(18,2)` and normalized to two decimal places. JavaScript totals use integer minor units (kobo) with `BigInt`; no AI output is used as an authoritative financial figure.

| Record type | Income total | Expense total | Savings total | Combined net cash flow |
| --- | --- | --- | --- | --- |
| Income | Add | — | — | Add |
| Expense | — | Add | — | Subtract |
| Refund | — | Subtract from spending | — | Add by reducing net outflow |
| Savings contribution | — | — | Add | Subtract from spendable cash |
| Transfer between owned accounts | — | — | — | Exclude from combined totals |

Personal and business activity remains separately labeled. Business revenue and business expenses produce a business gross profit summary. Revenue is never presented as personal profit. A personal available balance is shown only when the user has reliable opening balances and account activity; the initial account form uses zero opening balance and the dashboard does not claim a balance yet.

Refunds reduce spending in the refund's recorded category. If a refund exceeds expenses in that category or period, the net category/expense amount can be negative; the separate refund total remains available for explanation. Savings contributions are not expenses. Transfers are excluded from combined income, expenses, and cash flow to avoid double counting.
