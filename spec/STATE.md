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
| ARCH | 30 | 30 | - | 0 |
| AUTH | 16 | 16 | - | 0 |
| QUOTA | 42 | 42 | - | 0 |
| POST | 58 | 58 | - | 0 |
| VOICE | 23 | 23 | - | 0 |
| GEN | 35 | 35 | - | 0 |
| MODEL | 47 | 47 | - | 0 |
| TMPL | 37 | 37 | - | 0 |
| GUIDE | 30 | 30 | - | 0 |
| EXPORT | 12 | 12 | - | 0 |
| LANG | 12 | 12 | - | 0 |
| THEME | 50 | 50 | - | 2 |
| THUMB | 2 | 1 | THUMB-5✎ THUMB-13✎ THUMB-14+ THUMB-15+ | 1 |
| MARKET | 1 | 1 | - | 1 |
| MKT | 13 | 13 | - | 0 |
| VIDEO | 9 | 9 | - | 0 |
| CLIP | 84 | 84 | - | 2 |
| CDS | 38 | 38 | - | 1 |
| BILL | 11 | 11 | - | 0 |
| MEM | 9 | 9 | - | 2 |
| QUAL | 8 | 8 | - | 0 |
| GIFT | 3 | 3 | - | 0 |
| DUB | 5 | 5 | - | 0 |
| EDIT | 8 | 8 | - | 0 |
| INFRA | 2 | 0 | all | 1 |

## review
| id | st |
|---|---|
| test-audit-261119 | open@261119 |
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

## tasks
| id | title | ssot | dep | st |
|---|---|---|---|---|
| T539 | Qualify the complete Korean voice-creation milestone | ARCH DUB MODEL CDS THEME | T538 | blocked@261005 |
| T550 | Qualify narrated editing, delivery and private asset lifecycle | ARCH DUB CLIP MODEL QUOTA CDS THEME | T542 T543 T549 | blocked@261005 |
| T603 | Qualify browser analysis information preservation | ARCH CLIP CDS QUOTA | T588 T601 T602 | blocked@261007 |
| T604 | Qualify browser rendering and static deployment | ARCH CLIP CDS INFRA | T588 T590 T599 T600 T601 T602 T748 T750 | blocked@261111 |
| T697 | Expose Content-Range on private storage and gate the deploy on it | ARCH INFRA | - | blocked@261016 |
| T915 | Show the photo observation completion badge in post history | POST ARCH | - | todo |
| T939 | Add an image-edit call to the LLM boundary | MODEL THUMB ARCH | - | todo |
| T940 | Add the 썸네일 model stage | MODEL THUMB QUOTA ARCH | - | todo |
| T941 | Store owner-scoped thumbnail templates | THUMB TMPL ARCH | - | todo |
| T942 | Run the thumbnail model on an owner's photo | THUMB QUOTA POST ARCH | T939 T940 T941 | todo |
| T943 | Keep each post's confirmed 대표 이미지 | THUMB POST ARCH | T941 T942 | todo |
| T944 | Wire thumbnail templates and runs to the server | THUMB MODEL ARCH | T940 T941 T942 | todo |
| T945 | Wire the post 대표 이미지 to the server | THUMB EXPORT POST ARCH | T943 T944 | todo |
| T946 | Share and browse market listings | MARKET TMPL THUMB ARCH | T941 | todo |
| T947 | Import, keep, hide and report listings | MARKET TMPL THUMB ARCH | T946 | todo |
| T948 | Preview a thumbnail listing on the viewer's photo | MARKET THUMB ARCH | T942 T946 | todo |
| T949 | Wire the market to the server | MARKET THUMB ARCH | T944 T947 T948 | todo |

## work
| id | workers | total | done | remaining | running | review | blocked | updated | history |
|---|---|---|---|---|---|---|---|---|---|
| si8-261113 | 1 | 8 | 8 | 0 | 0 | 0 | 0 | 2026-11-12T20:35:28.177Z | [history](work/si8-261113.json) |
| tidy-261116 | 3 | 14 | 14 | 0 | 0 | 0 | 0 | 2026-11-16T08:07:39.788Z | [history](work/tidy-261116.json) |
| redesign-261119 | 4 | 9 | 5 | 4 | 0 | 0 | 4 | 2026-11-18T18:57:10.294Z | [history](work/redesign-261119.json) |

## next
- gusta-implement-task T915
- gusta-implement-task T939 (then T940 T941 → T942 → T943 T944 T946 → T945 T947 T948 → T949)
- gusta-update-ssot THUMB-12 after T949: retire the preview gate once every THUMB and MARKET surface reads real data
- gusta-create-task THUMB: r2 (sample photos added on the template screen need a server home in T941/T942/T944; the bundled examples are gone)
- gusta-update-ssot THUMB-15 MARKET-13 and ideation thumbnail-marketplace: the open questions left (retention of added sample photos, sharer identity, report handling, free-plan image models, Clip covers)
