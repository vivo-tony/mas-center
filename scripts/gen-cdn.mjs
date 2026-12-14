#!/usr/bin/env node
// 收集各组件 UMD 产物到 cdn-output/mascenter/<组件>/dist/，供 CDN 静态部署。
// 目录结构：
//   cdn-output/mascenter/
//     components-button/dist/{index.umd.js, index.umd.js.map, style.css}
//     components-upload/dist/{...}
//     ...
// 先跑 pnpm build 产出各组件 dist/index.umd.js，再跑本脚本（或直接用 pnpm cdn）。
import { cpSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packagesDir = resolve(root, 'packages')
const outRoot = resolve(root, 'cdn-output/mascenter')

// 每个组件 dist 里要复制的 CDN 产物
const FILES = ['index.umd.js', 'index.umd.js.map', 'style.css']

// 清空旧产物，保证干净
rmSync(outRoot, { recursive: true, force: true })

let count = 0
for (const name of readdirSync(packagesDir).sort()) {
  if (!name.startsWith('components-') || name === 'components-all') continue
  const distDir = resolve(packagesDir, name, 'dist')
  const umd = resolve(distDir, 'index.umd.js')
  if (!existsSync(umd)) {
    console.warn(`  ! 跳过 ${name}：缺少 dist/index.umd.js（先跑 pnpm build）`)
    continue
  }

  const outDir = resolve(outRoot, name, 'dist')
  mkdirSync(outDir, { recursive: true })
  for (const f of FILES) {
    const src = resolve(distDir, f)
    if (existsSync(src)) cpSync(src, resolve(outDir, f))
  }
  console.log(`  ✓ ${name}/dist`)
  count++
}

console.log(`\n✅ 已收集 ${count} 个组件到 cdn-output/mascenter/`)
