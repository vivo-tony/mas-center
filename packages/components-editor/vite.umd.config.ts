import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// CDN 自包含 UMD：产出 dist/index.umd.js，暴露 window.MasEditor。
// 入口指向 myEditor 源码；React + ReactDOM + TipTap 全部内联，宿主只引一个 <script> 即用。
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: fileURLToPath(new URL('../../myEditor/src/index.ts', import.meta.url)),
      name: 'MasEditor',
      formats: ['umd'],
      fileName: () => 'index.umd.js',
      cssFileName: 'style',
    },
    cssCodeSplit: false,
    sourcemap: true,
    emptyOutDir: false,
  },
})
