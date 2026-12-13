# 2DTODAY v2.0

## Probar en tu computadora (sin Vercel)

**No abras `index.html` con doble clic.** El navegador bloquea `file://` los módulos JS, el manifest y los JSON (error CORS `origin null`).

1. En la carpeta del proyecto, haz doble clic en `iniciar.bat` (Windows) o corre `python server.py`.
2. Se abre `http://localhost:8000` — ahí sí carga todo.
3. Si lo abres por error con doble clic, la propia página ahora te muestra ese aviso en vez de quedarse en blanco.
 — Qué hacer hoy en Guadalajara y Jalisco

PWA estática en **GitHub + Vercel**, sin framework, sin VPS, sin Cloudflare.
Base de datos en JSON, mapa propio **MapLibre + OpenFreeMap** con estilo
"2DTODAY", SEO con páginas estáticas, publicidad patrocinada, carreras
calle por calle y notificaciones push en Vercel.

Sitio: https://www.2dtoday.com.mx/ — Contacto: contacto@2dtoday.com.mx

## Qué cambió respecto a v1.0 (cintia-main)

| Tema | v1.0 | v2.0 |
|---|---|---|
| Mapa | Google Maps + Places (10 de 16 categorías vacías, modo oscuro con filtro invert) | MapLibre + OpenFreeMap, estilo propio "2DTODAY" (`js/map-style.js`), modo oscuro real, todo Jalisco |
| Datos | 2,055 eventos sin limpiar (Lima, Madrid, fechas inválidas) | 533 eventos limpios, solo Jalisco (`scripts/limpiar-datos.py`) |
| Categorías | 16 de Google Places, sin Teatro | 20 categorías + filtro Carreras, con icono, color y etiqueta propios |
| SEO | Una sola URL, sin meta description, canonical ni JSON-LD | 318 páginas estáticas + sitemap con 325 URLs, robots.txt, JSON-LD |
| PWA | `theme_color #E76F51`, `orientation: portrait` | `theme_color #1D6A5E`, fondo `#FDFBF7`, `orientation: any` |
| Push | Cloudflare Worker con error de sintaxis en línea 420 (nunca llegaban) | Vercel Functions + Vercel Cron cada 15 min, sin Cloudflare |
| Publicidad | 1 anuncio placeholder con fecha 2030-01-01 | Esquema patrocinado (`is_sponsored`, `sponsor_level`), pin dorado, badge y sección |
| Seguridad | Claves de Google y Ticketmaster en texto plano en el HTML | Sin claves en el frontend ni en el repo; Ticketmaster por `/api/ticketmaster` |

Se respeta todo el diseño original: paleta `#1D6A5E #145247 #2A8C7C
#E6F2F0 #F5B027 #FEF8E7 #E91E63 #FCE4EC #2979FF #E3F2FD #10B981 #D1FAE5`,
fondo `#FDFBF7`, texto `#18181B / #52525B / #A1A1AA`, radios
8/12/16/24/28/999 px, tipografía **Plus Jakarta Sans**, iconos
**Material Symbols Rounded**. Variables dark originales, sin filtro invert.

## Estructura

```
index.html            App principal (PWA, mapa, lista, modales)
styles/styles.css     Estilos, responsive móvil/tablet/escritorio
js/app.js             Lógica: filtros, pines, lista, modales, geolocalización
js/categorias.js      20 categorías + filtro Carreras
js/map-style.js       Estilo propio 2DTODAY sobre el JSON de liberty
js/carreras.js        Pintado de rutas, estados, distancia Haversine
js/push-client.js     Cliente Web Push (Vercel, sin Cloudflare)
sw.js                 Service Worker v6 (push + notificationclick)
manifest.json         PWA corregida
eventos.json          533 eventos limpios (generado, no se edita a mano)
lugares.json          114 lugares (generado por Overpass precalculado)
carreras.json         2 carreras (ver abajo)
publicidad.json       1 anuncio patrocinado migrado
dataset_eventbrite.json  Fuente original sin limpiar (2,055 eventos)
scripts/limpiar-datos.py      Limpieza de eventos y lugares
scripts/validar-carreras.py   Validación de carreras.json
scripts/generar-paginas-seo.py  Páginas estáticas + sitemap
scripts/actualizar-lugares.py   Fusiona respuestas Overpass por zona
scripts/generar-consultas-jalisco.py  16 consultas Overpass por zona
api/push/subscribe.js api/push/unsubscribe.js api/push/send.js
api/cron/push.js      Cron cada 15 min: avisa eventos que empiezan en 1 h
api/ticketmaster.js   Proxy a Ticketmaster (key solo en Vercel)
api/_helpers.js       KV / almacenamiento local (solo desarrollo)
dist-seo/             318 páginas SEO generadas
public/robots.txt public/sitemap.xml
legal/                6 páginas legales (con huecos [COMPLETAR])
.github/workflows/    CI, limpieza+SEO diaria, lugares semanal
```

## Desplegar en Vercel / GitHub (paso a paso)

1. **⚠️ ANTES DE PUBLICAR — rotar ambas claves (obligatorio).** En v1.0
   las claves de Google Maps y de Ticketmaster estaban en texto plano en
   el HTML público. **Rótalas en Google Cloud y en Ticketmaster** y
   borra las viejas. En v2.0 no hay ninguna clave en el repo ni en el
   frontend: se verificó con búsqueda de texto. No vuelvas a pegarlas
   en ningún archivo.
2. Crea el repo en GitHub y sube esta carpeta (rama `main`).
3. En Vercel: **Add New → Project → importa el repo**. Framework: None.
   Build Command: vacío. Output Directory: `.`. Vercel despliega solo
   con cada push a `main`; cada PR genera una URL de preview sin tocar
   la web en vivo.
4. Variables de entorno en Vercel (**Settings → Environment Variables**,
   nunca en el repo; ver `.env.example`):
   - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`: genera con
     `npx web-push generate-vapid-keys`.
   - `VAPID_SUBJECT`: `mailto:contacto@2dtoday.com.mx`
   - `TICKETMASTER_KEY`: clave nueva, ya rotada.
   - `KV_REST_API_URL`, `KV_REST_API_TOKEN`: se crean solas al conectar
     **Storage → Create → KV** en Vercel. Sin ellas, el push devuelve
     503 en producción; en local se usa `data/subscriptions.json`
     (solo desarrollo, ignorado por git).
   - Opcional: `PUSH_ADMIN_TOKEN`, `CRON_SECRET`.
5. Dominio: conecta `www.2dtoday.com.mx` en Vercel → Domains.
6. Prueba: abre la preview, activa avisos, pulsa el botón de prueba
   de push y abre un evento con `?openEvent=<id>`.

## Datos: cómo correr la limpieza y el SEO

```bash
npm install
python3 scripts/limpiar-datos.py --origen . --salida .
python3 scripts/validar-carreras.py
python3 scripts/generar-paginas-seo.py
npm test   # node --check de todos los JS
```

- `limpiar-datos.py` filtra solo Jalisco (Guadalajara, Zapopan,
  Tlaquepaque, Tlajomulco, Tonalá), elimina fechas vacías/inválidas,
  eventos fuera de Jalisco, duplicados por nombre+fecha+recinto y
  venue_name corrupto del scraper. **No inventa** coordenadas, horas,
  imágenes ni URLs. Informe en `scripts/informe-limpieza.json`.
- `generar-paginas-seo.py` genera `dist-seo/`: `/hoy`, `/fin-de-semana`,
  `/conciertos`, `/bazares`, `/eventos/<slug>` (200, límite
  `MAX_PAGINAS_EVENTOS`; 95 eventos futuros posteriores a 2027-02-20
  quedan fuera hasta subir ese límite) y `/lugares/<slug>` (114),
  cada una con meta, canonical y JSON-LD, más `public/sitemap.xml`
  (325 URLs). Los rewrites en `vercel.json` sirven esas rutas limpias.
- Lugares: Overpass **solo precalculado, nunca en vivo por visitante**.
  `scripts/generar-consultas-jalisco.py` genera 16 consultas por zona;
  `scripts/actualizar-lugares.py` las fusiona y deduplica.
  Atribución obligatoria en el mapa: © OpenStreetMap contributors.

## Push, sin Cloudflare

Se retiró el Worker de Cloudflare (`index.js` / `wrangler.json` ya no
existen en este proyecto). Motivo: `index.js` tenía un error de sintaxis
en la línea 420 — un `await writeIndex(...)` duplicado fuera de la
función del cron — y `node --check` fallaba, así que el Worker no se
desplegaba y el cron nunca disparaba. Por eso las notificaciones no
llegaban, además de un cron cada minuto y límites de escritura de KV.

Ahora: Web Push estándar (VAPID) con Vercel Functions
(`api/push/subscribe`, `unsubscribe`, `send`) y Vercel Cron
(`api/cron/push`, cada 15 min, en `vercel.json`) que avisa los eventos
que empiezan en la próxima hora. El frontend tiene "Activar avisos",
"Avísame de este evento" (por evento), botón de prueba y manejo de
permiso denegado. `sw.js` muestra la notificación y al tocarla abre
el evento con `?openEvent=<id>`.

## Publicidad patrocinada

Un negocio patrocinado se marca en el JSON con `is_sponsored: true`,
`sponsor_level: "gold" | "silver"` y `sponsor_name`. La app lo muestra
con pin dorado con anillo y pulso, tarjeta arriba con badge
"Patrocinado" y en el apartado de publicidad (tarjeta "Anúnciate aquí"
y modal con contacto). `publicidad.json` trae el anuncio original
migrado a ese esquema, sin la fecha 2030 como evento (`start_date: ""`).

## Carreras

Ver `carreras.json` y `js/carreras.js`. La ruta se pinta siguiendo la
geometría real calle por calle (GeoJSON LineString, giro por giro),
nunca en línea recta: borde blanco, relleno magenta `#E91E63` en curso,
amarillo `#F5B027` para el tramo seleccionado, punteada antes de
empezar, pin A verde `#1D6A5E` en salida y pin meta magenta en llegada.
Estados **Próxima / En curso / Terminada** según fecha y hora; fuera
de su ventana la ruta se oculta y las calles se liberan. El modal dice
entre qué calles va, tramo por tramo, con distancia real calculada de
la geometría, horarios de cierre por tramo y distancia total.

**Cómo añadir una carrera nueva: solo edita `carreras.json`, sin tocar
código.** Copia una entrada existente y rellena la misma estructura de
evento (`id, name, start_date, start_time, latitude, longitude,
venue_name, venue_city, summary, image_url, url, category,
categoryLabel, color, audience, accessibility`) más `end_date`,
`end_time`, `route` (LineString con coordenadas `[lng, lat]` siguiendo
las calles reales), `streets` (cada tramo con `name, from, to,
distance_km, closure_start, closure_end`), `start_street`,
`end_street`, `start_point_name`, `end_point_name` y `route_status`.
Si el recorrido no está publicado, pon `route_status: "por confirmar"`,
`route.coordinates: []`, `streets: []` y `start_street` /
`end_street: "por confirmar"`: se muestra solo el pin del recinto, sin
inventar calles. Luego corre `python3 scripts/validar-carreras.py`:
exige al menos 2 coordenadas si hay ruta, tramos con from/to y que la
suma de tramos coincida con la geometría (±0.05 km).

## Fase futura: registro / login

**No implementado en v2.0, a propósito.** La app ya tiene el
placeholder "Mi cuenta" (botón en el header) con estado solo local:
explica que el registro llega después y que por ahora avisos y
favoritos viven solo en este dispositivo. Cuando se haga, se añadirá
autenticación (por ejemplo Auth de Vercel/Supabase) como una capa
aparte — `js/app.js` y las Functions ya separan cliente y servidor —
sin cambiar la arquitectura (mismo repo, mismo JSON, mismo mapa).

## Qué falta por confirmar (no publicar hasta resolverlo)

- **Rotar las claves de Google y Ticketmaster** (ver arriba).
- **Nombre del responsable / razón social**: 9 huecos `[COMPLETAR]` en
  las 6 páginas legales (cookies tiene 3: responsable, analítica y red
  publicitaria). Sin eso, no publicar las legales ni apelar a AdSense.
- **Hora del Mercadito Jacaranto del dom 20 dic 2026**: en la lista
  semanal del 10 dic aún no estaba publicada; no usar la hora
  11:00–18:00 de la demo como verificada.
- **Ruta del Circuito de las Estaciones 2026-12-13**: el organizador
  no publicó el recorrido por calles; en `carreras.json` está como
  "por confirmar" (ver `RESUMEN-V2.md`).
- **Foto/flyer oficial** para los artículos editoriales de AdSense y
  acceso a Vercel del responsable.
- Subir `MAX_PAGINAS_EVENTOS` en `scripts/generar-paginas-seo.py` si
  se quieren páginas para los 95 eventos futuros posteriores a
  2027-02-20.

Ver `RESUMEN-V2.md` con los conteos reales de la limpieza.
