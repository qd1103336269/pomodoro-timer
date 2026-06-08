import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: './',  // Electron 环境需要相对路径
  server: {
    port: 5173
  },
  build: {
    outDir: 'dist'
  }
})
