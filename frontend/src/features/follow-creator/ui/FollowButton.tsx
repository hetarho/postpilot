import { useTranslation } from 'react-i18next'
import { setFollowing, useFollows } from '@/entities/market'
import { Button } from '@/shared/ui'

/** 팔로우: the creator's new listings then show under 마켓's 팔로우. Never on 홈. */
export function FollowButton({
  creatorId,
  name,
  variant = 'secondary',
}: {
  creatorId: string
  name: string
  variant?: 'secondary' | 'cta'
}) {
  const { t } = useTranslation('market')
  const following = useFollows().includes(creatorId)
  return (
    <Button
      variant={following ? 'secondary' : variant}
      aria-pressed={following}
      aria-label={t(following ? 'follow.unfollowAria' : 'follow.followAria', { name })}
      onClick={() => setFollowing(creatorId, !following)}
    >
      {t(following ? 'follow.following' : 'follow.follow')}
    </Button>
  )
}
