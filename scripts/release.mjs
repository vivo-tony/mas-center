#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const packagesDir = resolve(root, 'packages')
const args = process.argv.slice(2).filter((arg) => arg !== '--')

function readPackages() {
  return readdirSync(packagesDir)
    .map((dir) => resolve(packagesDir, dir, 'package.json'))
    .filter(existsSync)
    .map((file) => ({
      file,
      relativeFile: relative(root, file).replaceAll('\\', '/'),
      ...JSON.parse(readFileSync(file, 'utf8')),
    }))
}

function changedVersionPackages(packages, baseRef = 'HEAD^') {
  const changedFiles = execFileSync('git', ['diff', '--name-status', baseRef, 'HEAD', '--', 'packages'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => line.split('\t'))
    .map(([status, ...paths]) => [status, paths.at(-1)])

  return packages.filter((pkg) => {
    const changedFile = changedFiles.find(([, path]) => path === pkg.relativeFile)
    if (!changedFile) return false
    if (changedFile[0] === 'A' || changedFile[0].startsWith('R')) return true

    const previousManifest = execFileSync('git', ['show', `${baseRef}:${pkg.relativeFile}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return JSON.parse(previousManifest).version !== pkg.version
  })
}

function publishOrder(packages) {
  const selectedNames = new Set(packages.map((pkg) => pkg.name))
  const packageByName = new Map(packages.map((pkg) => [pkg.name, pkg]))
  const visited = new Set()
  const visiting = new Set()
  const ordered = []

  function visit(pkg) {
    if (visited.has(pkg.name)) return
    if (visiting.has(pkg.name)) {
      throw new Error(`发布包存在循环依赖，无法确定顺序: ${pkg.name}`)
    }

    visiting.add(pkg.name)
    const dependencies = { ...pkg.dependencies, ...pkg.optionalDependencies }
    for (const dependencyName of Object.keys(dependencies)) {
      if (selectedNames.has(dependencyName)) visit(packageByName.get(dependencyName))
    }
    visiting.delete(pkg.name)
    visited.add(pkg.name)
    ordered.push(pkg)
  }

  for (const pkg of packages) visit(pkg)
  return ordered
}

const maxAttempts = 3
const retryDelays = [2000, 5000]

function commandOutput(error) {
  return [error.message, error.stdout, error.stderr]
    .map((value) => (value ? String(value) : ''))
    .join('\n')
}

function printCommandOutput(result) {
  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
}

function runPnpm(args) {
  const result = spawnSync('pnpm', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    shell: process.platform === 'win32',
  })
  printCommandOutput(result)

  if (result.error) {
    result.error.stdout = result.stdout
    result.error.stderr = result.stderr
    throw result.error
  }
  if (result.status !== 0) {
    const error = new Error(`pnpm ${args.join(' ')} exited with code ${result.status}`)
    error.stdout = result.stdout
    error.stderr = result.stderr
    error.status = result.status
    throw error
  }
  return result.stdout.trim()
}

function isNotFoundError(error) {
  return /\bE404\b|ERR_PNPM_FETCH_404|404 Not Found/i.test(commandOutput(error))
}

function isAlreadyPublishedError(error) {
  return /ERR_PNPM_PUBLISH_VERSION_ALREADY_PUBLISHED|\bE409\b|409 Conflict|cannot publish over existing version/i.test(
    commandOutput(error),
  )
}

function isTransientError(error) {
  return /\b(?:ECONNRESET|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|EPIPE|429|500|502|503|504)\b|socket hang up|network timeout/i.test(
    commandOutput(error),
  )
}

function wait(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}

async function versionExists(pkg) {
  const args = ['view', `${pkg.name}@${pkg.version}`, 'version', '--json']
  if (process.env.NPM_REGISTRY) args.push(`--registry=${process.env.NPM_REGISTRY}`)

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const foundVersion = runPnpm(args).replace(/^["']|["']$/g, '')
      if (foundVersion !== pkg.version) {
        throw new Error(`仓库返回的版本不匹配: ${pkg.name}@${foundVersion}`)
      }
      return true
    } catch (error) {
      if (isNotFoundError(error)) return false
      if (!isTransientError(error) || attempt === maxAttempts) {
        throw new Error(`无法确认 ${pkg.name}@${pkg.version} 是否已发布: ${commandOutput(error)}`)
      }
      const delay = retryDelays[attempt - 1]
      console.warn(`检查 ${pkg.name}@${pkg.version} 遇到临时网络错误，${delay / 1000}s 后重试 (${attempt}/${maxAttempts})`)
      await wait(delay)
    }
  }
  return false
}

async function publishPackage(pkg) {
  const packageVersion = `${pkg.name}@${pkg.version}`

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (await versionExists(pkg)) {
      console.log(`${packageVersion} 已存在于仓库，跳过。`)
      return
    }

    try {
      console.log(`发布 ${packageVersion} (${attempt}/${maxAttempts})`)
      runPnpm(['--filter', pkg.name, 'publish'])
      console.log(`${packageVersion} 发布成功。`)
      return
    } catch (error) {
      if (isAlreadyPublishedError(error)) {
        if (await versionExists(pkg)) {
          console.log(`${packageVersion} 已在仓库发布，跳过。`)
          return
        }
        throw new Error(`${packageVersion} 发布冲突，但仓库未找到该版本: ${commandOutput(error)}`)
      }

      if (!isTransientError(error) || attempt === maxAttempts) {
        throw new Error(`${packageVersion} 发布失败: ${commandOutput(error)}`)
      }
      const delay = retryDelays[attempt - 1]
      console.warn(`发布 ${packageVersion} 遇到临时网络错误，${delay / 1000}s 后重试 (${attempt}/${maxAttempts})`)
      await wait(delay)
    }
  }
}

const changedFromIndex = args.indexOf('--changed-from')
const changedFrom = changedFromIndex === -1 ? null : args[changedFromIndex + 1]

if (changedFromIndex !== -1) {
  if (!changedFrom || changedFrom.startsWith('--') || args.indexOf('--changed-from', changedFromIndex + 1) !== -1) {
    console.error('用法: node scripts/release.mjs --changed --changed-from <git-ref>')
    process.exit(1)
  }
  args.splice(changedFromIndex, 2)
}

if (changedFrom && !args.includes('--changed')) {
  console.error('用法: node scripts/release.mjs --changed --changed-from <git-ref>')
  process.exit(1)
}

const packages = readPackages()
const selectedPackages = args.includes('--changed')
  ? changedVersionPackages(packages, changedFrom || 'HEAD^')
  : packages.filter((pkg) => args.includes(pkg.name))

if (args.includes('--changed') && args.length !== 1) {
  console.error('用法: node scripts/release.mjs --changed [--changed-from <git-ref>]')
  process.exit(1)
}

if (!args.includes('--changed')) {
  const unknownNames = args.filter((name) => !packages.some((pkg) => pkg.name === name))
  if (args.length === 0 || unknownNames.length > 0) {
    console.error(`用法: node scripts/release.mjs <包名...>\n可用包: ${packages.map((pkg) => pkg.name).join(', ')}`)
    process.exit(1)
  }
}

if (selectedPackages.length === 0) {
  console.log('本次提交没有包版本变化，跳过发布。')
  process.exit(0)
}

const orderedPackages = publishOrder(selectedPackages)
console.log(`准备按依赖顺序发布: ${orderedPackages.map((pkg) => `${pkg.name}@${pkg.version}`).join(', ')}`)
for (const pkg of orderedPackages) {
  await publishPackage(pkg)
}
