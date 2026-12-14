# 组件开发规范

> 目标：让 10 个以内的组件统一结构、统一 API、统一样式，方便管理、方便接入。
> 核心约束：**不重构已上生产的组件代码**，迁入时只做「对齐规范」的最小改动。

## 目录 / 包命名

- 一个组件一个 npm 包：`@mas/components-<kebab>`，目录 `packages/components-<kebab>`。
- 聚合总包 `@mas/components-all` 只做 re-export，不写业务逻辑。
- 公共地基 `@mas/shared` 放 token / 通用工具 / 类型，组件不要重复造。

## 组件 API 约定

1. 用 `React.forwardRef` 暴露 ref，并设 `displayName`。
2. 继承对应原生属性类型（`React.ButtonHTMLAttributes<HTMLButtonElement>`、`React.HTMLAttributes<HTMLDivElement>` 等），保证 `className`、`style`、事件透传。
3. 外观用受控联合类型 `variant` / `size` 并给默认值；禁止散落布尔 props（如 `primary`、`danger`）。
4. className 合并用 `cx`（来自 `@mas/shared`），组件自身类名放最前。

## 样式约定（BEM + token）

1. 类名前缀统一 `mas-`，用 BEM：块 `mas-btn`、修饰符 `mas-btn--primary`。
2. 颜色 / 圆角 / 间距 / 字号**一律用 `var(--mas-*)`**，禁止硬编码 hex / px。
3. token 唯一事实源是 `packages/shared/src/tokens.ts`；改它后跑 `pnpm --filter @mas/shared build` 重新生成 `tokens.css`。
4. 样式放组件包内 `src/<kebab>.css`，组件 tsx 里 `import './<kebab>.css'`。

## 每个组件必须带

- `src/demo.tsx`：就地 dev 页自动收集渲染。
- dumi 文档：`docs/docs/components/<kebab>.md`，用 `<code src="...">` 指向组件包里的真实 demo 文件（单一来源）。
  **注意**：必须是 `components/<kebab>.md` 这种扁平结构，写成 `components/<kebab>/index.md` 会被 dumi 的「二级导航」约定拆成独立分组，导致侧边栏一次只能看到一个组件。

### 文档里的代码块：务必分清「活的 demo」和「死的示例」

dumi 默认 `codeBlockMode: 'active'`，**所有 ` ```tsx ` / ` ```jsx ` 围栏都会被当成活 demo 编译并渲染**。只有能独立编译成模块的代码（有 `export default`）才扛得住，单纯的用法片段会编译成 `undefined`，运行时直接抛：

```
TypeError: Cannot use 'in' operator to search for 'default' in undefined
```

所以：

- 只是想展示一段用法 → 加 ` pure` 标记：` ```tsx | pure `
- 真想让它变成可交互 demo → 用 `<code src="...">` 指向组件包里的真实 demo 文件（推荐），或保证代码块有 `export default`

### 文档页整页空白 / `PreviewerActions` 报错 → 先清缓存

dumi 编译 demo 时会用 esbuild 解析依赖，**解析失败会被静默吞掉**，产出 `dependencies: {}` 的坏 asset；这份坏结果会被 webpack 的持久化缓存留下，之后每次编译都复用它，表现为**整页空白**，控制台只有一句：

```
TypeError: Cannot read properties of undefined (reading '0')  at PreviewerActions
```

浏览器强刷没用（是服务端缓存），执行：

```bash
pnpm docs:clean && pnpm dev:docs
```

### API 表格是自动生成的，不要手写

文档 `## API` 下面的表格由 `scripts/gen-docs.mjs` 从**组件源码**生成，事实源只有一个 —— 源码：

| 表格列 | 来自源码的 |
| --- | --- |
| 说明 | Props 成员的 JSDoc：`/** 上传地址 */ action: string`；没写就显示 `-` |
| 类型 | TS 类型声明原文（`Omit<...>`、联合类型都原样保留） |
| 默认值 | `forwardRef` 回调形参里的解构默认值：`({ fieldName = 'file' })` → `'file'` |

- 一键刷新：`pnpm docs:gen`
- 打包时自动刷新：`pnpm build`（构建完自动跑一次）
- 文档里别手改 API 表格 —— 改了下次生成会被覆盖。要改就改源码里的 JSDoc / 类型 / 默认值。
- `## API` 以外的手写内容（说明文字、demo、用法示例）原样保留，只在 `## API` 到下一个 `## ` 之间重建。
- SDK 方法（`src/*.ts` 里 `export function`）的入参会自动展开同文件里的 interface，生成 `input.xxx` / `options.xxx` 形式的参数表。

## 版本与发布

1. 普通修复只需提交组件源码；合并到 `main` 后，Jenkins 会为源码有变化且版本号未手动修改的包自动升 patch。
2. minor/major 版本变更需在对应包自己的 `package.json` 中手动更新 SemVer。Jenkins 会保留手动设置的版本。
3. Jenkins 会只发布本次源码变更或版本变更涉及的包。若发布的包依赖了刚升级的内部包，也要一并更新依赖并发布。
4. 本地手动发布时，先在目标包 `package.json` 中设置新版本，再运行 `pnpm release -- @mas/components-button`；一次可指定多个包。
5. CDN：`pnpm build` 后 `node scripts/deploy-cdn.mjs`，按打印的 ossutil 命令上传到 OSS。

## 对外接入方式

- **npm**：`import { X } from '@mas/components-all'` + `import '@mas/components-all/style.css'`；按需则 `@mas/components-x` 的 style.css（已包含组件所需 token）。
- **CDN**：一个 `<link>` 引 `components.style.css`，一个 `<script>` 引 `components.index.umd.js`，用 `window.MasComponents.X`。
