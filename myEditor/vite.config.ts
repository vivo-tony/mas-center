import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// IIFE 自包含构建：产出 dist/index.iife.js，暴露 window.MasEditor，供 CDN <script> 引入。
// React + ReactDOM + TipTap 全部内联，宿主只引一个 <script> 即用。
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'MasEditor',
      formats: ['iife'],
      fileName: () => 'index.iife.js',
      cssFileName: 'style',
    },
    cssCodeSplit: false,
    sourcemap: true,
  },
})
