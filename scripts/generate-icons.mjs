/**
 * Genera los iconos de la PWA y el favicon desde el logo oficial de Financ-ING.
 * Uso: npm run icons
 *
 * Requiere ImageMagick (`magick`) en el PATH. El logo original vive en
 * `assets-src/financ-ing-logo.jpg` (1024×1024, fuera de `public/` para que el
 * build no lo copie a `dist/`): un cuadrado verde redondeado
 * (≈854×854 en +85+85) con el símbolo y el wordmark.
 *
 * Clave del arreglo v1.3.1: cada icono es UN recorte continuo de ese verde.
 * Nada de pegar un cuadrado sobre un fondo de otro tono (se veía la costura en
 * el maskable) ni de hornear esquinas redondeadas en el PNG para que la UI las
 * vuelva a redondear. Los iconos “any” van a sangre completa y el sistema los
 * enmascara; el radio visible se aplica una sola vez en cada superficie:
 * 22 % en la cabecera (CSS) y 22 % en el favicon (clip del SVG).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(ROOT, 'assets-src/financ-ing-logo.jpg')
const ICONS = join(ROOT, 'public/icons')
const CACHE = join(ROOT, 'node_modules/.cache/financ-ing-icons')
const MASTER = join(CACHE, 'master-512.png')

const magick = (args) => execFileSync('magick', args, { stdio: 'inherit' })

mkdirSync(ICONS, { recursive: true })
mkdirSync(CACHE, { recursive: true })

// 1. Maestro a sangre completa: símbolo con ≈12 % de aire, todo dentro del
//    verde original (sin bordes blancos ni costuras de fondo). El recorte
//    llegaría a rozar el wordmark, así que la franja inferior se repinta con
//    verde continuo de la misma zona (columna pura a la izquierda).
magick([SOURCE, '-crop', '680x680+172+115', '+repage', join(CACHE, 'master-raw.png')])
magick([
  SOURCE,
  '-crop',
  '680x32+172+708',
  '+repage',
  '-resize',
  '680x73!',
  join(CACHE, 'green-fill.png'),
])
magick([
  join(CACHE, 'master-raw.png'),
  join(CACHE, 'green-fill.png'),
  '-gravity',
  'south',
  '-geometry',
  '+0+0',
  '-composite',
  '-resize',
  '512x512',
  MASTER,
])

// 2. Iconos “any” 192/512: cuadrados completos; el sistema pone la máscara.
for (const [size, file] of [
  [192, 'icon-192.png'],
  [512, 'icon-512.png'],
]) {
  magick([MASTER, '-resize', `${size}x${size}`, join(ICONS, file)])
  console.log(`ok icons/${file}`)
}

// 3. Maskable: el cuadrado verde completo. El símbolo queda al ≈60 %, dentro
//    de la zona segura circular. Las esquinas del recorte caerían fuera del
//    cuadrado redondeado del logo (triángulos blancos): se rellenan estirando
//    bandas de verde puro de arriba/abajo del mismo logo, sin costura visible.
const maskableBase = join(CACHE, 'maskable-base.png')
magick([SOURCE, '-crop', '854x854+85+85', '+repage', maskableBase])
const fillBand = (crop, resize, gravity) => {
  const band = join(CACHE, 'maskable-band.png')
  const onto = join(CACHE, 'maskable-next.png')
  magick([SOURCE, '-crop', crop, '+repage', '-resize', resize, band])
  magick([maskableBase, band, '-gravity', gravity, '-geometry', '+0+0', '-composite', onto])
  renameSync(onto, maskableBase)
}
// Parche por esquina (170×170): verde puro del borde adyacente, estirado en
// vertical. Horizontalmente conserva la columna de origen en el borde interior.
fillBand('170x60+255+85', '170x170!', 'northwest')
fillBand('170x60+769+85', '170x170!', 'northeast')
fillBand('170x60+85+850', '170x170!', 'southwest')
fillBand('170x60+769+850', '170x170!', 'southeast')
magick([maskableBase, '-resize', '512x512', join(ICONS, 'icon-maskable-512.png')])
console.log('ok icons/icon-maskable-512.png')

// 4. iOS: cuadrado completo (el sistema aplica su propio redondeo).
magick([MASTER, '-resize', '180x180', join(ICONS, 'apple-touch-icon.png')])
console.log('ok icons/apple-touch-icon.png')

// 5. Favicon SVG: PNG de 64 px a sangre completa recortado por el propio SVG
//    con rx=14 (22 %, el mismo radio que usa la cabecera en CSS).
const faviconPng = join(CACHE, 'favicon-64.png')
magick([MASTER, '-resize', '64x64', faviconPng])
const base64 = readFileSync(faviconPng).toString('base64')
writeFileSync(
  join(ROOT, 'public/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Financ-ING">\n  <defs><clipPath id="r"><rect width="64" height="64" rx="14"/></clipPath></defs>\n  <image width="64" height="64" clip-path="url(#r)" href="data:image/png;base64,${base64}"/>\n</svg>\n`,
)
console.log('ok favicon.svg')
