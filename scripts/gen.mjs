// Code generation: proto → Go·TS (buf) and SQL → Go (sqlc), via Docker.
//
//   pnpm gen          everything that is configured
//   pnpm gen:proto    buf only
//   pnpm gen:sql      sqlc only
//
// If a tool's config isn't present yet, the matching step skips with a note
// instead of failing.

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run, mount, dockerUser, hasBufConfig, hasSqlcConfig, section, ok, note } from './lib.mjs'

function normalizeGeneratedTypeScriptEOF(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) {
      normalizeGeneratedTypeScriptEOF(path)
      continue
    }
    if (!name.endsWith('.ts')) continue
    const source = readFileSync(path, 'utf8')
    const normalized = `${source.trimEnd()}\n`
    if (normalized !== source) writeFileSync(path, normalized)
  }
}

// Pinned tool images (ARCH-28): a moving `latest` tag changes generated code under us.
// buf 1.70.0 is the newest release at pin time (261201) whose run leaves
// backend/internal/gen and frontend/src/shared/api/gen byte-identical; its plugins
// are pinned in backend/buf.gen.yaml. sqlc 1.31.1 is the version in the checked-in
// `db.go` headers.
const BUF_IMAGE = 'bufbuild/buf:1.70.0'
const SQLC_IMAGE = 'sqlc/sqlc:1.31.1'

// Files under `dir` (repo-relative, sorted), keeping those `keep` accepts.
function listFiles(dir, keep) {
  if (!existsSync(dir)) return []
  const out = []
  for (const name of readdirSync(dir).sort()) {
    const path = `${dir}/${name}`
    if (name === 'node_modules' || name === 'tmp' || name === '.git') continue
    if (statSync(path).isDirectory()) out.push(...listFiles(path, keep))
    else if (keep(path)) out.push(path)
  }
  return out
}

// sha256 over sorted paths+contents of everything sqlc reads and writes, plus the image.
function sqlcHashes() {
  const hash = (files) => {
    const h = createHash('sha256')
    for (const f of [...files].sort()) h.update(`${f}\0`).update(readFileSync(f)).update('\0')
    return h.digest('hex')
  }
  const inputs = [
    ...listFiles('backend/internal/platform/db/migrations', () => true),
    ...listFiles('backend', (f) => /\/queries\/[^/]+\.sql$/.test(f)),
    'backend/sqlc.yaml',
    'scripts/gen.mjs',
  ]
  const outputs = listFiles('backend', (f) => /\/store\/sqlc\/[^/]+$/.test(f))
  return { input: hash(inputs) + SQLC_IMAGE, output: hash(outputs) }
}

const STAMP = 'node_modules/.cache/postpilot/gen-sql.json'
const force = process.argv.includes('--force')
const target = process.argv.slice(2).find((a) => !a.startsWith('--')) // undefined | 'proto' | 'sql' // undefined | 'proto' | 'sql'
const wantProto = !target || target === 'proto'
const wantSql = !target || target === 'sql'

section('codegen')
let did = false

if (wantProto) {
  if (hasBufConfig()) {
    note('buf generate (proto → Go·TS)')
    // Template lives at backend/buf.gen.yaml, module input is proto/ — both must be
    // explicit (a bare `buf generate` at the repo root has no buf.gen.yaml and fails).
    run('docker', [
      'run', '--rm', ...dockerUser(),
      // buf writes a module cache under $HOME; the image's default home is not
      // writable by an arbitrary --user, so point it at the container's tmpfs.
      '-e', 'HOME=/tmp',
      '-v', mount('', '/work'), '-w', '/work',
      BUF_IMAGE,
      'generate', '--template', 'backend/buf.gen.yaml', 'proto',
    ])
    // Remote plugin releases do not agree on whether generated TS ends with one
    // or two newlines. Normalize only EOF whitespace so `git diff --check` stays
    // deterministic without hand-editing generated contracts.
    normalizeGeneratedTypeScriptEOF('frontend/src/shared/api/gen')
    ok('buf 완료')
    did = true
  } else {
    note('buf 건너뜀 — proto 계약(backend/buf.gen.yaml)이 아직 없음')
  }
}

if (wantSql) {
  if (hasSqlcConfig()) {
    const before = sqlcHashes()
    let stamp = null
    try { stamp = JSON.parse(readFileSync(STAMP, 'utf8')) } catch { /* no stamp yet */ }
    if (!force && stamp && stamp.input === before.input && stamp.output === before.output) {
      note('sqlc 건너뜀 — 입력과 생성물이 지난 실행과 같아 이전 결과를 재사용 (--force 로 강제)')
      did = true
    } else {
    note('sqlc generate (SQL → Go)')
    // sqlc.yaml paths are backend-relative, so backend/ is the container's workdir.
    // The schema it reads is internal/platform/db/migrations — the same files goose
    // applies at boot, so generated types cannot drift from the live schema.
    run('docker', [
      'run', '--rm', ...dockerUser(),
      '-v', mount('backend', '/src'), '-w', '/src',
      SQLC_IMAGE,
      'generate',
    ])
    const after = sqlcHashes()
    mkdirSync('node_modules/.cache/postpilot', { recursive: true })
    writeFileSync(STAMP, JSON.stringify({ input: after.input, output: after.output }))
    ok('sqlc 완료')
    did = true
    }
  } else {
    note('sqlc 건너뜀 — backend/sqlc.yaml 이 아직 없음')
  }
}

if (!did) note('아직 생성할 대상 없음. 설정 추가 후 다시 실행하면 자동으로 켜져요.')
