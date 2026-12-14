#!/usr/bin/env node
// 从组件源码自动生成 dumi 文档里的 API 表格
//
//   pnpm docs:gen          # 一键刷新
//   pnpm build             # 打包后自动刷新（见根 package.json）
//
// 事实源是组件源码，不是 md：
//   - 「说明」  <- Props 成员的 JSDoc（/** ... */）
//   - 「类型」  <- TS 类型声明原文
//   - 「默认值」<- forwardRef 回调形参的解构默认值，或 SDK 函数体里的解构默认值
//
// 只重写文档 `## API` 到下一个 `## ` 之间的内容，其余手写部分原样保留。

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PKG_DIR = resolve(root, 'packages')
const DOC_DIR = resolve(root, 'docs/docs/components')

const START = '<!-- docgen:api start -->'
const END = '<!-- docgen:api end -->'
const NOTE = '<!-- 本段由 scripts/gen-docs.mjs 自动生成，请勿手改；改源码里的 JSDoc / 类型 / 默认值即可 -->'

/** kebab -> PascalCase */
const pascal = (s) =>
  s
    .split('-')
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('')

/** markdown 表格单元格里的 `|` 必须转义 */
const esc = (s) => String(s).replace(/\|/g, '\\|')
const code = (s) => `\`${esc(s)}\``

function parse(file) {
  return ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
}

function jsdocOf(node) {
  const raw = node.jsDoc?.[0]?.comment
  if (typeof raw === 'string') return raw.trim()
  if (Array.isArray(raw)) return raw.map((c) => c.text ?? '').join('').trim()
  return ''
}

/** 取 interface 的成员（含 JSDoc / 可选性 / 类型原文） */
function membersOf(iface, sf) {
  return iface.members
    .filter((m) => ts.isPropertySignature(m))
    .map((m) => ({
      name: m.name.getText(sf).replace(/^['"]|['"]$/g, ''),
      required: !m.questionToken,
      type: m.type ? m.type.getText(sf) : 'any',
      desc: jsdocOf(m),
    }))
}

function findInterface(sf, name) {
  for (const st of sf.statements) {
    if (ts.isInterfaceDeclaration(st) && st.name.text === name) return st
  }
  return null
}

/** 从 forwardRef 回调形参的解构默认值里取 prop -> 默认值文本 */
function forwardRefDefaults(sf) {
  const defaults = new Map()
  const takeFrom = (renderNode) => {
    const param = renderNode.parameters?.[0]
    if (!param || !ts.isObjectBindingPattern(param.name)) return
    for (const el of param.name.elements) {
      if (!el.initializer) continue
      const key = el.propertyName ? el.propertyName.getText(sf) : el.name.getText(sf)
      defaults.set(key, el.initializer.getText(sf))
    }
  }
  const visit = (node) => {
    if (ts.isCallExpression(node) && /(^|\.)forwardRef$/.test(node.expression.getText(sf))) {
      const arg = node.arguments[0]
      if (arg && (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg))) takeFrom(arg)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return defaults
}

/** 从函数体里 `const { a = 1 } = param` 这种解构里取默认值（递归找，常见写法会包在 Promise 里） */
function bodyDefaults(sf, fn, paramName) {
  const defaults = new Map()
  if (!fn.body) return defaults
  const visit = (node) => {
    if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) {
        if (!ts.isObjectBindingPattern(d.name)) continue
        if (!d.initializer || !ts.isIdentifier(d.initializer) || d.initializer.text !== paramName) continue
        for (const el of d.name.elements) {
          if (!el.initializer) continue
          const key = el.propertyName ? el.propertyName.getText(sf) : el.name.getText(sf)
          defaults.set(key, el.initializer.getText(sf))
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(fn.body)
  return defaults
}

/** 取本文件里 export 出来的顶层函数 */
function exportedFunctions(sf) {
  const out = []
  for (const st of sf.statements) {
    if (!ts.isFunctionDeclaration(st) || !st.name) continue
    if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    out.push({
      name: st.name.text,
      node: st,
      // 记下函数所属的 SourceFile：被引用的 interface 得去同一个文件里找
      sf,
      params: st.parameters.map((p) => ({
        name: p.name.getText(sf),
        typeName: p.type && ts.isTypeReferenceNode(p.type) ? p.type.typeName.getText(sf) : null,
      })),
    })
  }
  return out
}

function row(name, desc, type, def, required) {
  const defCell = def != null ? code(def) : required ? '-（必填）' : '-'
  return `| ${esc(name)} | ${esc(desc || '-')} | ${code(type)} | ${defCell} |`
}

const TABLE_HEAD = (first) => [`| ${first} | 说明 | 类型 | 默认值 |`, '| --- | --- | --- | --- |']

/** 生成「组件 Props」段 */
function propsSection(pascalName, sf) {
  const iface = findInterface(sf, `${pascalName}Props`)
  const lines = []
  if (iface) {
    const defaults = forwardRefDefaults(sf)
    lines.push(...TABLE_HEAD('属性'))
    for (const m of membersOf(iface, sf)) {
      lines.push(row(m.name, m.desc, m.type, defaults.get(m.name), m.required))
    }
    const heritage = iface.heritageClauses?.[0]?.types.map((t) => t.getText(sf)).join(' & ')
    if (heritage) lines.push('', `其余属性继承自 \`${heritage}\`。`)
  }
  return lines
}

/** 生成「SDK 函数参数」段，每个函数一张表 */
function sdkSections(fns) {
  const out = []
  for (const fn of fns) {
    const sf = fn.sf
    out.push(`### ${fn.name}（SDK 方法）`, '')
    const lines = TABLE_HEAD('参数')
    for (const p of fn.params) {
      const iface = p.typeName ? findInterface(sf, p.typeName) : null
      if (!iface) {
        lines.push(row(p.name, '', p.typeName || 'any', null, true))
        continue
      }
      const defs = bodyDefaults(sf, fn.node, p.name)
      for (const m of membersOf(iface, sf)) {
        lines.push(row(`${p.name}.${m.name}`, m.desc, m.type, defs.get(m.name), m.required))
      }
    }
    out.push(...lines, '')
  }
  return out
}

/** 组装某组件包对应的 API 正文 */
function buildApiBody(pascalName, mainFile, sdkFiles) {
  const sf = parse(mainFile)
  const sdkFns = sdkFiles.filter(existsSync).flatMap((f) => exportedFunctions(parse(f)))

  const propsLines = propsSection(pascalName, sf)
  const body = []

  // 有 SDK 方法时给 Props 表加个小标题区分；只有 Props 就不加
  if (sdkFns.length > 0) {
    body.push(`### ${pascalName}`, '')
    body.push(...propsLines, '')
  } else if (propsLines.length) {
    body.push(...propsLines)
  } else {
    body.push('_（源码里还没找到 `' + pascalName + 'Props` 定义）_')
  }
  body.push(...sdkSections(sdkFns))

  return body
}

/** 把正文写回文档的 `## API` 段（到下一个 `## ` 为止），其余原样保留 */
function writeDoc(docFile, body) {
  const text = readFileSync(docFile, 'utf8')
  const lines = text.split('\n')
  const apiIdx = lines.findIndex((l) => /^##\s+API\s*$/.test(l))
  if (apiIdx === -1) return false

  let endIdx = lines.findIndex((l, i) => i > apiIdx && /^##\s+/.test(l))
  if (endIdx === -1) endIdx = lines.length

  const generated = [...body]
  while (generated.length && generated[generated.length - 1] === '') generated.pop()

  // 只重建 `## API` 这一段，前后的手写内容逐行原样保留
  const next = [
    ...lines.slice(0, apiIdx + 1),
    '',
    START,
    NOTE,
    '',
    ...generated,
    '',
    END,
    '',
    ...lines.slice(endIdx),
  ]
  writeFileSync(docFile, next.join('\n').replace(/\n*$/, '\n'))
  return true
}

function main() {
  const dirs = readdirSync(PKG_DIR).filter(
    (d) => d.startsWith('components-') && d !== 'components-all' && existsSync(join(PKG_DIR, d, 'package.json')),
  )
  if (!dirs.length) {
    console.log('（没找到组件包）')
    return
  }

  let changed = 0
  for (const dir of dirs) {
    const kebab = dir.replace(/^components-/, '')
    const name = pascal(kebab)
    const pkgSrc = join(PKG_DIR, dir, 'src')
    const mainFile = join(pkgSrc, `${name}.tsx`)
    const docFile = join(DOC_DIR, `${kebab}.md`)

    if (!existsSync(mainFile)) {
      console.warn(`  ! 跳过 ${dir}：没找到 src/${name}.tsx`)
      continue
    }
    if (!existsSync(docFile)) {
      console.warn(`  ! 跳过 ${dir}：没找到 docs/docs/components/${kebab}.md`)
      continue
    }

    const sdkFiles = existsSync(pkgSrc)
      ? readdirSync(pkgSrc)
          .filter((f) => f.endsWith('.ts') && !['index.ts', 'sdk.ts', 'vite-env.d.ts'].includes(f))
          .map((f) => join(pkgSrc, f))
      : []

    const body = buildApiBody(name, mainFile, sdkFiles)
    const before = readFileSync(docFile, 'utf8')
    if (!writeDoc(docFile, body)) {
      console.warn(`  ! 跳过 ${kebab}.md：文档里没有 \`## API\` 小节`)
      continue
    }
    if (readFileSync(docFile, 'utf8') !== before) {
      console.log(`  ✓ ${kebab}.md`)
      changed++
    } else {
      console.log(`  · ${kebab}.md（无变化）`)
    }
  }
  console.log(`\n✅ 文档 API 已同步（${changed} 个文件有更新）`)
}

main()
