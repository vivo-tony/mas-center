---
title: Upload 上传
nav:
  title: 组件
  order: 2
group:
  title: 通用
  order: 2
---

# Upload 上传

文件上传组件，两种引入方式：**SDK 版**（仅上传方法，无 React / 无 UI）与**满血版**（上传方法 + UI 组件）。

## 代码演示

<code src="../../../packages/components-upload/src/demo.tsx"></code>

## 两种引入方式

### 满血版（方法 + UI）

```tsx | pure
import { Upload } from '@mas/components-upload'
import '@mas/components-upload/style.css'

<Upload action="/api/upload" accept="image/*" multiple />
```

### SDK 版（仅上传方法）

```ts | pure
import { uploadFile } from '@mas/components-upload/sdk'

const res = await uploadFile(
  { file, fieldName: 'file', data: { biz: 'x' } },
  { action: '/api/upload', headers: { Authorization: 'xx' }, onProgress: (p) => console.log(p) },
)
```

## API

<!-- docgen:api start -->
<!-- 本段由 scripts/gen-docs.mjs 自动生成，请勿手改；改源码里的 JSDoc / 类型 / 默认值即可 -->

### Upload

| 属性 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| action | 上传地址 | `string` | -（必填） |
| multiple | 是否多选 | `boolean` | `false` |
| accept | 接受的文件类型，如 image/* | `string` | - |
| fieldName | 表单字段名 | `string` | `'file'` |
| data | 附加表单字段 | `Record<string, string \| Blob>` | - |
| headers | 请求头 | `Record<string, string>` | - |
| withCredentials | 是否跨域携带 cookie | `boolean` | `false` |
| disabled | 禁用 | `boolean` | - |
| children | 自定义触发区内容 | `React.ReactNode` | - |
| onSuccess | 单个文件上传成功的回调 | `(file: File, res: UploadResponse) => void` | - |
| onError | 单个文件上传失败的回调 | `(file: File, err: unknown) => void` | - |
| onProgress | 单个文件上传进度回调 | `(file: File, percent: number) => void` | - |

其余属性继承自 `Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'onError' | 'onProgress'>`。

### uploadFile（SDK 方法）

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| input.file | 要上传的文件 | `File \| Blob` | -（必填） |
| input.filename | 文件名（Blob 无 name 时必填） | `string` | - |
| input.fieldName | 表单字段名 | `string` | `'file'` |
| input.data | 附加表单字段 | `Record<string, string \| Blob>` | - |
| options.action | 上传地址 | `string` | -（必填） |
| options.method | HTTP 方法 | `'POST' \| 'PUT'` | `'POST'` |
| options.headers | 请求头 | `Record<string, string>` | `{}` |
| options.withCredentials | 是否跨域携带 cookie | `boolean` | `false` |
| options.timeout | 超时毫秒，0 表示不限 | `number` | `0` |
| options.onProgress | 进度回调（0-100） | `(percent: number) => void` | - |
| options.signal | 取消信号 | `AbortSignal` | - |

<!-- docgen:api end -->
