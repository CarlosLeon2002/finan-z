# Financ-ING

PWA personal para organizar tu dinero: registra tu ingreso, reparte tus gastos,
crea metas de ahorro con plazo y forma de ahorro, y recibe un consejo cada día.
**Sin cuentas, sin nube, sin rastreo**: todo vive en el `localStorage` del
dispositivo y la app funciona sin conexión.

## Funciones

- **Presupuesto del ingreso**: monto neto, frecuencia de cobro (semanal,
  quincenal, mensual o cada N días) y categorías personalizables (emoji, color,
  monto) con una gráfica interactiva de distribución. Cada cambio se refleja al
  instante y también se sincroniza entre pestañas abiertas.
- **Ingresos fijos o variables**: el modo fijo mantiene un único presupuesto;
  el modo variable crea un presupuesto independiente por mes (`YYYY-MM`) con su
  propio ingreso y categorías. Cambiar de mes nunca altera los demás.
- **Gráficas**: la principal se elige en Ajustes entre cuatro estilos —**Dona**,
  **Barras** (ranking), **Medidor** (% asignado) y **Apilada** (ingreso
  dividido)— con degradados, animaciones suaves y tooltips flotantes. Se
  complementan con anillos de progreso, sparklines y barras de aportes.
- **Metas de ahorro**: objetivo predefinido (vehículo, teléfono, herramientas,
  inversiones, etc.) o personalizado; plazo por fechas o por número de cobros;
  formas de ahorrar con base real adaptadas al plazo; proyección de la fecha de
  cumplimiento, aportes con atajos de “aporte sugerido” y “completar meta”, y
  celebración con confeti al llegar al 100 %.
- **Avisos útiles**: aparecen cuando el presupuesto queda en negativo, falta el
  ingreso, la asignación supera el 90 %, una meta consume demasiado ingreso o el
  plazo ya venció. Cada aviso sugiere hasta dos formas de ahorrar alternativas.
- **Consejo diario**: una idea por día, junto a una frase y una biblioteca de
  consejos inspirados en libros y conversaciones sobre dinero.
- **Ajustes**: idioma (español hispanoamericano / inglés de EE. UU.), moneda,
  copias `.txt` que se comprueban antes de restaurar, repetición de la
  introducción, reinicio de datos e instalación como app (PWA).

## Novedades de la versión 1.4.0

- **Android primero**: toda la app vive en una columna móvil centrada
  (también en escritorio), con áreas seguras, `theme-color` sincronizado
  con el acento (verde y V-Rock), campos de 48px y 16px sin auto-zoom y
  objetivos táctiles de 44px o más en toda la interfaz.
- **Presupuesto alrededor del dinero disponible**: arriba de todo, un
  resumen grande y tocable —Ingreso / Asignado / Disponible— abre la hoja
  del monto (primera vez y cada actualización, sin bajar a buscar). La
  gráfica queda sola como hero, sin nada flotando encima.
- **Monedas secundarias**: equivalencias opcionales frente a la principal
  (códigos internacionales o etiquetas propias, tasa manual por moneda),
  visibles en Resumen y Presupuesto sin tocar los cálculos. Redondeo
  configurable (automático, unidades, centésimas o exacto a 4 decimales) y
  máximo 4 decimales al escribir montos en secundaria —incluida la
  corrección de tasas como «0,027», que antes se guardaba como 27—.
- **Selector de moneda al editar**: gastos, metas y aportes pueden
  escribirse en la principal o en cualquier secundaria guardada; la
  conversión usa la tasa vigente y el monto se guarda siempre en la moneda
  principal, así la sincronía de ahorros y las copias anteriores no cambian.
- **Gráficas sin solapes**: las porciones menores al 2 % se agrupan en
  «Otros», la dona muestra una lectura central única al seleccionar, el
  tooltip se cierra al desplazar o tocar fuera, y el ranking son filas
  limpias que nunca se recortan. La tarjeta «Mi presupuesto» del inicio ya
  no desborda: el gasto mayor va en una pastilla compacta.
- **Ajustes agrupado**: secciones colapsables con resumen del estado
  actual (idioma/moneda, secundarias, apariencia, gráficas, consejos,
  copias .txt, datos y aplicación) y accesos rápidos arriba de todo.

## Novedades de la versión 1.3.3.6

- **Ingreso al toque, sin bajar**: tocar el ingreso en la barra del mes
  abre una hoja enfocada solo para el monto (con el próximo cobro como
  referencia). La gráfica sigue siendo la protagonista y la configuración
  completa se mantiene plegada al final. Si el mes aún no existe, la hoja
  lo crea desde ahí.
- **Pulido móvil (360–430px)**: objetivos táctiles de 44px en controles
  segmentados, chips de filtro, idioma, botones de mes, estado de pago e
  inputs de filtro —sin cambiar el escritorio—; sin scroll horizontal.
- **Gráfica hero en pantallas chicas**: alto mínimo real del canvas y
  leyenda más baja y desplazable en móvil, para que el resumen no empuje
  el desglose fuera de la vista.
- **Aire inferior**: el contenido suma espacio sobre el dock/FAB (con
  área segura) para que la última fila nunca quede tapada al final.

## Novedades de la versión 1.3.3.4

- **Presupuesto intuitivo**: cada gasto se marca pagado/pendiente con un
  botón píldora con texto (ya no un círculo ambiguo); el nombre del gasto
  abre su edición; el monto muestra el lápiz de «editable»; los botones del
  mes son círculos con borde evidentes.
- **Menos botones repetidos**: un solo «Agregar categoría» (junto a la
  lista), pista de interacción bajo el título de la gráfica, filtros con
  icono, y el plegado de gastos con texto («Ocultar/Mostrar gastos»).
- **Ahorros vinculados accionables**: la fila bloqueada se toca para ir a
  Ahorrar y dice a dónde lleva; la configuración de ingreso muestra el modo
  actual y un botón «Editar» visible.

## Novedades de la versión 1.3.3.3

- **Copia protegida con contraseña**: al descargar la copia .txt puedes
  cifrarla (AES-256-GCM); el archivo no deja ver tus números en claro y al
  restaurarla la app pide la contraseña. Sin contraseña sigue funcionando
  como antes, y la app lo advierte.
- **Cabeceras de seguridad**: CSP estricta (sin scripts en línea: el tema
  inicial vive en `theme-init.js`), `nosniff` y `Referrer-Policy` en el
  build servido y en `public/_headers` para hosts estáticos.
- **Dependencias al día**: Vite y el resto dentro de rango actualizados
  (la auditoría de producción queda en cero), y el logo fuente salió de
  `public/` para no ensuciar el build.

## Novedades de la versión 1.3.3.2

- **Auditoría móvil**: sin desborde horizontal a 320px en Presupuesto; la
  barra del mes ya no trunca la fecha de cobro.
- **FAB que estorba menos**: más chico, con el glifo en ámbar sobre la
  superficie del tema (contraste correcto en verde y V-Rock) y se oculta al
  bajar con el scroll, volviendo al subir.
- **La gráfica manda**: los avisos van debajo de ella y recomiendan un solo
  método, sin texto cortado; el estado Pagado/Pendiente usa tonos de texto
  con contraste AA y la leyenda se desvanece abajo para insinuar el scroll.
- **Detalles finos**: el saludo ya no se parte en el guion a 360px; las
  etiquetas segmentadas no se truncan a 320px; el icono maskable no tiene
  esquinas blancas; con exceso, el centro de la gráfica no resta en negativo;
  el catálogo de métodos abre con tres y despliega el resto a pedido; y la
  copy quedó sin «al instante», exclamaciones de más ni emojis de relleno.

## Novedades de la versión 1.3.3.1

- **Remaster visual**: Ahorrar y Presupuesto como una libreta abierta
  —secciones con aire y filetes en vez de tarjetas uniformes—, con la meta
  más próxima destacada y los gastos como lista corrida.
- **Una sola puerta para el consejo**: el botón flotante de la esquina (o el
  aviso automático al abrir un día nuevo) abre la única tarjeta del consejo
  del día. En Ajustes se apagan por separado el aviso automático y el botón.
- **Presupuesto corto y en orden**: barra de mes única, gráfica protagonista
  a todo ancho —sin repetir ingreso/asignado/disponible ni el aviso de
  exceso—, gastos en filas compactas de una línea y todo lo demás (modo,
  ingreso del mes, fechas de cobro) plegado al final. El desglose también se
  puede plegar.
- **Filtros compactos**: chips de una fila en Ahorrar y barra plegable con
  contador de activos en Presupuesto.
- **Gráficas con más peso**: anillo y medidor más llenos, cifra central mayor
  con el disponible debajo, barra apilada más alta, ranking con barras
  completas y leyendas con marcas verticales. El tooltip ya no se queda
  flotando al hacer scroll o tocar fuera.
- **Logo sin costuras y textos naturales**: iconos PWA y favicon desde un
  solo recorte continuo, con un único radio en cada superficie; mensajes más
  cortos en español e inglés.

## Novedades de la versión 1.3.0

- **Nueva identidad Financ-ING**: nombre, logo, favicon, manifest PWA y textos
  actualizados con la nueva marca.
- **Ahorros vinculados al presupuesto**: cada aporte a una meta aparece como
  movimiento bloqueado en la partición del mes; solo se edita desde Ahorrar.
- **Checklist de pagos**: marca cada gasto como pagado o pendiente con
  confirmación visual inmediata.
- **Filtros y orden**: busca por nombre y filtra por categoría, estado de pago,
  fecha o monto (ascendente y descendente).
- **Gráficas para muchos datos**: las categorías pequeñas se agrupan en “Otros”
  y las leyendas son desplazables e interactivas.
- **Compatibilidad**: las copias de versiones anteriores siguen restaurándose y
  los datos guardados se completan sin perder información.

## Novedades de la versión 1.2.1

- Nueva marca: logo centrado, favicon e iconos de instalación actualizados.
- Paleta principal verde, con contraste comprobado en modo claro y oscuro.
- Textos más naturales en la introducción, los ajustes, las copias y los avisos.

## Novedades de la versión 1.2

- Introducción de cinco pasos, con opción de saltar y aviso claro sobre dónde se
  guardan los datos.
- Copia `.txt` legible que se valida antes de restaurar.
- Presupuestos mensuales independientes para ingresos variables.
- Panel con saludo según la hora, avisos útiles y estado vacío por mes.
- Navegación con color propio por sección y brillo suave en el icono activo.
- Tema **V-Rock** renovado: rosa pastel, cálido y profesional.

## Comandos

| Comando           | Qué hace                                            |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo con HMR                      |
| `npm run build`   | Type-check (`tsc -b`) + build de producción con PWA |
| `npm run preview` | Sirve el build de producción en local               |
| `npm run lint`    | Oxlint sobre todo el código                         |
| `npm run icons`   | Regenera los iconos PNG del manifest                |
| `npm run smoke`   | Smoke test funcional (Puppeteer) sobre el preview   |
| `npm run capture` | Capturas de la UI en varios temas (revisión visual) |

## Estructura

```
src/
├── app/          Estado global, i18n y router (por hash, sin dependencias)
├── charts/       Registro de Chart.js, tema claro/oscuro y visualizaciones
│                 (dona, barras, medidor, apilada, anillos, sparklines)
├── components/   UI genérica (ui/), marca (brand/) y layout (layout/AppShell)
├── domain/       Lógica pura: metas, presupuesto, ingreso, meses, avisos,
│                 formas de ahorrar y consejos
├── features/     Pantallas: dashboard, partition, savings, tips, settings,
│                 onboarding (idioma + introducción), copias y restauración
├── hooks/        Utilidades de entrada reutilizables
├── i18n/         Diccionarios es-419 / en-US, formato y tipado de claves
├── lib/          Helpers de fechas, ids y clases (cn)
├── storage/      Lectura/escritura del registro único en localStorage
├── theme/        Presets de acento y provider de tema (claro/oscuro/auto)
└── types/        Tipos compartidos (schema v1)
```

## Decisiones de arquitectura (y por qué)

- **Un único registro en `localStorage`** (`finanzas-personales::state`): leer y
  escribir un objeto completo es más simple, más rápido y más fácil de exportar
  que múltiples claves sueltas; el schema versionado (`schema: 1`) deja la puerta
  abierta a migraciones.
- **Router por hash sin librería**: cinco rutas (`#/home`, `#/savings`,
  `#/partition`, `#/tips`, `#/settings`) no justifican la dependencia de un
  router; con `hashchange` alcanza y funciona igual en file:// y en caché.
- **Contextos separados de sus providers** (`app/state.ts` + `app/StateProvider.tsx`,
  `app/i18n.ts` + `app/I18nProvider.tsx`, `theme/theme.ts` + `theme/ThemeProvider.tsx`):
  los componentes consumen hooks desde el módulo de contexto, lo que preserva el
  Fast Refresh de Vite.
- **i18n propio y tipado**: `es-419.ts` es la fuente de verdad; `en-US.ts` se
  declara como `typeof es419`, así que agregar o renombrar una clave en español
  rompe la compilación si falta en inglés.
- **Estado que se ajusta durante el render** (patrón `prevKey`) en los diálogos
  y en `useNumberInput`: limpiar el formulario al abrir/cambiar de registro sin
  efectos que disparen renders en cascada.
- **Iconos generados sin dependencias** (`scripts/generate-icons.mjs`): escribe
  PNGs usando el módulo `zlib` nativo; se regeneran con `npm run icons`.

## Sistema de diseño

- **Mobile-first**: barra de navegación inferior flotante en todos los tamaños,
  con iconos grandes, etiqueta, estado activo bien marcado y respeto al área
  segura (notch/home bar). Las gráficas usan alturas responsivas para no
  desbordar en pantallas pequeñas.
- **Tipografía “Precisión Financiera”** (auto-alojada, funciona offline):
  `Space Grotesk` en títulos, `Inter` en el cuerpo y `Outfit` (geométrica,
  cifras tabulares) en las cifras destacadas. Se eligió por su aire limpio y
  moderno, propio de herramientas financieras.
- **Sistema de acentos**: el color de marca vive en `theme/accents.ts` (fuente
  única) y se aplica como tokens `--color-primary*` sobre `<html>`. Hay 8
  presets —Verde Financ-ING (por defecto), V-Rock (rosa pastel), Océano, Menta,
  Violeta, Ámbar, Rosa y Grafito— con versiones claro/oscuro. `onPrimary` se
  calcula por contraste para que el texto de los botones siempre se lea. Las
  gráficas usan la misma paleta. V-Rock y el verde añaden un lavado suave al
  fondo.
- **Modo de tema** claro/oscuro/automático vía `data-theme` en `<html>`; un
  script inline lo aplica antes del primer pintado para evitar parpadeos.

## PWA y privacidad

- `vite-plugin-pwa` genera el manifest y un service worker (Workbox) que cachea
  los assets: la app abre y funciona sin conexión.
- **No hay peticiones de red con datos del usuario.** Ni registro, ni analytics,
  ni sincronización: si borras los datos del navegador o el almacenamiento del
  sitio, desaparecen. Por eso la app insiste en guardar una copia `.txt`; ese
  archivo es la única forma de restaurar la información.

## Stack

Vite · React 19 · TypeScript (strict) · Tailwind CSS v4 · Chart.js +
react-chartjs-2 · canvas-confetti · vite-plugin-pwa · Oxlint
