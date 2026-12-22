import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))

export function run(command, args, cwd, quiet = false) {
  // npm.cmd is a shell script on Windows. During npm run, npm exposes its
  // JavaScript entry point, which lets us launch it directly with Node.
  if (command === 'npm' && process.env.npm_execpath) {
    args = [process.env.npm_execpath, ...args]
    command = process.execPath
  }
  return spawnSync(command, args, {
    cwd,
    stdio: quiet ? 'ignore' : 'inherit',
    shell: process.platform === 'win32' && command === 'npm',
  })
}

export function checkPrerequisites({ cwd = root, execute = run, nodeVersion = process.versions.node } = {}) {
  if (Number(nodeVersion.split('.')[0]) < 24) {
    throw new Error('Accountable requires Node.js 24 or later. Install Node.js and try again.')
  }
  if (execute('uv', ['--version'], cwd, true).status !== 0) {
    throw new Error('Accountable requires uv on PATH. Install uv and try again.')
  }
}

function fingerprint(cwd, files) {
  const hash = createHash('sha256')
  for (const file of files) {
    const path = join(cwd, file)
    if (!existsSync(path)) {
      throw new Error(`Missing ${file}. Complete dependency resolution before running setup.`)
    }
    hash.update(file).update('\0').update(readFileSync(path)).update('\0')
  }
  return hash.digest('hex')
}

function installed(cwd, name) {
  if (name === 'npm') {
    return ['.', 'frontend'].every(workspace => {
      const manifest = JSON.parse(readFileSync(join(cwd, workspace, 'package.json'), 'utf8'))
      const dependencies = { ...manifest.dependencies, ...manifest.devDependencies }
      return Object.keys(dependencies).every(pkg =>
        existsSync(join(cwd, workspace, 'node_modules', pkg, 'package.json')) ||
        existsSync(join(cwd, 'node_modules', pkg, 'package.json')))
    })
  }
  const interpreter = process.platform === 'win32'
    ? ['.venv', 'Scripts', 'python.exe']
    : ['.venv', 'bin', 'python']
  return existsSync(join(cwd, ...interpreter))
}

const installations = [
  {
    name: 'npm',
    files: ['package-lock.json'],
    command: 'npm',
    args: ['ci', '--no-audit', '--no-fund'],
  },
  {
    name: 'uv',
    files: ['uv.lock'],
    command: 'uv',
    args: ['sync', '--frozen', '--python', '3.12'],
  },
]

export function setupPlan(cwd = root) {
  return installations.map(installation => {
    const hash = fingerprint(cwd, installation.files)
    const marker = join(cwd, '.cache', 'setup', `${installation.name}.sha256`)
    const current = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : null
    return { ...installation, hash, marker, needed: hash !== current || !installed(cwd, installation.name) }
  })
}

export function ensureSetup({ cwd = root, execute = run, nodeVersion = process.versions.node } = {}) {
  checkPrerequisites({ cwd, execute, nodeVersion })
  const plan = setupPlan(cwd)
  mkdirSync(join(cwd, '.cache', 'setup'), { recursive: true })
  for (const install of plan.filter(item => item.needed)) {
    rmSync(install.marker, { force: true })
    const result = execute(install.command, install.args, cwd)
    if (result.status !== 0 || !installed(cwd, install.name)) {
      throw new Error(`Could not set up ${install.name} dependencies. First setup requires an internet connection. Correct the error and retry.`)
    }
    writeFileSync(install.marker, `${install.hash}\n`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    ensureSetup()
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
