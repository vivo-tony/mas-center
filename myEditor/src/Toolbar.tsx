import { useEffect, useReducer } from 'react'
import type { Editor as TiptapEditor } from '@tiptap/react'

export interface ToolbarProps {
  editor: TiptapEditor | null
}

interface ButtonDef {
  key: string
  label: string
  title: string
  run: (editor: TiptapEditor) => void
  active: (editor: TiptapEditor) => boolean
  disabled: (editor: TiptapEditor) => boolean
}

// 基础格式按钮：加粗/斜体/下划线/删除线、H1–H3、无序/有序列表、撤销/重做
const BUTTONS: ButtonDef[] = [
  {
    key: 'bold',
    label: 'B',
    title: '加粗',
    run: (e) => e.chain().focus().toggleBold().run(),
    active: (e) => e.isActive('bold'),
    disabled: (e) => !e.can().toggleBold(),
  },
  {
    key: 'italic',
    label: 'I',
    title: '斜体',
    run: (e) => e.chain().focus().toggleItalic().run(),
    active: (e) => e.isActive('italic'),
    disabled: (e) => !e.can().toggleItalic(),
  },
  {
    key: 'underline',
    label: 'U',
    title: '下划线',
    run: (e) => e.chain().focus().toggleUnderline().run(),
    active: (e) => e.isActive('underline'),
    disabled: (e) => !e.can().toggleUnderline(),
  },
  {
    key: 'strike',
    label: 'S',
    title: '删除线',
    run: (e) => e.chain().focus().toggleStrike().run(),
    active: (e) => e.isActive('strike'),
    disabled: (e) => !e.can().toggleStrike(),
  },
  {
    key: 'h1',
    label: 'H1',
    title: '一级标题',
    run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
    active: (e) => e.isActive('heading', { level: 1 }),
    disabled: () => false,
  },
  {
    key: 'h2',
    label: 'H2',
    title: '二级标题',
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    active: (e) => e.isActive('heading', { level: 2 }),
    disabled: () => false,
  },
  {
    key: 'h3',
    label: 'H3',
    title: '三级标题',
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
    active: (e) => e.isActive('heading', { level: 3 }),
    disabled: () => false,
  },
  {
    key: 'bulletList',
    label: '• 列表',
    title: '无序列表',
    run: (e) => e.chain().focus().toggleBulletList().run(),
    active: (e) => e.isActive('bulletList'),
    disabled: () => false,
  },
  {
    key: 'orderedList',
    label: '1. 列表',
    title: '有序列表',
    run: (e) => e.chain().focus().toggleOrderedList().run(),
    active: (e) => e.isActive('orderedList'),
    disabled: () => false,
  },
  {
    key: 'undo',
    label: '↶',
    title: '撤销',
    run: (e) => e.chain().focus().undo().run(),
    active: () => false,
    disabled: (e) => !e.can().undo(),
  },
  {
    key: 'redo',
    label: '↷',
    title: '重做',
    run: (e) => e.chain().focus().redo().run(),
    active: () => false,
    disabled: (e) => !e.can().redo(),
  },
]

export function Toolbar({ editor }: ToolbarProps) {
  // editor 每次 transaction/选区变化时重渲染，刷新 active/disabled 态
  const [, forceRender] = useReducer((x: number) => x + 1, 0)

  useEffect(() => {
    if (!editor) return
    const rerender = () => forceRender()
    editor.on('transaction', rerender)
    editor.on('selectionUpdate', rerender)
    return () => {
      editor.off('transaction', rerender)
      editor.off('selectionUpdate', rerender)
    }
  }, [editor])

  if (!editor) return null

  const runLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('链接地址（留空取消链接）', prev ?? 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
    }
  }

  return (
    <div className="mas-editor__toolbar">
      {BUTTONS.map((b) => (
        <button
          key={b.key}
          type="button"
          title={b.title}
          data-active={b.active(editor)}
          disabled={b.disabled(editor)}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => b.run(editor)}
        >
          {b.label}
        </button>
      ))}
      <button
        type="button"
        title="链接"
        data-active={editor.isActive('link')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={runLink}
      >
        🔗
      </button>
    </div>
  )
}

Toolbar.displayName = 'Toolbar'
