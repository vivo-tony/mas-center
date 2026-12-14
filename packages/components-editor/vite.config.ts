import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'

// npm 构建：es + cjs + 类型。入口直接指向 myEditor 的源码（原位引用，不复制、不改动 myEditor）。
// React 走 peer、@tiptap/* 走 dependencies，均不打进包。
export default defineConfig({
  plugins: [react(), dts({ tsconfigPath: './tsconfig.json', rollupTypes: false })],
  build: {
    lib: {
      entry: fileURLToPath(new URL('../../myEditor/src/index.ts', import.meta.url)),
      formats: ['es', 'cjs'],
      fileName: (format) => (format === 'es' ? 'index.js' : 'index.cjs'),
      cssFileName: 'style',
    },
    rollupOptions: {
      external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', /^@tiptap\//],
    },
    cssCodeSplit: false,
    sourcemap: true,
  },
})
