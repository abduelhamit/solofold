import { defineConfig } from 'vite'
export default defineConfig({
  build: { assetsInlineLimit: 0, minify: false },
  plugins: [{
    name: 'probe',
    generateBundle(_, bundle) {
      for (const [k, o] of Object.entries(bundle)) {
        if (o.type === 'asset') console.log('ASSET', k, JSON.stringify({ names: o.names, originalFileNames: o.originalFileNames, size: o.source.length }), k.endsWith('.css') ? '\n' + o.source : '')
        else console.log('CHUNK', k, JSON.stringify({ importedAssets: [...o.viteMetadata.importedAssets] }), '\n' + o.code)
      }
    },
  }],
})
