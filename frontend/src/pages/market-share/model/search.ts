/** `/market/share?kind=structure&id=<template>` or `?kind=frame&id=<frame>`: what to check before it
 *  goes up. Without both, the screen asks which one. `entry` is the way back (THEME-58). */
export const marketShareSearchSchema = (
  search: Record<string, unknown>,
): { kind?: 'structure' | 'frame'; id?: string; entry?: string } => ({
  kind: search.kind === 'structure' || search.kind === 'frame' ? search.kind : undefined,
  id: typeof search.id === 'string' && search.id ? search.id : undefined,
  entry: typeof search.entry === 'string' ? search.entry : undefined,
})
