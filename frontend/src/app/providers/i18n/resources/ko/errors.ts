import type { AppFailureReason } from '@/shared/api'

export const errors = {
  CLIP_RATIO_UNSUPPORTED:
    '새 클립은 세로 9:16으로 만들어 주세요. 기존 클립의 화면 비율은 유지돼요.',
  AUTHORING_CANDIDATE_COUNT_INVALID: '후보 수는 1개부터 16개까지 정수로 선택해 주세요.',
  AUTHORING_DRAFT_INVALID: '현재 수정한 내용을 확인한 뒤 저장해 주세요. 입력한 내용은 보존됐어요.',
  AUTHORING_FEATURE_UNAVAILABLE: '이 편집 기능은 아직 준비 중이에요.',
  AUTHORING_REFERENCE_UNAVAILABLE:
    '붙인 참고 자료를 읽지 못했어요. 참고 자료를 확인하거나 빼고 다시 보내 주세요.',
  VOICE_SAMPLE_REVISION_CONFLICT:
    '학습 글이 변경됐어요. 입력 내용은 보존됐으니 최신 글을 확인해 주세요.',
  VOICE_SAMPLE_UPDATE_INVALID: '학습 글의 내용과 사진을 확인한 뒤 저장해 주세요.',
  VOICE_ACCEPTED_SOURCE_WITHDRAWN:
    '분석 당시의 학습 글을 확인할 수 없어요. 현재 학습 데이터를 확인하고 다시 분석하거나 테스트를 새로 시작해 주세요.',
  WRITING_TEST_NOT_FOUND: '이 글쓰기 테스트를 찾을 수 없어요.',
  WRITING_TEST_COUNT_INVALID: '참가 수는 2개, 4개, 8개, 16개 중에서 선택해 주세요.',
  WRITING_TEST_FACTOR_INVALID: '비교할 설정 하나 또는 모델 단계 하나를 선택해 주세요.',
  WRITING_TEST_ENTRANT_INVALID: '후보가 변경되었거나 사용할 수 없어요. 후보를 확인해 주세요.',
  WRITING_TEST_ENTRANTS_DUPLICATE: '각 자리에 서로 다른 후보를 선택해 주세요.',
  WRITING_TEST_REVISION_CONFLICT: '테스트가 변경됐어요. 최신 결과를 확인한 뒤 계속해 주세요.',
  WRITING_TEST_MATCH_INVALID: '현재 대결의 두 후보 중 하나를 선택해 주세요.',
  WRITING_TEST_DECISION_CONFLICT: '이미 선택이 확정된 대결이에요. 결과를 확인해 주세요.',
  WRITING_TEST_STATE_INVALID: '현재 테스트 단계에서는 이 작업을 할 수 없어요.',
  WRITING_TEST_PUBLICATION_CONFLICT: '저장할 대상이 변경됐어요. 테스트 결과는 보존됐어요.',
  WRITING_TEST_OUTPUT_INCOMPATIBLE:
    '이 결과는 원본 글에 적용할 수 없어요. 결과를 복사해서 사용할 수 있어요.',
  WRITING_TEST_QUOTE_REQUIRED: '테스트를 시작하기 전에 현재 예상 사용량을 확인해 주세요.',
  WRITING_TEST_RUNNING: '글쓰기 테스트를 준비하고 있어요. 진행 상태를 확인해 주세요.',
  WRITING_TEST_MATERIAL_INVALID: '시작하기 전에 공통 글쓰기 재료를 확인해 주세요.',
  WRITING_TEST_OPERATION_INVALID: '테스트를 다시 열고 작업을 재시도해 주세요.',
  WRITING_TEST_LEGACY_READ_ONLY:
    '이전 비교 결과는 읽기만 가능해요. 다시 비교하려면 글쓰기 테스트를 시작해 주세요.',
  VOICE_CHECK_RETIRED: '저장된 검증은 읽기만 가능해요. 새 비교는 글쓰기 테스트를 이용해 주세요.',

  AUTHORING_SESSION_NOT_FOUND: '이 초안을 찾을 수 없어요. 새로 시작해 주세요.',
  AUTHORING_REVISION_CONFLICT: '다른 화면에서 초안이 바뀌었어요. 최신 내용을 확인해 주세요.',
  AUTHORING_RUNNING: '이미 AI가 초안을 만들고 있어요. 진행 상황을 확인해 주세요.',
  AUTHORING_OUTPUT_INVALID: '초안을 완성하지 못했어요. 이전 내용은 그대로예요. 다시 요청해 주세요.',
  AUTHORING_NOT_READY: '마음에 드는 초안을 먼저 골라 주세요.',
  AUTHORING_MESSAGE_INVALID: '원하는 내용을 2,000자 이내로 적어 주세요.',
  AUTHORING_HISTORY_FULL: '이 대화는 충분히 길어졌어요. 새 대화로 이어가 주세요.',
  AUTHORING_SAVE_CONFLICT:
    '저장된 설정이 바뀌었어요. 초안은 그대로 있으니 최신 설정을 확인해 주세요.',
  AUTHORING_KIND_INVALID: '이 설정은 AI 편집에서 사용할 수 없어요.',
  AUTHORING_MODEL_REQUIRED: 'AI를 준비하지 못했어요. 다시 확인하거나 AI 설정을 살펴봐 주세요.',
  WRITING_VOICE_CANDIDATE_NOT_FOUND: '이 말투 후보를 찾을 수 없어요. 새 스타일을 만들어 주세요.',
  WRITING_VOICE_CANDIDATES_NOT_READY: '아직 말투 후보를 준비하고 있어요. 잠시만 기다려 주세요.',
  WRITING_VOICE_CANDIDATES_RUNNING:
    '이미 말투 후보를 만들고 있어요. 진행 중인 작업을 확인해 주세요.',
  WRITING_VOICE_CANDIDATE_OUTPUT_INVALID:
    '말투 후보를 완성하지 못했어요. 다시 만들기를 눌러 주세요.',
  WRITING_VOICE_CANDIDATE_MODEL_REQUIRED:
    'AI 준비가 필요해요. 다시 시도하거나 설정을 확인해 주세요.',

  UNKNOWN_FAILURE: '요청을 마치지 못했어요. 다시 시도해 주세요.',
  AUTH_REQUIRED: '로그인이 필요해요.',
  INVALID_CREDENTIALS: '아이디 또는 비밀번호가 맞지 않아요.',
  TOO_MANY_ATTEMPTS: '요청이 너무 많아요. {{retry_at, instant}} 이후 다시 시도해 주세요.',
  GOOGLE_SIGNIN_DISABLED: '현재 Google 로그인을 사용할 수 없어요.',
  GOOGLE_EMAIL_UNVERIFIED: 'Google에서 인증된 이메일 주소를 확인할 수 없어요.',
  GOOGLE_ACCOUNT_MISMATCH: '이 이메일은 다른 Google 계정에 이미 연결되어 있어요.',
  GOOGLE_SIGNIN_FAILED: 'Google 로그인을 완료하지 못했어요. 다시 시도해 주세요.',
  INVALID_EMAIL: '이메일 주소를 확인해 주세요.',
  PASSWORD_TOO_SHORT: '비밀번호는 {{min}}자 이상 입력해 주세요.',
  PASSWORD_TOO_LONG: '비밀번호는 {{max}}자 이하로 입력해 주세요.',
  VERIFICATION_LINK_INVALID: '인증 링크가 올바르지 않거나 만료됐어요.',
  RESET_LINK_INVALID: '비밀번호 재설정 링크가 올바르지 않거나 만료됐어요.',
  EMAIL_ALREADY_VERIFIED: '이미 인증된 이메일 주소가 있어요.',
  PASSWORD_NOT_SET: '이 계정에는 비밀번호가 없어요. 비밀번호 찾기를 이용해 주세요.',
  CURRENT_PASSWORD_WRONG: '현재 비밀번호가 맞지 않아요.',
  EMAIL_VERIFICATION_REQUIRED: '결제 수단을 등록하려면 이메일 인증이 필요해요.',
  CUSTOMER_KEY_MISMATCH: '결제 수단 등록 정보가 현재 계정과 맞지 않아요.',
  SUBSCRIPTION_NEEDS_METHOD:
    '자동 갱신 중인 구독에는 결제 수단이 필요해요. 먼저 구독을 취소해 주세요.',
  BILLING_UNAVAILABLE: '현재 결제 기능을 사용할 수 없어요.',
  BILLING_PAYMENT_PENDING: '결제 결과를 확인하고 있어요. 잠시 후 결제 내역을 다시 확인해 주세요.',
  BILLING_STALE_QUOTE: '요금제 상태가 바뀌었어요. 금액을 다시 확인해 주세요.',
  BILLING_PACK_INVALID: '목록에 있는 크레딧 상품을 선택해 주세요.',
  BILLING_MASTER_ACCOUNT:
    '운영자 계정은 결제 없이 모든 기능을 써요. 구독이나 크레딧 구매가 필요 없어요.',
  BILLING_SELECTION_INVALID: '선택한 요금제와 결제 주기를 다시 확인해 주세요.',
  POST_NOT_FOUND: '글을 찾을 수 없어요.',
  POST_FORBIDDEN: '이 글에 접근할 수 없어요.',
  POST_BUSY: '이 글에서 다른 작업이 진행 중이에요.',
  POST_CONTENT_STALE: '다른 화면에서 글이 바뀌었어요. 최신 글을 불러온 뒤 다시 시도해 주세요.',
  POST_CONTENT_INVALID: '글 내용을 확인해 주세요.',
  POST_NOT_FINALIZED: '먼저 글을 확정해 주세요.',
  POST_MACHINE_BASELINE_REQUIRED: '저장된 AI 기준 본문이 필요해요.',
  POST_TARGET_LANGUAGE_REQUIRED: '글의 대상 언어를 선택해 주세요.',
  POST_TARGET_LANGUAGE_UNSUPPORTED: '지원하지 않는 글 언어예요.',
  POST_TEMPLATE_ANSWER_TOO_LONG: '입력한 내용이 너무 길어요. {{max}}자까지 쓸 수 있어요.',
  POST_TEMPLATE_ANSWER_INVALID: '입력란을 확인해 주세요.',
  POST_PUBLISHED_LOCKED:
    '발행된 글은 바꿀 수 없어요. 글 완성에서 발행 주소를 지우면 다시 고칠 수 있어요.',
  POST_PUBLISHED_URL_INVALID:
    '네이버 블로그 글 주소만 저장할 수 있어요. blog.naver.com 또는 m.blog.naver.com 글 주소를 붙여 넣어 주세요.',
  POST_FIELD_NOT_FOUND: '선택한 분야를 찾을 수 없어요. 다시 선택해 주세요.',
  POST_QUALITY_RULE_INVALID: '품질 규칙 선택을 저장할 수 없어요. 다시 확인해 주세요.',
  POST_LIST_REQUEST_INVALID: '글 목록을 불러오지 못했어요. 새로고침해 주세요.',
  VOUCHER_INVALID: '이용권 발급 내용을 다시 확인해 주세요.',
  VOUCHER_NOT_FOUND: '이용권을 찾을 수 없어요. 링크를 다시 확인해 주세요.',
  VOUCHER_REDEEMED: '이미 받은 이용권이에요.',
  VOUCHER_EXPIRED: '받을 수 있는 기간이 지난 이용권이에요.',
  VOUCHER_REVOKED: '취소된 이용권이에요.',
  POST_FILENAME_TAKEN: '같은 이름의 사진이 이미 있어요.',
  UPLOAD_INVALID: '업로드한 사진 정보를 확인해 주세요.',
  UPLOAD_NOT_FOUND: '업로드를 찾을 수 없어요.',
  UPLOAD_OBJECT_MISSING: '업로드한 사진 파일을 찾을 수 없어요.',
  VOICE_REQUIRED: '말투를 선택해 주세요.',
  VOICE_NOT_FOUND: '말투를 찾을 수 없어요.',
  VOICE_DELETED: '삭제된 말투예요. 먼저 복원해 주세요.',
  VOICE_NOT_MADE: '아직 만들지 않은 말투예요. 말투를 만들거나 다른 말투로 바꿔 주세요.',
  VOICE_NOT_READY: '학습 글이 아직 부족해요. 말투 학습에 필요한 정보를 100% 채워 주세요.',
  VOICE_PROMPT_NOT_FOUND: '없는 문항이에요.',
  VOICE_PROMPT_ANSWERED: '이미 답한 문항이에요. 답을 지우면 다시 쓸 수 있어요.',
  VOICE_ANSWER_REQUIRED: '평소 말투로 한글 문장을 하나 적어 주세요.',
  VOICE_PHOTO_REQUIRED: '사진을 먼저 골라 주세요.',
  VOICE_NO_PREVIOUS_ANALYSIS: '되돌릴 이전 분석이 없어요.',
  VOICE_CHECK_PROMPT_UNANSWERED: '먼저 이 문항에 답해 주세요.',
  VOICE_CHECK_PHOTO_UNSUPPORTED:
    '지금 작성 모델은 사진을 읽지 못해요. 사진 문항은 사진을 읽는 모델로 검증할 수 있어요.',
  VOICE_CHECK_NOT_FOUND: '검증 결과를 찾을 수 없어요.',
  VOICE_NAME_REQUIRED: '말투 이름을 입력해 주세요.',
  VOICE_NAME_TOO_LONG: '말투 이름은 {{max}}자 이하로 입력해 주세요. 현재 {{actual}}자예요.',
  VOICE_NAME_TAKEN: '같은 이름의 말투가 이미 있어요.',
  VOICE_BUSY: '이 말투에서 작업이 진행 중이에요.',
  VOICE_SAMPLE_TOO_SHORT: '샘플은 최소 {{min}}자가 필요해요. 현재 {{actual}}자예요.',
  VOICE_SAMPLE_NOT_FOUND: '말투 샘플을 찾을 수 없어요.',
  VOICE_ANALYZE_MODEL_REQUIRED: '문체 분석 모델을 선택해 주세요.',
  VOICE_INVALID_LIFECYCLE: '현재 말투 상태에서는 이 작업을 할 수 없어요.',
  CLIP_INVALID_INPUT: '클립 또는 영상 템플릿의 입력값과 제한을 확인해 주세요.',
  CLIP_QUOTE_REQUIRED: '생성을 시작하려면 예상 최대 크레딧을 확인하고 승인해 주세요.',
  CLIP_FINALIZED: '확정된 클립은 수정할 수 없습니다. 결과 영상을 다운로드할 수 있습니다.',
  CLIP_FINALIZATION_CONFLICT:
    '저장된 수정본과 결과 영상이 달라졌습니다. 최신 상태를 확인하고 다시 렌더해 주세요.',
  CLIP_FINALIZATION_INVALID:
    '확정할 수 있는 결과 영상이 없습니다. 수정본을 저장하고 다시 렌더해 주세요.',
  CLIP_CANCELLATION_POLICY_REQUIRED:
    '새 클립을 생성하려면 새로고침 후 취소 시 차감 정책을 확인해 주세요.',
  CLIP_QUOTE_EXPIRED: '크레딧 견적이 만료됐어요. 새 견적을 확인하고 다시 승인해 주세요.',
  CLIP_QUOTE_CHANGED:
    '영상, 설정 또는 모델 요금이 변경됐어요. 새 견적을 확인하고 다시 승인해 주세요.',
  CLIP_CREDIT_CEILING_EXCEEDED:
    '필요한 {{required}} 크레딧이 승인한 최대 {{approved}} 크레딧을 초과해 시작하지 않았어요. 새 견적을 확인해 주세요.',
  CLIP_MODEL_PRICING_UNAVAILABLE:
    '선택한 모델의 요금을 확인할 수 없어 생성을 시작하지 않았어요. 다른 모델을 선택하거나 잠시 후 다시 시도해 주세요.',
  CLIP_MODEL_VIDEO_INPUT_ABSENT:
    '{{model}} 모델은 영상 입력을 받지 않아 클립 분석에 쓸 수 없어요. 영상 입력을 지원하는 모델을 선택해 주세요.',
  CLIP_MODEL_INLINE_ENDPOINT_UNAVAILABLE:
    '{{model}} 모델에 지금 클립 영상을 그대로 받을 수 있는 경로가 없어요. 다른 모델을 선택하거나 잠시 후 다시 시도해 주세요.',
  CLIP_MODEL_REQUIRED_PARAMETERS_UNSUPPORTED:
    '{{model}} 모델의 경로가 클립 분석 요청에 필요한 설정을 지원하지 않아요. 다른 모델을 선택해 주세요.',
  CLIP_MODEL_PRICE_CEILING_UNAVAILABLE:
    '{{model}} 모델의 요금 상한을 확인할 수 없어 생성을 시작하지 않았어요. 다른 모델을 선택하거나 잠시 후 다시 시도해 주세요.',
  CLIP_SOURCE_EXPIRED: '원본 보관 기한이 지났어요. 같은 원본을 다시 선택해 주세요.',
  CLIP_SOURCE_MISSING: '원본을 찾을 수 없어요. 같은 파일을 다시 선택해 주세요.',
  CLIP_PREVIEW_BUSY: '다른 미리보기를 준비하고 있어요. 잠시 후 다시 시도해 주세요.',
  CLIP_PREVIEW_TOO_LARGE:
    '이 구간의 미리보기 이미지가 너무 커요. 문구나 표시 구간을 나누어 주세요.',
  CLIP_PREVIEW_UNAVAILABLE: '미리보기를 준비할 수 없어요. 잠시 후 다시 시도해 주세요.',
  CLIP_PREVIEW_TIMEOUT: '미리보기 준비 시간이 초과됐어요. 잠시 후 다시 시도해 주세요.',
  CLIP_SOURCE_UNAVAILABLE:
    '영상이 처리 중이거나 업로드가 만료됐어요. 진행 상태를 확인한 뒤 원본 영상을 다시 선택해 주세요.',
  CLIP_NOT_FOUND: '클립 또는 영상 템플릿을 찾을 수 없어요.',
  CLIP_COPY_TOO_LONG: '문구가 두 줄 안에 들어가지 않아요. 문구를 줄인 뒤 다시 시도해 주세요.',
  CLIP_INSUFFICIENT_FOOTAGE:
    '선택한 영상이 짧아 최소 길이를 채우지 못했어요. 더 긴 구간이 있는 영상을 추가로 선택하거나 목표 길이를 줄인 뒤 다시 시도해 주세요.',
  CLIP_LAYOUT_SAFE_AREA:
    '문구가 화면 안전 영역을 벗어나 출력을 멈췄어요. 문구를 줄이거나 자막 위치를 바꿔 주세요.',
  CLIP_LAYOUT_SIZE:
    '문구가 읽을 수 있는 최소 글자 크기나 줄·글자 수 기준을 벗어났어요. 문구를 줄여 주세요.',
  CLIP_LAYOUT_OVERLAP:
    '자막이 다른 요소와 겹쳐 출력을 멈췄어요. 자막 위치나 노출 시간을 조정해 주세요.',
  CLIP_LAYOUT_MOTION: '허용되지 않은 자막 움직임이 있어 출력을 멈췄어요. 다시 시도해 주세요.',
  CLIP_LAYOUT_ANCHOR_STEP: '이어지는 컷의 자막 위치가 너무 크게 움직여요. 한 단계씩만 옮겨 주세요.',
  CLIP_LAYOUT_FREQUENCY:
    '같은 자막 스타일이 너무 자주 쓰였어요. 크게 강조는 한 클립에 두 번까지, 같은 스타일은 연속 세 번까지예요.',
  CLIP_LAYOUT_DISCLOSURE:
    '광고·협찬 표기가 클립 전체에 제대로 들어가지 않아 출력을 멈췄어요. 체험단 유형을 다시 확인해 주세요.',
  CLIP_LAYOUT_KIND: '허용되지 않은 화면 요소가 있어 출력을 멈췄어요. 다시 시도해 주세요.',
  CLIP_LAYOUT_CONTRAST:
    '자막이 배경과 충분히 구분되지 않아 출력을 멈췄어요. 그 컷의 스타일을 깔끔하게로 바꾸거나 다른 장면을 골라 주세요.',
  CLIP_DISCLOSURE_REQUIRED:
    '체험단 유형을 먼저 선택해 주세요. 광고·협찬 표기는 클립에 반드시 들어가요.',
  CLIP_TARGET_DURATION_REQUIRED: '만들기 전에 클립을 몇 초로 만들지 정해 주세요.',
  CLIP_BUSY: '클립 작업이 진행 중이에요. 완료될 때까지 기다려 주세요.',
  CLIP_COMPOSITION_INVALID: '영상 구성의 {{line}}번째 줄({{element_id}})을 확인해 주세요.',
  CLIP_COMPOSITION_UNAVAILABLE:
    '이 영상 구성의 생성 기능을 준비 중이에요. 저장한 구성은 유지됩니다.',
  CLIP_SPOKEN_CONFLICT:
    '더빙이 영상 길이에 맞지 않거나 다시 생성해야 합니다. 저장된 대본과 음성을 확인해 주세요.',
  CLIP_PLAN_CONFLICT:
    '저장된 수정본이 변경되었어요. 작성 중인 내용은 유지한 채 최신 버전을 확인한 뒤 다시 저장해 주세요.',
  CLIP_INVALID_MEDIA:
    '원본 영상을 확인하지 못했어요. 지원되는 정상 영상 파일을 다시 선택해 주세요.',
  CLIP_INPUT_TOO_LARGE:
    '템플릿·입력 내용과 분석 결과가 이번 작업의 입력 한도를 넘었어요. 템플릿을 줄이거나 원본 수를 줄여 주세요.',
  CLIP_ANALYSIS_TOO_LARGE:
    '분석용 영상을 안전한 용량 안으로 준비하지 못해 AI 생성을 시작하지 않았어요. 원본을 확인한 뒤 다시 시도해 주세요.',
  CLIP_WORKSPACE_LIMIT:
    '영상 처리에 필요한 임시 공간이 부족해 중단했어요. 이전 결과는 보존돼요. 잠시 후 다시 시도해 주세요.',
  CLIP_SERVER_RENDER_OVERLOADED:
    '서버 렌더링이 가득 찼어요. 잠시 후 다시 시도하거나 지원되는 기기에서 브라우저로 내보내 주세요. AI 크레딧과 출력 횟수는 사용하지 않았어요.',
  CLIP_SERVER_RENDER_ACCOUNT_BUSY:
    '이 계정의 서버 렌더링이 이미 대기 또는 실행 중이에요. 해당 작업을 마치거나 취소한 뒤 다시 시도해 주세요.',
  CLIP_SERVER_EXPORT_PLAN_REQUIRED:
    '새 서버 렌더링은 Max에서 이용할 수 있어요. 지원하는 기기에서는 브라우저 내보내기를 이용할 수 있어요.',
  CLIP_SERVER_EXPORT_EXHAUSTED:
    '이번 달 서버 내보내기 횟수를 모두 사용했어요. 다음 갱신 때 다시 이용해 주세요. 이 기기에서 지원하면 브라우저 내보내기도 할 수 있어요.',
  CLIP_MODEL_INPUT_UNSUPPORTED:
    '선택한 모델은 클립의 영상 입력 방식을 지원하지 않아요. 클립 분석을 지원하는 모델을 선택해 주세요.',
  CLIP_MEDIA_WAIT_EXPIRED:
    '영상 처리 대기 시간이 만료되어 중단했어요. 이전 결과와 완료된 분석은 유지돼요. 잠시 후 다시 시도하거나 지원되는 기기에서 브라우저로 내보내 주세요.',
  CLIP_MEDIA_UNAVAILABLE:
    '영상 처리를 시작하지 못했습니다. 잠시 후 다시 시도하세요. 완료된 분석과 이전 결과는 유지됩니다.',
  CLIP_MEDIA_RETRY_EXHAUSTED:
    '영상 처리를 여러 번 시도했지만 완료하지 못했습니다. 잠시 후 다시 시도하세요. 완료된 분석과 이전 결과는 유지됩니다.',
  CLIP_MEDIA_TIMEOUT:
    '영상 처리 제한 시간을 초과했습니다. 잠시 후 다시 시도하세요. 완료된 분석과 이전 결과는 유지됩니다.',
  CLIP_PROCESSING_FAILED:
    '클립 처리에 실패했어요. 이전 결과는 보존돼요. 원본 영상을 다시 선택해 재시도해 주세요.',
  CLIP_TEMPLATE_NAME_TAKEN: '같은 이름의 영상 템플릿이 이미 있어요.',
  TEMPLATE_NOT_FOUND: '템플릿을 찾을 수 없어요.',
  PURPOSE_NOT_FOUND: '선택한 템플릿을 찾을 수 없어요. 다시 선택해 주세요.',
  TEMPLATE_NAME_REQUIRED: '템플릿 이름을 입력해 주세요.',
  TEMPLATE_BODY_REQUIRED: '템플릿 내용을 입력해 주세요.',
  TEMPLATE_NAME_TAKEN: '같은 이름의 템플릿이 이미 있어요.',
  TEMPLATE_FIELD_TOO_LONG: '입력값은 {{max}}자 이하여야 해요. 현재 {{actual}}자예요.',
  TEMPLATE_NUMBER_OUT_OF_RANGE: '{{min}}~{{max}} 사이로 적어 주세요. 지금은 {{actual}}이에요.',
  TEMPLATE_PARSE_FAILED: '{{area}} {{line}}번째 줄: {{reason}}. 원문에서 고쳐 주세요.',
  TEMPLATE_REQUIRED_ANSWER_MISSING: '필수 입력란 「{{label}}」을 채운 뒤 다시 시도해 주세요.',
  TEMPLATE_REQUEST_EMPTY: '원하는 템플릿을 적거나 참고할 글을 붙여 주세요.',
  TEMPLATE_REQUEST_RUNNING: '다른 템플릿 요청이 아직 진행 중이에요. 끝난 뒤에 다시 요청해 주세요.',
  TEMPLATE_SAMPLE_UNAVAILABLE: '참고할 글을 읽을 수 없어요. 내용이 있는 내 글인지 확인해 주세요.',
  TEMPLATE_REQUEST_ANSWER_INVALID:
    'AI가 템플릿 형식에 맞는 답을 만들지 못했어요. 요청을 조금 바꿔 다시 시도해 주세요.',
  TEMPLATE_REQUEST_NOT_READY: '템플릿 요청이 아직 끝나지 않았어요.',
  TEMPLATE_LIMIT_REACHED:
    '템플릿을 더 만들 수 없어요. 쓰지 않는 템플릿을 지운 뒤 다시 시도해 주세요.',
  GUIDELINE_NOT_FOUND: '지침을 찾을 수 없어요.',
  GUIDELINE_CANDIDATE_NOT_FOUND: '후보 지침을 찾을 수 없어요.',
  GUIDELINE_DEFAULT_NOT_FOUND: '기본 지침을 찾을 수 없어요.',
  GUIDELINE_TEXT_REQUIRED: '지침 내용을 입력해 주세요.',
  GUIDELINE_TEXT_TOO_LONG: '지침은 {{max}}자 이하여야 해요. 현재 {{actual}}자예요.',
  GUIDELINE_TITLE_TOO_LONG: '제목은 {{max}}자까지 쓸 수 있어요. 현재 {{actual}}자예요.',
  CLIP_RENDER_NOT_SAMPLED: '브라우저 렌더 준비가 아직 끝나지 않았어요. 잠시 후 다시 시도해 주세요.',
  GUIDELINE_TEXT_TAKEN: '이미 같은 지침이 있어요.',
  MEMORY_NOT_FOUND: '기억을 찾을 수 없어요.',
  MEMORY_TEXT_REQUIRED: '기억할 내용을 입력해 주세요.',
  MEMORY_TEXT_TOO_LONG: '기억은 {{max}}자 이하여야 해요. 현재 {{actual}}자예요.',
  MEMORY_TEXT_TAKEN: '이미 같은 기억이 있어요.',
  MEMORY_KIND_INVALID: '기억 종류를 선택해 주세요.',
  MEMORY_TAG_REQUIRED: '빈 태그는 넣을 수 없어요.',
  THUMBNAIL_TEMPLATE_NOT_FOUND: '썸네일 템플릿을 찾지 못했어요.',
  THUMBNAIL_TEMPLATE_NAME_REQUIRED: '썸네일 템플릿의 이름을 입력해 주세요.',
  THUMBNAIL_TEMPLATE_NAME_TAKEN: '같은 이름의 썸네일 템플릿이 이미 있어요.',
  THUMBNAIL_REQUEST_REQUIRED: '어떤 느낌으로 만들지 적어 주세요.',
  THUMBNAIL_WORDS_INVALID: '글자 선택을 다시 골라 주세요.',
  THUMBNAIL_FIELD_TOO_LONG: '입력값은 {{max}}자 이하여야 해요. 현재 {{actual}}자예요.',
  MARKET_LISTING_NOT_FOUND: '마켓에서 찾지 못했어요.',
  MARKET_SOURCE_NOT_FOUND: '공유할 템플릿을 찾지 못했어요.',
  MARKET_SHARE_INVALID: '공유할 내용을 다시 확인해 주세요.',
  MEMORY_TAGS_TOO_MANY: '태그는 {{max}}개까지예요. 현재 {{actual}}개예요.',
  MEMORY_EXTRACTION_NOT_READY: '아직 뽑아낸 기억 후보가 없어요. 잠시 뒤에 다시 확인해 주세요.',
  MEMORY_ANALYZE_MODEL_REQUIRED: '기억을 뽑으려면 분석 모델을 먼저 등록해 주세요.',
  MEMORY_LIMIT_REACHED:
    '기억은 {{max}}개까지 저장할 수 있어요. 필요 없는 기억을 지우고 다시 시도해 주세요.',
  GUIDELINE_SCOPE_INVALID:
    '적용 범위를 다시 골라 주세요. 전역이면 템플릿과 분야를 비우고, 특정 템플릿이나 특정 분야면 하나 이상 골라야 해요.',
  GUIDELINE_TEMPLATE_NOT_FOUND:
    '고른 템플릿을 찾을 수 없어요. 목록을 새로 고친 뒤 다시 시도해 주세요.',
  GUIDELINE_FIELD_NOT_FOUND: '선택한 분야를 찾을 수 없어요. 다시 선택해 주세요.',
  GUIDELINE_LIMIT_REACHED:
    '지침은 최대 {{max}}개까지 저장할 수 있어요. 쓰지 않는 지침을 지운 뒤 다시 시도해 주세요.',
  MODEL_STAGE_REQUIRED: 'AI 단계를 선택해 주세요.',
  MODEL_STAGE_INVALID: '지원하지 않는 AI 단계예요.',
  MODEL_NOT_REGISTERED: '등록되지 않은 모델이에요.',
  MODEL_PURPOSE_INVALID: '알 수 없는 모델 용도예요. 등록된 용도 중에서 선택해 주세요.',
  MODEL_PURPOSE_INELIGIBLE: '이 모델은 그 용도를 지원하지 않아요. 다른 모델을 선택해 주세요.',
  MODEL_FREE_INELIGIBLE: '이 용도에 사용할 검증된 무료 경로가 없는 모델이에요.',
  MODEL_PURPOSE_NOT_REGISTERED:
    '이 모델은 그 용도로 등록되어 있지 않아요. 먼저 해당 용도로 등록해 주세요.',
  COMBO_UNKNOWN: '알 수 없는 견적 조합이에요. 네 조합 중에서 선택해 주세요.',
  COMBO_INCOMPLETE: '조합과 분석·작성 모델을 모두 선택해 주세요.',
  MODEL_DISABLED: '비활성화된 모델이에요.',
  MODEL_UNSUITABLE: '이 단계에서 쓸 수 없는 모델이에요.',
  MODEL_PLAN_REQUIRED: '이 모델을 쓰려면 더 높은 요금제가 필요해요.',
  MODEL_UNCLASSIFIED: '운영자가 아직 등급을 분류하지 않은 모델이에요.',
  MODEL_FREE_PATH_UNAVAILABLE: '지금은 이 모델에 검증된 무료 공급자 경로가 없어요.',
  MODEL_CANDIDATES_DUPLICATE: '서로 다른 모델을 선택해 주세요.',
  MODEL_LAB_CANDIDATES_INVALID: '추가 후보는 최대 3개까지 선택할 수 있어요.',
  MODEL_COMPARISON_PAIR_INCOMPLETE: '먼저 비교할 모델 A와 B를 선택해 주세요.',
  MODEL_RECOMMENDATION_NOT_FOUND: '모델 추천 조합을 찾을 수 없어요.',
  MODEL_SET_UNAVAILABLE:
    '이 추천 조합에 들어 있는 {{models}} 모델을 지금은 쓸 수 없어서 적용하지 못했어요. 단계별로 직접 선택해 주세요.',
  MODEL_SET_INVALID: '추천 조합을 저장하지 못했어요. 표시된 칸을 고쳐 주세요.',
  MODEL_SET_LIMIT: '추천 조합은 {{limit}}개까지 만들 수 있어요.',
  MODEL_NOT_FOUND: '그 모델을 찾을 수 없어요.',
  MODEL_ID_REQUIRED: '모델을 선택해 주세요.',
  MODEL_REASONING_INVALID: '지원하지 않는 추론 강도예요.',
  GENERATION_WRITE_MODEL_REQUIRED: '작성 모델을 선택해 주세요.',
  GENERATION_OBSERVE_MODEL_REQUIRED: '사진 관찰 모델을 선택해 주세요.',
  MODEL_VIDEO_UNSUPPORTED:
    '선택한 관찰 모델은 이 글의 영상 링크를 읽을 수 없어요. 서명된 영상 URL을 지원하는 모델을 골라 주세요.',
  POST_VIDEO_LIMIT: '한 글에 넣을 수 있는 영상 수를 넘었어요.',
  POST_PHOTO_LIMIT: '한 글에 넣을 수 있는 사진 수를 넘었어요.',
  UPLOAD_VIDEO_UNSUPPORTED: '지원하지 않는 영상 형식이에요.',
  UPLOAD_VIDEO_INVALID: '영상을 올리지 못했어요. 길이나 크기를 확인해 주세요.',
  GENERATION_TARGET_LENGTH_INVALID: '목표 글자 수를 확인해 주세요.',
  POST_TAG_COUNT_INVALID: '최소 태그 수를 확인해 주세요.',
  POST_TARGET_LENGTH_INVALID: '목표 글자 수는 {{min}}~{{max}}자 사이로 입력해 주세요.',
  POST_PHOTO_MISSING:
    '글에 사진이 없는 자리가 {{count}}곳 남아 있어요. ②에서 그 사진 블록을 지우거나 사진을 다시 올린 뒤 완성해 주세요.',
  POST_STORYLINE_MISSING: '아직 스토리라인이 없어요. 먼저 스토리라인을 만들어 주세요.',
  POST_IMAGE_ROTATION_INVALID: '사진은 90도씩만 돌릴 수 있어요. 다시 시도해 주세요.',
  POST_PHOTO_ORDER_STALE:
    '다른 화면에서 사진이 바뀌어 최신 사진을 다시 불러왔어요. 다시 옮겨 주세요.',
  ADVERTISER_GUIDE_TOO_LONG: '광고주 가이드의 내용이 너무 길어요. {{max}}자까지 쓸 수 있어요.',
  ADVERTISER_GUIDE_ITEM_INVALID:
    '광고주 가이드 항목을 확인해 주세요. 범위를 벗어났거나 빈 항목이 있어요.',
  POST_STORYLINE_FILE_UNKNOWN:
    '{{file}} 파일은 이 스토리라인에 넣을 수 없어요. 스토리라인을 다시 만들어 주세요.',
  POST_STORYLINE_INVALID: '스토리라인을 저장하지 못했어요. 새로고침한 뒤 다시 고쳐 주세요.',
  CLIP_UPLOAD_TEXT_LIMIT:
    '업로드 문구는 {{max}}자, 태그는 {{tags}}개까지예요. 광고주 필수 태그도 이 안에 들어가야 해요.',
  CLIP_UPLOAD_TEXT_CONFIRMATION_REQUIRED:
    '직접 수정한 문구예요. 다시 쓰려면 덮어쓰기를 확인해 주세요.',
  CLIP_PUBLISHED_URL_INVALID:
    '네이버 클립 주소가 아니에요. naver.com이나 naver.me의 https 주소를 붙여 넣어 주세요.',
  CLIP_STORYLINE_MISSING: '이 영상에는 아직 스토리라인이 없어요. 스토리라인을 먼저 만들어 주세요.',
  CLIP_STORYLINE_INVALID:
    '스토리라인을 저장할 수 없어요. 문단 수를 그대로 두고, 장면은 한 문단에 한 번씩만 넣어 주세요.',
  GENERATION_ALREADY_RUNNING: '이 글에서 AI 작업이 이미 진행 중이에요.',
  GENERATION_VOICE_MISMATCH: '글에 저장된 말투와 선택한 말투가 달라요.',
  REVISION_INSTRUCTION_REQUIRED: '수정 요청을 입력해 주세요.',
  REVISION_INSTRUCTION_TOO_LONG: '수정 요청은 {{max}}자 이하로 입력해 주세요.',
  REVISION_CONTENT_REQUIRED: '수정할 글 내용이 필요해요.',
  CONTENT_LANGUAGE_REQUIRED: '글의 내용 언어 정보가 필요해요.',
  EXPERIMENT_NOT_FOUND: 'A/B 비교를 찾을 수 없어요.',
  EXPERIMENT_FORBIDDEN: '이 A/B 비교에 접근할 수 없어요.',
  EXPERIMENT_STAGE_INVALID: '이 단계에서는 A/B 비교를 할 수 없어요.',
  EXPERIMENT_MODELS_REQUIRED: '비교할 모델 두 개를 선택해 주세요.',
  EXPERIMENT_CANDIDATES_DUPLICATE: '서로 다른 후보 모델을 선택해 주세요.',
  EXPERIMENT_TARGET_LENGTH_INVALID: '비교의 목표 글자 수를 확인해 주세요.',
  EXPERIMENT_STATE_INVALID: '현재 A/B 비교 상태에서는 이 작업을 할 수 없어요.',
  EXPERIMENT_CANDIDATE_NOT_FOUND: '비교 후보를 찾을 수 없어요.',
  EXPERIMENT_SNAPSHOT_UNAVAILABLE: '비교에 필요한 저장 본을 사용할 수 없어요.',
  EXPERIMENT_RETRY_MODEL_UNAVAILABLE: '실패한 후보의 모델을 다시 사용할 수 없어요.',
  EXPERIMENT_VOICE_UNAVAILABLE: '비교에 사용할 말투를 사용할 수 없어요.',
  EXPERIMENT_ALREADY_RUNNING: '다른 A/B 비교가 이미 진행 중이에요.',
  EXPERIMENT_POST_FINALIZED: '완성된 글에는 비교 결과를 적용할 수 없어요.',
  EXPERIMENT_BADGES_INVALID: '선택 이유를 저장할 수 없어요. 다시 확인해 주세요.',
  JOB_NOT_FOUND: '작업을 찾을 수 없어요.',
  JOB_FORBIDDEN: '이 작업에 접근할 수 없어요.',
  JOB_INTERRUPTED: '서버가 다시 시작되어 작업이 중단됐어요.',
  JOB_PANICKED: '작업 중 예기치 못한 문제가 발생했어요.',
  JOB_HANDLER_MISSING: '작업을 처리할 기능을 사용할 수 없어요.',
  PROVIDER_DISABLED: 'AI 제공자가 비활성화되어 있어요.',
  MODEL_UNAVAILABLE: 'AI 모델을 잠시 사용할 수 없어요.',
  MODEL_RATE_LIMITED: 'AI 모델 요청이 많아 잠시 후 다시 시도해야 해요.',
  MODEL_UNSUPPORTED: '이 작업을 지원하지 않는 AI 모델이에요.',
  MODEL_OUTPUT_INVALID: 'AI 결과 형식을 읽을 수 없어요.',
  MODEL_OUTPUT_TRUNCATED: 'AI 결과가 중간에 끊겼어요.',
  TIER_NOT_SUBSCRIBABLE: '이 플랜은 구독할 수 없어요.',
  SUBSCRIPTION_EXISTS: '이미 활성 구독이 있어요.',
  SUBSCRIPTION_REQUIRED: '먼저 활성 구독이 필요해요.',
  NO_CHANGE: '이미 같은 플랜과 결제 주기를 사용 중이에요.',
  NO_SCHEDULED_CHANGE: '취소할 예약 변경이 없어요.',
  CHANGE_UNSUPPORTED: '플랜과 결제 주기는 한 번에 하나씩 바꿔 주세요.',
  PAYMENT_METHOD_REQUIRED: '먼저 결제 수단을 등록해 주세요.',
  CHARGE_FAILED: '결제를 완료하지 못했어요. 결제 수단을 확인하고 다시 시도해 주세요.',
  REFUND_FAILED:
    '결제사가 이 환불을 거절해 돈이 돌아가지 않았어요. 요청은 처리 실패로 닫히고, 묶어 둔 혜택은 다시 쓸 수 있어요.',
  INSUFFICIENT_CREDITS:
    '크레딧이 {{required}} 필요한데 {{balance}}만 남았어요. {{renews_at, instant}}에 충전돼요.',
  PLAN_REQUIRED: '플랜을 선택해 주세요.',
  LAST_MASTER: '마지막 운영자 계정은 다른 플랜으로 바꿀 수 없어요.',
  MASTER_SELF_PLAN: '본인 계정의 플랜은 바꿀 수 없어요. 다른 운영자 계정에서 바꿔 주세요.',
  USER_NOT_FOUND: '계정을 찾을 수 없어요.',
  USER_ID_REQUIRED: '계정을 선택해 주세요.',
  MASTER_ONLY: '운영자 계정만 쓸 수 있는 기능이에요.',
  NETWORK_UNAVAILABLE: '네트워크에 연결할 수 없어요.',
  AI_FX_RATE_UNAVAILABLE:
    '유료 AI를 잠시 시작할 수 없어요. 잠시 후 다시 시도해 주세요. 무료 모델은 계속 쓸 수 있어요.',
} as const satisfies Partial<Record<AppFailureReason, string>>
