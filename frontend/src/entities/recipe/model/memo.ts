/** A post template's 구성 메모: its order, line by line, as the market shows it. What the owner
 *  wrote into the template word for word — a sign-off, a fixed sentence — is left as a blank, so
 *  nothing of their own wording travels; what the AI is asked to write and what is asked of the
 *  writer keep their names, since that IS the way of making. */
export type MemoLine =
  | { kind: 'write'; text: string }
  | { kind: 'photo'; count: number }
  | { kind: 'ask'; text: string }
  | { kind: 'repeat' }
  | { kind: 'fixed' }

export function templateMemo(body: string): MemoLine[] {
  const lines: MemoLine[] = []
  for (const raw of body.split('\n')) {
    const line = raw.trim()
    if (!line || line === '</repeat>') continue
    const write = /^<write>(.*)<\/write>$/.exec(line)
    const photo = /^<slot kind="photo"(?: count="(\d+)")?\s*\/>$/.exec(line)
    const ask = /^<ask label="([^"]*)"/.exec(line)
    if (write) lines.push({ kind: 'write', text: write[1]! })
    else if (photo) lines.push({ kind: 'photo', count: Number(photo[1] ?? 1) })
    else if (ask) lines.push({ kind: 'ask', text: ask[1]! })
    else if (line.startsWith('<repeat')) lines.push({ kind: 'repeat' })
    else if (lines.at(-1)?.kind !== 'fixed') lines.push({ kind: 'fixed' })
  }
  return lines
}
