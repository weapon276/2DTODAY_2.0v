# RESUMEN-V2.md — 2DTODAY v2.0 (13 dic 2026)

Proyecto completo, listo para subir a GitHub y desplegar en Vercel.
**No se publicó ni se subió nada** a GitHub/Vercel.

## Conteos reales de la limpieza

Fuente: proyecto real `cintia-main` (`dataset_eventbrite.json` y
`lugares.json`). Script: `scripts/limpiar-datos.py`.
Informe guardado en `scripts/informe-limpieza.json`.

### Eventos

| Concepto | Cantidad |
|---|---|
| Eventos en el dataset original | 2,055 |
| Eliminados: fecha vacía o inválida (ej. `8579-01-33`) | 445 |
| Eliminados: fuera de Jalisco (Lima 218, Madrid, Barcelona, Londres, etc.) | 266 |
| Eliminados: sin coordenadas en Jalisco (1,388 eventos del origen no traen lat/lon; de los que pasaron los filtros anteriores, 685) | 685 |
| Eliminados: duplicados (mismo nombre + fecha + recinto) | 126 |
| **Eventos limpios en `eventos.json`** | **533** |

Por categoría (corregida por palabras clave, sin inventar):

| Categoría | Eventos |
|---|---|
| events | 311 |
| theatre | 155 |
| museum | 49 |
| stadium | 10 |
| festival | 5 |
| movie_theater | 3 |

Por ciudad: Guadalajara 311, Zapopan 221, Tlaquepaque 1.
Rango de fechas: 2026-01-01 a 2027-11-10 (incluye eventos permanentes
del origen con fecha 2026-01-01, como KidZania).

**Qué se eliminó y por qué:** todo lo anterior se eliminó porque no
se puede poner en el mapa (sin coordenadas verificables), no es de
Jalisco, no tiene fecha válida o es un duplicado del scraper. Las
coordenadas, horas, imágenes y URLs **no se inventaron**: si no venían,
quedaron vacías o como venían. El `venue_name` corrupto del scraper
(texto de navegación como "Vinculación educativa…") se vació, no se
sustituyó.

### Lugares

| Concepto | Cantidad |
|---|---|
| Lugares en el original | 118 |
| Eliminados: sin coordenadas | 3 |
| Eliminados: duplicados | 1 |
| **Lugares limpios en `lugares.json`** | **114** |

Por categoría: monument 58, museum 30, library 25, theatre 1.
Corrección del mapeo forzado de la demo: Teatro Degollado ahora es
`theatre` (antes "Monumentos"). Conjunto Santander y C3 Stage no están
en el `lugares.json` original, así que no aparecen inventados: llegarán
con la extracción Overpass precalculada (ver README).

### Carreras (`carreras.json`, 2)

1. **Circuito de las Estaciones — Invierno Guadalajara 2026**,
   dom 2026-12-13 06:30–09:00, Estadio Akron (20.68184, -103.4631),
   Zapopan. Datos verificados del evento en `eventos.json`: salida y
   meta en Estadio Akron, 15 km 06:30, 10 km 06:40, 5 km 06:50.
   **Recorrido por calles: por confirmar.** El organizador no publicó
   el recorrido ni los cierres por calle, así que `route` está vacío,
   `streets` vacío y `start_street`/`end_street` dicen "por confirmar".
   En la app solo se muestra el pin del recinto. **No se inventó
   ninguna calle, distancia ni horario de cierre.**
2. **Carrera ejemplo 2K — Av. Chapultepec (demo)**, dom 2026-12-13
   07:00–10:00. Es el ejemplo de la demo, **no una carrera publicada**:
   5 tramos (Av. Chapultepec Sur ×2, Av. Hidalgo, C. Marsella,
   Av. La Paz), 14 puntos giro por giro, distancia calculada de la
   geometría **2.19 km** (suma de tramos 2.19 km, coincide).
   Cierres 07:00–10:00 son la ventana de ejemplo de la demo.

Validación: `python3 scripts/validar-carreras.py` → 0 errores, 1 aviso
(el Circuito, ruta por confirmar).

### Publicidad

`publicidad.json`: 1 anuncio migrado, "Tu Marca en el Corazón de
Guadalajara", `is_sponsored: true`, `sponsor_level: gold`,
`start_date: ""` (se quitó la fecha ficticia 2030-01-01 como evento).

### SEO

- Páginas generadas en `dist-seo/`: **318** (200 de eventos, 114 de
  lugares, 4 hubs: hoy, fin-de-semana, conciertos, bazares).
- URLs en `public/sitemap.xml`: **325** (318 + `/` + 6 legales, 0
  duplicadas). Hub **hoy**: 42 eventos (13 dic 2026). **Bazares: 0
  eventos futuros** — solo hay 1 bazar en el JSON (28 nov 2026, ya
  pasado); la página dice honestamente que no hay bazares publicados.
- **95 eventos futuros posteriores a 2027-02-20 no tienen página**
  (límite `MAX_PAGINAS_EVENTOS = 200` en el script).
- 6 páginas legales en `legal/` con **9 huecos `[COMPLETAR]`**
  (nombre del responsable / razón social; cookies además analítica y
  red publicitaria). No publicarlas hasta completarlos.

## Verificación realizada

- `node --check` de todos los JS (`js/*`, `api/*`, `sw.js`): OK.
- `python3 -m py_compile scripts/*.py`: OK.
- `python3 scripts/validar-carreras.py`: 0 errores, 1 aviso.
- JSON válidos: `eventos.json` (533), `lugares.json` (114),
  `carreras.json` (2), `publicidad.json` (1), `manifest.json`,
  `vercel.json`.
- Sin claves en el repo: búsqueda de claves de Google/Ticketmaster en
  `index.html`, `js/` y `styles/` sin resultados. Sin `wrangler.json`
  ni `index.js` de Cloudflare en el proyecto.
- `vercel.json`: rewrites de SEO corregidos a `dist-seo/*/index.html`
  y rewrites limpios para las 6 legales (`/aviso-de-privacidad`, etc.).

## Fusión final 14 dic 2026

Restaurado del original validado (en vivo = zip, 279,757 bytes):
sidebar-top centrada, header menu/tema/favoritos/tune, categorías con
submenú, `toggleEscapaditas()`, `toggleHelpPanel()`,
`toggleDateFilterPanel(event)` con calendario de rango funcional,
festivos dinámicos (19 temas, banner + confetti + splash), modales
exactos como la imagen de Alan (hero, corazón blanco, X negra,
Cómo llegar/Compartir, AUDIENCIA, ACCESIBILIDAD, Más Detalles verde),
iconos de audiencia/accesibilidad profesionales y favoritos exactos
con push corregido a Vercel sin Cloudflare.

Mantenido de la v2: mapa propio MapLibre+OpenFreeMap, iconos y colores
v2, pines dinámicos, carreras calle por calle, publicidad patrocinada,
SEO 318 páginas / sitemap 325, push Vercel, PWA sw v8, datos
533 eventos / 114 lugares / 2 carreras, Laragon subcarpeta con rutas
relativas, imágenes limpias sin 403.

Verificación: `node --check` en todos los JS; funciones originales
presentes en DOM y JS; servido en subcarpeta `/2d2.0/` con 200 en
index, manifest, icon-192, js/app.js, js/festivos.js, js/audiencia.js,
eventos.json, carreras.json, styles y sw.js; lógica festiva y de
audiencia probada en Node (14 dic = posadas).

Pendientes honestos: rotar claves Google/Ticketmaster antes de publicar;
nombre del responsable en legales (9 huecos); VAPID+KV en Vercel para
push real (en Laragon avisa y guarda el favorito); cron 15 min puede
exigir Vercel Pro; Escapaditas sigue con `ESCAPADITAS_ENABLED = false`
como en el original, con vista previa funcional; ruta del Circuito de
las Estaciones por confirmar; no se probó en navegador real del usuario.

## Actualización 15 dic 2026

Corregido sin quitar nada: calendario solo cierra con Done (ESC cancela),
toggleSidebar funcional en todos los tamaños + clic fuera/mapa en móvil,
categorías compactas PWA, botón de vista centrado con menú animado
Ver Guadalajara/Jalisco, footer compacto con solo anuncios de
publicidad.json, tema claro por defecto.

Nuevo: botón “Armar mi Perfect Day” → perfectday/ con cuestionario completo
y planes reales (mapa MapLibre, ruta punteada, pines numerados, Más planes,
guardar en localStorage/favoritos); escapadas.json [] con panel de solo
tours patrocinados y mensaje honesto si no hay; rutas-de-comida.json [] con
categoría extra y motor de rutas por paradas (sin inventar negocios);
publicidad patrocinada con pin dorado/etiqueta en mapa, footer, lista y
sugerencia etiquetada en Perfect Day.

SEO regenerado 15 dic 2026: 533 páginas de eventos (cada evento su link
canónico /eventos/<slug>/, /<slug> también resuelve), 114 lugares, 4 hubs,
/perfectday y 6 legales = 659 URLs en sitemap raíz/public; robots.txt raíz;
ads.txt raíz/public con TODO de pub-ID confirmado (no inventado).

Pendientes honestos: tours patrocinados y rutas de comida aún sin datos
reales pagados (archivos vacíos con plantilla en README); precios de muchos
lugares/eventos no publicados (“Precio sin publicar”); destinos Perfect Day
fuera de Guadalajara/Jalisco sin datos completos; ads.txt falta pub-ID
confirmado; rotar claves y responsable legal siguen pendientes; no probado
en el navegador real de Alan (Ctrl+Shift+R por sw v9).
