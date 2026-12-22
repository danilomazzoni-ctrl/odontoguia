/**
 * Gera os ícones PNG do PWA: o dente do portal em verde → lilás.
 * Uso: npm run icons
 */
import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const out = new URL('../public/icons/', import.meta.url)
mkdirSync(out, {recursive: true})

const TOOTH = 'M20.5 13.5C14 13.5 10 18.6 10 25.6c0 6.6 2.6 10.6 4.8 15.6 2.3 5.4 2.6 15.2 6.6 15.9 4 .7 5-7.4 6.6-11.6.9-2.4 2.1-3.8 4-3.8s3.1 1.4 4 3.8c1.6 4.2 2.6 12.3 6.6 11.6 4-.7 4.3-10.5 6.6-15.9 2.2-5 4.8-9 4.8-15.6 0-7-4-12.1-10.5-12.1-4.7 0-7.2 2.7-11.5 2.7s-6.8-2.7-11.5-2.7Z'

/** Dente em traço verde → lilás sobre fundo claro; `pad` é a margem até o desenho. */
const mark = (size, pad) => {
  const s = size, k = (s - 2 * pad) / 48
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="${s}" y2="${s}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#E9F7F0"/><stop offset="1" stop-color="#EEEAFB"/>
    </linearGradient>
    <linearGradient id="ln" x1="10" y1="12" x2="54" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2A9A74"/><stop offset=".55" stop-color="#2B87B0"/><stop offset="1" stop-color="#7C62D6"/>
    </linearGradient>
  </defs>
  <rect width="${s}" height="${s}" fill="url(#bg)"/>
  <g transform="translate(${s / 2} ${s / 2 + k}) scale(${k}) translate(-32 -35.5)">
    <path d="${TOOTH}" fill="#fff" stroke="url(#ln)" stroke-width="2.6" stroke-linejoin="round"/>
  </g>
</svg>`
}

const jobs = [
  ['favicon-32.png', 32, 4],
  ['apple-touch-icon.png', 180, 34],
  ['icon-192.png', 192, 34],
  ['icon-512.png', 512, 90],
  ['icon-maskable-512.png', 512, 150],
]
for (const [name, size, pad] of jobs) {
  await sharp(Buffer.from(mark(size, pad))).png().toFile(fileURLToPath(new URL(name, out)))
  console.log('ok', name)
}
