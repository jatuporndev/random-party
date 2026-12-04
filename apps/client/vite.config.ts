import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5180 },
  build: {
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|scheduler|zustand|use-sync-external-store)\//.test(id)) return 'react';
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react';
          if (id.includes('node_modules/three/')) return 'three';
          if (/node_modules\/(@react-three|postprocessing|n8ao|three-stdlib|maath|@monogrid|troika|camera-controls|meshline|stats-gl)/.test(id)) return 'r3f';
        },
      },
    },
  },
});
