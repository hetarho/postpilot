import type { I18nFragment } from '@/shared/lib'

/** This slice's share of the `market` namespace (ARCH-16). */
export const i18n = {
  namespace: 'market',
  ko: {
    follow: {
      follow: '팔로우',
      following: '팔로잉',
      followAria: '{{name}} 팔로우',
      unfollowAria: '{{name}} 팔로우 그만하기',
    },
  },
  en: {
    follow: {
      follow: 'Follow',
      following: 'Following',
      followAria: 'Follow {{name}}',
      unfollowAria: 'Unfollow {{name}}',
    },
  },
} as const satisfies I18nFragment
