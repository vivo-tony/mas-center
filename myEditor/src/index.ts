import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Editor, type MasEditorProps } from './Editor'
import { Toolbar } from './Toolbar'

export { Editor, Toolbar }
export type { MasEditorProps }

/**
 * 自包含 UMD 下宿主页面没有 React 全局，用这个帮助函数直接挂载到 DOM。
 * 返回 React root，宿主可保存后在合适的时机调用 root.unmount()。
 */
export function render(container: HTMLElement, props: MasEditorProps): Root {
  const root = createRoot(container)
  root.render(createElement(Editor, props))
  return root
}
