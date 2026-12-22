import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { basename, dirname, isAbsolute } from 'node:path'
import { existsSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'

export function validateTestDatabase(path: string | undefined): string {
  if (!path || !isAbsolute(path) ||
      dirname(realpathSync(dirname(path))) !== realpathSync(tmpdir()) ||
      !basename(dirname(path)).startsWith('accountable-e2e-')) {
    throw new Error('An explicitly owned temporary test database is required.')
  }
  const parent = realpathSync(dirname(path))
  if (existsSync(path) && dirname(realpathSync(path)) !== parent) {
    throw new Error('The test database resolves outside its owned directory.')
  }
  return path
}

export async function startServices(database: string, frontendPort = 5199, backendPort = 8799) {
  const child = spawn(process.execPath, ['scripts/dev.mjs'], {
    env: { ...process.env, ACCOUNTABLE_DB: validateTestDatabase(database),
      ACCOUNTABLE_FRONTEND_PORT: String(frontendPort), ACCOUNTABLE_BACKEND_PORT: String(backendPort) },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    windowsHide: true,
  })
  const exited = new Promise<void>(resolve => {
    child.once('exit', () => resolve())
    child.once('error', () => resolve())
  })
  const ready = new Promise<void>((resolve, reject) => {
    child.once('message', message => {
      if (typeof message === 'object' && message && 'ready' in message) resolve()
    })
    child.once('exit', code => reject(new Error(`Isolated services exited: ${code}`)))
    child.once('error', reject)
  })
  let stopped = false
  async function stop() {
    if (stopped) return
    stopped = true
    if (child.connected) child.send('stop')
    await Promise.race([exited, delay(8_000, undefined, { ref: false })])
    if (child.exitCode === null && child.signalCode === null && child.pid) {
      child.kill()
      await exited
      throw new Error('Isolated services required forced shutdown.')
    }
  }
  try {
    await Promise.race([ready, delay(60_000, undefined, { ref: false }).then(() => { throw new Error('Services not ready') })])
  } catch (error) {
    await stop()
    throw error
  }
  return { stop, frontend: `http://127.0.0.1:${frontendPort}`, backend: `http://127.0.0.1:${backendPort}` }
}
