import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { ensureSetup, root, run } from './setup.mjs'

const checks = [
  ['npm', ['run', 'typecheck', '--workspace', 'frontend']],
  ['uv', ['run', '--no-sync', 'pytest', 'backend/tests']],
  ['npm', ['run', 'test:unit', '--workspace', 'frontend']],
  [process.execPath, ['--test', 'scripts/setup.test.mjs']],
  [process.execPath, [join(root, 'node_modules', '@playwright', 'test', 'cli.js'), 'test']],
]

export function runChecks({ execute = run, commands = checks, cwd = root } = {}) {
  for (const [command, args] of commands) {
    const result = execute(command, args, cwd)
    if (result.status !== 0) return result.status || 1
  }
  return 0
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
