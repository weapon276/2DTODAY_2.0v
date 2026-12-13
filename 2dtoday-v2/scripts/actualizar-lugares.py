"""Convierte respuestas crudas de Overpass en lugares.json para 2DTODAY.

Uso (fuera de linea, una vez por semana; nunca desde el navegador):
  python3 scripts/actualizar-lugares.py respuesta1.json [respuesta2.json ...] lugares.json

Acepta varias respuestas (una por zona de Jalisco) y las fusiona.
Reglas: solo elementos con nombre y coordenadas (lat/lon, o
center.lat/center.lon para ways/relations). Sin nombre no hay pin.
No inventa nada: ciudad, web y horario solo si vienen en los tags de OSM.

Categorias: las 16 de Alan (Overpass) mapeadas a las claves y colores
exactos de 2dtoday.com.mx. theatre / arts_centre / events_venue /
memorial no existen en las categorias actuales del sitio (son tipos de
Google Places), asi que llevan clave propia en vez de forzarse a
Monumento / Cine / Galeria. Ver MAPEO-CATEGORIAS.md.
"""
import json
import sys
from collections import Counter

# (tag_key, tag_value, cat, label, color, bg, icon, letra)
CATS = [
    ("tourism", "museum", "museum", "Museo", "#1D6A5E", "#E6F2F0", "museum", "M"),
    ("tourism", "gallery", "art_gallery", "Galería", "#F5B027", "#FEF8E7", "palette", "G"),
    ("amenity", "place_of_worship", "church", "Iglesia", "#8B5CF6", "#EDE9FE", "church", "I"),
    ("amenity", "library", "library", "Biblioteca", "#CA8A04", "#FEF9C3", "local_library", "B"),
    ("historic", "monument", "monument", "Monumento", "#2979FF", "#E3F2FD", "attractions", "Mo"),
    ("historic", "memorial", "memorial", "Memorial", "#2979FF", "#E3F2FD", "attractions", "Me"),
    ("tourism", "zoo", "zoo", "Zoológico", "#E91E63", "#FCE4EC", "pets", "Z"),
    ("tourism", "aquarium", "aquarium", "Acuario", "#0891B2", "#CFFAFE", "water", "A"),
    ("amenity", "cinema", "movie_theater", "Cine", "#DB2777", "#FCE7F3", "theaters", "C"),
    ("leisure", "stadium", "stadium", "Estadio", "#DC2626", "#FEE2E2", "stadium", "E"),
    ("tourism", "theme_park", "amusement_park", "Parque temático", "#E11D48", "#FFE4E6", "attractions", "P"),
    ("leisure", "bowling_alley", "bowling_alley", "Boliche", "#7C3AED", "#EDE9FE", "sports_esports", "Bo"),
    ("leisure", "dance", "dance", "Danza / Baile", "#D946EF", "#FAE8FF", "music_note", "D"),
    ("amenity", "arts_centre", "arts_centre", "Centro de arte / Taller", "#EAB308", "#FEF9C3", "palette", "Ar"),
    ("amenity", "theatre", "theatre", "Teatro", "#6D28D9", "#EDE9FE", "theater_comedy", "T"),
    ("amenity", "events_venue", "events_venue", "Recinto de eventos", "#0891B2", "#CFFAFE", "event", "R"),
]


def categoria(tags):
    for k, v, cat, label, color, bg, icon, letra in CATS:
        if tags.get(k) == v:
            return cat, label, color, bg, icon, letra
    return None


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    entradas, salida = sys.argv[1:-1], sys.argv[-1]
    lugares, vistos_osm, vistos_nombre = [], set(), set()
    sin_nombre = duplicados = 0
    for entrada in entradas:
        data = json.load(open(entrada, encoding="utf-8"))
        for el in data.get("elements", []):
            tags = el.get("tags") or {}
            nombre = (tags.get("name") or "").strip()
            lat = el.get("lat") or (el.get("center") or {}).get("lat")
            lon = el.get("lon") or (el.get("center") or {}).get("lon")
            cat = categoria(tags)
            if not nombre or lat is None or lon is None or cat is None:
                sin_nombre += 1
                continue
            osm_id = f"{el.get('type')}/{el.get('id')}"
            clave_nombre = (nombre.lower(), round(lat, 5), round(lon, 5))
            if osm_id in vistos_osm or clave_nombre in vistos_nombre:
                duplicados += 1
                continue
            vistos_osm.add(osm_id)
            vistos_nombre.add(clave_nombre)
            cat_key, label, color, bg, icon, letra = cat
            lugar = {
                "name": nombre,
                "latitude": lat,
                "longitude": lon,
                "cat": cat_key,
                "label": label,
                "color": color,
                "bg": bg,
                "icon": icon,
                "letra": letra,
                "osm_id": osm_id,
                "source": "OpenStreetMap (Overpass, precalculado)",
            }
            if tags.get("addr:city"):
                lugar["city"] = tags["addr:city"]
            web = tags.get("website") or tags.get("contact:website")
            if web:
                lugar["url"] = web
            if tags.get("opening_hours"):
                lugar["opening_hours"] = tags["opening_hours"]
            lugares.append(lugar)
    lugares.sort(key=lambda l: (l["cat"], l["name"].lower()))
    json.dump(lugares, open(salida, "w", encoding="utf-8"),
              ensure_ascii=False, indent=2)
    conteo = Counter(l["cat"] for l in lugares)
    print(f"{len(lugares)} lugares escritos en {salida} "
          f"({duplicados} duplicados entre zonas, {sin_nombre} sin nombre/coordenadas/categoria)")
    for cat, n in sorted(conteo.items()):
        print(f"  {cat}: {n}")


if __name__ == "__main__":
    main()
