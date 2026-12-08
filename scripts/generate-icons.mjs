/**
 * Genera la marca y los iconos de la PWA a partir del logo oficial de
 * Financ-ING. Uso: npm run icons
 *
 * Requiere ImageMagick (`magick`) en el PATH. El logo original vive en
 * `public/brand/financ-ing-logo.jpg`; de él se recorta el símbolo (sin el
 * wordmark) para que siga siendo legible en 16–192 px.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'public/brand/financ-ing-logo.jpg')
const ICONS = join(ROOT, 'public/icons')
const TMP = join(ROOT, 'node_modules/.cache/financ-ing-icons.png')

const magick = (args) => execFileSync('magick', args, { stdio: 'inherit' })

mkdirSync(ICONS, { recursive: true })
mkdirSync(dirname(TMP), { recursive: true })

// 1. Recorte del símbolo: elimina el wordmark y el margen exterior.
magick([SOURCE, '-crop', '570x570+220+170', '+repage', '-resize', '512x512', TMP])

// 2. Iconos con esquinas redondeadas (192 y 512).
for (const [size, file, radius] of [
  [192, 'icon-192.png', 42],
  [512, 'icon-512.png', 112],
]) {
  const last = size - 1
  magick([
    TMP,
    '-resize',
    `${size}x${size}`,
    '(',
    '+clone',
    '-fill',
    'black',
    '-colorize',
    '100',
    '-fill',
    'white',
    '-draw',
    `roundrectangle 0,0 ${last},${last} ${radius},${radius}`,
    ')',
    '-alpha',
    'off',
    '-compose',
    'CopyOpacity',
    '-composite',
    join(ICONS, file),
  ])
  console.log(`ok icons/${file}`)
}

// 3. Maskable: el símbolo ocupa el 70 % central sobre el verde de la marca.
magick([
  TMP,
  '-resize',
  '358x358',
  '-background',
  '#0e4831',
  '-gravity',
  'center',
  '-extent',
  '512x512',
  join(ICONS, 'icon-maskable-512.png'),
])
console.log('ok icons/icon-maskable-512.png')

// 4. iOS: cuadrado completo (el sistema aplica su propio redondeo).
magick([
  TMP,
  '-resize',
  '180x180',
  '-background',
  '#0e4831',
  '-gravity',
  'center',
  '-extent',
  '180x180',
  join(ICONS, 'apple-touch-icon.png'),
])
console.log('ok icons/apple-touch-icon.png')

// 5. Favicon SVG con el PNG de 64 px incrustado (funciona sin conexión).
const faviconPng = join(dirname(TMP), 'favicon-64.png')
magick([
  TMP,
  '-resize',
  '64x64',
  '(',
  '+clone',
  '-fill',
  'black',
  '-colorize',
  '100',
  '-fill',
  'white',
  '-draw',
  'roundrectangle 0,0 63,63 14,14',
  ')',
  '-alpha',
  'off',
  '-compose',
  'CopyOpacity',
  '-composite',
  faviconPng,
])
const base64 = readFileSync(faviconPng).toString('base64')
writeFileSync(
  join(ROOT, 'public/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Financ-ING">\n  <image width="64" height="64" href="data:image/png;base64,${base64}"/>\n</svg>\n`,
)
console.log('ok favicon.svg')
