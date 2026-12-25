import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    build: {
      assetsInlineLimit: 100 * 1024 * 1024,
      cssCodeSplit: false,
      modulePreload: false,
      rollupOptions: {
        output: {
          format: 'iife' as const,
          inlineDynamicImports: true,
        },
      },
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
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
        },
      },
      // Inlines CSS and classic IIFE JS directly into dist/index.html (and copies
      // a ready-to-click PyBitEngine-Docs.html at project root) so the entire app
      // opens identically via double-click (file://) with zero Node.js server and
      // zero internet connection, while still working normally over HTTP/HTTPS.
      {
        name: 'pbe-singlefile-offline-html',
        apply: 'build',
        enforce: 'post',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const indexHtmlPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexHtmlPath)) {
            return;
          }

          let html = fs.readFileSync(indexHtmlPath, 'utf-8');

          // 1. Strip external Google Fonts tags so offline file:// mode makes 0 external requests
          html = html.replace(
            /\s*<link\b[^>]*https?:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/gi,
            '\n'
          );

          // 2. Remove modulepreload hints
          html = html.replace(/\s*<link\b[^>]*rel=["']modulepreload["'][^>]*>\s*/gi, '\n');

          // 3. Inline local stylesheet(s) directly into <head>
          const inlinedFiles: string[] = [];
          html = html.replace(
            /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
            (fullMatch, href: string) => {
              if (/^https?:\/\//i.test(href)) return fullMatch;
              const cleanRel = href.replace(/^\.?\//, '');
              const cssPath = path.join(distDir, cleanRel);
              if (!fs.existsSync(cssPath)) return fullMatch;
              const css = fs
                .readFileSync(cssPath, 'utf-8')
                .replace(/<\/(style)/gi, '<\\/$1');
              inlinedFiles.push(cssPath);
              return `<style>${css}</style>`;
            }
          );

          // 4. Inline local bundle script(s) as classic <script> right before </body>
          const inlineScripts: string[] = [];
          html = html.replace(
            /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*><\/script>/gi,
            (fullMatch, src: string) => {
              if (/^https?:\/\//i.test(src)) return fullMatch;
              const cleanRel = src.replace(/^\.?\//, '');
              const jsPath = path.join(distDir, cleanRel);
              if (!fs.existsSync(jsPath)) return fullMatch;
              const js = fs
                .readFileSync(jsPath, 'utf-8')
                .replace(/<\/(script)/gi, '<\\/$1');
              inlinedFiles.push(jsPath);
              inlineScripts.push(`<script>\n${js}\n</script>`);
              return '';
            }
          );

          if (inlineScripts.length > 0) {
            html = html.replace(/<\/body>/i, () => `${inlineScripts.join('\n')}\n  </body>`);
          }

          fs.writeFileSync(indexHtmlPath, html, 'utf-8');

          // Clean up external files that were inlined
          for (const fp of inlinedFiles) {
            if (fs.existsSync(fp)) {
              fs.unlinkSync(fp);
            }
          }

          // Export ready-to-click standalone offline HTML at workspace root
          const standalonePath = path.resolve(__dirname, 'PyBitEngine-Docs.html');
          fs.writeFileSync(standalonePath, html, 'utf-8');
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: ['.trycloudflare.com', '.devtunnels.ms'],
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
