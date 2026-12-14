#!/usr/bin/env node
// 独立代码审查：另起一个全新 Claude 会话，以「审查员」身份审 diff。
//
// 用法：
//   node scripts/review.mjs               # 审查相对 HEAD 的所有改动（未提交 + 已暂存）
//   node scripts/review.mjs HEAD~3        # 审查最近 3 次提交的累计改动
//   node scripts/review.mjs main..feature # 审查两个分支的差异
//
// 为什么「另起会话」：`claude -p` 每次都是全新进程，不继承写代码那个会话的
// 上下文与假设，天然是「独立审查员」视角 —— 避免作者给自己开绿灯（确认偏误）。
//
// 软卡口：本脚本只输出审查报告，永远 exit 0，不阻断提交/构建。
// 注意：审查内容（diff）会发送到 Claude API。

import { execFileSync } from 'node:child_process'

const base = process.argv[2] ?? 'HEAD'
const range = base === 'HEAD' ? '相对 HEAD 的所有改动（未提交 + 已暂存）' : base

let diff = ''
try {
  diff = execFileSync('git', ['diff', base], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
} catch (err) {
  console.error(`无法读取 git diff（${base}）：${err.message}`)
  process.exit(0)
}

if (!diff.trim()) {
  console.log(`✅ 没有需要审查的改动（${range}）。`)
  process.exit(0)
}

const prompt = `你是一名独立的代码审查员。你只负责挑问题、不负责修复，也不改写任何代码。

请审查下面这份 git diff 里新增/修改的 React 组件代码，按优先级重点识别以下高频隐患：

1. Hooks 依赖遗漏：useEffect / useCallback / useMemo 的依赖数组是否漏写了实际用到的变量，导致闭包捕获过期值或 effect 不按预期重新触发。
2. 闭包陷阱：setTimeout、事件回调、异步 .then/await、上传进度回调等异步场景里，是否读取了发起时而非最新的 state/props。
3. 状态更新：是否直接修改 state；用旧 state 派生新 state 时是否用了函数式更新（setList(prev => ...)）。
4. 异步清理：effect 里是否漏了 cleanup（清理定时器、AbortController、事件监听）。
5. 边界与空值：文件/列表为空、请求失败、取消、重复触发等边界分支是否处理。

输出要求：
- 按严重程度排序（严重 → 中等 → 轻微）。
- 每条包含：文件位置、问题描述、触发场景、建议修复方向。
- 只报告真实存在的问题，不要臆测；若没有发现，明确写「未发现需要关注的问题」。
- 不要修改代码，只输出审查报告。

待审查的 diff：
\`\`\`diff
${diff}
\`\`\`
`

console.log(`\n🔍 独立审查：${range}\n`)

try {
  execFileSync('claude', ['-p', '--dangerously-skip-permissions'], {
    input: prompt,
    stdio: ['pipe', 'inherit', 'inherit'],
    shell: process.platform === 'win32',
  })
} catch (err) {
  if (err.code === 'ENOENT') {
    console.error('未找到 claude 命令，请先安装 Claude Code CLI。')
  } else {
    console.error(`审查执行失败：${err.message}`)
  }
}

console.log('\n（软卡口：以上为审查报告，不阻断后续流程）')
