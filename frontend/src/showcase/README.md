# Showcase mock: 백엔드 없이 실제 앱 띄우기

A/B 비교용 scaffold입니다. 배포되지 않으며, 변형을 채택할 때 호스트가 이 파일들과 `vite.config.ts`의 두 줄을 그대로 걷어 냅니다.

## 켜는 법

```sh
VITE_SHOWCASE_MOCK=1 pnpm --filter ./frontend exec vite --port <p> --strictPort --host 0.0.0.0
```

`http://localhost:<p>/`로 열면 로그인된 상태의 실제 앱이 뜹니다. 주소는 모두 실제 라우트이고 브라우저 히스토리로 움직입니다(`/`, `/posts`, `/posts/seongsu-latte`, `/templates`, `/ai-models`, `/settings` …). 변수가 없으면 평소처럼 `/api` 프록시로 실제 백엔드에 붙고, vitest와 일반 빌드에는 아무 영향이 없습니다.

## 어떻게 끼워지는가

앱 코드는 플래그를 읽지 않습니다. 교체는 번들러 경계에서만 일어납니다.

| 파일                          | 하는 일                                                                                                                                                                                                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `build/showcase-mock.ts`      | vite 플러그인. `VITE_SHOWCASE_MOCK=1`일 때만 켜지고, `src/shared/api/transport.ts`가 가져오는 `@connectrpc/connect-web`을 `src/showcase/connect-web.ts`로 바꿉니다. 첨부한 사진의 PUT/GET을 받는 `/showcase-upload/` 미들웨어도 둡니다. |
| `src/showcase/connect-web.ts` | 가짜 `createConnectTransport`. 앱의 interceptor(401 처리)를 그대로 거친 뒤 HTTP 대신 아래 backend를 부릅니다. 첫 호출 때 backend를 지연 로드합니다.                                                                                     |
| `src/showcase/backend.ts`     | 라우트 테스트가 쓰는 가짜 서버(`@/test/session`의 `createFakeAuthTransport`)에 seed를 넣어 만들고, `?mock=` 상태와 업로드 주소 변환을 얹습니다.                                                                                         |
| `src/showcase/seed.ts`        | 시드 데이터(아래).                                                                                                                                                                                                                      |
| `src/showcase/mock-state.ts`  | `?mock=` 값.                                                                                                                                                                                                                            |
| `public/showcase/*.svg`       | 직접 그린 샘플 사진 14장.                                                                                                                                                                                                               |

라우터·QueryClient·StrictMode·`defaultPendingComponent`·`scrollRestoration`은 실제 앱(`main.tsx` → `App` → `app/routes/router.tsx`)의 것을 그대로 씁니다. 가짜 서버의 상태는 메모리에만 있으므로 새로고침하면 시드로 돌아갑니다. 앱 안에서 링크로 움직이면 저장·확정 같은 변경이 유지됩니다.

## 데이터 상태 (`?mock=`)

페이지를 처음 불러온 주소에서 한 번 읽습니다. 바꾸려면 쿼리를 붙여 새로고침합니다.

| 값                 | 내용                                                               |
| ------------------ | ------------------------------------------------------------------ |
| (없음) `populated` | 아래 시드                                                          |
| `empty`            | 로그인된 계정이지만 글·말투·템플릿·지침·기억이 없음                |
| `error`            | 세션(GetMe)을 뺀 모든 List/Get 읽기가 `NETWORK_UNAVAILABLE`로 실패 |
| `slow`             | 모든 호출이 1.5초 뒤 응답                                          |
| `loading`          | 세션을 뺀 모든 List/Get 읽기가 끝나지 않음                         |

예: `/posts?mock=empty`, `/posts/seongsu-latte?mock=slow`.

## 시드

- 사용자: `haru` (`haru.blog@example.com`, 이메일 인증됨), Pro 요금제. 설정 완료, 새 글·새 영상 제안은 이미 닫은 상태.
- 크레딧: 잔액 120 = 오늘의 일일 크레딧 40/85 + 구매 크레딧 80/1000. 정기 결제(Pro 월간)와 결제 수단, 구매 내역 1건.
- 말투: `나의 말투`(기본, 학습 글 2편과 분석 결과), `또박또박 리뷰 말투`.
- 템플릿: `카페 기록`(`tmpl-cafe`), `숙소 후기`(`tmpl-stay`), `제품 사용기`(`tmpl-product`).
- 지침: `과장하지 않기`, `숫자는 정확히`(전역), `숙소 글 순서`(숙소 후기 전용).
- 기억: 오트 우유 라테, 제주 렌터카 여행, 아침 챙겨 먹기.
- 모델(OpenRouter, 단계별 등급): Gemini 2.5 Flash·GPT-5 mini(가성비), Claude Haiku 4.5(밸런스), Gemini 2.5 Pro·Claude Sonnet 4.5(고급), GPT-5(최고, Max 요금제 필요라 잠김). 사용 중: 글 쓰기 Claude Sonnet 4.5, 사진 보기 Gemini 2.5 Flash, 말투 분석 GPT-5 mini.

| slug            | 제목                           | 단계                             | 사진                                                                              | 비고                                                                             |
| --------------- | ------------------------------ | -------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `seongsu-latte` | 성수동 라테 한 잔              | ⑤ 완성 (finalized)               | 5장: `cafe-exterior`, `cafe-window`, `cafe-latte`, `cafe-dessert`, `cafe-counter` | 협찬(체험단) 글, 광고주 가이드·확인 항목, 본문에 주소·전화번호, 카페 기록 템플릿 |
| `aewol-stay`    | 제주 애월 독채 숙소 2박 후기   | ④ 다듬기 (review)                | 4장: `stay-exterior`, `stay-living`, `stay-bath`, `stay-breakfast`                | 협찬 글, 숙소 후기 템플릿                                                        |
| `jeju-house`    | 제주 돌담집 독채에서 보낸 주말 | ③ 스토리라인 (draft + storyline) | 3장: `house-yard`, `house-bedroom`, `house-sea`                                   | 관찰 결과와 스토리라인 3문단                                                     |
| `weekend-tidy`  | 주말 정리 기록                 | ① 생성 (draft)                   | 2장: `tidy-vanity`(세럼 병), `tidy-shelf`                                         | 메모만 있고 관찰 전                                                              |

관찰 결과가 있는 글은 사진마다 장면·분위기·사물 문장을 가집니다. 사진 파일명(`IMG_4102.jpg` 등)과 그림의 대응은 `seed.ts`의 `SHOWCASE_PHOTOS`에 있습니다.

## 변형이 자기 mock을 더하는 법

- scaffold 파일(`build/showcase-mock.ts`, `src/showcase/` 아래 이 문서와 다섯 파일, `public/showcase/`, `vite.config.ts`의 두 줄)은 고치지 않습니다.
- 기존 RPC로 표현되지 않는 새 기능의 데이터는 변형 전용 새 파일에 둡니다. 예: `src/showcase/variant/` 아래 in-memory store, 또는 새 slice의 `api` 세그먼트가 쓰는 메모리 store.
- 시드 값이 필요하면 `@/showcase/seed`에서 읽기만 합니다(`SHOWCASE_PHOTOS`, `SHOWCASE_TEMPLATES`, `SHOWCASE_BALANCE`, `SHOWCASE_MODELS` …). 데이터 상태를 맞추려면 `@/showcase/mock-state`의 `mockState`를 읽습니다.
- 기존 화면이 이미 부르는 RPC(글·사진·템플릿·모델·요금제)는 이 mock이 실제 서버처럼 응답하므로 엔티티 훅을 그대로 쓰면 됩니다.

## 한계

- 가짜 서버가 등록하지 않은 서비스(AI 토너먼트의 비교 실행, 영상 목소리 등)는 `unimplemented` 오류로 답합니다. AI 토너먼트의 지난 비교 목록은 비어 있습니다.
- 기존 AI 단계(관찰·스토리라인·글 생성·다듬기 요청)를 시작하면 가짜 서버가 job id만 돌려주고 그 job을 읽을 때 `JOB_NOT_FOUND`로 답하므로, 화면에 실패 안내가 뜹니다. 시연할 단계는 시드의 네 글로 이미 열려 있습니다. 변형이 새로 만드는 AI 기능은 자기 mock에서 지연 뒤 미리 만든 결과를 돌려줍니다.
- 새로 첨부한 사진은 브라우저에서 JPEG로 바뀐 뒤 dev 서버 메모리(`/showcase-upload/`)에 저장됩니다. 서버를 다시 띄우면 사라지고, 가짜 서버의 글 상태는 새로고침하면 시드로 돌아갑니다.
- 아직 없는 주소(예: `/thumbnails`)는 앱의 기본 `Not Found`를 보입니다. 변형이 라우트를 등록하면 같은 주소로 열립니다.
