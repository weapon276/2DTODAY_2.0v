# RESUMEN-V2.md — 2DTODAY v2.0 (13 dic 2026)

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
- 6 páginas legales en `legal/` sin huecos visibles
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

## Actualización 15 dic 2026 (2)

Corregido: submenú de categorías se cierra con X, al elegir, ESC, clic
fuera (captura) y al abrir cualquier otro modal/panel, vía
`closeAllPanels(excepto)` desde todos los `open*`/`toggle*`; sidebar se
oculta entera con sidebar-top/events-scroll/app-footer (causa: header
bajo la sidebar z 1000<2000 y footer absolute), menú siempre accesible,
cierra con menú/X/ESC/overlay/mapa en móvil y también en escritorio;
sidebar-top compacta (botones 44-46px, buscador 40px, idioma+ciudad en
una fila), events-scroll con la mayor altura y patrocinado sticky bajo
“Qué hacer” (fuera del footer).

SEO por ID: 533 eventos con URL canónica `www.2dtoday.com.mx/<id>/`
(ej. /KidZaniaGuadalajara1/), copia en /eventos/<slug>/ con canonical a
/<id>/, sitemap 659 URLs solo con /<id>/ para eventos, rewrite final
/:id en vercel.json tras rutas reservadas. IDs sanitizados, 11 duplicados
con sufijo de fecha. Compartir/Más Detalles usan /<id>/ (en Laragon,
dist-seo/<id>/ relativo). sw v10.

Verificación: node --check y npm test OK, py_compile OK, JSON válidos,
ids JS = ids Python (533 únicos, todos en sitemap y disco), servido en
/2d2.0/ con 200 en index, manifest, icon, app.js, CSS, perfectday,
eventos.json, página de evento por id y duplicado, hub hoy y sw.js.
Pendientes honestos: no probado en navegador real de Alan
(Ctrl+Shift+R por sw v10); ads.txt sigue sin pub-ID confirmado;
escapadas/rutas de comida sin datos pagados reales.

## Actualización 15 dic 2026 (3): modales, Más Detalles y cat-groups

Tres fallos que Alan seguía viendo, corregidos sin quitar nada anterior.
Service worker **v11** (en Laragon, Ctrl+Shift+R la primera vez).

### 1. Todos los modales se cierran tocando el mapa / fuera, no solo con la X

Causa: el handler global de clic fuera solo cerraba submenú/vista/ayuda/
sidebar; los demás modales dependían de su overlay, y los paneles
flotantes (ayuda, escapaditas, vista) ni siquiera cubren el mapa, así
que tocar el mapa no los cerraba en el navegador real.

Ahora es redundante, tres vías: (a) overlay a pantalla completa de cada
modal con clic para cerrar, (b) listener global en captura
(`cerrarAlTocarFuera` + registro `PANELES_CIERRE_FUERA` en `js/app.js`)
que cierra cualquier modal/panel abierto si el clic cae fuera de su
tarjeta y fuera del botón que lo abre, con orden de pila (clic dentro
de la ruta no cierra el detalle de debajo; clic en el detalle con la
ruta abierta cierra solo la ruta), y (c) `map.on('click')` que cierra
todos los modales/paneles (salvo si el toque fue sobre un pin, que abre
su detalle). No se cierra al clic DENTRO de la tarjeta (favorito,
compartir, Cómo llegar, Más Detalles) ni con el clic que lo abre (los
botones toggle están exentos). ESC sigue cerrando. Única excepción, como
pidió Alan antes: el calendario solo se cierra con **Done** (ESC cancela).

Cómo se cierra cada uno (verificado uno por uno en código y en prueba
DOM automatizada, 50/50):

| Modal/panel | X | Overlay/backdrop | Clic fuera (captura) | Clic en el mapa | ESC |
|---|---|---|---|---|---|
| Detalle evento `eventDetailModal` | sí | sí | sí | sí | sí |
| Ruta `routePickerModal` | Cancelar | sí | sí (solo la ruta si el clic es en el detalle) | sí (ruta+detalle) | sí |
| Publicidad `adsModal` | sí | sí | sí | sí | sí |
| Ciudad `cityModal` | sí | sí | sí | sí | sí |
| Idioma `languageModal` | sí | sí | sí | sí | sí |
| Genérico/cuenta `modal-backdrop` | sí | sí (backdrop) | sí | sí | sí |
| Ayuda `helpPanel` | — | — | sí | sí | sí |
| Categorías `submenu` | sí | — | sí | sí | sí |
| Escapaditas `sidebarRight` | sí | — | sí | sí | sí |
| Vista Guadalajara/Jalisco `viewMenu` | — | — | sí | sí | sí |
| Calendario | — | — | **no** | **no** | cancela; cierra con Done |

### 2. "Más Detalles" llevaba a una página que no existe

Causa: en local se resolvía `new URL('dist-seo/<id>/', location.href)`;
abriendo la app sin barra final (`https://localhost/2d2.0`) eso caía en
`https://localhost/dist-seo/<id>/`, fuera de la subcarpeta → 404.
Además lugares/carreras/publicidad no tenían página propia enlazable
(botón deshabilitado o fuente externa).

Arreglo: la raíz de la app se deriva del módulo
(`APP_ROOT = new URL('../', import.meta.url)`, porque `js/app.js` vive en
`<raíz>/js/`), así que `dist-seo/...` resuelve dentro de la subcarpeta
con o sin barra final, con o sin `index.html`. En Vercel enlaza a
`/<id>/` (eventos), `/lugares/<slug>/`, `/carreras/<id>/`,
`/publicidad/<id>/`, `/escapadas/<id>/`, `/rutas-de-comida/<id>/`
(rewrites nuevos en `vercel.json` antes del `/:id` final).

El generador SEO ahora también genera páginas de carreras (2),
publicidad (1, etiquetada Patrocinado), escapadas (0 hoy) y rutas de
comida (0 hoy) con su información existente, sin inventar datos, y las
suma al sitemap: **662 URLs**. Cada página trae nombre, fecha/hora,
sede, ciudad, resumen, imagen válida (sin dicts JSON-LD ni URLs firmadas
de Instagram), audiencia, accesibilidad, categoría, fuente oficial,
canonical, JSON-LD y enlaces internos.

Verificación contra disco (`scripts/validar-enlaces-mas-detalles.py`,
también `npm run validar`): **650 enlaces Más Detalles verificados** =
533 eventos + 114 lugares + 2 carreras + 1 publicidad + 0 escapadas +
0 rutas, todos con archivo existente y canonical correcto. Servido en
subcarpeta `/2d2.0/`: 200 en index, app.js, perfectday y páginas de
evento normal, con id duplicado (`SamsonetDaliladeSaintSans-2026-12-12`),
con espacios (`El-misterio-de-navidad-Dic-12`), lugar, carrera y
publicidad.

### 3. cat-groups: en events-scroll solo eventos y publicidad

Se quitó `<div class="cat-groups" id="cat-groups">` de la sidebar (la
fila de píldoras con scroll horizontal que ocupaba espacio).
`renderCategorias()` ya no depende de ese elemento: sincroniza el botón
flotante de categorías y su submenú, que siguen funcionando perfecto
(`setCategory` intacto). En `events-scroll` queda: "Qué hacer" +
patrocinado sticky de `publicidad.json` visible + chips de fecha +
lista de eventos. El patrocinado no se duplica en el footer.

Verificación: `node --check` y `npm test` OK, `py_compile` OK, JSON
válidos, prueba DOM (jsdom) 50/50 de cierre de modales/Más Detalles/
cat-groups, servido en `/2d2.0/` con 200. Pendientes honestos: no
probado aún en el navegador real de Alan (Ctrl+Shift+R por sw v11);
ads.txt sigue sin pub-ID confirmado; escapadas/rutas de comida sin
datos pagados reales (páginas se generan solas cuando haya datos).


## 404 de páginas de eventos en Laragon y GitHub Pages (15 dic 2026)

Error real de Alan: `GET https://weapon276.github.io/DeepPurpleenGuadalajara/ 404`.
Causa: `eventoPageUrl()` en `js/app.js` solo usaba `dist-seo/<id>/` desde
`APP_ROOT` si el host era localhost; en cualquier otro host devolvía
`${location.origin}/<id>/`. En GitHub Pages la app vive en subruta
(`weapon276.github.io/<repo>/`), así que `/DeepPurpleenGuadalajara/` caía
fuera del repo. La página sí existía en `dist-seo/DeepPurpleenGuadalajara/index.html`.

Arreglo:
- `eventoPageUrl()`: URL bonita `/<id>/` solo si el host es
  `www.2dtoday.com.mx` o `2dtoday.com.mx` (producción Vercel, rewrite
  `/:id`); en cualquier otro host/subruta, `dist-seo/<path>` desde
  `APP_ROOT` (`import.meta.url`). Aplica a eventos, lugares, carreras,
  publicidad, escapadas y rutas de comida.
- `shareEvent()`: comparte un link que abre donde está alojada la app
  (misma regla); el canonical SEO dentro de la página generada sigue
  siendo `https://www.2dtoday.com.mx/<id>/`.
- Enlaces internos de páginas SEO (`scripts/generar-paginas-seo.py`) y de
  `legal/*.html`: relativos según profundidad (`dist-seo/<id>/` →
  `../../`, `dist-seo/lugares/<slug>/` y copia `dist-seo/eventos/<slug>/`
  → `../../../`, hubs `dist-seo/hoy/` → `../../`, `legal/` → `../`),
  p. ej. `../../dist-seo/hoy/`, `../../perfectday/`,
  `../../legal/acerca-de.html`, `../../?openEvent=<id>`. Funcionan en
  subruta y en Vercel raíz. Canonical/og:url/JSON-LD sin cambio.
- Resto revisado: sin `href="/..."` ni `fetch('/...')` que asuman raíz;
  los JSON de datos, `api/push/*` y el registro del service worker se
  resuelven desde la raíz real de la app. `perfectday/` ya era relativo.
- SEO regenerado: 662 URLs en sitemap, canonicals sin cambio;
  `scripts/validar-enlaces-mas-detalles.py`: 650 enlaces verificados.
- Prueba servida simulando GitHub Pages en `/cintia/` y Laragon en
  `/2d2.0/`: 200 en index, `js/app.js`, Más Detalles de
  DeepPurpleenGuadalajara (`<subruta>/dist-seo/DeepPurpleenGuadalajara/`),
  un lugar, una carrera, perfectday, legal, JSON, manifest, sw, y en
  todos los enlaces internos de esa página de evento.
- Service worker **v12** (Ctrl+Shift+R la primera vez en
  Laragon/GitHub Pages). No se publicó nada: la URL bonita
  `www.2dtoday.com.mx/<id>/` funcionará al publicar en Vercel con el
  dominio; mientras tanto, en GitHub Pages/Laragon el link abre
  `dist-seo/<id>/` dentro de la subruta.

## v13 (16 dic 2026) — resumen de cambios
Pines constantes al zoom; header solo menú/tema/corazón/fecha y favoritos pasados ocultos; sidebar-top compacta y events-scroll visible; calendario con pasados bloqueados y rango que filtra mapa+lista (Done/ESC); btn-view-menu extensible por estados; gastronomia/ solo pagados (hoy vacío honesto) con ficha y reseñas moderadas; Perfect Day con rango de fechas, barra/panel Mi día, grupos con código y votos, propuestas automáticas reales; cuenta/ con registro/login/dashboard y API segura (scrypt, cookie httpOnly, anti-inyección, rate limit) con modo local etiquetado sin backend; páginas SEO con header 2DTODAY y contenido editorial, AdSense solo en contenido con TODO-PUB-ID sin confirmar, ads.txt/robots/sitemap 663 URLs; lugares.json 114/114 enriquecidos, escapadas/rutas vacíos honestos con plantillas; cookies Solo esenciales/Aceptar; código JS comentado en español Inicio/Fin por función; sw v13. Verificado: node --check/npm test, py_compile, JSON, 650 enlaces Más Detalles contra disco, 200 en subrutas /2d2.0/ y /cintia/ (index, app.js, perfectday, gastronomia, cuenta, evento, manifest, sw, legal). No publicado. Pendientes: pub-ID, responsable legal, KV en Vercel, datos pagados reales.

## v14 (2026-12-16) — Lugares reales con colores de Alan + JSON demo publicitarios
lugares.json 114 → 155 (41 agregados reales verificados): Galerías 12, Centro de Diversiones 8 (los 7 nombrados por Alan + Skyfun Centro Sur), Parques 7, Cines Alternativos 4, Estadios 4, Boliches 3, Acuarios 2, Danza & Baile 2; Museos 30 y Biblioteca 25 recoloreados a #114711/#004040. Desfiles/Circos 0 lugares fijos honestos. SEO regenerado: 155 páginas de lugares, sitemap 704 URLs, 691 enlaces Más Detalles verificados. Demo JSON publicitarios en 2dtoday-demo-publicidad-mapa (publicidad/escapadas/rutas demo + mapa mínimo); producción escapadas/rutas sigue []. Service worker v14.

## v15 (2026-12-16) — Sin login/registro/base de datos, invitación por enlace, pestañita y ruta en mapa
Cuenta sin login ni registro: botón account_circle de vuelta en el header, panel cuenta/ con Mi día, grupos, viajes y reseñas todo en localStorage; eliminadas api/auth, api/planes, api/grupos, api/resenas (queda solo api/push, api/cron, api/ticketmaster). Invitación funcional sin servidor: el enlace lleva el plan completo en el hash, validado/sanitizado, código corto HKQR5Z como identificador; canjear enlace completo siempre funciona, solo código si ya está en el dispositivo; sin sincronización en tiempo real. Textos sin mención a patrocinio/pago para el usuario en app, Perfect Day, gastronomía, escapadas y SEO; estados vacíos neutros; solo letrerito "Patrocinado" en tarjeta/ficha cuando exista. Pestañita discreta en el borde de la sidebar (toque/arrastre, visible abierta y cerrada). Botón Ruta en event-detail-actions-row (eventos, lugares, carreras, negocios): A pie/En carro con OSRM público sin clave, origen geolocalización o centro del mapa, línea 2DTODAY, distancia/tiempo, fitBounds, Quitar ruta. SEO regenerado (sitemap 704 URLs), sw v15. Pendientes honestos: pub-ID AdSense sin confirmar, responsable legal, datos reales de escapadas/gastronomía; OSRM demo es de uso ligero.

## v16 (2026-12-16) — Rutas en mapa, tarjetas compactas, push Cloudflare, patrocinado grande, scroll solo publicidad
Coordenadas validadas en toda la app ("" nunca es 0,0; rango México): ruta de comida con pin principal en Todas/Gastronomía, paradas numeradas, línea punteada 2+, Hoy no la esconde, detalle con Cómo llegar/Compartir/Ruta/Más Detalles/reseñas Gastronomía; producción rutas-de-comida.json sigue []. Tarjetas events-scroll compactas (foto angosta, líneas limitadas, iconos/botones pequeños). Push vuelve al Worker de Cloudflare de Alan corregido en cloudflare/ (sintaxis línea 420, KV SUBSCRIPTIONS, cron cada minuto, VAPID pública conservada, privada solo secreto): corazón programa avisos 1 día/1 hora antes sin duplicar, quitar corazón desprograma; frontend CLOUDFLARE_PUSH_URL en js/push-client.js; falta despliegue/secreto de Alan. sponsored-sticky-ad grande dorado sticky con imagen/icono y texto grande. events-scroll SOLO publicidad.json (listaPublicidadScroll, conteo refleja eso, sticky principal + tarjetas debajo); mapa sigue con visibles() por categoría/buscador/fecha; revertir cambiando listaScroll=listaMapa en renderLista(). sw v16.

## v17 (2026-12-16) — Mapa que se mueve en toda su superficie
Causa exacta: `.overlay.show` a pantalla completa con pointer-events:auto + blur cuando sidebar/escapaditas estaban abiertas en celular; la mitad visible del mapa no recibía arrastre/zoom. Overlay neutralizado (nunca show, pointer-events:none, sin dim/blur); clic en mapa sigue cerrando sidebar/modales. Auditoría de capas: header/header-actions/main-categories/view-btns/toast/banner festivo/confetti pointer-events:none con botones auto; paneles y modales cerrados none+hidden; cookie/map-route-info/install solo botones auto; pestañita solo su franja 24x76; controles MapLibre contenedor none, controles auto; canvas touch-action:none. Capas fullscreen restantes justificadas: splash inicial (hide=none), #app/#map, overlays dentro de modal abierto. MapLibre: dragPan, scrollZoom, touchZoomRotate, doubleClickZoom, keyboard, boxZoom true, cooperativeGestures false, sin maxBounds, minZoom 4, handlers re-activados tras crear el mapa. Verificado node --check todos los JS, auditoría CSS/DOM de capas, servido /2d2.0/ y /cintia/ 200 en index/app.js/CSS/sw/manifest/perfectday/gastronomía/cuenta. sw v17. No publicado; falta prueba de Alan en celular/computadora con Ctrl+Shift+R.

## v18 (2026-12-18) — SW 206, carrera demo visible, MapLibre sin null
SW v18: solo cachea 200 completas; Range/video/audio directo a red; todo cache.put en try/catch (antes resp.ok incluía 206 del logo.mp4 y tronaba Uncaught). Carrera ejemplo Chapultepec actualizada a 2026-12-20 07:00-10:00 con id nuevo, SEO/sitemap regenerados (704 URLs); esCarreraDemo() la muestra siempre Próxima punteada con pin A/meta en Todas/Carreras y en la lista de Carreras, Hoy no la esconde; reales pasadas ocultas, Circuito histórico sin ruta inventada. Coordenadas validadas (coordenadasRutaValidas) en carreras/tramos/OSRM/Perfect Day y limpieza de null en estilo base: ningún null numérico a MapLibre. content.*.js es extensión del navegador. Verificado node --check todos los JS, JSON, validar-carreras 0 errores, 691 enlaces Más Detalles, pruebas lógicas SW/carrera demo, servido /2d2.0/ y /cintia/ 22/22 en 200. No publicado; falta prueba de Alan con Ctrl+Shift+R.

## v19 (2026-12-18)
Monumentos `account_balance`; JSON auto-actualizable sin recargar (no-store + revisión 60 s/foco + SW v19 network-first, 206 sigue corregido); optimización PWA (lazy, debounce, iconos 192/512 reales, preconnect); categoría exclusiva en mapa; búsqueda vuela al pin con pulso; cerca de mí 5 km con círculo y distancias; `bazares.json` zona/calles tipo carreras + plantilla + 1 demo marcado; header claro imagen 1 y tarjetas imagen 3 en hubs/páginas; URLs limpias sin `dist-seo` en raíz (hoy/, fin-de-semana/, conciertos/, bazares/, <id>/), canonical www intacto, sitemap 705; espacios publicitarios propios en `espacios-publicitarios.json` (10 slots, tamaños en README) respetando AdSense; cuenta dashboard accesible; `ciudades.json` enabled/disabled; letrero negocio en mapa/hubs; negocio con horarios/días/teléfono/WhatsApp/redes y Abierto ahora; gastronomía con reseñas/fotos y promedio ponderado; sin calificación de eventos (v21); campanita de actividad entre calendario y cuenta. Reseñas/calificaciones/actividad públicas vía Worker Cloudflare (`/resenas`, `/calificaciones`, `/actividad`) con fallback localStorage: requiere desplegar Worker actualizado. Seguridad honesta F12: frontend no ocultable, sin secretos en cliente, CSP Report-Only + headers en vercel.json. Datos: 533 eventos, 155 lugares, 2 carreras, 1 publicidad, 1 bazar demo, escapadas/rutas [] honestos. Nada publicado.

## v20 (2026-12-18): cero carpetas por evento, una plantilla + una función
Corrección de Alan a la v19 (una carpeta por link no escala). Antes: 553
carpetas raíz / 1,313 archivos. Después: 16 carpetas fijas (+.github) / 91
archivos; 692 fichas sin carpeta. Vercel: rewrite `/:id` -> `api/evento.js`
(lee JSON, HTML server-rendered con canonical www/<id>/, OG, JSON-LD,
editorial, header imagen 1, AdSense/espacio propio, 404 real, caché borde).
Laragon/GitHub: única plantilla `evento/?id=<id>` en subruta real, mismo
render `js/detalle.js`, canonical www intacto. Hubs 4 fijos con tarjetas
imagen 3 a `../evento/?id=`; generador solo hubs+sitemap 705+robots/ads y
limpieza v19; agregar 20 mil eventos = JSON + regenerar sitemap. SW v20.
Verificado: node --check todo, api simulada evento/lugar/carrera/bazar/
publicidad 200 + 404, validador v20 OK, subrutas /2d2.0/ y /cintia/ 36/36 200.
Nada publicado.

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
