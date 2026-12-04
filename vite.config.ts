import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-vanilla-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const jsSrc = path.resolve(__dirname, 'js');
          const jsDist = path.resolve(distDir, 'js');
          if (fs.existsSync(distDir) && fs.existsSync(jsSrc)) {
            fs.cpSync(jsSrc, jsDist, {recursive: true, force: true});
          }
          const assetsSrc = path.resolve(__dirname, 'assets');
          const assetsDist = path.resolve(distDir, 'assets');
          if (fs.existsSync(distDir) && fs.existsSync(assetsSrc)) {
            fs.cpSync(assetsSrc, assetsDist, {recursive: true, force: true});
          }
          const zipSrc = path.resolve(__dirname, 'laptopiq-website.zip');
          const zipDist = path.resolve(distDir, 'laptopiq-website.zip');
          if (fs.existsSync(distDir) && fs.existsSync(zipSrc)) {
            fs.copyFileSync(zipSrc, zipDist);
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          dashboard: path.resolve(__dirname, 'dashboard.html'),
          search: path.resolve(__dirname, 'search.html'),
          details: path.resolve(__dirname, 'details.html'),
          compare: path.resolve(__dirname, 'compare.html'),
          recommendations: path.resolve(__dirname, 'recommendations.html'),
          about: path.resolve(__dirname, 'about.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
