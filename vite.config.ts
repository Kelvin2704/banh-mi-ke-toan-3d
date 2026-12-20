import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(() => {
  const isSingleFile = process.env.SINGLE_FILE === 'true';

  return {
    // Dùng base tương đối để chạy mượt trên cả GitHub Pages (/repo/) lẫn Vercel (/)
    base: './',
    plugins: isSingleFile ? [react(), viteSingleFile()] : [react()],
    build: {
      // Inline small UI portraits (<64KB) directly as data URIs for zero-latency rendering
      assetsInlineLimit: 65536,
    },
  };
});
