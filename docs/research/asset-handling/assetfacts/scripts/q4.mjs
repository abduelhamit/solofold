import sharp from 'sharp'
import fs from 'node:fs'
import zlib from 'node:zlib'
const [,, input, outDir] = process.argv
console.log('sharp', sharp.versions, 'heif:', JSON.stringify(sharp.format.heif))
const png = fs.readFileSync(input)
async function enc(opts, runs = 3) {
  let best = Infinity, buf
  for (let i = 0; i < runs; i++) { const t = performance.now(); buf = await sharp(png).avif(opts).toBuffer(); best = Math.min(best, performance.now() - t) }
  console.log('avif', JSON.stringify(opts), 'bytes', buf.length, 'best ms', best.toFixed(0))
  return buf
}
await enc({}) // default quality 50, effort 4
await enc({ effort: 9 }, 2)
const q50 = await enc({ quality: 50 })
await enc({ quality: 60 })
await enc({ quality: 50, effort: 9 }, 1)
await enc({ quality: 60, effort: 9 }, 1)
await enc({ lossless: true }, 1)
await enc({ lossless: true, effort: 9 }, 1)
fs.writeFileSync(outDir + '/q50.avif', q50)
console.log('png bytes', png.length, 'webp q75 bytes', (await sharp(png).webp().toBuffer()).length)
// Q5
const b64 = 'data:image/avif;base64,' + q50.toString('base64')
const packed = zlib.deflateRawSync(Buffer.from(b64), { level: 9 }).toString('base64')
console.log('Q5 avif', q50.length, 'dataURI', b64.length, (b64.length / q50.length).toFixed(3), 'packed(deflate9+b64)', packed.length, (packed.length / q50.length).toFixed(3))
// animated: make a 3-frame GIF
const frames = [255, 0, 128].map(r => sharp({ create: { width: 64, height: 64, channels: 4, background: { r, g: 100, b: 50, alpha: 1 } } }).png().toBuffer())
const gif = await sharp(await Promise.all(frames), { join: { animated: true } }).gif({ delay: 100 }).toBuffer()
const gm = await sharp(gif, { animated: true }).metadata(); console.log('gif pages', gm.pages)
const webp = await sharp(gif, { animated: true }).webp().toBuffer()
console.log('anim webp pages', (await sharp(webp, { animated: true }).metadata()).pages)
try { const a = await sharp(gif, { animated: true }).avif().toBuffer(); const m = await sharp(a, { animated: true }).metadata(); console.log('anim avif bytes', a.length, 'pages', m.pages, 'height', m.height) } catch (e) { console.log('anim avif error:', e.message) }
