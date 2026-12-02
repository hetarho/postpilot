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
| ARCH | 31 | 31 | - | 0 |
| AUTH | 16 | 16 | - | 0 |
| QUOTA | 43 | 43 | - | 0 |
| POST | 59 | 59 | - | 0 |
| VOICE | 23 | 23 | - | 0 |
| GEN | 35 | 35 | - | 0 |
| MODEL | 51 | 51 | - | 0 |
| TMPL | 37 | 37 | - | 0 |
| GUIDE | 31 | 31 | - | 0 |
| EXPORT | 12 | 12 | - | 0 |
| LANG | 12 | 12 | - | 0 |
| THEME | 53 | 53 | - | 2 |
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
| test-audit-261119 | converted@261201 |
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

## tasks
| id | title | ssot | dep | st |
|---|---|---|---|---|
| T539 | Qualify the complete Korean voice-creation milestone | ARCH DUB MODEL CDS THEME | T538 | blocked@261005 |
| T550 | Qualify narrated editing, delivery and private asset lifecycle | ARCH DUB CLIP MODEL QUOTA CDS THEME | T542 T543 T549 | blocked@261005 |
| T603 | Qualify browser analysis information preservation | ARCH CLIP CDS QUOTA | T588 T601 T602 | blocked@261007 |
| T604 | Qualify browser rendering and static deployment | ARCH CLIP CDS INFRA | T588 T590 T599 T600 T601 T602 T748 T750 | blocked@261111 |
| T697 | Expose Content-Range on private storage and gate the deploy on it | ARCH INFRA | - | blocked@261016 |
| T969 | Run the clip workspace on the post editor's one guided row | THEME CLIP | - | doing@261202.uxone |
| T970 | Gather the clip's top-row actions in ⋯ and hold 내용 while a required answer is empty | CLIP THEME | T969 | todo |
| T971 | Show 목소리 만들기 on GuideProgress and retire SegmentedControl's steps shape | DUB THEME | T969 | todo |
| T972 | Gather 말투's 기본으로 설정 and 삭제 in the record screen's ⋯ menu | THEME VOICE | - | todo |
| T973 | Apply the record-screen ⋯ rule to the template and thumbnail-template screens | THEME TMPL MARKET | - | todo |
| T974 | Let Sheet own its header and footer spacing | THEME | - | todo |
| T975 | Drop the Sheet callers' own header and footer spacing in entities and pages | THEME | T974 | todo |
| T976 | Drop the Sheet callers' own header and footer spacing in widgets | THEME | T974 T970 | todo |
| T977 | Drop the Sheet callers' own header and footer spacing in the work list and clip features | THEME | T974 | todo |
| T978 | Drop the Sheet callers' own header and footer spacing in clip corrections and voices | THEME | T974 | todo |
| T979 | Drop the Sheet callers' own header and footer spacing in writing features | THEME | T974 | todo |
| T980 | Drop the Sheet callers' own header and footer spacing in model and authoring features | THEME | T974 | todo |
| T981 | Drop the Sheet callers' own header and footer spacing in guideline and market features | THEME | T974 | todo |
| T982 | Extract the photo slot's presentational strip into one domain-free primitive | THEME POST | - | todo |
| T983 | Draw the clip's sources through the shared photo slot | THEME CLIP | T982 T969 | todo |
| T984 | Draw the voice learning photos through the shared photo slot | THEME VOICE | T982 | todo |
| T985 | Settle the task check and row acceptance left after T969's guided row | THEME CLIP | T969 | todo |

## work
| id | workers | total | done | remaining | running | review | blocked | updated | history |
|---|---|---|---|---|---|---|---|---|---|
| si8-261113 | 1 | 8 | 8 | 0 | 0 | 0 | 0 | 2026-11-12T20:35:28.177Z | [history](work/si8-261113.json) |
| tidy-261116 | 3 | 14 | 14 | 0 | 0 | 0 | 0 | 2026-11-16T08:07:39.788Z | [history](work/tidy-261116.json) |
| redesign-261119 | 4 | 9 | 5 | 4 | 0 | 0 | 4 | 2026-11-18T18:57:10.294Z | [history](work/redesign-261119.json) |
| cxperf01 | 1 | 1 | 1 | 0 | 0 | 0 | 0 | 2026-12-01T05:47:18.807Z | [history](work/cxperf01.json) |

## next
- gusta-implement-task T969 (close it: its implementation is verified at 0f664c9cc; the task check and row acceptance moved to T985), then T985 (uxone: one guided row and one UX across screens, T969–T985)
- owner: the production catalog needs an image model that takes an input image for 썸네일 to run (THUMB-9, admin action)
- owner: review/test-audit-261119 F3 F6 F7 F9 stay open
- gusta-update-ssot MARKET-13 and ideation thumbnail-marketplace: the open questions left (sharer identity, report handling, free-plan image models, Clip covers)
