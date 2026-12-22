import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { join, isAbsolute, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { ensureSetup, root } from './setup.mjs'

const children = []
let stopping = false
let childFailure = null
let shutdownPromise
let rawTerminal = false

function portFromEnv(name, fallback) {
  const port = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`${name} must be a valid port number.`)
  return port
}

async function checkPort(port, name) {
  await new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', () => reject(new Error(`${name} port ${port} is unavailable. Stop the service using it and retry.`)))
    server.listen(port, '127.0.0.1', () => server.close(resolve))
  })
}

function launch(name, command, args, env, graceful = false) {
  const child = spawn(command, args, { cwd: root, env, stdio: [graceful ? 'pipe' : 'ignore', 'inherit', 'inherit'] })
  const settled = new Promise(resolve => {
    child.once('error', () => {
      childFailure = new Error(`Could not start ${name}.`)
      resolve()
    })
    child.once('exit', (code, signal) => {
      if (!stopping) childFailure = new Error(`${name} exited (${code ?? signal}).`)
      resolve()
    })
  })
  child.stdin?.on('error', () => {})
  children.push({ child, settled, graceful })
}

function alive(child) {
  return child.pid && child.exitCode === null && child.signalCode === null
}

function shutdown() {
  if (shutdownPromise) return shutdownPromise
  stopping = true
  shutdownPromise = (async () => {
    for (const { child, graceful } of children) {
      if (!alive(child)) continue
      if (graceful) child.stdin.end()
      else child.kill('SIGTERM')
    }
    await Promise.race([Promise.all(children.map(entry => entry.settled)), delay(3000, undefined, { ref: false })])
    for (const { child } of children) {
      if (!alive(child)) continue
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 2000, windowsHide: true })
      }
      if (alive(child)) child.kill('SIGKILL')
    }
    await Promise.race([Promise.all(children.map(entry => entry.settled)), delay(2000, undefined, { ref: false })])
  })()
  return shutdownPromise
}

async function ready(address, name) {
  const deadline = Date.now() + 40_000
  while (Date.now() < deadline && !stopping) {
    if (childFailure) throw childFailure
    try {
      const response = await fetch(`${address}/api/meta`, { signal: AbortSignal.timeout(1000) })
      const body = response.ok ? await response.json() : null
      if (body && Array.isArray(body.stages) && typeof body.today === 'string') return
    } catch { /* Wait for this service's startup. */ }
    await delay(200)
  }
  if (!stopping) throw new Error(`${name} did not become ready at ${address}.`)
}

function terminalInput(data) {
  if (data.includes(3)) void shutdown()
}

function useInteractiveTerminal() {
  if (!process.send && process.stdin.isTTY && typeof process.stdin.setRawMode === 'function') {
    // Windows pseudo-terminals can deliver Ctrl+C as an input byte. Handle it
    // directly so the launcher can shut down both owned services and restore
    // the terminal rather than relying on process-tree termination.
    process.stdin.setRawMode(true)
    rawTerminal = true
    process.stdin.on('data', terminalInput)
    process.stdin.resume()
  }
}

async function main() {
  const frontendPort = portFromEnv('ACCOUNTABLE_FRONTEND_PORT', 5173)
  const backendPort = portFromEnv('ACCOUNTABLE_BACKEND_PORT', 8765)
  if (frontendPort === backendPort) throw new Error('Frontend and backend require different ports.')

  const database = process.env.ACCOUNTABLE_DB
  if (database && !isAbsolute(database)) throw new Error('ACCOUNTABLE_DB must be an absolute path.')
  const env = {
    ...process.env,
    ACCOUNTABLE_DB: database ? resolve(database) : join(root, 'data', 'accountable.db'),
    ACCOUNTABLE_FRONTEND_PORT: String(frontendPort),
    ACCOUNTABLE_BACKEND_PORT: String(backendPort),
  }

  ensureSetup()
  useInteractiveTerminal()
  await Promise.all([checkPort(frontendPort, 'Frontend'), checkPort(backendPort, 'Backend')])
  if (stopping) return

  const frontend = `http://127.0.0.1:${frontendPort}`
  const backend = `http://127.0.0.1:${backendPort}`
  launch('Backend', 'uv', ['run', '--no-sync', 'python', '-m', 'accountable.local_server', '--port', String(backendPort)], env, true)
  await ready(backend, 'Backend')
  if (stopping) return
  // The salesperson's local runtime uses the production React renderer.
  // Vite still serves the local workspace and the same-origin API proxy.
  launch('Frontend', process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--config', join(root, 'frontend', 'vite.config.ts')], { ...env, NODE_ENV: 'production' })
  await ready(frontend, 'Frontend')
  if (stopping) return
  if (childFailure) throw childFailure
  console.log(`Accountable is ready at ${frontend}. Keep this terminal open. Press Ctrl+C to stop.`)
  process.send?.({ ready: true })
  while (!stopping && !childFailure) await delay(200)
  if (childFailure) throw childFailure
}

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { void shutdown() })
if (process.send) {
  process.on('message', message => { if (message === 'stop') void shutdown() })
  process.on('disconnect', () => { void shutdown() })
}

try {
  await main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await shutdown()
  if (rawTerminal) {
    process.stdin.off('data', terminalInput)
    process.stdin.setRawMode(false)
    process.stdin.pause()
  }
  if (process.connected) process.disconnect()
}
