// usage: node q4.mjs <fontsource-variable css> <var latin woff2> <static 400 latin woff2> <GF Inter[opsz,wght].ttf>
import subsetFont from 'subset-font'
import fs from 'node:fs'
const [,, css, varLatin, static400, gfFull] = process.argv
const ranges = Object.fromEntries([...fs.readFileSync(css, 'utf8').matchAll(/\/\* inter-([a-z-]+)-wght-normal \*\/[^}]*unicode-range: ([^;]+);/g)].map(m => [m[1], m[2]]))
const toText = r => r.split(',').flatMap(p => { const [a, b = a] = p.trim().slice(2).split('-').map(h => parseInt(h, 16)); return Array.from({ length: b - a + 1 }, (_, i) => String.fromCodePoint(a + i)) }).join('')
console.assert(toText('U+41-43,U+20AC') === 'ABC€')
const span = (a, b) => toText(`U+${a.toString(16)}-${b.toString(16)}`)
const sets = { 'ascii U+20-7E': span(0x20, 0x7e), 'latin1 U+20-FF': span(0x20, 0xff), 'fontsource latin range': toText(ranges.latin), 'latin+latin-ext ranges': toText(ranges.latin + ',' + ranges['latin-ext']) }
console.log('latin range:', ranges.latin, '\nlatin-ext range:', ranges['latin-ext'])
for (const [label, file, opts] of [['fontsource-variable latin wght', varLatin, {}], ['GF Inter full, opsz pinned 14', gfFull, { variationAxes: { opsz: 14 } }], ['fontsource static 400 latin', static400, {}]]) {
  const src = fs.readFileSync(file); console.log(`\n${label}: input ${src.length} B`)
  for (const [k, text] of Object.entries(sets)) console.log(' ', k.padEnd(26), String((await subsetFont(src, text, { targetFormat: 'woff2', ...opts })).length).padStart(7), 'B')
}
