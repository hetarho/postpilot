# STATE
> spec control tower. Every agent: ① read this file before working ② record the session start through `vibe` BEFORE questioning/reasoning/implementing ③ reflect product/task state here immediately; session coordination uses `vibe` on the coordination branch.
> State only. Content truth: ssot/. Task detail: tasks/. Notation: FORMAT.md.

## cfg
- level: mid
- lang: ko
- docs: en

## ideation
| id | st |
|---|---|
| searchable-details | open@261007 |
| creation-and-comparison-ux | open@261007 |
| friendly-model-names | open@261013 |
| post-faithful-clip | ready@261111 |
| instagram-photo-post | open@261111 |
| related-post-links | open@261111 |
| unmeasured-search-exposure | open@261111 |
| job-content-retention | open@261111 |
| voice-fidelity | open@261116 |
| thumbnail-marketplace | ready@261201 |

## ssot
| id | rev | tasked | pending | [?] |
|---|---|---|---|---|
| ARCH | 32 | 32 | - | 0 |
| AUTH | 16 | 16 | - | 0 |
| QUOTA | 43 | 43 | - | 0 |
| POST | 60 | 60 | - | 0 |
| VOICE | 23 | 23 | - | 0 |
| GEN | 35 | 35 | - | 0 |
| MODEL | 51 | 51 | - | 0 |
| TMPL | 37 | 37 | - | 0 |
| GUIDE | 31 | 31 | - | 0 |
| EXPORT | 12 | 12 | - | 0 |
| LANG | 12 | 12 | - | 0 |
| THEME | 54 | 54 | - | 2 |
| THUMB | 7 | 7 | - | 0 |
| MARKET | 2 | 2 | - | 1 |
| MKT | 13 | 13 | - | 0 |
| VIDEO | 9 | 9 | - | 0 |
| CLIP | 85 | 85 | - | 2 |
| CDS | 38 | 38 | - | 1 |
| BILL | 11 | 11 | - | 0 |
| MEM | 9 | 9 | - | 2 |
| QUAL | 8 | 8 | - | 0 |
| GIFT | 3 | 3 | - | 0 |
| DUB | 6 | 6 | - | 0 |
| EDIT | 8 | 8 | - | 0 |
| INFRA | 2 | 0 | all | 1 |

## review
| id | st |
|---|---|
| test-audit-261203 | converted@261203 |
| test-audit-261119 | converted@261201 |
| voice-directory-read-261217 | converted@261217 |
| redesign-261119 | converted@261119 |
| audio-true-peak-261117 | converted@261117 |
| tidy-261116 | converted@261116 |
| design-system-panels-261114 | converted@261114 |
| video-editing-ux-261114 | converted@261114 |
| performance-design-system-261113 | converted@261113 |
| video-preparation-guide-261112 | converted@261112 |
| video-request-retention-261112 | converted@261112 |
| diff-260908 | converted@260908 |
| clip-project-update-260914 | converted@260914 |
| clip-failure-visibility-260914 | converted@260914 |
| clip-release-smoke-260914 | converted@260916 |
| arch-260919 | converted@260919 |
| publishing-260922 | converted@260922 |
| published-quality-260924 | converted@260925 |
| clip-narrate-failure-260926 | converted@260926 |
| conformance-all-260927 | converted@260927 |
| perf-cost-261004 | converted@261005 |
| desktop-ux-policy-261007 | converted@261007 |
| all-261008 | converted@261008 |
| structure-261008 | converted@261008 |
| perf-quality-261109 | converted@261109 |
| perf-quality-si4-261109 | converted@261109 |
| perf-quality-sil5-261110 | converted@261110 |
| voice-adverb-261201 | converted@261201 |
| reader-idle-pool-261217 | converted@261217 |
| lint-concurrency-261217 | converted@261217 |
| published-link-261217 | converted@261217 |
| model-access-failure-params-261217 | converted@261217 |
| failure-params-261217 | converted@261217 |
| voice-return-261217 | converted@261217 |
| voice-post-return-261217 | converted@261217 |
| posts-route-lazy-261217 | converted@261217 |
| motion-lazy-features-261217 | converted@261217 |
| naver-marker-emoji-fold-261217 | converted@261217 |
| post-active-job-read-261217 | converted@261217 |
| pending-comparison-head-261217 | converted@261217 |

## tasks
| id | title | ssot | dep | st |
|---|---|---|---|---|
| T539 | Qualify the complete Korean voice-creation milestone | ARCH DUB MODEL CDS THEME | T538 | blocked@261005 |
| T550 | Qualify narrated editing, delivery and private asset lifecycle | ARCH DUB CLIP MODEL QUOTA CDS THEME | T542 T543 T549 | blocked@261005 |
| T603 | Qualify browser analysis information preservation | ARCH CLIP CDS QUOTA | T588 T601 T602 | blocked@261007 |
| T604 | Qualify browser rendering and static deployment | ARCH CLIP CDS INFRA | T588 T590 T599 T600 T601 T602 T748 T750 | blocked@261111 |
| T697 | Expose Content-Range on private storage and gate the deploy on it | ARCH INFRA | - | blocked@261016 |
| T986 | Cap the related tests in the repo task check | ARCH | - | todo |

## work
| id | workers | total | done | remaining | running | review | blocked | updated | history |
|---|---|---|---|---|---|---|---|---|---|
| si8-261113 | 1 | 8 | 8 | 0 | 0 | 0 | 0 | 2026-11-12T20:35:28.177Z | [history](work/si8-261113.json) |
| tidy-261116 | 3 | 14 | 14 | 0 | 0 | 0 | 0 | 2026-11-16T08:07:39.788Z | [history](work/tidy-261116.json) |
| redesign-261119 | 4 | 9 | 5 | 4 | 0 | 0 | 4 | 2026-11-18T18:57:10.294Z | [history](work/redesign-261119.json) |
| cxperf01 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-01T05:47:18.807Z | [history](work/cxperf01.json) |
| uxone-par | 4 | 14 | 5 | 9 | 0 | 0 | 9 | 2026-12-02T11:47:24.979Z | [history](work/uxone-par.json) |
| uxmac | 3 | 9 | 9 | 0 | 0 | 0 | 0 | 2026-12-02T15:16:51.638Z | [history](work/uxmac.json) |
| ymb2c1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T15:55:40.382Z | [history](work/ymb2c1.json) |
| ymb2c2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:07:43.793Z | [history](work/ymb2c2.json) |
| ymb2c3 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:17:54.922Z | [history](work/ymb2c3.json) |
| ymb2c4 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:34:24.382Z | [history](work/ymb2c4.json) |
| ymb2c5 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:45:56.463Z | [history](work/ymb2c5.json) |
| ymk4c1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T15:56:30.145Z | [history](work/ymk4c1.json) |
| ymk4c2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:16:20.702Z | [history](work/ymk4c2.json) |
| ymk4c3 | 2 | 4 | 4 | 0 | 0 | 0 | 0 | 2026-12-16T17:27:15.855Z | [history](work/ymk4c3.json) |
| ymp3c1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T15:57:55.113Z | [history](work/ymp3c1.json) |
| ymp3c2 | 2 | 3 | 3 | 0 | 0 | 0 | 0 | 2026-12-16T16:42:05.002Z | [history](work/ymp3c2.json) |
| ymp3c3 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:57:59.078Z | [history](work/ymp3c3.json) |
| ymq4c1 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:36:15.971Z | [history](work/ymq4c1.json) |
| ymq4c2 | 2 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-16T16:44:03.820Z | [history](work/ymq4c2.json) |

## next
- inspect work board for remaining tasks
- gusta-implement-task T986 (test-audit-261203 F1: cap the related tests in `pnpm check:task`, ARCH-24 r32)
- gusta-implement-task T985 (uxone: the task check and row acceptance left after T969; one guided row and one UX across screens, T969–T985)
- owner: the production catalog needs an image model that takes an input image for 썸네일 to run (THUMB-9, admin action)
- owner: review/test-audit-261119 F3 F6 F7 F9 stay open
- gusta-update-ssot MARKET-13 and ideation thumbnail-marketplace: the open questions left (sharer identity, report handling, free-plan image models, Clip covers)
