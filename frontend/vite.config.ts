import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Manual chunking to reduce main bundle size
const manualChunks = {
  vendor: ['react', 'react-dom', 'react-router-dom'],
  antd: ['antd', '@ant-design/icons'],
  recharts: ['recharts'],
  i18n: ['react-i18next', 'i18next'],
};

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      events: 'events',
      buffer: 'buffer',
    },
  },
  optimizeDeps: {
    include: ['events', 'buffer'],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks,
      },
    },
    chunkSizeWarningLimit: 1500, // raise limit after chunking to reduce warnings
  },
});