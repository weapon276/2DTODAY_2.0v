# Datos SEO / AdSense — 2DTODAY

## Lugares (`lugares.json`, 114)
Cada lugar conserva sus campos originales y suma: `descripcion` (síntesis
propia desde nombre, categoría, ciudad y resumen publicado, sin estados
temporales tipo «Cerrado · Abre mañana»), `zona` (vacía: el registro no trae
colonia/zona, no se inventa), `ciudad`, `categoriaLabel`, `audiencia` y
`accesibilidad` (listas legibles desde los booleanos originales),
`como_llegar` (coordenadas registradas + verificación en la fuente) y
`fuente` (URL oficial si existe; vacía en 36 lugares sin URL publicada).
No se inventaron horarios ni precios: el horario mostrado sale del campo
`hours` ya existente.

## Escapadas y rutas de comida
`escapadas.json` y `rutas-de-comida.json` siguen en `[]`: aún no hay tours
ni negocios de comida que paguen publicidad con coordenadas verificadas.
Las fichas de ejemplo viven en `escapadas.plantilla.json` y
`rutas-de-comida.plantilla.json`, marcadas PLANTILLA (no son datos reales y
el generador SEO no las lee). Al cerrar un patrocinador real: copiar la
ficha al JSON real, completar todos los campos con datos verificados
(coordenadas, fuente, contacto) y regenerar con
`python3 scripts/generar-paginas-seo.py`. El hub Gastronomía
(`dist-seo/gastronomia/`) solo lista rutas con `is_sponsored: true`.

## AdSense — TODO-PUB-ID
El pub-ID que apareció en el código del sitio **no está confirmado** como de
la cuenta de Alan, así que ningún anuncio está activo:
- En cada página con contenido editorial (evento, lugar, hub con lista,
  gastronomía con contenido) hay un espacio etiquetado «Publicidad» con el
  script de AdSense **comentado** y el marcador `TODO-PUB-ID`.
- `ads.txt` (raíz y `public/`) lleva la línea comentada.
- Nunca hay bloque publicitario en pantallas vacías (hub sin eventos,
  gastronomía sin rutas pagadas), login, dashboard ni modales.

Al confirmar Alan su pub-ID en su cuenta AdSense:
1. En `scripts/generar-paginas-seo.py`, función `bloque_publicidad()`:
   descomentar el script y reemplazar `ca-pub-XXXXXXXXXXXXXXXX` por el
   pub-ID confirmado (y añadir el `<ins class="adsbygoogle">` con el
   `data-ad-slot` de la unidad creada en AdSense).
2. En el mismo generador, `ads.txt` debe quedar con la línea activa:
   `google.com, pub-XXXX, DIRECT, f08c47fec0942fa0`
   (con el número confirmado, sin `ca-`).
3. Regenerar: `python3 scripts/generar-paginas-seo.py` y verificar
   `https://www.2dtoday.com.mx/ads.txt` ya publicado antes de apelar.
