import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return

          if (id.includes('/d3-')) {
            return 'charts-d3'
          }

          if (id.includes('/lodash/')) {
            return 'charts-lodash'
          }

          if (id.includes('/react-smooth/')) {
            return 'charts-react-smooth'
          }

          if (id.includes('/recharts-scale/') || id.includes('/victory-vendor/')) {
            return 'charts-math'
          }

          if (id.includes('/recharts/')) {
            return 'charts-recharts'
          }
        },
      },
    },
  },
})
