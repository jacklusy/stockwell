# LinkedIn post draft (S-08)

**Topic:** Deadlock ordering on stock transfers (R-01 / ADR-0005)

---

I built Stockwell — a multi-tenant inventory API — and the most interesting bug I prevented wasn’t a null check.

Transfers move stock between two locations in one transaction. If request A locks row 1 then row 2, while request B locks row 2 then row 1, Postgres deadlocks. Under load that becomes intermittent 500s that are miserable to reproduce.

The fix is boring and correct: `SELECT … FOR UPDATE` both balances in a **total order** (`ORDER BY id ASC`) before mutating either. Same transaction still inserts the linked `TRANSFER_OUT` / `TRANSFER_IN` pair. Adjusts stay on optimistic `version` locking — transfers are the exception because they touch two rows.

The portfolio evidence is an integration test that runs A→B and B→A concurrently and asserts no deadlock, plus a forced mid-transfer failure that leaves both balances unchanged.

Repo: https://github.com/jacklusy/stockwell
Live demo: pending AWS/Fly deploy

#backend #typescript #nestjs #postgresql #systemdesign
