import subsetFont from 'subset-font'
import fs from 'node:fs'
const src = fs.readFileSync(process.argv[2])
let ascii = ''; for (let c = 0x20; c < 0x7f; c++) ascii += String.fromCharCode(c)
console.log('input woff2 bytes', src.length)
for (const [label, text] of [['ascii', ascii], ['ascii+Grüße — café', ascii + 'Grüße — café']]) {
  const t = performance.now()
  const out = await subsetFont(src, text, { targetFormat: 'woff2' })
  console.log(label, 'chars', new Set(text).size, 'woff2 bytes', out.length, 'magic', out.subarray(0, 4).toString(), 'ms', (performance.now() - t).toFixed(0))
  if (label === 'ascii') fs.writeFileSync('out/ascii.woff2', out)
}
// still variable?
const out = await subsetFont(src, ascii, { targetFormat: 'sfnt' })
console.log('sfnt has fvar table:', out.includes(Buffer.from('fvar')), 'gvar:', out.includes(Buffer.from('gvar')))
