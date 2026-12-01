# REVIEW voice-adverb-261201
> st:converted@261201 | scope:backend/internal/voice scripts/lint-style-escapes.mjs | at:b8fb06a | base:ARCH@30

## summary
Two independent scouts proposed eliminating repeated work in Korean voice analysis and in the repository style check. The first candidate affects two product operations through one private function.

## findings
- F1 [o] P3 backend/internal/voice/fingerprint.go:855: Recognizing a single unrelated token walks 41 adverbs and constructs five particle forms per word. ← Both fingerprint counting and habit highlighting pay this cost for each token they inspect. →T951
- F2 [?] P3 scripts/lint-style-escapes.mjs:145: The native control rule parses every eligible TSX file even when none of its three tag names occur in the source. ← Scout counted 238 such files out of 390. Defer under this run's one-issue budget.

## notes
- The owner delegated one local behavior-preserving performance and code quality cycle. Budget 60 minutes, up to 15 minutes per command. Scouts scout_product and scout_checks submitted read-only proposals against b8fb06a425b809761fb66d6b30dad132a9c09d6e. No production timing was available. Both started undecided.
- Verified F1 at fingerprint.go lines 204–211, 815–837, 855–868, habits.go lines 254–258 and post_fingerprint.go lines 60–69. Scope is the private recognizer and its existing test file. Keep token normalization, a single lexicon, ordered tie ranking, examples, rates and runic highlights under VOICE-24, VOICE-27 and VOICE-77. No product policy or data changes.
- Accept F1 if a fixed mixed corpus cuts median lookup time by at least 25% beyond measurement spread and does not regress median MeasureText time. Compare both public results byte-for-byte and all token forms. Use warmup and at least five alternating base/head pairs, one Go version, one CPU setting, record ns/op, allocations, input and output fingerprints and samples. Existing voice package tests, gofmt, go vet on the package and Gusta lint are the task checks. Revert the isolated change if evidence falls short.
- F2 evidence checked against scripts/lint-style-escapes.mjs lines 145–161 and 325–349. Elapsed time attributable to those parses has not been measured. Revisit on a later independent cycle.
