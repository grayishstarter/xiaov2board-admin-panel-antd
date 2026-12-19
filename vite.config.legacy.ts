import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * 直接覆盖原版后台静态资源（public/assets/admin/）的构建配置。
 *
 * - 单入口 IIFE：输出 umi.js，可直接被原版 Blade 的 <script> 加载；
 * - 单 CSS：输出 umi.css；
 * - 路由懒加载打散为异步 chunk 会受限于 IIFE，因此统一内联为单文件。
 */
export default defineConfig({
  base: './',
  define: {
    // 库模式不会自动替换 process.env.NODE_ENV，浏览器环境需显式注入
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    outDir: 'dist-legacy',
    assetsDir: '.',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: fileURLToPath(new URL('./src/main.tsx', import.meta.url)),
      name: 'AdminPanel',
      formats: ['iife'],
      fileName: () => 'umi.js',
      cssFileName: 'umi',
    },
  },
})
