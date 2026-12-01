import assert from 'node:assert/strict'
import test from 'node:test'
import { planCommands, selectChecks } from './check-task.mjs'

test('frontend sources map to eslint, prettier, vitest related and the boundary checks', () => {
  const sel = selectChecks(['frontend/src/a/b.tsx', 'frontend/src/c.css', 'frontend/package.json', 'scripts/x.mjs'])
  assert.deepEqual(sel.eslint, ['src/a/b.tsx'])
  assert.deepEqual(sel.vitest, ['src/a/b.tsx'])
  assert.deepEqual(sel.prettier, ['src/a/b.tsx', 'src/c.css', 'package.json'])
  const cmds = planCommands(sel)
  assert.ok(cmds.some((c) => c.includes('lint:fsd')) && cmds.some((c) => c.includes('lint:style')))
})

test('non-source frontend files go to prettier only', () => {
  const sel = selectChecks(['frontend/src/x.css'])
  assert.deepEqual(sel.eslint, [])
  assert.deepEqual(sel.vitest, [])
  assert.deepEqual(sel.prettier, ['src/x.css'])
})

test('go files map to gofmt and their own packages, skipping backend/tmp', () => {
  const sel = selectChecks(['backend/internal/a/x.go', 'backend/internal/a/x_test.go', 'backend/tmp/y.go'])
  assert.deepEqual(sel.goPackages, ['./internal/a'])
  assert.deepEqual(sel.gofmt, ['internal/a/x.go', 'internal/a/x_test.go'])
})

test('empty or spec-only selection plans nothing', () => {
  assert.deepEqual(planCommands(selectChecks([])), [])
  assert.deepEqual(planCommands(selectChecks(['spec/tasks/T1.md'])), [])
})
