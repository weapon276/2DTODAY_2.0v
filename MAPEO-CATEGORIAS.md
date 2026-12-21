# Mapeo de categorías: tus 16 de Overpass → 2DTODAY

Preparado el 12 dic 2026, antes de importar lugares reales de Jalisco.

## El desajuste que había que corregir primero

Las 16 categorías actuales de 2dtoday.com.mx son tipos de Google Places
(`museum`, `art_gallery`, `church`, `library`, `monument`, `park`, `zoo`,
`aquarium`, `movie_theater`, `stadium`, `amusement_park`, `bowling_alley`,
`dance`, `parade`, más `all` y `events`). **No tienen Teatro, Centro de
arte/taller ni Recinto de eventos**, que sí están en tu lista de
16 de Overpass.

Por eso en la demo los 8 lugares de muestra quedaron forzados:
Teatro Degollado como «Monumentos», Teatro Diana y C3 Stage como «Cine
Alternativo», Conjunto Santander como «Galerías». Con miles de lugares
reales ese error se multiplicaría.

## Mapeo aplicado en `scripts/actualizar-lugares.py`

Colores, fondos e iconos exactos del sitio donde la categoría ya existe;
clave propia, con color de tu paleta, donde no existe:

| Overpass | cat en lugares.json | Etiqueta | Color |
|---|---|---|---|
| tourism=museum | museum | Museo | #1D6A5E |
| tourism=gallery | art_gallery | Galería | #F5B027 |
| amenity=place_of_worship | church | Iglesia | #8B5CF6 |
| amenity=library | library | Biblioteca | #CA8A04 |
| historic=monument | monument | Monumento | #2979FF |
| tourism=zoo | zoo | Zoológico | #E91E63 |
| tourism=aquarium | aquarium | Acuario | #0891B2 |
| amenity=cinema | movie_theater | Cine | #DB2777 |
| leisure=stadium | stadium | Estadio | #DC2626 |
| tourism=theme_park | amusement_park | Parque temático | #E11D48 |
| leisure=bowling_alley | bowling_alley | Boliche | #7C3AED |
| leisure=dance | dance | Danza / Baile | #D946EF |
| amenity=arts_centre | arts_centre *(nueva)* | Centro de arte / Taller | #EAB308 |
| amenity=theatre | theatre *(nueva)* | Teatro | #6D28D9 |
| amenity=events_venue | events_venue *(nueva)* | Recinto de eventos | #0891B2 |

Decisión tuya: añadir esas 4 como filtros nuevos (recomendado: sin Teatro
no hay forma de filtrar tus eventos de teatro) o mapearlas a una existente
(theatre→movie_theater, arts_centre→art_gallery, events_venue→events,
monument) y perder la distinción.

## Todo Jalisco, sin timeout y sin Overpass en vivo

- `scripts/generar-consultas-jalisco.py` genera 16 consultas, una por zona
  (retícula lat 18.9–22.8, lon −105.7 a −101.5), cada una con tus 16
  categorías y `out center`.
- Se corren **una vez fuera de línea** (GitHub Actions semanal o a mano),
  nunca desde el navegador de cada visitante: el servidor público de
  Overpass no debe ser parte sustancial de una oferta comercial.
- `scripts/actualizar-lugares.py zona-*.json lugares.json` fusiona las 16
  respuestas, deduplica por `osm_id` y por nombre+coordenadas, descarta
  sin nombre/coordenadas, y conserva ciudad/web/horario solo si OSM los
  trae. Imprime el conteo por categoría para revisar antes de publicar.
- Atribución obligatoria visible en el mapa: © OpenStreetMap contributors.

## Ojo con el volumen

`place_of_worship` en todo Jalisco pueden ser miles de pines
y tapar museos, talleres y teatros, que es justo lo que quieres destacar.
Opciones al generar: mostrar iglesias/memoriales solo desde zoom 13, o
cargarlos como capa apagada por defecto. Se decide con el conteo real de
la primera extracción, no antes.

## Dato a verificar antes de publicar

En la demo y en este paquete el Mercadito Jacaranto del dom 20 dic 2026
lleva hora 11:00–18:00, pero en la lista semanal de Jacaranto del 10 dic
la hora **todavía no estaba publicada** (quedó en blanco). No publicar esa
hora hasta que la revisión del jueves 17 la confirme en un post de
@jacaranto.bazar.

> v21 (2026-12-21): Alan pidió que Memoriales ya no se cargue; la categoría se quitó de la app. Monumentos sigue con `account_balance`.
