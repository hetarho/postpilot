// Task-tier check (ARCH-24): checks only the files changed since the task base.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const FE_SOURCE = /^frontend\/src\/.+\.(ts|tsx)$/
const FE_FORMAT = /^frontend\/(?!.*\/shared\/api\/gen\/).+\.(ts|tsx|css|json|md)$/
const GO_FILE = /^backend\/.+\.go$/

export function selectChecks(files) {
  const live = files.filter((f) => !f.startsWith('backend/tmp/'))
  const rel = (f) => f.slice('frontend/'.length)
  const feAll = live.filter((f) => f.startsWith('frontend/'))
  const sources = live.filter((f) => FE_SOURCE.test(f) && !f.includes('/shared/api/gen/'))
  const format = live.filter((f) => FE_FORMAT.test(f))
  const go = live.filter((f) => GO_FILE.test(f))
  const goPackages = [...new Set(go.map((f) => './' + path.posix.relative('backend', path.posix.dirname(f))))].sort()
  return {
    eslint: sources.map(rel),
    prettier: format.map(rel),
    vitest: sources.map(rel),
    frontendChanged: feAll.length > 0,
    gofmt: go.map((f) => f.slice('backend/'.length)),
    goPackages,
  }
}

export function planCommands(sel) {
  const cmds = []
  const fe = ['pnpm', '--filter', './frontend', 'exec']
  if (sel.eslint.length) cmds.push([...fe, 'eslint', ...sel.eslint])
  if (sel.prettier.length) cmds.push([...fe, 'prettier', '--check', ...sel.prettier])
  if (sel.vitest.length) cmds.push([...fe, 'vitest', 'related', '--run', ...sel.vitest])
  if (sel.frontendChanged) cmds.push(['pnpm', 'lint:fsd'], ['pnpm', 'lint:style'])
  if (sel.gofmt.length) cmds.push({ gofmt: sel.gofmt })
  if (sel.goPackages.length) cmds.push(['go', '-C', 'backend', 'test', ...sel.goPackages])
  return cmds
}

function git(args) {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout.split('\n').filter(Boolean)
}

function base() {
  if (process.env.GUSTA_DIFF_BASE) return process.env.GUSTA_DIFF_BASE
  return git(['merge-base', 'HEAD', 'origin/main'])[0]
}

export function changedFiles(b) {
  const tracked = git(['diff', '--name-only', '--diff-filter=d', b])
  const untracked = git(['ls-files', '--others', '--exclude-standard'])
  return [...new Set([...tracked, ...untracked])].sort()
}

function run(cmd) {
  if (!Array.isArray(cmd)) {
    console.log('$ gofmt -l', cmd.gofmt.join(' '))
    const r = spawnSync('gofmt', ['-l', ...cmd.gofmt], { cwd: 'backend', encoding: 'utf8' })
    if (r.status !== 0) return r.status ?? 1
    if (r.stdout.trim()) {
      console.error('gofmt needs formatting:\n' + r.stdout)
      return 1
    }
    return 0
  }
  console.log('$', cmd.join(' '))
  return spawnSync(cmd[0], cmd.slice(1), { stdio: 'inherit' }).status ?? 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = changedFiles(base())
  const cmds = planCommands(selectChecks(files))
  if (cmds.length === 0) {
    console.log('check:task: nothing changed that needs a check')
    process.exit(0)
  }
  for (const c of cmds) {
    const code = run(c)
    if (code !== 0) process.exit(code)
  }
}
