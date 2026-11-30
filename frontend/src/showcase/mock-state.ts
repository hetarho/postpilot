/** The data state the showcase backend serves, chosen by `?mock=` on the address the page was
 *  loaded with (a later in-app navigation does not change it; reload to switch):
 *
 *  - `populated` (default): the seed in `./seed`;
 *  - `empty`: a signed-in account with no posts, voices, templates, guidelines or memories;
 *  - `error`: every List/Get read except the session's fails as NETWORK_UNAVAILABLE;
 *  - `slow`: every call answers after `SLOW_MS`;
 *  - `loading`: every List/Get read except the session's never answers.
 *
 *  A variant's own mock may read this too, so its new data follows the same switch. */
export type MockState = 'populated' | 'empty' | 'error' | 'slow' | 'loading'

const STATES: readonly MockState[] = ['populated', 'empty', 'error', 'slow', 'loading']

export const SLOW_MS = 1500

const requested = new URLSearchParams(globalThis.location?.search ?? '').get('mock')

export const mockState: MockState = STATES.includes(requested as MockState)
  ? (requested as MockState)
  : 'populated'
