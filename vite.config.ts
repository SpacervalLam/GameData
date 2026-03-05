import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/enka-api': {
        target: 'https://enka.network',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/enka-api/, ''),
        secure: false, // 允许代理 HTTPS 请求
        // 在服务器侧设置 User-Agent，规避浏览器限制
        headers: {
          'User-Agent': 'GameDataAnalyzer/1.0 (contact@example.com)'
        }
      }
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    outDir: 'build',
    rollupOptions: {
      // 在 Electron 环境中，不要外部化 Node.js 模块
      external: process.env.NODE_ENV === 'production' ? [] : ['electron']
    }
  },
  define: {
    'process.env': {}
  }
})