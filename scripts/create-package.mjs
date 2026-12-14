#!/usr/bin/env node
// 脚手架：生成独立组件包
// 用法：
//   node scripts/create-package.mjs component table   -> packages/components-table

import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const [type, rawName] = process.argv.slice(2)

if (type !== 'component' || !rawName) {
  console.error('用法: node scripts/create-package.mjs component <name>')
  process.exit(1)
}
if (!/^[a-z][a-z0-9-]*$/.test(rawName)) {
  console.error('name 必须是小写 kebab-case，如 table')
  process.exit(1)
}

const kebab = rawName
const pascal = kebab
  .split('-')
  .map((s) => s[0].toUpperCase() + s.slice(1))
  .join('')
const pkgName = `@mas/components-${kebab}`
const dirName = `components-${kebab}`
const dir = resolve(root, 'packages', dirName)

if (existsSync(dir)) {
  console.error(`已存在: ${dir}`)
  process.exit(1)
}

for (const [rel, content] of Object.entries(componentFiles())) {
  const p = resolve(dir, rel)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, content)
}

// 生成 dumi 文档页骨架（demo 单一来源：直接指向组件的就地 demo.tsx）
// 注意：必须是 docs/docs/components/<kebab>.md 这种「一层目录」的扁平结构。
// 若写成 components/<kebab>/index.md，dumi(>=2.2) 的二级导航约定会把每个组件
// 当成独立的一级+二级导航，导致侧边栏里一次只能看到一个组件。
const docFile = resolve(root, 'docs/docs/components', `${kebab}.md`)
mkdirSync(dirname(docFile), { recursive: true })
writeFileSync(docFile, docIndexFile())

console.log(`✅ 已生成 packages/${dirName}`)
console.log(`   pnpm --filter ${pkgName} dev   # 就地调试页`)
console.log('   写好 Props 的 JSDoc 后 pnpm docs:gen 刷新文档 API 表格')
console.log('   记得在 packages/components-all/src/index.ts 加一行：')
console.log(`     export * from '${pkgName}'`)

function docIndexFile() {
  return `---
title: ${pascal}
nav:
  title: 组件
  order: 10
group:
  title: 通用
  order: 10
---

# ${pascal}

<!-- TODO: 何时使用，一句话说明 -->

## 代码演示

<code src="../../../packages/components-${kebab}/src/demo.tsx"></code>

## API

<!-- docgen:api start -->
<!-- 本段由 scripts/gen-docs.mjs 自动生成，请勿手改；改源码里的 JSDoc / 类型 / 默认值即可 -->

_（在 \`src/${pascal}.tsx\` 的 \`${pascal}Props\` 里补成员和 JSDoc，然后跑 \`pnpm docs:gen\`）_

<!-- docgen:api end -->
`
}

function componentFiles() {
  return {
    'package.json': JSON.stringify(
      {
        name: pkgName,
        version: '0.0.0',
        description: `${pascal} 组件`,
        type: 'module',
        main: './dist/index.cjs',
        module: './dist/index.js',
        types: './dist/index.d.ts',
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js', require: './dist/index.cjs' },
          './style.css': './dist/style.css',
        },
        sideEffects: ['**/*.css'],
        files: ['dist'],
        scripts: { build: 'vite build && vite build --config vite.umd.config.ts', dev: 'vite --config vite.demo.config.ts' },
        dependencies: { '@mas/shared': 'workspace:*' },
        peerDependencies: { react: '>=18', 'react-dom': '>=18' },
        publishConfig: { access: 'restricted' },
        devDependencies: {
          '@types/react': 'catalog:',
          '@types/react-dom': 'catalog:',
          '@vitejs/plugin-react': 'catalog:',
          react: 'catalog:',
          'react-dom': 'catalog:',
          typescript: 'catalog:',
          vite: 'catalog:',
          'vite-plugin-dts': 'catalog:',
        },
      },
      null,
      2,
    ) + '\n',
    'tsconfig.json': JSON.stringify(
      { extends: '../../tsconfig.base.json', compilerOptions: { rootDir: 'src', outDir: 'dist' }, include: ['src'] },
      null,
      2,
    ) + '\n',
    'src/vite-env.d.ts': `/// <reference types="vite/client" />
`,
    'vite.config.ts': `import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

export default defineConfig({
  plugins: [react(), dts({ tsconfigPath: './tsconfig.json', rollupTypes: true })],
  build: {
    lib: {
      entry: 'src/index.ts',
      formats: ['es', 'cjs'],
      fileName: (f) => (f === 'es' ? 'index.js' : 'index.cjs'),
      cssFileName: 'style',
    },
    rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', '@mas/shared'] },
    cssCodeSplit: false,
    sourcemap: true,
  },
})
`,
    'vite.umd.config.ts': `import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// UMD 构建：产出 dist/index.umd.js，暴露 window.Mas${pascal}，供 CDN <script> 引入。
// - React/ReactDOM 走 external + globals（宿主先用 <script> 引入 react.umd.js / react-dom.umd.js）
// - @mas/shared 打进包（通过 node_modules 解析，需 shared 已构建）
// - classic runtime 编译 JSX，避免 automatic runtime 的 react/jsx-runtime 全局映射问题
export default defineConfig({
  plugins: [react({ jsxRuntime: 'classic' })],
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'Mas${pascal}',
      formats: ['umd'],
      fileName: () => 'index.umd.js',
      cssFileName: 'style',
    },
    rollupOptions: {
      external: ['react', 'react-dom'],
      output: { globals: { react: 'React', 'react-dom': 'ReactDOM' } },
    },
    cssCodeSplit: false,
    sourcemap: true,
    emptyOutDir: false,
  },
})
`,
    'vite.demo.config.ts': `import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'dev',
  plugins: [react()],
  resolve: { alias: { '@mas/shared': fileURLToPath(new URL('../shared/src/index.ts', import.meta.url)) } },
  server: { port: 5176 },
})
`,
    [`src/${pascal}.tsx`]: `import React from 'react'
import { cx } from '@mas/shared'
import './${kebab}.css'

// 每个成员的 JSDoc（/** 说明 */）会自动同步成 dumi 文档 API 表格的「说明」列，
// 解构默认值（x = 'y'）会成为「默认值」列 —— 见 scripts/gen-docs.mjs
export interface ${pascal}Props extends React.HTMLAttributes<HTMLDivElement> {}

export const ${pascal} = React.forwardRef<HTMLDivElement, ${pascal}Props>(
  ({ className, ...rest }, ref) => {
    return <div ref={ref} className={cx('mas-${kebab}', className)} {...rest} />
  },
)
${pascal}.displayName = '${pascal}'
`,
    [`src/${kebab}.css`]: `@import '@mas/shared/tokens.css';

.mas-${kebab} {
  /* 样式约定：只写 var(--mas-*)，禁止硬编码色值/尺寸 */
  color: var(--mas-color-text);
}
`,
    'src/index.ts': `export * from './${pascal}'
`,
    'src/demo.tsx': `import { ${pascal} } from './${pascal}'

export default function ${pascal}Demo() {
  return <${pascal}>${pascal} demo</${pascal}>
}
`,
    'dev/index.html': `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${kebab} dev</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/main.tsx"></script>
  </body>
</html>
`,
    'dev/main.tsx': `/// <reference types="vite/client" />
import React from 'react'
import ReactDOM from 'react-dom/client'

const demos = import.meta.glob('../src/**/demo.tsx', { eager: true })

function Gallery() {
  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: 24, maxWidth: 720 }}>
      <h1>${kebab} dev</h1>
      {Object.entries(demos).map(([path, mod]) => {
        const Demo = (mod as { default: React.ComponentType }).default
        const name = path.replace('../src/', '').replace('/demo.tsx', '')
        return (
          <section key={path} style={{ margin: '16px 0', padding: 16, border: '1px solid #eee', borderRadius: 8 }}>
            <h3 style={{ marginTop: 0 }}>{name}</h3>
            <Demo />
          </section>
        )
      })}
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(<Gallery />)
`,
  }
}
