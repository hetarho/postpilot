# REVIEW reader-idle-pool-261217
> st:converted@261217 | scope:backend/internal/platform/db/db.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217b2 (backend track of the ym1217k4 invocation), candidate 2 (performance, behaviour-preserving). A read-only scout measured connection churn on the SQLite reader pool under concurrent reads.
- One finding, one task. ARCH-10 (one serialized writer connection plus a read pool) is unchanged; the pool only keeps more of its connections idle.

## findings
- F1 [o] P3 `backend/internal/platform/db/db.go:52-58`: the reader pool is opened with no pool setting, so `database/sql` keeps 2 idle connections and closes every further one as it is returned; the next concurrent read opens a new connection, which re-applies the DSN pragmas and re-parses the whole schema ← measured 261217 on a migrated `dbtest` database (arm64 Mac, 10 cores): the first query on a fresh reader connection 3.0 ms against 9.7 µs on a reused one; a burst of 6 concurrent requests of 8 reads each took 17.9–18.8 ms with 174–179 connections closed for the idle cap over 40 bursts, against 0.45 ms and none closed with the cap at 8; with `GOMAXPROCS=1` no churn at either setting (0.49 ms) →T990

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded behaviour-preserving change with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: `Open` sets `SetMaxOpenConns(1)` on the writer and nothing on the reader. A second probe that sets no pool option (so it measures `db.Open` as written) gave, under load from parallel work, 1.3–17.2 ms per burst with 5–128 connections closed over 40 bursts across five samples: the churn is real and its size depends on scheduling.
- Where it helps: any host that runs the API on more than one CPU (dev machines, CI, a multi-vCPU production box). Unknown: the production API's CPU count (`docker-compose.prod.yml` sets none; `docker-compose.media.colocated.yml` defaults the API to 1.0 CPU), and on one CPU the gain is expected to be near zero.
- Cost: each kept connection holds its page cache (SQLite's default cap is about 2 MiB) and parsed schema; the colocated API container defaults to 256 MiB, so the cap stays small.
- `SetMaxOpenConns` stays unset on the reader: capping open connections could block a goroutine that holds a reader transaction and asks for a second connection.
