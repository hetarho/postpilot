# REVIEW voice-directory-read-261217
> st:converted@261217 | scope:backend/cmd/api/adapters_post.go backend/cmd/api/adapters_clip_upload.go backend/cmd/api/adapters_template_headings.go backend/internal/voice/service.go | at:4215f1b | base:ARCH@32

## summary
- Yammy run ym1217b2 (backend track of the ym1217k4 invocation), candidate 1 (performance, behaviour-preserving). A read-only scout traced three internal callers of `voice.Service.ListVoices` that never use the readiness figure the call computes for every voice not yet made.
- One finding, one task. VOICE-9 is untouched: the ListVoices RPC still returns readiness.

## findings
- F1 [o] P3 `backend/cmd/api/adapters_post.go:40-50`: `postVoices.Voices` calls `voice.Service.ListVoices`, which for every voice not yet made reads all of its 학습 글 bodies (`ListSampleBodiesForVoices`, `backend/internal/voice/service.go:54-78`) and segments them in `ReadinessOf` to fill `ReadinessPercent` (VOICE-9), then keeps only `ID, Name, Deleted, Made`; `adapters_clip_upload.go:11` and `adapters_template_headings.go:15` make the same call and skip every voice that is not made. The post adapter runs on GetPost, ListPosts, every save that answers with the post and every enqueue (`post/service.go:492,513,721,832`, `post/list.go`) ← an account still teaching a voice pays a full read of its 학습 글 on every post read; `ReadinessOf` alone measured 0.18 ms (5 bodies, 18 KiB), 0.67 ms (10, 74 KiB) and 2.2 ms (20, 244 KiB) per call (measured 261217, arm64 Mac, `go test -overlay` probe), the body read on top unmeasured →T988

## notes
- Adopted by the coordinator under the direct gusta-self-improve invocation (Yammy, level product, 4 h): a bounded behaviour-preserving change with no decision, contract, storage or billing change. The owner still selects the candidate before anything lands.
- Evidence checked by the coordinator at 4215f1b: the three adapters, `ListVoices`' body read and readiness loop, and that only `voice/rpc/handler.go:36` and `SetDefaultVoice` (`voice/service.go:137,154`) return readiness to a client.
- Expected effect: on those three internal paths the sample-body query and `ReadinessOf` drop to zero calls; the saving per call is the measured figure above plus the unmeasured read. Not measured: how many accounts hold a voice not yet made, and end-to-end GetPost latency.
- One failure-mode difference, accepted: a failing sample-body read no longer fails GetPost or ListPosts, which never needed it.
- perf-cost-261004 F20 fixed the per-voice N+1 inside `ListVoices`; this finding is the callers that should not ask for readiness at all.
