import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'es2022' },
  plugins: [
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      pwaAssets: { image: 'public/favicon.svg', preset: 'minimal-2023' },
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'] },
      manifest: {
        name: 'PuzzlePieces',
        short_name: 'Puzzle',
        description: 'Turn any photo into a jigsaw puzzle.',
        theme_color: '#1b2230',
        background_color: '#1b2230',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        share_target: {
          action: 'share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: { files: [{ name: 'image', accept: ['image/*'] }] },
        },
      },
    }),
  ],
});
