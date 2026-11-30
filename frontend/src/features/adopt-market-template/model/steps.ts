import { phraseDecided, type ReceivedTemplate } from '@/entities/market'

/** Whether a step's own decisions are complete, so its 다음 can go. */
export function adoptStepReady(copy: ReceivedTemplate, step: ReceivedTemplate['step']): boolean {
  if (step === 1) return copy.phrases.every(phraseDecided)
  if (step === 3) return copy.finalName.trim().length > 0
  return true
}
