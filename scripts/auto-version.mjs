#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const packagesDir = resolve(root, 'packages')

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', ...options }).trim()
}

function incrementPatch(version, packageName) {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/)
  if (!match) {
    throw new Error(`无法自动升级 ${packageName} 的无效 SemVer 版本: ${version}`)
  }
  return `${match[1]}.${match[2]}.${Number(match[3]) + 1}`
}

const changes = git(['diff', '--name-status', '-M', 'HEAD^', 'HEAD', '--', 'packages'])
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => line.split('\t'))
  .flatMap(([status, ...paths]) => paths.map((path) => ({ status, path })))

if (changes.length === 0) {
  console.log('本次提交没有 packages 变更，无需自动升版本。')
  process.exit(0)
}

const packageDirs = readdirSync(packagesDir)
  .map((dir) => resolve(packagesDir, dir))
  .filter((dir) => existsSync(resolve(dir, 'package.json')))

const bumped = []

for (const dir of packageDirs) {
  const manifestPath = resolve(dir, 'package.json')
  const relativeManifest = relative(root, manifestPath).replaceAll('\\', '/')
  const packagePrefix = `${relative(root, dir).replaceAll('\\', '/')}/`
  const packageChanges = changes.filter(({ path }) => path.startsWith(packagePrefix))
  const pkg = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const manifestChanged = packageChanges.some(({ path }) => path === relativeManifest)
  const sourceChanged = packageChanges.some(({ path }) => path !== relativeManifest)
  let previousPackage = null

  if (manifestChanged && !packageChanges.some(({ status, path }) => status === 'A' && path === relativeManifest)) {
    try {
      previousPackage = JSON.parse(git(['show', `HEAD^:${relativeManifest}`], { stdio: ['ignore', 'pipe', 'ignore'] }))
    } catch (error) {
      if (error.status !== 128) throw error
    }
  }

  const versionChanged = previousPackage && previousPackage.version !== pkg.version
  const previousFields = previousPackage && { ...previousPackage }
  if (previousFields) delete previousFields.version
  const currentFields = { ...pkg }
  delete currentFields.version
  const manifestContentChanged =
    manifestChanged && (!previousPackage || JSON.stringify(previousFields) !== JSON.stringify(currentFields))

  if (!sourceChanged && !manifestContentChanged) continue
  if (versionChanged) {
    console.log(`${pkg.name}: 已手动更新版本为 ${pkg.version}，保留该版本。`)
    continue
  }

  const previousVersion = pkg.version
  pkg.version = incrementPatch(pkg.version, pkg.name)
  writeFileSync(manifestPath, `${JSON.stringify(pkg, null, 2)}\n`)
  bumped.push(`${pkg.name} ${previousVersion} -> ${pkg.version}`)
}

if (bumped.length === 0) {
  console.log('没有需要自动升 patch 的包。')
} else {
  console.log(`自动升级包版本:\n${bumped.map((line) => `  ${line}`).join('\n')}`)
}
