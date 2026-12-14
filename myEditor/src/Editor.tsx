import { useEffect } from 'react'
import type { CSSProperties } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import { Toolbar } from './Toolbar'
import './editor.css'

export interface MasEditorProps {
  /** 初始 HTML（受控：外部变化会同步进编辑器） */
  value?: string
  /** 非受控初始 HTML */
  defaultValue?: string
  /** 内容变化回调，参数为当前 HTML 字符串 */
  onChange?: (html: string) => void
  /** 占位文本 */
  placeholder?: string
  /** 是否可编辑，默认 true */
  editable?: boolean
  /** 内容区最小高度（数字按 px 处理） */
  minHeight?: number | string
  /** 是否显示工具栏，默认 true */
  toolbar?: boolean
  className?: string
  style?: CSSProperties
}

export function Editor({
  value,
  defaultValue,
  onChange,
  placeholder,
  editable = true,
  minHeight,
  toolbar = true,
  className,
  style,
}: MasEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: placeholder ?? '' }),
    ],
    content: value ?? defaultValue ?? '',
    editable,
    editorProps: {
      attributes: { class: 'mas-editor__content' },
    },
    onUpdate: ({ editor }) => {
      onChange?.(editor.getHTML())
    },
  })

  // 受控 value 同步（外部重置/回显时更新编辑器，内容一致则跳过，避免光标跳动）
  useEffect(() => {
    if (!editor || value === undefined) return
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
  }, [value, editor])

  useEffect(() => {
    editor?.setEditable(editable)
  }, [editable, editor])

  const rootStyle = { ...style } as CSSProperties & Record<string, string | number | undefined>
  if (minHeight != null) {
    rootStyle['--mas-editor-min-height'] = typeof minHeight === 'number' ? `${minHeight}px` : minHeight
  }

  return (
    <div className={className ? `mas-editor ${className}` : 'mas-editor'} style={rootStyle}>
      {toolbar && <Toolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

Editor.displayName = 'Editor'
