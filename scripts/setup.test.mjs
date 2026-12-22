import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { checkPrerequisites, ensureSetup, setupPlan } from './setup.mjs'
import { runChecks } from './test.mjs'

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'accountable-setup-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))
  function write(path, value = '{}') {
    const absolute = join(cwd, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, value)
  }
  for (const file of ['package-lock.json', 'uv.lock', 'pyproject.toml']) {
    write(file)
  }
  write('package.json', JSON.stringify({ devDependencies: { '@playwright/test': '1.0.0' } }))
  write('frontend/package.json', JSON.stringify({
    dependencies: { react: '1.0.0', 'react-dom': '1.0.0' },
    devDependencies: { vite: '1.0.0', typescript: '1.0.0', vitest: '1.0.0' },
  }))
  function installed(name) {
    if (name === 'npm') {
      for (const pkg of ['vite', 'react', 'react-dom', 'typescript', 'vitest', '@playwright/test']) {
        write(`node_modules/${pkg}/package.json`)
      }
    } else {
      write(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python')
    }
  }
  const calls = []
  function execute(command, args) {
    calls.push([command, ...args])
    if (args[0] !== '--version') installed(command)
    return { status: 0 }
  }
  return { cwd, write, installed, execute, calls }
}

test('missing prerequisites give actionable errors', () => {
  assert.throws(() => checkPrerequisites({ nodeVersion: '22.1.0' }), /Node.js 24/)
  assert.throws(() => checkPrerequisites({ execute: () => ({ status: null }) }), /uv on PATH/)
})

test('first setup installs both dependency groups and records successful fingerprints', t => {
  const f = fixture(t)
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [true, true])
  ensureSetup(f)
  assert.deepEqual(f.calls, [
    ['uv', '--version'],
    ['npm', 'ci', '--no-audit', '--no-fund'],
    ['uv', 'sync', '--frozen', '--python', '3.12'],
  ])
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [false, false])
  f.calls.length = 0
  ensureSetup(f)
  assert.deepEqual(f.calls, [['uv', '--version']])
})

test('a failed installation invalidates only its marker, then retries', t => {
  const f = fixture(t)
  ensureSetup(f)
  f.write('uv.lock', 'changed')
  assert.throws(() => ensureSetup({
    cwd: f.cwd,
    execute: (command, args) => args[0] === '--version' ? { status: 0 } : { status: 1 },
  }), /Could not set up uv/)
  assert.equal(existsSync(join(f.cwd, '.cache/setup/uv.sha256')), false)
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [false, true])
  f.calls.length = 0
  ensureSetup(f)
  assert.deepEqual(f.calls, [['uv', '--version'], ['uv', 'sync', '--frozen', '--python', '3.12']])
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [false, false])
})

test('lock changes and missing installed dependencies require sync', t => {
  const f = fixture(t)
  ensureSetup(f)
  f.write('package-lock.json', 'changed')
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [true, false])
  ensureSetup(f)
  rmSync(join(f.cwd, 'node_modules/react/package.json'))
  assert.deepEqual(setupPlan(f.cwd).map(i => i.needed), [true, false])
})

test('a missing lockfile blocks setup before installations', t => {
  const f = fixture(t)
  rmSync(join(f.cwd, 'package-lock.json'))
  assert.throws(() => ensureSetup(f), /Missing package-lock.json/)
  assert.deepEqual(f.calls, [['uv', '--version']])
})

test('root runner propagates a failing check and skips later checks', () => {
  const calls = []
  const status = runChecks({
    commands: [['first', []], ['fails', []], ['later', []]],
    execute(command) {
      calls.push(command)
      return { status: command === 'fails' ? 7 : 0 }
    },
  })
  assert.equal(status, 7)
  assert.deepEqual(calls, ['first', 'fails'])
})

test('root runner uses a fresh pytest directory and cleans it after success or failure', () => {
  const directories = []
  for (const pytestStatus of [0, 7]) {
    const status = runChecks({
      execute(command, args) {
        if (command !== 'uv') return { status: 0 }
        const base = args[args.indexOf('--basetemp') + 1]
        const directory = dirname(base)
        const cacheOption = args[args.indexOf('-o') + 1]
        assert.equal(cacheOption, `cache_dir=${join(directory, 'cache')}`)
        assert.ok(existsSync(directory))
        assert.ok(!existsSync(base))
        directories.push(directory)
        mkdirSync(base)
        writeFileSync(join(base, 'fixture.db'), 'disposable data')
        mkdirSync(join(directory, 'cache'))
        writeFileSync(join(directory, 'cache', 'nodeids'), '[]')
        return { status: pytestStatus }
      },
    })
    assert.equal(status, pytestStatus)
    assert.ok(!existsSync(directories.at(-1)))
  }
  assert.notEqual(directories[0], directories[1])
})
