import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: 'src/embed.tsx',
      name: 'ChatFlowWidget',
      formats: ['iife'],
      fileName: () => 'chatflow-widget.iife.js',
    },
    rollupOptions: {
      // Bundle everything — no externals for IIFE
    },
    cssCodeSplit: false,
    minify: 'esbuild',
  },
  define: {
    'process.env.NODE_ENV': '"production"',
  },
});
