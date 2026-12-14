import { useState } from 'react'
import ReactDOM from 'react-dom/client'
import { Editor } from '../src/Editor'

function App() {
  const [html, setHtml] = useState('<p>这是初始内容，试试上面的工具栏吧。</p>')

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: 24, maxWidth: 720 }}>
      <h1>mas-editor dev</h1>
      <Editor value={html} onChange={setHtml} placeholder="输入内容..." />
      <h3 style={{ marginTop: 24 }}>当前 HTML（onChange 输出）</h3>
      <pre style={{ background: '#f6f8fa', padding: 12, borderRadius: 8, overflow: 'auto' }}>{html}</pre>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
