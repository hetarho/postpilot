import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `templates` namespace (ARCH-16). */
export const i18n = {
  namespace: 'templates',
  ko: {
    shareRecipe: '만드는 법 올리기',
    recipeReference:
      '둘러보기 ‘{{name}}’의 구성 메모를 참고 자료로 넣었어요. 고정 문구는 비어 있고, 첫 요청과 함께 AI에게 가요.',
    create: {
      name: '템플릿 이름',
      namePlaceholder: '예: 정보성 식당 리뷰',
      description: '어떤 글인가요',
      descriptionPlaceholder: '예: 식사를 제공받고 쓰는 방문 리뷰',
      body: '템플릿 구성',
      help: '템플릿은 글의 구성과 순서를 정해요. 문체와 종결어미는 그대로 말투 프로필을 따릅니다.',
      submit: '템플릿 만들기',
    },
    numbers: {
      targetLengthTick: '목표 글자 수 사용',
      targetLength: '목표 글자 수',
      targetLengthHelp:
        '이 템플릿을 고르면 글의 목표 글자 수가 이 값으로 채워져요. 글에서 바꾸면 바꾼 값이 유지됩니다.',
      tagCountTick: '최소 태그 수 사용',
      tagCount: '최소 태그 수',
      tagCountHelp:
        '이 템플릿을 고르면 글의 최소 태그 수가 이 값으로 채워져요. 비워 두면 글의 설정을 그대로 둡니다.',
      range: '{{min}}에서 {{max}} 사이로 적어 주세요.',
    },
    screen: {
      reviewKind: '템플릿 확인',
      advanced: '고급',
      editAI: 'AI로 편집',
      editDirect: '직접 편집',
      chooseCreation: '템플릿 만드는 방법을 골라 주세요',
      unsaved: '새 템플릿은 저장하기 전까지 글에 사용할 수 없어요.',
      createAI: 'AI와 템플릿 만들기',
      checkingWork: '저장하지 않은 템플릿 작업을 확인하고 있어요.',
      workLoadFailed:
        '템플릿 편집 상태를 확인하지 못했어요. 저장된 템플릿은 계속 사용할 수 있어요.',
      activeAI: '템플릿 “{{name}}”의 AI 작업이 진행 중이에요.',
      publicationPending: '템플릿 “{{name}}”의 저장 결과를 확인해야 해요.',
      conflict: '템플릿 “{{name}}”이 다른 곳에서 바뀌었어요. 편집 내용은 유지됩니다.',
      reference: '참고 글: {{name}}',
      referencePrivacy:
        '선택한 글의 제목과 본문 구성만 참고해요. 사진 파일·캡션·메모·말투·지침·태그는 보내지 않아요.',
      referenceMissing: '참고 글을 읽지 못했어요. 참고 글을 빼고 새로 만들 수 있어요.',
      referenceTooLong:
        '참고 글은 {{max}}자까지 사용할 수 있어요. 참고 글을 빼고 새로 만들 수 있어요.',
      removeReference: '참고 글 빼기',
      referencePhoto: '(사진)',
      referenceText: '(본문)',
      unsavedWork: '아직 저장하지 않은 새 템플릿',
      resumeNew: '템플릿 “{{name}}” 이어서 만들기',
      savedAvailable: '글에 사용할 수 있어요',
      lastPublication: '마지막으로 확인한 저장: {{result}}',
      mode: {
        aria: '구성 편집 방식',
        builder: '블록',
        source: '원문',
      },
      // Below lg the composition and its preview take turns (TMPL-67).
      view: {
        aria: '구성과 미리보기',
        compose: '구성',
        preview: '미리보기',
      },
      sourceHelp:
        '템플릿을 저장 형식 그대로 보고 고쳐요. 형식 안내를 AI에게 건네 만든 템플릿을 여기에 붙여 넣을 수 있어요.',
      newTitle: '새 템플릿',
      notFound: '이 템플릿을 찾을 수 없어요. 목록에서 다시 골라 주세요.',
      compositionHelp:
        '위에서 블록을 더해 글의 순서를 짜세요. 줄을 누르면 내용을 고칠 수 있고, 끌어서 순서를 바꿀 수 있어요.',
      titleArea: {
        heading: '제목 형식',
        help: '비워 두면 제목은 AI가 정해요. 채우면 글 제목이 이 형식을 따라요.',
      },
      saved: '저장했어요.',
      saveDockAria: '템플릿 저장',
      leaveTitle: '저장하지 않고 나갈까요?',
      leaveDescription: '고친 내용이 아직 저장되지 않았어요. 지금 나가면 사라집니다.',
      leaveConfirm: '저장하지 않고 나가기',
    },
  },
  en: {
    shareRecipe: 'Share how it is made',
    recipeReference:
      'The structure memo of ‘{{name}}’ from Explore is attached as a reference. Its fixed phrases are blank; it goes to the AI with your first request.',
    create: {
      name: 'Template name',
      namePlaceholder: 'For example: Informational restaurant review',
      description: 'What kind of post is this?',
      descriptionPlaceholder: 'For example: A hosted restaurant visit review',
      body: 'Template structure',
      help: 'A template decides the structure and order. Style and endings still follow the voice profile.',
      submit: 'Create template',
    },
    numbers: {
      targetLengthTick: 'Set a target length',
      targetLength: 'Target length',
      targetLengthHelp:
        'Picking this template fills the post’s target length with this value. Changing it on the post keeps what you changed.',
      tagCountTick: 'Set a minimum tag count',
      tagCount: 'Minimum tag count',
      tagCountHelp:
        'Picking this template fills the post’s minimum tag count with this value. Leave it off to keep whatever the post already has.',
      range: 'Enter a number between {{min}} and {{max}}.',
    },
    screen: {
      reviewKind: 'Review template',
      advanced: 'Advanced',
      editAI: 'Edit with AI',
      editDirect: 'Edit directly',
      chooseCreation: 'Choose how to create your template',
      unsaved: 'A new template becomes available to posts after you save it.',
      createAI: 'Create a template with AI',
      checkingWork: 'Checking unpublished template work.',
      workLoadFailed: 'Could not check template editing status. Saved templates remain available.',
      activeAI: 'AI is working on template “{{name}}”.',
      publicationPending: 'Confirm the save result for template “{{name}}”.',
      conflict: 'Template “{{name}}” changed elsewhere. Your editing is retained.',
      reference: 'Reference post: {{name}}',
      referencePrivacy:
        'Only the selected title and body structure are referenced. Photo files, captions, notes, voice, guidelines and tags are excluded.',
      referenceMissing:
        'Could not read the reference post. Remove it to create a template without a reference.',
      referenceTooLong:
        'A reference post may contain up to {{max}} characters. Remove it to create without a reference.',
      removeReference: 'Remove reference post',
      referencePhoto: '(photo)',
      referenceText: '(text)',
      unsavedWork: 'New templates not yet saved',
      resumeNew: 'Continue creating template “{{name}}”',
      savedAvailable: 'Available for posts',
      lastPublication: 'Last confirmed save: {{result}}',
      mode: {
        aria: 'How to edit',
        builder: 'Blocks',
        source: 'Source',
      },
      view: {
        aria: 'Composition and preview',
        compose: 'Composition',
        preview: 'Preview',
      },
      sourceHelp:
        'See and edit the template in its stored format. Hand the format guide to an AI and paste what it writes here.',
      newTitle: 'New template',
      notFound: 'Could not find this template. Pick one from the list again.',
      compositionHelp:
        'Add blocks above to lay out the post. Tap a line to edit it, and drag to reorder.',
      titleArea: {
        heading: 'Title format',
        help: 'Leave it empty and the AI writes the title. Fill it in and the post title follows this format.',
      },
      saved: 'Saved.',
      saveDockAria: 'Save template',
      leaveTitle: 'Leave without saving?',
      leaveDescription: 'Your changes have not been saved yet. Leaving now discards them.',
      leaveConfirm: 'Leave without saving',
    },
  },
} as const satisfies I18nFragment
