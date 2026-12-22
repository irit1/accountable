import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureSetup, root, run } from './setup.mjs'

const checks = directory => [
  ['npm', ['run', 'typecheck', '--workspace', 'frontend']],
  ['uv', ['run', '--no-sync', 'pytest', 'backend/tests', '--basetemp', join(directory, 'pytest'), '-o', `cache_dir=${join(directory, 'cache')}`]],
  ['npm', ['run', 'test:unit', '--workspace', 'frontend']],
  [process.execPath, ['--test', 'scripts/setup.test.mjs']],
  [process.execPath, [join(root, 'node_modules', '@playwright', 'test', 'cli.js'), 'test']],
]

export function runChecks({ execute = run, commands, cwd = root } = {}) {
  // Avoid pytest's shared per-user temporary folder, which can retain Windows ACLs
  // from a previous run under a different execution context.
  const directory = commands ? null : mkdtempSync(join(tmpdir(), 'accountable-pytest-'))
  try {
    for (const [command, args] of commands ?? checks(directory)) {
      const result = execute(command, args, cwd)
      if (result.status !== 0) return result.status || 1
    }
    return 0
  } finally {
    if (directory) rmSync(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    ensureSetup()
    process.exitCode = runChecks()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
