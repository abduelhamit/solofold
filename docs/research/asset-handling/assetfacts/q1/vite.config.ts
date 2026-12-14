import { defineConfig } from 'vite'
export default defineConfig({
  css: { transformer: 'lightningcss' },
  build: { assetsInlineLimit: 0, minify: false },
  plugins: [{
    name: 'probe',
    enforce: 'pre',
    resolveId(id, imp) { if (/\.(png|woff2)/.test(id)) console.log('resolveId', id, 'from', imp && imp.split('/').pop()) },
    load(id) { if (/\.(png|woff2)/.test(id)) console.log('load', id.split('/src/')[1]) },
    generateBundle(_, bundle) {
      for (const [k, o] of Object.entries(bundle)) {
        if (o.type === 'asset') console.log('ASSET', k, JSON.stringify({ names: o.names, originalFileNames: o.originalFileNames, name: o.name, originalFileName: o.originalFileName, size: o.source.length }))
        else console.log('CHUNK', k, o.viteMetadata ? JSON.stringify({importedAssets:[...o.viteMetadata.importedAssets], importedCss:[...o.viteMetadata.importedCss]}) : '')
      }
    },
  }],
})
