import { ensureSetup, root, run } from './setup.mjs'

try {
  ensureSetup()
  const result = run('uv', ['run', '--no-sync', 'python', '-m', 'accountable.cli', 'seed'], root)
  process.exitCode = result.status ?? 1
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
