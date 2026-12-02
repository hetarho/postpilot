import { buttonStyles } from '@/shared/ui'

/** The look of a list page's one creation: the screen's big pill, the whole width of a phone and
 *  its natural width at the desk. A link or a button that makes something takes it. */
export const creationActionStyles = () =>
  buttonStyles({ variant: 'cta', size: 'hero', className: 'w-full sm:w-auto' })
