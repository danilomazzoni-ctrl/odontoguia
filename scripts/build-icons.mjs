/**
 * Gera os ícones PNG do PWA a partir do SVG minimalista (Grafite & Bronze).
 * Uso: npm run icons
 */
import sharp from 'sharp'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const out = new URL('../public/icons/', import.meta.url)
mkdirSync(out, {recursive: true})

const mark = (size, pad) => {
  const s = size, c = s / 2, r = (s / 2) - pad
  const r2 = r * 0.56
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="#1C1E21"/>
  <g fill="none" stroke="#A88F7A" stroke-width="${Math.max(1.5, s / 64)}" stroke-linejoin="round">
    <path d="M${c} ${c - r} L${c + r} ${c} L${c} ${c + r} L${c - r} ${c} Z"/>
    <path d="M${c} ${c - r2} L${c + r2} ${c} L${c} ${c + r2} L${c - r2} ${c} Z" opacity=".55"/>
  </g>
  <circle cx="${c}" cy="${c}" r="${s / 40}" fill="#A88F7A"/>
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
