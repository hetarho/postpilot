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
- Implementation: T990 at 7ac951809 (Claude Sonnet worker), integrated as d3c3c416d. `Open` calls `reader.SetMaxIdleConns(readerMaxIdleConns)` with the constant at 4; the writer, the DSN, the pragmas and `SetMaxOpenConns` on the reader are untouched.
- Measured by the coordinator 261217 on one host (arm64 Mac, 10 cores, under load from parallel work), base and head alternating, five samples per run of 40 bursts each (6 concurrent requests of 8 reads), with a probe that sets no pool option. Base: medians 14.4 ms and 16.5 ms per burst (range 4.0–19.2 ms), 23–184 connections closed for the idle cap per sample. Head 8ed7aed67: medians 1.9 ms and 5.4 ms (range 0.86–6.0 ms), 3–80 closed. Six concurrent readers still exceed a cap of 4, so churn shrinks rather than disappears; the scout measured 0.45 ms and none closed with a cap of 8. With `GOMAXPROCS=1`: base 1.2–5.1 ms (0–3 closed), head 0.49–3.6 ms (0 closed), no difference beyond noise.
- Reading: on a multi-CPU host read bursts cost about a third to an eighth of before; on a one-CPU API the change does nothing measurable. The cap of 4 against 8 trades the remaining churn for at most four retained page caches; raising it is a one-constant change if the owner prefers it.
- Checks run by the coordinator at 8ed7aed67: the task's two acceptance commands as written pass with `-count=1`; ARCH-26 on the whole module (`gofmt -l .` empty, `go vet ./...`, `go build ./...`, `go test -timeout 30m ./...`) passes. The submit and integration gate ran gofmt on the backend tree, `go vet` and `go test -count=1 ./internal/platform/db/...`.
- Independent review: a Codex session (gpt-6.1-terra) approved 7ac951809 with no finding; the review of the final head is in the Yammy save record.
- Not run here: the Docker-only media smokes, a production measurement (`Reader.Stats()` on the box), the frontend batch.
