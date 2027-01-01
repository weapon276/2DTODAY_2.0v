# 2DTODAY v2.0

## Novedades v30 (1 ene 2027)

- **Perfect Day más interactivo:** pasos animados uno a uno sin
  regresar arriba, estilo de viaje opcional, itinerario completo y
  por día (mañana/mediodía/tarde/noche, hora publicada o sugerida
  etiquetada), mapa en vivo con pines numerados que vuela al tocar
  actividad/pin, reordenar arrastrando o con botones, quitar,
  cambiar solo una, regenerar día/plan, favoritos corazón, compartir
  y Mi día con el itinerario editado.
- **Pestañas Plan / Gastos** en Perfect Day y Escapaditas: costo
  solo con precios publicados; sin publicar se etiqueta y no se
  suma. Nunca se inventan precios ni horas.
- **Escapaditas con botón "+":** fuera los selectores «Vengo de /
  Quiero escaparme a». El panel muestra tours y escapadas
  disponibles (`tour.json` gratis/pagados y `escapadas.json`, con
  detalle) y además el botón grande **+ Planear un viaje / Crear
  escapada**, siempre visible. El + abre paso a paso: destino
  buscable (ciudades y lugares reales), cuándo flexible con dial de
  días o fechas en calendario, hasta 3 preferencias, compañía y
  presupuesto; pantalla de carga «Estamos preparando tu escapada»
  con avión recorriendo el mundo; resultado con itinerario por
  días, mapa con pines numerados y ruta, Detalles, Cómo llegar,
  cambiar/quitar, guardar y compartir. Aunque `tour.json` y
  `escapadas.json` estén vacíos, genera con eventos y lugares
  reales; los tours entran cuando existan.
- **GoyGo crea viajes:** conversación guiada destino → cuándo →
  preferencias → compañía → presupuesto → resumen editable →
  itinerario en el chat y botón para abrirlo completo en
  Escapaditas. Entiende «quiero planear un viaje a Zapopan el
  próximo fin», «ármame una escapada de 2 días» y ajustes como
  «cambia el día 2», «más barato», «agrega un museo».
- **Demos fuera de recomendaciones:** la Carrera ejemplo y el DEMO
  Bazar se quedan en el mapa marcados, pero nunca entran a GoyGo,
  Perfect Day ni escapadas. Probado con fechas simuladas (hoy,
  mañana, fin, futuro).
- **Zoom delicado:** clusters que se abren gradualmente (celda
  continua por zoom), pines que aparecen/salen con fundido y escala
  suave, etiquetas con fundido por zoom y rueda más suave. El pin
  termina en su tamaño fijo de siempre.
- Motor compartido `js/itinerario.js`. Pruebas:
  `node scripts/probar-goygo.mjs` (218), `probar-itinerario.mjs`
  (25) y `probar-clusters.mjs` (6).
- Service worker **v30**.

## Novedades v29 (30 dic 2026)

- **GoyGo conversacional:** entiende frases completas en español
  coloquial, sin acentos y con errores leves. Ejemplo real de Alan:
  «Voy a estar el próximo fin y me voy a quedar en el centro de
  Zapopan que me recomiendas» ahora responde reconociendo fecha y
  zona, con 5 recomendaciones reales cercanas (mezcla evento de ese
  fin + lugares permanentes), cada una con su motivo en una línea
  («a 250 m del centro de Zapopan · puedes ir cualquier día») y
  tarjetas tocables al pin.
- **Fechas relativas:** hoy, mañana, pasado mañana, este/próximo fin
  de semana, el sábado, en 15 días, próxima semana, puente,
  vacaciones y fecha explícita («9 de enero»).
- **Zonas donde te quedas:** centro de Zapopan, centro histórico de
  Guadalajara, Tlaquepaque, Chapultepec, Tlajomulco, Tonalá, Andares,
  Providencia, Plaza del Sol e ITESO ordenan por cercanía real.
- **Memoria de conversación:** «¿y el domingo?», «otros», «ese no»,
  «algo más barato», «más cerca» y «con niños mejor» ajustan lo
  anterior sin empezar de cero. Chips de seguimiento contextuales
  (máximo 4), nunca el muro genérico. Sin leyendas de datos cargados:
  si no hay exacto, ofrece lo más cercano y lo dice natural.
- **Perfect Day prellenado** con fecha real, rango, zona con
  coordenadas, interés, compañía, presupuesto e ids mostrados.
- Pruebas reproducibles: `node scripts/probar-goygo.mjs` (frase
  exacta de Alan con fecha simulada 2026-12-30, seguimientos y
  20+ frases coloquiales).
- Service worker **v29**.

## Novedades v28 (28 dic 2026)

- **Escalabilidad:** índices en memoria por id, categoría, fecha,
  ciudad y tokens de búsqueda (`js/escalabilidad.js`); la búsqueda y
  los filtros ya no recorren todos los registros por tecla. Pines por
  viewport con tope y clusters ligeros a zoom bajo, listas paginadas
  de 40 en 40 con «Ver más», imágenes lazy, colecciones esenciales
  primero y el resto diferido, JSON con revalidación ETag y respaldo
  en caché, degradación por archivo si un JSON falla y métricas solo
  con `?dev=1`. Prueba sintética reproducible:
  `node scripts/probar-escalabilidad.mjs` (20,000 eventos).
- **Plan de crecimiento:** con el JSON actual basta hasta miles de
  registros. Si `eventos.json` pasa de ~2 MB comprimido o de ~20,000
  eventos vigentes, partir por ciudad y mes
  (`data/eventos/guadalajara/2027-01.json`) manteniendo un índice
  ligero; si el tráfico crece, servir JSON/imágenes desde CDN con
  caché larga y dejar Vercel/Cloudflare Worker para fichas, push y
  reseñas. No hace falta base de datos para consultar el catálogo.
  Vercel comprime con Brotli/gzip automáticamente; `vercel.json`
  deja JSON revalidable, CSS/JS con stale-while-revalidate e
  imágenes propias con caché larga/inmutable.
- **Temas festivos temporales:** Navidad, Año Nuevo, Día de
  Muertos, Independencia, San Valentín y demás reglas de
  `js/festivos.js` tiñen splash, header/sidebar, botones, chips,
  GoyGo y acentos del mapa solo durante su temporada; fuera de fecha
  vuelve sola a los colores 2DTODAY y el modo oscuro se respeta.
  El 28 de diciembre manda el tema de Año Nuevo.
- **GoyGo:** el asistente se llama GoyGo, con botones grandes, una
  pregunta a la vez, respuestas cortas, ranking por fecha cercana,
  distancia, categoría, amenidades y gratis, alternativas si no hay
  resultado exacto y conexión con Perfect Day.
- **Actualización de la app:** si hay una versión nueva esperando,
  sale el modal «Hay una nueva versión de 2DTODAY» con **Actualizar
  ahora** y **Ahora no**. Se revisa al abrir, al volver a la pestaña
  y cada 30 minutos, sin bucle de recarga.
- **Gastronomía:** la categoría antes llamada Rutas de comida ahora
  se llama **Gastronomía** en menú, pines, tarjetas, GoyGo, Perfect
  Day y detalle. El archivo interno sigue siendo
  `rutas-de-comida.json` por compatibilidad.
- **Legales:** se retiraron los textos de hueco de las
  páginas legales; quedan redactadas completas sin inventar
  responsable ni domicilio.
- Service worker **v28**.

## Novedades v27 (23 dic 2026)

- **Tours gratis y pagados en Escapaditas (`tour.json`):** nuevo
  archivo `tour.json` en la raíz, fácil y sencillo, hoy en `[]` sin
  datos falsos. La app lo lee con ruta relativa y se auto-actualiza
  como los demás JSON (cada 60 s / al volver a la pestaña, SW
  network-first). Escapaditas muestra los tours de `tour.json` junto
  a las escapadas de `escapadas.json`: el gratuito lleva letrero
  **Gratis** en tarjeta, pin y detalle; el pagado muestra su precio
  si está publicado. Pin en el mapa (categoría **Tour**, verde
  `#10B981`, icono `tour`), detalle con Cómo llegar / Compartir /
  Ruta y Más Detalles sin carpeta por tour (`/<id>/` en Vercel,
  `evento/?id=<id>` en Laragon/GitHub). Perfect Day y el asistente
  sin IA también los consideran (pregunta «tour gratis»). Si
  `tour.json` está vacío, Escapaditas dice lo mismo de siempre:
  «Por el momento no tenemos escapadas disponibles».
  Service worker **v27**: haz Ctrl+Shift+R la primera vez.

### tour.json (tours gratis o pagados, fácil y sencillo)

Un registro por tour. Plantilla lista para copiar en
`tour.plantilla.json` (ejemplo de tour gratuito marcado PLANTILLA,
no es un tour real). Copia la ficha a `tour.json`, quita el campo
`_plantilla` y llena solo datos reales verificados. Los campos
opcionales pueden ir en `""`.

```json
[{
  "id": "tour-centro-gratis",
  "name": "Nombre real del tour",
  "summary": "Qué se visita y qué incluye",
  "latitude": "20.6767", "longitude": "-103.3475",
  "venue_name": "Punto de salida", "venue_city": "Guadalajara",
  "destination_city": "Guadalajara", "destination_state": "Jalisco",
  "days": ["sábado", "domingo"],
  "start_time": "10:00", "end_time": "12:00", "duration": "2 horas",
  "price": 0,
  "image_url": "", "url": "", "contact": "", "whatsapp": "",
  "category": "tour", "categoryLabel": "Tour", "color": "#10B981",
  "audience": {"adults": true, "teens": true, "kids": true, "bebes": false},
  "accessibility": {"wheelchair": false, "pet": false, "smokeFree": true},
  "is_sponsored": false
}]
```

- **`price`: `0` (o `"gratis"`) = tour gratuito**, se muestra el
  letrero **Gratis**. Un monto (`350` o `"$350 MXN"`) = tour pagado
  con ese precio. `""` = precio sin publicar.
- `latitude`/`longitude` son el **punto de salida** (ahí va el pin);
  sin coordenadas verificadas déjalas en `""` y no se pinta pin.
- `days`: días en que sale, ej. `["sábado", "domingo"]`. Con eso el
  tour aparece en el mapa/Escapaditas/Perfect Day en esos días.
- `is_sponsored`: `false` normal; `true` solo si paga publicidad
  (se marca Patrocinado). Un tour gratuito no necesita patrocinio
  para mostrarse.
- Al agregar tours reales corre
  `python3 scripts/generar-paginas-seo.py` para meter su ficha
  `/<id>/` en el sitemap. Cero carpetas por tour.

## Novedades v26 (23 dic 2026)

- **Fuera planear con amigos:** eliminados de Perfect Day la sección,
  el botón, la invitación por enlace/código, los votos y la
  disponibilidad. Quedan el cuestionario, los planes, Mi día y
  compartir tu plan individual. Un enlace viejo `#g=...` ya no rompe
  nada: muestra un mensaje amable y te deja armar tu Perfect Day.
- **Asistente relacionado con Perfect Day:** el bot sin IA es el
  mismo en el mapa y dentro de Perfect Day (`styles/asistente.css`
  compartida). Al planear pregunta cuándo, con quién y presupuesto,
  y esas respuestas alimentan el cuestionario; los resultados traen
  **«Armar mi Perfect Day con esto»** ya prellenado (fecha, con
  quién, presupuesto, intereses, amenidades e ids mostrados, que
  mandan en el puntaje). Dentro de Perfect Day el asistente ajusta
  el cuestionario en sitio sin navegar, y al explorar sugiere armar
  tu Perfect Day como siguiente paso. Una sola experiencia.
- **Icono de kiosko corregido:** SVG propio de kiosko (techo,
  columnas y base) en `js/amenidades.js`, como el boliche de la v22.
  Ya no se ve el texto del nombre del icono en chips, filtros,
  detalle ni Más Detalles.
- **Mismo icono del mapa en la categoría:** menú, botón flotante,
  tarjetas, búsqueda, cerca de mí, asistente, hubs y ficha muestran
  el mismo círculo del pin: color de la categoría con glifo blanco,
  u oscuro legible si el color es claro (Cines Alternativos
  `#fffaaa`, Acuarios `#a1dede`, Danza & Baile `#f7b2dc`, Circos
  `#cca300`). El contraste se calcula por luminancia en
  `js/categorias.js` (`iconoPinCategoriaHTML`), el mismo criterio
  que usa el pin. Service worker **v26**: haz Ctrl+Shift+R la
  primera vez.

## Novedades v25 (23 dic 2026)

- **Qué tiene cada lugar (amenidades):** cada registro de `lugares.json`
  trae `amenidades` (y espejo `amenities`): `pista_correr`,
  `juegos_ninos`, `asadores`, `banquitas`, `area_perros`, `kioskos`,
  `canchas` y `cuota_recuperacion` opcional `{cobra, monto, nota}`.
  Cada una es `true` (verificado con fuente en `fuentes_amenidades`),
  `false` (verificado que no tiene) o `null` (**sin publicar**: la
  fuente no lo dice y no se afirma que no tenga). En el detalle del
  mapa y en Más Detalles sale la sección **Qué tiene** con chips;
  la cuota solo se muestra si cobra o si está verificado que no cobra.
- **Filtros Qué tiene:** chips Pista para correr, Juegos niños,
  Asadores, Banquitas, Perros, Kioskos, Canchas y Cuota, combinables
  con categoría y fecha; solo pasan lugares con eso verificado.
  El buscador y el asistente sin IA entienden «parque con asadores»,
  «pista para correr», «canchas», «perros» y responden con lugares
  reales. Perfect Day puntúa también por amenidades verificadas.
- **Nueva categoría Unidades deportivas** (`unidad_deportiva`, azul
  deportivo `#1546A0`, icono `sports_soccer`): 10 reales verificadas
  con coordenadas y fuente (Polideportivos CODE Alcalde, Ávila
  Camacho, López Mateos, Metropolitano, Paradero y Revolución;
  Tabachines y Ciudad Deportiva en Zapopan; Mariano Otero en
  Tlajomulco; Miguel Hidalgo en Tonalá). Lugares: 155 → 165,
  fichas 702, sitemap 715 URLs. Amenidades verificadas también en
  Parque Metropolitano, Bosque Los Colomos, Parque Alcalde y
  Parque Agua Azul; el resto quedó sin publicar, sin inventar.
- **5 km a la redonda manda en el mapa:** con Buscar cerca de mí
  activo, en el mapa SOLO se ven pines, rutas y zonas dentro de los
  5 km (círculo azul), además del pop-out. Chip flotante
  «5 km a la redonda» con **✕** visible y botón en el pop-out
  «Quitar filtro 5 km · ver todo» para volver a ver todo.
- **Cómo agregar una unidad deportiva o amenidad:** copia un registro
  de `lugares.json` con `category: "unidad_deportiva"`,
  `categoryLabel: "Unidades deportivas"`, `color: "#1546A0"`,
  coordenadas verificadas y `fuente`; marca `true` solo con fuente y
  guarda la URL en `fuentes_amenidades`. Plantilla:
  `lugares.plantilla.json`. Después corre
  `python3 scripts/generar-paginas-seo.py` para el sitemap.
  Service worker **v25**: haz Ctrl+Shift+R la primera vez.

## Novedades v24 (23 dic 2026)

- **Más Detalles sin error:** corregida la recursión de `iconoHTMLDe` en
  `js/detalle.js` que tronaba cada ficha con
  `RangeError: Maximum call stack size exceeded`. La ficha de evento,
  lugar, carrera, bazar y boliche (SVG propio) renderiza sin error.
- **Buscar cerca de mí en pop-out:** panel emergente sobre el mapa con
  «N eventos cerca de ti» en 5 km, tarjetas con distancia ordenadas,
  círculo en el mapa y cierre con X, fuera, mapa o ESC. Tocar una
  tarjeta vuela al pin y abre su detalle.
- **Sidebar auto-retráctil:** al seleccionar categoría, búsqueda, fecha,
  cerca de mí, vista o ciudad, la pestaña izquierda se retrae sola para
  dejar ver el mapa. El guiño de `sidebarHandle` y el aura de hoy siguen.
- **Ubicación exacta en tiempo real automática:** al abrir se activa
  `watchPosition`, punto azul con círculo de precisión que se actualiza
  solo, botón «Centrar en mí» y seguimiento opcional. La cámara no se
  mueve en cada lectura salvo que actives el seguimiento.
- **Perfect Day móvil sin perderte:** elegir una opción ya no regresa
  arriba; letra más chica, seleccionado en verde/rosa 2DTODAY con check
  contra estático blanco, barra fija abajo con **Continuar** y pasos
  1 Cuándo, 2 Quién, 3 Presupuesto, 4 Intereses, 5 Destino,
  6 Personalizar, 7 Origen. Plan con amigos quedó aparte y secundario.
- **Asistente de ayuda sin IA** (`js/asistente.js`): burbuja con el logo
  de 2DTODAY que pregunta si quieres explorar o planear un viaje,
  responde solo con la información de la app (eventos, lugares, bazares,
  carreras, gastronomía, escapadas), tarjetas tocables y botón
  «Armar mi plan con esto» que abre Perfect Day prellenado. No inventa
  datos: si no hay, lo dice.
- **Hoteles pendiente, desactivado:** `hoteles.json` vacío,
  `hoteles.plantilla.json` con el formato y `js/hoteles.js` con
  `HOTELES_ENABLED = false`. No se muestra ninguna UI de hoteles.
  **Para activarlo:** 1) llena `hoteles.json` con hoteles reales
  verificados siguiendo la plantilla; 2) pon `HOTELES_ENABLED = true`
  en `js/hoteles.js`; 3) conecta `pintarRecomendacionHoteles()` donde
  quieras mostrarlos (ejemplo comentado en la cabecera del módulo).
- **Fuera Mi cuenta:** eliminados el apartado `cuenta/`, `js/cuenta.js`,
  el botón del header, el enlace del footer, el shortcut del manifest,
  el rewrite de Vercel y el slot publicitario de cuenta. Favoritos,
  campanita de actividad y Mi día (dentro de Perfect Day) se quedan.
  Service worker **v24**: haz Ctrl+Shift+R la primera vez.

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
legal/                6 páginas legales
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
   - `TICKETMASTER_KEY`: clave nueva, ya rotada.
   - Push: ya no va por Vercel; se despliega el Worker de
     `cloudflare/` con su secreto VAPID (ver `cloudflare/README.md`).
5. Dominio: conecta `www.2dtoday.com.mx` en Vercel → Domains.
6. Prueba: abre la preview, da corazón a un evento futuro, acepta
   notificaciones y abre un evento con `?openEvent=<id>`.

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

## Push con Cloudflare (favoritos con corazón)

El push principal es el Worker de Cloudflare de Alan, corregido en
`cloudflare/` (ver `cloudflare/README.md` para desplegarlo paso a
paso). El Worker original no entregaba porque su `index.js` tenía un
error de sintaxis en la línea 420 — un `await writeIndex(...)`
duplicado fuera de `scheduled()` — y no se desplegaba.

Ahora: corazón en un evento → permiso → suscripción con la VAPID
pública del Worker (`cintia.weapon276.workers.dev`, URL configurable
en `CLOUDFLARE_PUSH_URL` de `js/push-client.js`) → `POST /schedule`
con el evento favorito. El cron avisa **1 día antes** y **1 hora
antes**, sin duplicar; quitar el corazón manda `/unsubscribe` de ese
evento. La VAPID privada vive solo como secreto en Cloudflare
(`wrangler secret put VAPID_PRIVATE_KEY`), nunca en el repo ni en el
frontend. CORS solo para los dominios de Alan y localhost.
`api/push/*` de Vercel queda como código anterior sin usar por el
frontend; ya no hacen falta variables VAPID/KV en Vercel para push.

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
- **Responsable legal**: textos de hueco retirados del sitio en v28;
  pendiente decidir si Alan quiere publicar responsable/domicilio.
  Antes de apelar a AdSense conviene resolverlo.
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

## Fusión final (14 dic 2026): v2 + original, sin quitar nada

Validación: `https://2dtoday.com.mx/` en vivo y el `index.html` del zip
`cintia-main` son idénticos byte a byte (279,757 bytes). De ese original
se restauró exacto, funcionando sobre el mapa y colores de la v2:

- **Sidebar-top centrada**: logo + 2DTODAY + "Eventos en Guadalajara",
  close-btn, lang-badge `AUTO · ES` (`toggleLanguageModal`, modal de idioma
  es/en/fr/pt/de), city-selector (`openCitySelector`, Guadalajara activa;
  Monterrey/CDMX/Edomex próximamente), search-field "Buscar evento, lugar...",
  gps-button "Buscar cerca de mí" (`searchNearMe`), ads-button
  "Anúnciate aquí / Llega a miles de personas" (`openAdsModal`, planes
  $199/$499/$1,499) y footer social/legal (enlaces a `legal/*.html`).
- **Header original**: menu (`toggleSidebar`), tema (`toggleTheme`),
  favoritos corazón (`toggleFavoritesView`), tune
  (`toggleDateFilterPanel(event)`), más los botones v2 de avisos, prueba
  push y mi cuenta. Botón de categorías con submenú agrupado y buscador,
  píldoras de categoría en la sidebar, chips de fecha v2.
- **`toggleEscapaditas()`** + sidebar-right Escapadas/Tours con su
  sidebar-top, `closeEscapaditas()`, input de ubicación y
  `updateEscapaditasLocation()`. Se respeta `ESCAPADITAS_ENABLED = false`
  del original: el panel abre con vista previa de lugares de Jalisco
  fuera de Guadalajara; al ponerlo en `true` usa geolocalización.
- **`toggleHelpPanel()`** + panel de ayuda completo (colores del mapa y
  consejos), botón help-fab.
- **Calendario original completo**: "Filtrar por fecha", botones rápidos
  (Cualquier fecha, Hoy, Mañana, Este fin de semana), calendario único de
  rango (chevron_left/right, `changeCalendarMonth(-1/1)`, L M M J V S D,
  `calendarDays`, hint "Selecciona la fecha de inicio", Done
  `closeDateFilterPanel`), Desde/Hasta. Seleccionar rango filtra lista y pines.
- **Días festivos dinámicos** (`js/festivos.js`, reglas exactas del
  original, 19 temas: posadas, navidad, día de muertos, independencia,
  san valentín, etc.): festive-banner, festive-confetti (nieve en su
  temporada y piezas de colores en las demás), splash con saludo,
  badge festivo y píldora en el mapa. Sin inventar fechas.
- **Modales exactos como la imagen**: foto hero, corazón favorito en
  círculo blanco arriba a la derecha, X en círculo negro, título, sede
  con `location_on`, ciudad, fecha/hora, "Cómo llegar" y "Compartir"
  lado a lado, AUDIENCIA y ACCESIBILIDAD con iconos circulares
  (`js/audiencia.js`: `AGE_CATEGORIES`, `ACCESSIBILITY_CATEGORIES`,
  `buildIconRow`, `detectEventAudiences`, `detectEventAccessibility`),
  descripción y botón verde grande "Más Detalles" a todo el ancho.
  También idioma, ciudad, publicidad, ruta (Google Maps/Waze/Apple Maps),
  ayuda e instalar. ESC y clic en fondo cierran.
- **Favoritos (en v16 volvió a Cloudflare, ver Novedades v16)**: modo exacto original
  (`2dtoday_favorites_v1` en localStorage, `isFavorite`, `toggleFavorite`,
  `toggleFavoriteById`, `toggleFavoritesView` con pines rojos `#E11D48`,
  corazón favorite/favorite_border, toast "Agregado a favoritos ❤️").
  Se eliminó la URL del Worker de Cloudflare: al agregar a favorito la
  suscripción push va a `api/push/subscribe` en Vercel
  (`js/push-client.js`, rutas relativas para Laragon). En Laragon/local
  sin VAPID avisa con toast claro y el favorito se guarda igual.
  El Worker viejo no entregaba porque su `index.js` tenía un error de
  sintaxis en la línea 420 que impedía desplegarlo.
- **Se mantuvo toda la v2**: mapa MapLibre+OpenFreeMap estilo propio
  (calles/nombres con colores 2DTODAY, todo Jalisco, Ver Jalisco /
  Ver Guadalajara), iconos v2, paleta exacta, pines dinámicos con pulso
  hoy y patrocinado dorado, `carreras.json` calle por calle, publicidad
  patrocinada, SEO (318 páginas, sitemap 325 URLs), push Vercel, PWA
  (sw v8), datos limpios (533/114/2), rutas relativas para Laragon
  `https://localhost/2d2.0/`, manifest relativo, imágenes sin 403.
- No se reintrodujo Google Maps Places, claves en frontend, Cloudflare,
  rutas absolutas ni inversión de color en oscuro.

En Laragon: proyecto en `C:/laragon/www/2d2.0/`, abrir
`https://localhost/2d2.0/` y Ctrl+Shift+R la primera vez (sw v8).

## Actualización 15 dic 2026 (arreglos + Perfect Day + Escapadas + rutas de comida)

- **Calendario:** `toggleDateFilterPanel(event)` abre el panel y **no se cierra**
  al elegir fechas, botones rápidos ni clic fuera. Solo **Done**
  (`closeDateFilterPanel`) aplica y cierra; ESC cierra sin aplicar.
- **Sidebar:** `toggleSidebar()` abre/cierra en móvil, tablet y escritorio
  (`.open` + `body.sidebar-open/sidebar-closed`); clic en mapa, overlay o
  fuera de la sidebar en móvil la cierra.
- **Categorías PWA:** botón y píldoras compactos en celular, scroll horizontal.
- **Vista del mapa:** un solo botón centrado que despliega animado
  “Ver Guadalajara” / “Ver Jalisco”.
- **Footer:** compacto y responsive dentro de la sidebar; su franja de
  anuncios muestra **solo** `publicidad.json` con `is_sponsored`.
- **Tema:** siempre **claro al abrir**; oscuro solo con el botón de tema.
- **Perfect Day:** botón “Armar mi Perfect Day” → `perfectday/` (en Vercel
  `/perfectday`, en Laragon `https://localhost/2d2.0/perfectday/`).
  Cuestionario completo (compañía, personas, destino/ubicación, fecha,
  actividades, presupuesto, gustos, cuánto caminar) y planes generados con
  `eventos.json`, `lugares.json`, `carreras.json`, `publicidad.json`,
  `escapadas.json` y `rutas-de-comida.json` reales. Mapa MapLibre propio con
  ruta punteada y pines numerados, “Quiero este plan” guarda en
  `localStorage` (`2dtoday_perfectday_plans_v1` + favoritos). Precio no
  publicado se muestra como “Precio sin publicar”. Patrocinados se sugieren
  ligeramente y siempre con etiqueta **Patrocinado**.
- **SEO/AdSense:** cada evento tiene página propia canónica
  `https://www.2dtoday.com.mx/eventos/<slug>/` (533 eventos + 114 lugares +
  hubs + `/perfectday` + legales = 662 URLs en `sitemap.xml` raíz y
  `public/sitemap.xml`). `https://www.2dtoday.com.mx/<slug>` también resuelve
  a la misma página por rewrite final en `vercel.json`, pero la **canónica es
  `/eventos/<slug>/`** para no duplicar contenido en Google. `robots.txt` y
  `sitemap.xml` van en la raíz. `ads.txt` existe en raíz y `public/`, pero
  con TODO: falta reemplazarlo por la línea de la cuenta AdSense confirmada
  de Alan (no se inventó pub-ID).

### escapadas.json (tours patrocinados)

Hoy es `[]`: no hay tours pagados reales capturados, y el panel dice
“Por el momento no tenemos escapadas disponibles”. Plantilla de un tour
(solo se muestra si `active !== false`, `is_sponsored: true` y no es plantilla):

```json
[{
  "id": "tour-ejemplo", "name": "Nombre real del tour",
  "start_date": "2027-01-10", "start_time": "09:00",
  "latitude": "20.67", "longitude": "-103.34",
  "venue_name": "Punto de salida real", "venue_city": "Guadalajara",
  "summary": "Descripción real del tour", "image_url": "", "url": "",
  "category": "events", "categoryLabel": "Tour", "color": "#E91E63",
  "audience": {"adults": true, "teens": true, "kids": true, "bebes": false},
  "accessibility": {"wheelchair": false, "pet": false, "smokeFree": true},
  "is_sponsored": true, "sponsor_level": "gold", "sponsor_name": "Negocio",
  "active": true, "origin_city": "Ciudad de México",
  "destination_city": "Guadalajara", "destination_state": "Jalisco",
  "price": "$999 MXN por persona"
}]
```

### rutas-de-comida.json (rutas de tacos/hamburguesas/pizza…)

Hoy es `[]`: en los datos actuales no hay negocios de comida patrocinados
con coordenadas verificadas, así que la categoría “Gastronomía” lo dice
honestamente en vez de inventar taquerías. Plantilla:

```json
[{
  "id": "ruta-tacos-centro", "name": "Ruta de tacos del Centro",
  "cuisine": "tacos", "summary": "Descripción real", "active": true,
  "is_sponsored": true, "sponsor_level": "gold", "sponsor_name": "Negocio",
  "venue_city": "Guadalajara",
  "stops": [
    {"id":"parada-1","name":"Negocio real","latitude":"20.67","longitude":"-103.34",
     "venue_name":"Dirección real","venue_city":"Guadalajara","summary":"",
     "image_url":"","url":"","is_sponsored":true,"price":""}
  ]
}]
```

Al capturar rutas reales se pintan parada por parada con pines numerados y
línea punteada; paradas patrocinadas van en dorado con etiqueta Patrocinado.

## Actualización 15 dic 2026 (2): cierre de paneles, sidebar compacta, URL por ID

- **Submenú de categorías:** se cierra con la X, al elegir categoría, con ESC,
  al hacer clic en cualquier otro lado (mapa, header, sidebar; listener
  global en fase de captura, exentos el botón de categorías y el interior
  del submenú para buscar) y al abrir cualquier otro modal/panel
  (evento, idioma, ciudad, publicidad, ayuda, calendario, escapaditas,
  favoritos, ruta, vista Guadalajara/Jalisco) vía `closeAllPanels(excepto)`,
  llamado desde todas las funciones `open*`/`toggle*`. Abrir categorías
  también cierra los demás. El calendario sigue cerrándose solo con Done
  (ESC cancela): abrirlo cierra el submenú, pero nada lo cancela por ti.
- **Sidebar:** causa del fallo: el header (menú) estaba debajo de la sidebar
  (z-index 1000 < 2000) y no se podía tocar con ella abierta, y el
  `app-footer` original era `position:absolute`. Ahora sidebar +
  sidebar-top + events-scroll + app-footer son un solo bloque flex que se
  oculta entero (`visibility` + `pointer-events`), el menú queda siempre
  accesible encima, y cierra con menú, X, ESC, overlay o clic en mapa/fuera
  en móvil. En escritorio también se cierra/reabre con el menú; ya no se
  fuerza abierta tras cerrarla. `aria-expanded` e icono menu/close al día.
- **sidebar-top compacta:** marca/logo más chicos, idioma+ciudad en una
  fila, buscador 40px, botones Buscar cerca de mí / Armar mi Perfect Day /
  Anúnciate aquí de 44-46px. `events-scroll` se queda la mayor parte de la
  altura. El patrocinado de `publicidad.json` va fijo/sticky justo debajo
  de “Qué hacer”, visible sin scroll; ya no se duplica en el footer
  (footer compacto solo social/legal/ayuda).
- **URL independiente por evento (SEO/AdSense):** cada evento tiene su
  página en `https://www.2dtoday.com.mx/<id-del-evento>/`
  (ej. `https://www.2dtoday.com.mx/KidZaniaGuadalajara1/`), generada por
  `scripts/generar-paginas-seo.py` en `dist-seo/<id>/index.html` solo con
  datos existentes de `eventos.json`, con canonical a esa URL, meta/OG/
  JSON-LD Event, audiencia/accesibilidad, enlaces a /hoy, /conciertos,
  /perfectday y espacio publicitario etiquetado (sin pub-ID inventado).
  `/eventos/<slug>/` sigue resolviendo a la misma página con canonical a
  `/<id>/`; el sitemap lista solo `/<id>/` (662 URLs: 533 eventos +
  114 lugares + 2 carreras + 1 publicidad + 4 hubs + /perfectday +
  6 legales + raíz).
  IDs sanitizados sin acentos/espacios (`D2026.1` → `D2026-1`,
  `El misterio de navidad - Dic 12` → `El-misterio-de-navidad-Dic-12`);
  los 11 ids duplicados se desambiguan con sufijo de fecha
  (`SamsonetDaliladeSaintSans-2026-12-12`); un id reservado llevaría
  prefijo `evento-`. En `vercel.json` el rewrite `/:id` →
  `/dist-seo/:id/index.html` va al final, tras hubs, /perfectday, legales
  y /eventos//lugares/ (los archivos estáticos se sirven antes que los
  rewrites en Vercel, así que manifest/sw/api no se tapan).
  En la app, “Más Detalles”, “Página del evento” y Compartir enlazan a
  la página donde está alojada la app (ver 404 en subruta, abajo). La
  fuente oficial sigue enlazada en el modal.
- **Modales (15 dic 2026):** todos se cierran tocando cualquier parte
  del mapa o fuera de su tarjeta, no solo con la X (overlay + listener
  global en captura + clic en el mapa). Única excepción: el calendario,
  que solo se cierra con Done (ESC cancela).
- **Más Detalles siempre existe:** eventos `/<id>/`, lugares
  `/lugares/<slug>/`, carreras `/carreras/<id>/`, publicidad
  `/publicidad/<id>/`, escapadas `/escapadas/<id>/` y rutas
  `/rutas-de-comida/<id>/`, generadas en `dist-seo/` con la información
  existente. En Laragon se resuelven desde la raíz de la app
  (`import.meta.url`), con o sin barra final en la URL. Valida los 650
  enlaces contra disco con `npm run validar`.
- **events-scroll:** solo "Qué hacer" + patrocinado de `publicidad.json`
  + chips de fecha + lista de eventos. Sin fila de píldoras de
  categorías (`cat-groups` eliminado); las categorías se eligen con el
  botón flotante y su submenú.
- **404 en GitHub Pages/Laragon (corregido 15 dic 2026):** la URL bonita
  `/<id>/` solo se usa en el dominio de producción
  (`www.2dtoday.com.mx` / `2dtoday.com.mx`, Vercel con rewrite). En
  cualquier otro host la app vive en subruta (Laragon
  `https://localhost/2d2.0/`, GitHub Pages
  `https://weapon276.github.io/<repo>/`), así que “Más Detalles”,
  “Página del evento” y Compartir enlazan al archivo estático real
  `dist-seo/<id>/` dentro de la subruta, resuelto desde la raíz de la
  app (`APP_ROOT`); igual lugares/carreras/publicidad/escapadas/rutas.
  Los enlaces internos de las páginas SEO y de `legal/*.html` también
  son relativos según profundidad (`../../`, `../../../`, `../`), así
  que funcionan en subruta y en Vercel raíz. El canonical/og/JSON-LD
  de cada página sigue siendo `https://www.2dtoday.com.mx/<id>/`: esa
  URL bonita funcionará al publicar en Vercel con el dominio.
- Service worker **v12**: en Laragon/GitHub Pages haz Ctrl+Shift+R la
  primera vez para salir del caché anterior.

## Novedades v13 (16 dic 2026)

- **Pines de tamaño constante** a cualquier zoom (px fijos, `pitchAlignment/rotationAlignment: 'viewport'`).
- **Header limpio:** menú, tema, corazón de favoritos y fecha. Sin campanita ni cuenta en el header. Favoritos de eventos pasados se ocultan (no se borran del dispositivo).
- **Sidebar-top compacta** y `events-scroll` con altura real: solo eventos y publicidad.
- **Calendario:** rango filtra mapa y lista; días pasados bloqueados; solo cierra con Done (ESC cancela).
- **Ver Guadalajara / Ver Jalisco** preparado para otros estados (Monterrey, CDMX, Edomex próximamente).
- **Gastronomía** (`gastronomia/`): solo negocios que pagan publicidad (`rutas-de-comida.json`); hoy vacío honesto, sin restaurantes inventados. Ficha, mapa, Agregar a mi día y reseñas con moderación.
- **Perfect Day:** fecha por rango en varios días, barra «Mi día · N plan(es)», panel Mi día editable, planear con amigos con código tipo `HKQR5Z`, votos con corazón, propuestas automáticas desde eventos/lugares reales, guardar con .ics/compartir/cómo llegar.
- **Cuenta** (`cuenta/`): registro, login y dashboard (Perfect Day, grupos, viajes, reseñas, canjear código). Backend en Vercel Functions `api/auth/*`, `api/planes/*`, `api/grupos/*`, `api/resenas/*` con scrypt+salt, cookie httpOnly, validación anti-inyección (sin SQL; claves KV validadas), rate limiting y errores genéricos. **Sin backend** (Laragon/GitHub Pages) funciona en modo local etiquetado; la cuenta real requiere publicar en Vercel y configurar `KV_REST_API_URL`/`KV_REST_API_TOKEN` (o Upstash) y `SESSION_SECRET` — ver `.env.example` paso a paso. Sin KV la API responde 503 honesto, nunca finge guardar.
- **AdSense:** sin anuncios en app/mapa/login/dashboard/modales; bloque «Publicidad» solo en páginas con contenido editorial, con script comentado y marcador `TODO-PUB-ID`. El pub-ID **no está confirmado** por Alan: al confirmarlo, descomentar el bloque, dejar en `ads.txt` la línea `google.com, pub-XXXX, DIRECT, f08c47fec0942fa0`, publicar en www.2dtoday.com.mx y pedir revisión. Nadie puede garantizar la aprobación de Google. Detalle en `DATOS-SEO-ADSENSE.md`.
- **Datos Jalisco:** `lugares.json` 114/114 enriquecidos (descripción, ciudad, categoría, audiencia, accesibilidad, cómo llegar; zona/fuente vacías donde no hay dato, sin inventar). `escapadas.json` y `rutas-de-comida.json` siguen `[]` hasta tener pagados reales; plantillas en `escapadas.plantilla.json` y `rutas-de-comida.plantilla.json`.
- **Código comentado en español:** cada función con `/* Inicio de … */` y `/* Fin de … */` en `js/*.js` y `api/**/*.js`.
- Aviso de cookies Solo esenciales/Aceptar. Service worker v13: en Laragon/GitHub Pages hacer Ctrl+Shift+R la primera vez.

### Pendientes honestos
Confirmar pub-ID de AdSense, decidir si se publica responsable legal, variables KV en Vercel para cuenta real, negocios/tours pagados reales para gastronomía/escapadas, moderación de reseñas manual (aprobar en KV), sin recuperación de contraseña (requiere correo transaccional).

## Lugares reales por categoría y colores de Alan (v14, 2026-12-16)
`lugares.json`: 155 lugares reales de Jalisco (41 agregados). Museos 30 `#114711`, Galerías 12 `#ca2c92`, Biblioteca 25 `#004040`, Parques 7 `#2F9E44`, Cines Alternativos 4 `#fffaaa`, Acuarios 2 `#a1dede`, Centro de Diversiones 8 `#801459` (Los Valentinos, Natural Adventure Fun Park, Fun Mountain, KidZania Guadalajara, Inflalandia Quack, Skyfun Pabellón, Skyfun Centro Sur y FlipOut Tlaquepaque, todos verificados con coordenadas), Estadios 4 `#008080`, Boliches 3 `#228b22`, Danza & Baile 2 `#f7b2dc`, Monumentos 57, Teatro 1. Desfiles `#9d6306` y Circos `#cca300` quedan como categoría con 0 lugares fijos (son eventos temporales; no se inventó pin). Selva Mágica no se incluyó porque cerró el 1 de septiembre de 2026. Fuentes: SIC Secretaría de Cultura (galerías), sitios oficiales y directorios con coordenadas; sin horarios/precios/audiencia inventados. Pines de colores claros llevan icono oscuro legible.
JSON publicitarios: `escapadas.json` y `rutas-de-comida.json` siguen `[]` en producción. Demo en mapa con JSON demo separados (`demo:true`) en `~/workspace/2dtoday-demo-publicidad-mapa/`: publicidad-demo.json, escapadas-demo.json, rutas-de-comida-demo.json.

## Novedades v15 (16 dic 2026) — sin cuenta, todo en el dispositivo

- **Sin login, sin registro, sin base de datos:** se quitaron los formularios
  de acceso y las APIs `api/auth`, `api/planes`, `api/grupos` y
  `api/resenas`. El botón de cuenta volvió al header (icono
  `account_circle`, junto a tema/corazón/fecha) y abre `cuenta/`, un
  panel con Mi día/Perfect Day guardados, salidas en grupo, viajes/planes,
  reseñas y canje de invitación. Todo se guarda en `localStorage` del
  dispositivo. Ya no se muestran letreros técnicos de modo local/backend.
  (La única API con almacenamiento que queda es push, `api/push/*`.)
- **Código de invitación funcional sin servidor:** el enlace de invitación
  lleva el plan completo codificado en el propio enlace (`#grupo=...`).
  Quien lo abre en cualquier celular —en Vercel, GitHub Pages o Laragon—
  ve el plan, se une con su nombre, vota y propone; al compartir de vuelta
  su enlace actualizado, los demás ven sus cambios. El código corto tipo
  `HKQR5Z` es el identificador de la salida: pegando el enlace completo
  siempre entras; con solo el código entras si esa salida ya está guardada
  en tu dispositivo. No hay sincronización en tiempo real entre celulares
  (eso sí pediría un servidor, y no se usa ninguno). Todo lo que viene en
  el enlace se valida y sanitiza antes de guardarse.
- **Sin menciones a publicidad para el usuario:** escapadas y gastronomía
  muestran estados vacíos neutros ("Por el momento no tenemos escapadas
  disponibles" / "Por el momento no tenemos restaurantes disponibles").
  Cuando exista un tour o negocio, solo lleva un pequeño letrero
  "Patrocinado" en su tarjeta/ficha. El pin dorado se queda.
- **Pestañita de la sidebar:** handle discreto en el borde, visible con la
  sidebar abierta y cerrada, toque o arrastre para retraer/sacar, además
  del botón menú, la X y el clic fuera.
- **Ruta en el mapa de la app:** en cada detalle (eventos, lugares,
  carreras, negocios) junto a Cómo llegar y Compartir está el botón
  **Ruta**: A pie o En carro, desde tu ubicación (con permiso) o desde el
  centro del mapa, dibujada por calles reales con OSRM público
  (`router.project-osrm.org`, sin clave), distancia y tiempo estimado,
  encuadre automático y botón Quitar ruta. Uso justo: el servidor demo de
  OSRM es para uso ligero; si el tráfico crece, migrar a un ruteador propio
  o a un proveedor con clave y cambiar solo la URL base en `js/app.js`.
- Service worker **v15**: en Laragon/GitHub Pages hacer Ctrl+Shift+R la
  primera vez.

## Novedades v16 (16 dic 2026) — rutas en mapa, tarjetas compactas, push Cloudflare, patrocinado grande, scroll solo publicidad

- **Gastronomía en el mapa:** coordenadas validadas de verdad en
  toda la app (`""` ya no se convierte en 0,0; rango de México). La
  ruta pinta su pin principal con su `latitude/longitude` en Todas y
  en Gastronomía, pines numerados de cada parada con coordenadas
  y línea punteada si hay 2+ paradas; el filtro Hoy no las esconde
  (son permanentes). Tocar pin/parada abre detalle con Cómo llegar,
  Compartir, Ruta a pie/carro, Más Detalles y enlace a ficha/reseñas
  de Gastronomía. `rutas-de-comida.json` de producción sigue `[]`
  hasta que exista un negocio real; la plantilla va separada.
- **Tarjetas compactas en events-scroll:** foto angosta, título y
  descripción con límite de líneas, iconos audiencia/accesibilidad
  pequeños, badges y botones compactos; se ven varias en celular y
  computadora sin quitar información ni botones.
- **Push con Cloudflare:** Worker original de Alan recuperado y
  corregido en `cloudflare/` (error de sintaxis línea 420), con
  `wrangler.json` (KV `SUBSCRIPTIONS`, cron cada minuto, VAPID
  pública que ya tenía) y guía de despliegue. Corazón → permiso →
  suscripción → `/schedule`; avisos 1 día antes y 1 hora antes sin
  duplicar; quitar corazón → `/unsubscribe` de ese evento. Falta que
  Alan despliegue con `wrangler deploy` y ponga el secreto
  `VAPID_PRIVATE_KEY` en su Cloudflare (ver `cloudflare/README.md`).
- **Patrocinado grande:** `sponsored-sticky-ad` prominente sticky
  bajo "Qué hacer": alto, degradado dorado/ámbar, imagen/logo si
  `publicidad.json` lo trae o icono, texto grande, letrerito
  Patrocinado y sombra; es lo que más resalta, sin tapar lista/footer.
- **events-scroll solo publicidad:** en la lista del scroll solo se
  muestran eventos/anuncios de `publicidad.json` activos
  (`listaPublicidadScroll()` en `js/app.js`), con tarjeta compacta y
  letrerito Patrocinado, y el conteo "Qué hacer N resultados" refleja
  eso. El sticky grande muestra el principal y debajo van las
  tarjetas de `publicidad.json`, en orden. El mapa sigue mostrando
  eventos, lugares, carreras y rutas según categoría/buscador/fecha
  (`visibles()`); si buscador/categoría no coincide con publicidad,
  la lista muestra mensaje neutro sin meter eventos ajenos.
  **Para revertirlo:** en `renderLista()` cambiar
  `const listaScroll = listaPublicidadScroll();` por
  `const listaScroll = listaMapa;` y el conteo/lista vuelven a ser
  los eventos filtrados como antes.
- Service worker **v16**: en Laragon/GitHub Pages hacer Ctrl+Shift+R
  la primera vez.
- **Mapa libre en toda su superficie (v17):** causa del bloqueo era
  `.overlay.show`: con la sidebar/escapaditas abiertas en celular
  cubría toda la pantalla con `pointer-events:auto` y blur, y la
  mitad visible del mapa no se podía arrastrar ni acercar. El overlay
  ya no se muestra ni captura toques; clic en el mapa sigue cerrando
  sidebar/modales. Todos los contenedores transparentes o cerrados
  (header, categorías, vista, banner festivo, confetti, toast,
  paneles/modales cerrados, cookies, info de ruta, install banner)
  son `pointer-events:none` y solo sus botones/pines capturan.
  MapLibre con dragPan/scrollZoom/touchZoomRotate/doubleClickZoom/
  keyboard/boxZoom activos, `cooperativeGestures:false`, sin
  `maxBounds` y `minZoom:4` para alejar y moverse a otra parte de
  Jalisco en celular y computadora, con sidebar abierta y cerrada.
- Service worker **v17**: Ctrl+Shift+R la primera vez.

## v18 (2026-12-18) — Errores de consola y carrera de ejemplo visible

- **Service worker v18:** ya no aparece `Failed to execute 'put' on 'Cache': Partial response (status code 206) is unsupported`. Solo se cachean respuestas completas **200**; las peticiones con header `Range` y el video/audio (p. ej. `logo.mp4`) van directo a red y nunca a caché. Todo `cache.put` va envuelto en try/catch. Haz **Ctrl+Shift+R** la primera vez para tomar el sw v18.
- **Carrera de ejemplo visible:** la demo de Chapultepec se movió al **domingo 2026-12-20 07:00–10:00** (`CARRERA-EJEMPLO-CHAPULTEPEC-2026-12-20`) y, por ser ejemplo/demo, la app la muestra siempre como **Próxima** en Todas y en Carreras (línea punteada, pin A/meta, detalle con tramos y badge Demo), sin que el filtro Hoy la esconda. Las carreras reales pasadas sí se siguen ocultando; el Circuito de las Estaciones quedó histórico sin ruta inventada.
- **MapLibre sin null numérico:** coordenadas de carreras, tramos, rutas de comida, ruta en el mapa y Perfect Day se validan antes de crear capas; ningún `null`/`""` llega a una propiedad numérica. El estilo base se limpia de `null` en paint/layout/minzoom/maxzoom.
- Los mensajes `content.452ac7d6.js false/undefined/Object` son de una extensión del navegador, no de 2DTODAY.

---

## v19 (2026-12-18): bazares, ciudades, reseñas, actividad, URLs limpias

### Qué cambió
- **Icono Monumentos**: `account_balance` en categoría, pines, tarjetas y submenú.
- **JSON auto-actualizable sin cerrar la PWA**: la app pide los JSON de datos con `no-store`, revisa cada 60 s y al volver a la pestaña; si un JSON cambió, repinta lista y mapa conservando filtros y cámara. El service worker v19 sirve los JSON network-first. Actualiza el archivo en tu hosting y se refleja solo.
- **Categoría exclusiva**: al elegir una categoría (Museos, Carreras, Bazares…) el mapa muestra solo eso. `events-scroll` sigue mostrando solo `publicidad.json`.
- **Búsqueda**: al tocar un resultado, el mapa vuela a su pin, lo resalta con pulso y abre el detalle.
- **Buscar cerca de mí**: radio de **5 km** con círculo en el mapa, resultados ordenados por distancia y distancia en cada tarjeta; si no hay nada en 5 km lo dice claro. Botón «Quitar radio» para salir.
- **Optimización PWA**: imágenes `loading=lazy` + `decoding=async`, debounce en búsqueda/filtros, pines que no se recrean si nada cambió, preconnect/preload, iconos PWA a su tamaño real (192/512, antes pesaban ~1 MB cada uno).
- **URLs limpias, sin `dist-seo`**: `hoy/`, `fin-de-semana/`, `conciertos/`, `bazares/`, `<id-del-evento>/` también en Laragon y GitHub Pages. Canonical sigue `https://www.2dtoday.com.mx/<id>/`.
- **Header claro** (logo + 2DTODAY/Eventos en Guadalajara + Hoy, Fin de semana, Conciertos, Bazares, Perfect Day rosa, Gastronomía) en hubs, páginas de evento, Perfect Day, Gastronomía y Cuenta. Tarjetas de eventos en hubs con foto, chip de horario y «Ver más →».

### bazares.json (nuevo)
Como `carreras.json` pero zona de bazar/tianguis: `streets` de calle X a calle XX con coordenadas `[[lng,lat],...]`, `zone` Polygon que se marca en el mapa, `tipo` bazar|tianguis, `dias`, `horario`, pin y detalle. Plantilla completa en `bazares.plantilla.json`. Hoy trae **1 solo ejemplo marcado DEMO** (no es un bazar real); reemplázalo por bazares reales verificados.

### ciudades.json (selector fácil)
Solo se muestran las ciudades con `"enabled": true`. Para habilitar Monterrey/CDMX/Edomex pon `enabled:true` y carga sus datos; para agregar ciudad o país copia una ficha con `centro:[lng,lat]`, `zoom`, `pais` y `paisCodigo`. Las deshabilitadas no aparecen ni filtran.

### Espacios publicitarios propios (para rentar, ajenos a AdSense)
Se configuran en `espacios-publicitarios.json`: pon `vendido:true`, `anunciante`, `titulo`, `imagen`, `url` y `texto`. Sin vender se ve «Espacio publicitario disponible / Anúnciate aquí». No ocupan ni tapan los espacios de Google AdSense, que se respetan aparte.

| Slot | Dónde | Tamaño de imagen | Formato/peso recomendado |
|---|---|---|---|
| `mapa-banner` | Mapa principal | **320×100 px** (se ve bien también 640×200 @2x) | JPG/WebP/PNG ≤ 100 KB |
| `hub-superior` | Hoy/Fin de semana/Conciertos/Bazares, arriba | **728×90 px** | JPG/WebP/PNG ≤ 150 KB |
| `hub-tarjeta` | Dentro de la rejilla de tarjetas | **300×250 px** | JPG/WebP/PNG ≤ 120 KB |
| `hub-lateral` | Lateral en computadora | **300×600 px** | JPG/WebP/PNG ≤ 200 KB |
| `detalle-evento` | Página de cada evento/lugar/bazar | **300×250 px** | JPG/WebP/PNG ≤ 120 KB |
| `perfectday` | Perfect Day | **728×90 px** | JPG/WebP/PNG ≤ 150 KB |
| `gastronomia` | Gastronomía | **300×250 px** | JPG/WebP/PNG ≤ 120 KB |
| `cuenta` | Mi cuenta | **728×90 px** | JPG/WebP/PNG ≤ 150 KB |
| `movil-inferior` | Barra inferior móvil | **320×50 px** (640×100 @2x) | JPG/WebP/PNG ≤ 60 KB |
| `social` | Compartir/redes del anunciante | **1200×628 px** | JPG/PNG ≤ 300 KB |

Reglas: imagen al tamaño exacto o al doble para pantallas retina, texto legible en móvil, sin parpadeos, enlace `https://` del anunciante.

### Negocios, reseñas, calificaciones y campanita
- **Negocio tipo Google Maps**: en `rutas-de-comida.plantilla.json` (ruta y paradas) van `hours` por día (`"lunes":"09:00-18:00"`), `dias`, `telefono`, `whatsapp`, `web`, `redes`. La app calcula **Abierto ahora / Cerrado** sola.
- **Gastronomía**: puntuación, comentarios y fotos visibles; las estrellas de cada usuario **sí influyen** en el promedio general (ponderado con el rating editorial). Fotos por enlace directo; la foto elegida del teléfono se previsualiza en el dispositivo (subida pública requiere storage, p. ej. R2, a futuro).
- **Sin calificación de eventos** (v21): eventos, museos y lugares ya no se califican; las estrellas quedan solo en Gastronomía/negocios.
- **Campanita** entre calendario y cuenta: feed translúcido «X va a asistir a Y / reseñó un negocio».
- **Público real entre usuarios**: reseñas, calificaciones y actividad se guardan en tu Worker de Cloudflare (`cloudflare/`, endpoints `/resenas`, `/calificaciones`, `/actividad`, mismo KV, sin secreto nuevo). **Hay que desplegar el Worker actualizado** (`cd cloudflare && npx wrangler deploy`) para que lo vea todo el mundo; mientras tanto funciona en cada dispositivo con localStorage, sin romperse. Sin login, nombre opcional.

### Seguridad y F12 (honesto)
El código de una página web **no se puede ocultar** de F12: el navegador necesita descargarlo para mostrarla, y bloquear F12/clic derecho no protege nada y espanta usuarios. Lo que sí está hecho: **ninguna clave ni secreto en el cliente** (VAPID privada y demás solo en Cloudflare/Vercel), sin `console.log` sensibles, sin source maps, reseñas/actividad validadas y sanitizadas en app y Worker, y headers de seguridad en `vercel.json` (CSP en modo Report-Only para revisar consola antes de imponerla, nosniff, Referrer-Policy, Permissions-Policy). Recuerda rotar las claves viejas de Google/Ticketmaster que estuvieron en el HTML original.

## v20 (2026-12-18): arquitectura optimizada y escalable, cero carpetas por evento

Alan corrigió la v19: una carpeta por cada link genera miles de carpetas si
crecen los eventos. La v20 lo elimina por completo.

**Antes / después:** 553 carpetas en la raíz y 1,313 archivos → **16 carpetas
fijas** (hoy, fin-de-semana, conciertos, bazares, perfectday, gastronomia,
cuenta, legal, js, styles, api, cloudflare, scripts, public, evento, data;
más `.github` oculta) y **91 archivos**. Las 692 fichas (533 eventos, 155
lugares, 2 carreras, 1 bazar demo, 1 publicidad) ya no son carpetas.

**Cómo funciona:**
- **Vercel producción:** `www.2dtoday.com.mx/<id>/` se reescribe a una sola
  función, `api/evento.js`, que lee los JSON y devuelve HTML completo
  server-rendered (title, meta description, canonical
  `https://www.2dtoday.com.mx/<id>/`, OG/Twitter, JSON-LD, contenido
  editorial, header claro imagen 1, espacio propio y bloque AdSense
  respetados). Id inexistente = 404 real. Caché de borde 5 min con
  revalidación en segundo plano. Google y AdSense ven página real por id
  sin ningún archivo por evento.
- **Laragon / GitHub Pages (sin servidor):** Más Detalles y Compartir
  enlazan a la única plantilla `evento/?id=<id>` dentro de la subruta real
  (`https://localhost/2d2.0/evento/?id=...`,
  `weapon276.github.io/cintia/evento/?id=...`), que lee los JSON y pinta la
  misma ficha. El canonical sigue siendo `www.2dtoday.com.mx/<id>/`.
- **Un solo render:** `js/detalle.js` lo comparten la función de Vercel y la
  plantilla local; ahí vive también el índice que asigna el id único de cada
  ficha entre todas las colecciones (mismo orden histórico: ningún link de
  evento ya compartido cambia; lugares/carreras/bazares/publicidad ahora
  también viven en `/<id>/`, y los enlaces viejos `/lugares/<id>/`,
  `/carreras/<id>/`, etc. siguen resolviendo por rewrite).
- **Hubs:** solo 4 carpetas fijas (`hoy/`, `fin-de-semana/`, `conciertos/`,
  `bazares/`), tarjetas imagen 3 enlazando a `../evento/?id=<id>`.
- **Generador:** `scripts/generar-paginas-seo.py` ya no crea carpetas por id;
  solo regenera hubs, `sitemap.xml` (705 URLs listando `/<id>/` desde los
  JSON), `robots.txt` y `ads.txt`, y limpia carpetas generadas viejas.
- **Escalar a 20 mil eventos = editar `eventos.json`** y correr
  `python3 scripts/generar-paginas-seo.py` para sitemap/hubs. Cero carpetas
  nuevas, mismo zip ligero.
- Service worker **v20** (precache solo shell + `evento/index.html` +
  `js/detalle.js`, nunca páginas por evento). Haz Ctrl+Shift+R la primera vez.

## v21 (21 dic 2026) — correcciones de Alan

- **Sin calificación de eventos**: fuera estrellas/promedio de eventos,
  museos y lugares, modal Perfect Day de asistencia, activación por GPS
  y actividad «calificó evento». Las reseñas y estrellas de
  **Gastronomía/negocios** se quedan; el Worker `/calificaciones` solo
  acepta `tipo:'gastronomia'` (o negocio/restaurante/ruta-de-comida).
- **Un solo botón de anunciar en la app**: `anunciateMapaBtn`
  («¿Tienes un negocio? Anúnciate con nosotros»). Fuera el botón de la
  sidebar y el placeholder del banner del mapa (el slot solo se pinta
  si está vendido). En hubs/secciones un solo letrero por página.
- **Boliches** con icono de bola/pinos en categoría, pin, tarjeta
  y submenú (en v22 pasó a SVG propio, ver abajo).
- **Memoriales ya no se carga**: categoría quitada de menú/filtros/mapa.
  Monumentos sigue con `account_balance`.
- **Parques** en verde vivo `#2F9E44` (antes `#a8e0a8`), distinto de
  Museos `#114711` y Boliches `#228b22`; actualizado en categorías,
  `lugares.json` y relleno de parques del mapa base (`#B2F2BB`).
- **Primero el evento, la ruta debajo**: capas de ruta de carreras y
  zona/calles de bazares/tianguis insertadas bajo las etiquetas del
  mapa; pines HTML (principal, salida A, meta, bazar) con z-index
  encima. Tocar pin/salida/meta abre el detalle; tocar la ruta/zona
  también abre de qué evento se trata (y resalta el tramo).
- **Guiño de la pestañita** `sidebarHandle`: al abrir la app la sidebar
  se asoma 40 px y regresa una vez (~900 ms), sin cambiar el estado
  final, sin correr si ya interactuaste y respetando
  `prefers-reduced-motion`.
- Service worker **v21** (Ctrl+Shift+R la primera vez). Sin carpeta por
  evento: 16 carpetas fijas, igual que la v20.

## v22 (21 dic 2026) — icono de boliche, pines y guiño

- **Boliches con SVG propio** (bola con agujeros + pino), inline y
  reutilizable (`iconoCategoriaHTML` en `js/categorias.js`, mismo SVG en
  `js/detalle.js`): pastilla, submenú, pin, tarjeta, búsqueda y ficha.
  Ya no depende de la ligadura de la fuente de iconos, que en el
  navegador de Alan se veía como texto «_BOING».
- **Pines fijos sobre su coordenada a todo zoom**: la causa del
  desplazamiento en fila era `.pin{position:relative}` (v21), que
  pisaba el `position:absolute` de `.maplibregl-marker` y dejaba los
  pines en el flujo del documento. Ahora la raíz del pin es solo el
  ancla que MapLibre posiciona (absoluta, tamaño fijo, `anchor:'center'`,
  `offset:[0,0]`, sin transform ni animación propios); la forma de gota
  y su rotación viven en el hijo `.pin-cuerpo`.
- **Guiño visible**: se dispara después de que el splash se oculta
  (antes quedaba detrás de él), se asoma 52 px y regresa una vez,
  abierta o cerrada, sin que lo cancele un toque de arranque y
  respetando `prefers-reduced-motion`.
- **Consola sin «Expected number, found null»**: la causa era la capa
  `building-3d` del estilo base (`["get","render_height"]` sin dato =
  null). `js/map-style.js` envuelve toda propiedad numérica `["get",…]`
  en `["coalesce",["to-number",…],0]`.
- **Rendimiento en Todas**: ya no se crean hasta 500 marcadores DOM;
  solo pines del viewport con tope según zoom (120/220/320),
  repintado con throttle al terminar el gesto y anillo de «hoy» sin
  animación en decenas de pines.
- Service worker **v22** (Ctrl+Shift+R la primera vez). Sin carpeta por
  evento: 16 carpetas fijas, igual que la v20/v21.

## v23 (21 dic 2026) — aura de hoy, consola y rendimiento

- **Aura de hoy de vuelta**: el pin de un evento de hoy (fecha local
  de Guadalajara, `America/Mexico_City`) lleva anillo pulsante en el
  color de su categoría, animado solo en el hijo `.pin-aura-hoy` con
  transform/opacity; la raíz Marker no se toca y el pin no se
  desplaza. Eventos que no son hoy no llevan aura. Respeta
  `prefers-reduced-motion`.
- **Consola sin "Expected value to be of type number, but found
  null"**: la capa `building-3d` del estilo base se elimina completa
  y toda expresión `["get",...]` en contexto numérico (interpolate/
  step/case/match/aritmética, filtros con comparación numérica,
  text-field/icon-image/color) se sanea con `coalesce` en
  `js/map-style.js`, en claro y oscuro. Capas propias (carreras,
  bazares, rutas de comida, OSRM, círculo 5 km) solo usan valores
  constantes o con respaldo.
- **Repintado por lotes**: los pines se reutilizan por clave (no se
  recrea el DOM si ya existe), los nuevos/obsoletos se procesan en
  trozos de 40 con `requestIdleCallback`/`requestAnimationFrame`, y
  la distancia al centro se precalcula una vez por pin. Sin la
  violación de `setTimeout` de 68 ms al terminar de mover el mapa.
- `content.452ac7d6.js` en consola es de una extensión del
  navegador, no de 2DTODAY.
- Service worker **v23** (Ctrl+Shift+R la primera vez). Sin carpeta
  por evento: 16 carpetas fijas.
