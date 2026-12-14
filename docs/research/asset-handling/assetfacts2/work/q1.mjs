// usage: node work/q1.mjs <gif> <outdir>   (run from assetfacts2)
import sharp from 'sharp'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import ffmpegStatic from 'ffmpeg-static'
import { convert } from '@ozymandias724/aviphy'
const [,, gif, out] = process.argv
const avifenc = 'node_modules/@ozymandias724/aviphy/bin/darwin-arm64/avifenc'
const rows = []
async function time(name, fn) {
  const t = performance.now(); await fn(); const ms = performance.now() - t
  const f = `${out}/${name}`; rows.push([name, fs.statSync(f).size, Math.round(ms)])
}
rows.push(['original.gif', fs.statSync(gif).size, 0])
await time('sharp-webp-default.webp', () => sharp(gif, { animated: true }).webp().toFile(`${out}/sharp-webp-default.webp`))
await time('sharp-webp-effort6.webp', () => sharp(gif, { animated: true }).webp({ effort: 6 }).toFile(`${out}/sharp-webp-effort6.webp`))
await time('aviphy-default.avif', () => convert({ input: gif, output: `${out}/aviphy-default.avif`, logLevel: 'silent' }))
const ff = (...a) => execFileSync(ffmpegStatic, ['-hide_banner', '-loglevel', 'error', '-y', '-i', gif, ...a], { stdio: 'inherit' })
// GIF -> y4m 4:2:0 (fps from GIF timing), then bundled avifenc
await time('avifenc-q50-s6.avif', () => {
  ff('-pix_fmt', 'yuv420p', '-f', 'yuv4mpegpipe', `${out}/frames.y4m`)
  execFileSync(avifenc, ['-q', '50', '-s', '6', `${out}/frames.y4m`, `${out}/avifenc-q50-s6.avif`], { stdio: 'ignore' })
})
await time('ffmpeg-aom-crf30.avif', () => ff('-c:v', 'libaom-av1', '-crf', '30', '-cpu-used', '6', '-pix_fmt', 'yuv420p', '-f', 'avif', `${out}/ffmpeg-aom-crf30.avif`))
await time('ffmpeg-svt-crf35.avif', () => ff('-c:v', 'libsvtav1', '-crf', '35', '-preset', '8', '-pix_fmt', 'yuv420p', '-f', 'avif', `${out}/ffmpeg-svt-crf35.avif`))
await time('ffmpeg-svt-crf35.mp4', () => ff('-an', '-c:v', 'libsvtav1', '-crf', '35', '-preset', '8', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/ffmpeg-svt-crf35.mp4`))
await time('ffmpeg-x264-crf23.mp4', () => ff('-an', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/ffmpeg-x264-crf23.mp4`))
await time('ffmpeg-x264-crf28.mp4', () => ff('-an', '-c:v', 'libx264', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/ffmpeg-x264-crf28.mp4`))
fs.rmSync(`${out}/frames.y4m`)
for (const [n, b, ms] of rows) console.log(n.padEnd(26), String(b).padStart(9), 'B', String(ms).padStart(7), 'ms')
