import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `billing` namespace (ARCH-16). */
export const i18n = {
  namespace: 'billing',
  ko: {
    nav: '결제 관리',
    salesCredits: { label: '판매로 받은 크레딧', value: '{{count}}' },
  },
  en: {
    nav: 'Billing',
    salesCredits: { label: 'Credits from sales', value: '{{count}}' },
  },
} as const satisfies I18nFragment
