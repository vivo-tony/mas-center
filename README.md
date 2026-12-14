# mas-center

「一组件一包」的组件库 monorepo：每个组件都是独立 npm 包，独立开发、独立构建、独立版本、独立发布，互不干扰。

## 目录结构

```
packages/
├── shared/                @mas/shared              公共地基（设计 token / 通用工具 / 类型）
├── components-button/     @mas/components-button   独立组件包（就地 demo + dev 页）
└── components-all/        @mas/components-all      组件聚合总包（re-export 所有 @mas/components-*）

scripts/
├── create-package.mjs     脚手架：pnpm new component table
```

依赖方向：`@mas/shared ← 各组件包 ← 聚合总包 @mas/components-all`

## 每个包独立开发（核心特性）

一个组件一个 dev 页，就地调试，只加载自己的代码：

```bash
pnpm dev:button         # @mas/components-button → http://localhost:5174
pnpm dev:components-all # 全组件聚合调试页     → http://localhost:5180
```

写组件时，demo 就放在组件旁边（`src/Button/demo.tsx`），dev 页用 `import.meta.glob` 自动收集渲染，**无需注册、无需切目录**。`pnpm dev:components-all` 会一次起一个页、渲染所有组件包的 demo，供视觉走查。

## 新增一个组件

```bash
pnpm new component table   # 生成 packages/components-table
```

生成后在总包 `packages/components-all/src/index.ts` 加一行 re-export。

## 构建 / 发布

```bash
pnpm build                                                # 按拓扑顺序构建所有包 → 各包 dist/
pnpm release -- @mas/components-button                   # 手动发布指定包（需先设置好该包版本）
```

GitLab CI 会执行依赖安装、全量构建、测试和文档构建；默认分支 CI 全部通过后会触发 Jenkins CD，并传入已验证的提交。Jenkins 会为源码有变化且没有手动改版本号的包自动升 patch，并只发布这些包，同时部署文档站和 CDN。npm 发布按依赖顺序逐包执行，已存在的精确版本会跳过，临时网络错误最多重试 3 次；失败后可用相同 CI 提交重跑。需要 minor/major 时，在对应包的 `package.json` 手动设置版本；Jenkins 会保留手动设置的版本。

首次接入需在 GitLab CI/CD Variables 中配置 `JENKINS_BUILD_URL`（Jenkins `buildWithParameters` 地址）、`JENKINS_USER` 和 `JENKINS_API_TOKEN`，并将敏感变量设为 Masked/Protected。Jenkins job 需加载仓库根目录的 `Jenkinsfile`，并配置其中使用的 `git-credential`、`npm-token`、`deploy-ssh-key` 凭据及实际 GitLab、npm、部署服务器地址。

## 引用方式

```ts
// 单包引用（按需，样式已包含所需 token）
import { Button } from '@mas/components-button'
import '@mas/components-button/style.css'

// 总包引用（一键装全部，样式已含 token）
import { Button } from '@mas/components-all'
import '@mas/components-all/style.css'
```

## 关键约定

- 每个组件包 `sideEffects: ["**/*.css"]`，其它包 `sideEffects: false`，保证 tree-shaking。
- React/ReactDOM 始终是 `peerDependencies`；`@mas/shared` 是 `dependencies`，不打进各包产物。
- 每个包在自己的 `package.json` 中维护独立 SemVer 版本；发布前只更新需要发布的包。
- 跨包引用用 `workspace:*`，pnpm 发布时会替换为依赖包当前的具体版本。
- 各包 dev 页通过 alias 把 `@mas/shared` 直连源码，改地基也即时热更。
