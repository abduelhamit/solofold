import subsetFont from 'subset-font'
import fs from 'node:fs'
const [,, css, gf, outDir] = process.argv
const ranges = Object.fromEntries([...fs.readFileSync(css, 'utf8').matchAll(/\/\* inter-([a-z-]+)-wght-normal \*\/[^}]*unicode-range: ([^;]+);/g)].map(m => [m[1], m[2]]))
const toText = r => r.split(',').flatMap(p => { const [a, b = a] = p.trim().slice(2).split('-').map(h => parseInt(h, 16)); return Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)) }).join('')
const src = fs.readFileSync(gf)
for (const [k, r] of [['latin', ranges.latin], ['union', ranges.latin + ',' + ranges['latin-ext']]]) {
  const o = await subsetFont(src, toText(r), { targetFormat: 'woff2', variationAxes: { opsz: 14 }, noLayoutClosure: true })
  console.log(k, 'noLayoutClosure', o.length); fs.writeFileSync(`${outDir}/gf-${k}-nlc.woff2`, o)
  fs.writeFileSync(`${outDir}/gf-${k}.woff2`, await subsetFont(src, toText(r), { targetFormat: 'woff2', variationAxes: { opsz: 14 } }))
}
