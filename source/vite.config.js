import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run build:preview` packs everything into one HTML file that opens on its own.
const singleFile = () => ({
  name: 'single-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const files = Object.values(bundle);
    const html = files.find((f) => f.fileName.endsWith('.html'));
    let body = '';
    let head = '';
    for (const f of files) {
      if (f.type === 'chunk') body += `<script type="module">${f.code.replace(/__VITE_PRELOAD__\w*/g, 'void 0').replace(/<\/script/gi, '<\\/script')}</script>`;
      else if (f.fileName.endsWith('.css')) head += `<style>${f.source}</style>`;
      if (f !== html) delete bundle[f.fileName];
    }
    html.source = html.source
      .replace(/<script type="module"[^>]*><\/script>/g, '')
      .replace(/<link rel="stylesheet"[^>]*>/g, '')
      .replace('</head>', () => `${head}</head>`)
      .replace('</body>', () => `${body}</body>`);
  },
});

export default defineConfig(({ mode }) => {
  const preview = mode === 'preview' || mode === 'share'; // both pack the site into one file
  return {
    base: './',
    plugins: [react(), preview && singleFile()],
    build: {
      outDir: preview ? 'dist-preview' : 'dist',
      emptyOutDir: false, // never clears earlier builds
      assetsInlineLimit: preview ? 100_000_000 : 4096,
      cssCodeSplit: !preview,
      modulePreload: !preview,
      rolldownOptions: preview ? { output: { codeSplitting: false } } : {},
      chunkSizeWarningLimit: 6000,
    },
  };
});
