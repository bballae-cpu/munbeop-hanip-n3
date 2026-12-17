import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({ base: './', plugins: [react()], build: { modulePreload: false, rollupOptions: { output: { entryFileNames: 'app.js', assetFileNames: 'app[extname]' } } } });
