import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// UMD 构建：产出 dist/index.umd.js，暴露 window.MasUpload（含 uploadFile SDK 方法 + Upload 组件），供 CDN <script> 引入。
// - React/ReactDOM 走 external + globals（宿主先用 <script> 引入 react.umd.js / react-dom.umd.js）
// - @mas/shared 打进包（通过 node_modules 解析，需 shared 已构建）
// - classic runtime 编译 JSX，避免 automatic runtime 的 react/jsx-runtime 全局映射问题
export default defineConfig({
  plugins: [react({ jsxRuntime: 'classic' })],
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'MasUpload',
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
