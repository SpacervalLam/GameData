import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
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
    outDir: 'build'
  },
  define: {
    'process.env': {}
  }
})