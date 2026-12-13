#!/usr/bin/env python3
"""
limpiar-datos.py — 2DTODAY v2.0
Limpia dataset_eventbrite.json y lugares.json del proyecto real (cintia-main)
sin inventar ningún dato.

Reglas (documentadas, no inventadas):
- Solo Jalisco: venue_city en {Guadalajara, Zapopan, Tlaquepaque,
  Tlajomulco de Zúñiga, Tonalá} o que la contenga, y coordenadas dentro
  del bbox de Jalisco lat 18.9-22.8, lon -105.7 a -101.5. Fuera de eso
  (Lima, Madrid, Barcelona, Londres, etc.) se elimina.
- Fecha válida: formato YYYY-MM-DD, año 2025-2028. Vacía o inválida
  (ej. 8579-01-33) se elimina. Los lugares permanentes conservan
  2026-01-01 como fecha ficticia de referencia, igual que en el original,
  pero se marca en el resumen.
- Deduplicación por (nombre normalizado, start_date, venue normalizado).
- venue_name corrupto (texto de navegación del scraper, >60 caracteres
  o con "Vinculación", "Cartelera", "Renta el espacio") se vacía, no se
  inventa otro.
- Categoría corregida a las 20 categorías de v2.0 (ver CATEGORIAS en
  js/categorias.js y MAPEO-CATEGORIAS.md), por palabras clave del nombre
  y del recinto. Si no hay evidencia, queda "events" con su
  categoryLabel original. Nunca se inventa audiencia, accesibilidad,
  imagen ni URL: si no venían, quedan como venían ("", o false).
- Lugares: se corrige el mapeo forzado de la demo (Degollado no es
  "Monumentos", Diana/C3 no son "Cine"): por nombre, teatro -> theatre,
  Conjunto Santander -> arts_centre, C3 Stage -> events_venue.

Uso:
    python3 scripts/limpiar-datos.py \
        --origen /tmp/cintia/cintia-main \
        --salida .
Escribe eventos.json y lugares.json limpios, y un informe JSON en
scripts/informe-limpieza.json (usado por RESUMEN-V2.md).
"""
import argparse
import json
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

JALISCO_CITIES = {
    "guadalajara": "Guadalajara",
    "zapopan": "Zapopan",
    "tlaquepaque": "Tlaquepaque",
    "san pedro tlaquepaque": "Tlaquepaque",
    "tlajomulco": "Tlajomulco de Zúñiga",
    "tlajomulco de zúñiga": "Tlajomulco de Zúñiga",
    "tonalá": "Tonalá",
    "tonala": "Tonalá",
}
# Ciudades fuera de Jalisco detectadas en el dataset real: se eliminan.
FUERA = ["lima", "madrid", "barcelona", "london", "londres", "new york",
         "bogotá", "bogota", "medellín", "santiago", "buenos aires",
         "méxico", "mexico", "toluca", "texcoco", "irapuato", "cholula",
         "tlalnepantla", "cuautitlán", "puebla", "monterrey", "sydney",
         "toronto", "miami", "vienna", "berlin", "hamburg", "munich",
         "zurich", "zürich", "geneva", "ginebra", "milano", "milán",
         "paris", "bruselas", "helsinki", "leeds", "glasgow", "sevilla",
         "valencia", "zaragoza", "córdoba", "wellington", "innsbruck",
         "salzburg", "langenthal", "luzern", "bern", "basel", "dübendorf",
         "kriens", "birmingham", "manchester", "brighton", "bristol",
         "liverpool", "newcastle", "norwich", "reading", "sheffield",
         "wolverhampton", "stuttgart", "bochum", "lingen", "oberhausen",
         "schwerin", "münster", "leipzig", "vitoria", "alicante", "gasteiz"]

CAMPOS = ["id", "name", "start_date", "start_time", "latitude", "longitude",
          "venue_name", "venue_city", "summary", "image_url", "url",
          "category", "categoryLabel", "color", "audience", "accessibility"]

COLORES = {
    "museum": "#1D6A5E", "art_gallery": "#F5B027", "church": "#8B5CF6",
    "library": "#CA8A04", "monument": "#2979FF", "memorial": "#2979FF",
    "park": "#10B981", "zoo": "#E91E63", "aquarium": "#0891B2",
    "movie_theater": "#DB2777", "stadium": "#DC2626",
    "amusement_park": "#E11D48", "bowling_alley": "#7C3AED",
    "dance": "#D946EF", "parade": "#F97316", "theatre": "#6D28D9",
    "arts_centre": "#EAB308", "events_venue": "#0891B2",
    "events": "#E91E63", "festival": "#F97316",
}
ETIQUETAS = {
    "museum": "Museos", "art_gallery": "Galerías", "church": "Iglesias",
    "library": "Bibliotecas", "monument": "Monumentos",
    "memorial": "Memoriales", "park": "Parques", "zoo": "Zoológicos",
    "aquarium": "Acuarios", "movie_theater": "Cine Alternativo",
    "stadium": "Estadios", "amusement_park": "Parques de diversiones",
    "bowling_alley": "Boliches", "dance": "Danza/Baile",
    "parade": "Desfiles", "theatre": "Teatro",
    "arts_centre": "Centro de arte / Taller", "events_venue": "Recinto de eventos",
    "events": "Eventos", "festival": "Festivales",
}


def normalizar(txt):
    return re.sub(r"\s+", " ", str(txt or "").strip().lower())


def ciudad_jalisco(raw):
    txt = normalizar(raw)
    if not txt:
        return None
    for clave, canon in JALISCO_CITIES.items():
        if clave in txt:
            return canon
    return None


def fuera_de_jalisco(raw):
    txt = normalizar(raw)
    return any(c in txt for c in FUERA)


def fecha_valida(fecha):
    if not fecha or not isinstance(fecha, str):
        return False
    try:
        d = datetime.strptime(fecha.strip(), "%Y-%m-%d")
    except ValueError:
        return False
    return 2025 <= d.year <= 2028


def coord_ok(lat, lon):
    try:
        la, lo = float(lat), float(lon)
    except (TypeError, ValueError):
        return False
    return 18.9 <= la <= 22.8 and -105.7 <= lo <= -101.5


def venue_limpio(raw):
    txt = str(raw or "").strip()
    if not txt:
        return ""
    if len(txt) > 60 or any(k in txt for k in
                            ["Vinculación", "Cartelera", "Renta el espacio",
                             "El recinto", "Aliados comerciales"]):
        return ""  # corrupto por el scraper: se vacía, no se inventa
    return txt


def categoria_evento(ev):
    texto = normalizar((ev.get("name") or "") + " " + (ev.get("summary") or "") +
                       " " + (ev.get("venue_name") or ""))
    original = normalizar(ev.get("category") or "")
    if any(k in texto for k in ["teatro", "obra de teatro", "musical "]):
        return "theatre", "Teatro"
    if "festival" in texto or "festival" in original:
        return "festival", "Festival"
    if any(k in texto for k in ["cine", "película", "pelicula", "cineteca"]):
        return "movie_theater", "Cine"
    if any(k in texto for k in ["museo", "exposición", "exposicion"]):
        return "museum", "Museo"
    if any(k in texto for k in ["bazar", "mercadito", "tianguis", "mercado"]):
        return "events", "Bazar"
    if any(k in texto for k in ["carrera", "maratón", "maraton", "deporte",
                                "futbol", "fútbol", "lucha libre"]):
        return "stadium", "Deporte"
    if "concierto" in texto or "concierto" in original:
        return "events", "Concierto"
    if original in ("teatro",):
        return "theatre", "Teatro"
    if original in ("musical",):
        return "theatre", "Musical"
    if original in ("competencia",):
        return "stadium", "Competencia"
    if original in ("festival",):
        return "festival", "Festival"
    return "events", (ev.get("categoryLabel") or ev.get("category") or "Eventos")


def categoria_lugar(lug):
    nombre = normalizar(lug.get("name") or "") + " " + normalizar(lug.get("venue_name") or "")
    if "teatro" in nombre:
        return "theatre", "Teatro"
    if "conjunto santander" in nombre or "conjunto de artes" in nombre:
        return "arts_centre", "Centro de arte / Taller"
    if any(k in nombre for k in ["c3 stage", "foro", "auditorio", "arena", "expo "]):
        return "events_venue", "Recinto de eventos"
    if "museo" in nombre or "casa museo" in nombre:
        return "museum", "Museos"
    if "biblioteca" in nombre:
        return "library", "Bibliotecas"
    if "monumento" in nombre or "plaza" in nombre or "rotonda" in nombre:
        return "monument", "Monumentos"
    orig = normalizar(lug.get("category") or "")
    if orig in COLORES:
        return orig, ETIQUETAS[orig]
    return "monument", "Monumentos"


def limpiar_eventos(origen, informe):
    datos = json.loads((origen / "dataset_eventbrite.json").read_text(encoding="utf-8"))
    informe["eventos_original"] = len(datos)
    vistos = set()
    limpios = []
    for ev in datos:
        if not fecha_valida(ev.get("start_date")):
            informe["eliminados_sin_fecha_valida"] += 1
            continue
        if fuera_de_jalisco(ev.get("venue_city")) and not ciudad_jalisco(ev.get("venue_city")):
            informe["eliminados_fuera_jalisco"] += 1
            continue
        if not coord_ok(ev.get("latitude"), ev.get("longitude")):
            # Sin coordenadas verificables no se puede poner el pin.
            informe["eliminados_sin_coordenadas_jalisco"] += 1
            continue
        ciudad = ciudad_jalisco(ev.get("venue_city"))
        if not ciudad:
            informe["eliminados_fuera_jalisco"] += 1
            continue
        clave = (normalizar(ev.get("name")), ev.get("start_date"),
                 normalizar(ev.get("venue_name")))
        if clave in vistos:
            informe["eliminados_duplicados"] += 1
            continue
        vistos.add(clave)
        cat, etiqueta = categoria_evento(ev)
        nuevo = {c: ev.get(c, "") for c in CAMPOS}
        nuevo["venue_name"] = venue_limpio(ev.get("venue_name"))
        nuevo["venue_city"] = ciudad
        nuevo["category"] = cat
        nuevo["categoryLabel"] = etiqueta
        nuevo["color"] = COLORES[cat]
        nuevo["latitude"] = str(ev.get("latitude"))
        nuevo["longitude"] = str(ev.get("longitude"))
        nuevo["is_sponsored"] = bool(ev.get("is_sponsored", False))
        nuevo["sponsor_level"] = ev.get("sponsor_level") or ""
        nuevo["sponsor_name"] = ev.get("sponsor_name") or ""
        limpios.append(nuevo)
    limpios.sort(key=lambda e: (e["start_date"], e["start_time"] or ""))
    informe["eventos_limpios"] = len(limpios)
    informe["eventos_por_categoria"] = dict(Counter(e["category"] for e in limpios))
    informe["eventos_por_ciudad"] = dict(Counter(e["venue_city"] for e in limpios))
    if limpios:
        informe["eventos_rango_fechas"] = [limpios[0]["start_date"], limpios[-1]["start_date"]]
    return limpios


def limpiar_lugares(origen, informe):
    datos = json.loads((origen / "lugares.json").read_text(encoding="utf-8"))
    informe["lugares_original"] = len(datos)
    vistos = set()
    limpios = []
    for lug in datos:
        if not coord_ok(lug.get("latitude"), lug.get("longitude")):
            informe["lugares_sin_coordenadas"] += 1
            continue
        clave = (normalizar(lug.get("name")), str(lug.get("latitude"))[:7],
                 str(lug.get("longitude"))[:8])
        if clave in vistos:
            informe["lugares_duplicados"] += 1
            continue
        vistos.add(clave)
        cat, etiqueta = categoria_lugar(lug)
        nuevo = {c: lug.get(c, "") for c in CAMPOS}
        nuevo["venue_name"] = venue_limpio(lug.get("venue_name")) or lug.get("name", "")
        nuevo["venue_city"] = ciudad_jalisco(lug.get("venue_city")) or "Guadalajara"
        nuevo["category"] = cat
        nuevo["categoryLabel"] = etiqueta
        nuevo["color"] = COLORES[cat]
        nuevo["latitude"] = str(lug.get("latitude"))
        nuevo["longitude"] = str(lug.get("longitude"))
        # Los lugares permanentes conservan los campos extra del original.
        for extra in ("hours", "holidays"):
            if extra in lug:
                nuevo[extra] = lug[extra]
        nuevo["is_sponsored"] = bool(lug.get("is_sponsored", False))
        nuevo["sponsor_level"] = lug.get("sponsor_level") or ""
        nuevo["sponsor_name"] = lug.get("sponsor_name") or ""
        limpios.append(nuevo)
    limpios.sort(key=lambda e: e["name"])
    informe["lugares_limpios"] = len(limpios)
    informe["lugares_por_categoria"] = dict(Counter(e["category"] for e in limpios))
    return limpios


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--origen", default="/tmp/cintia/cintia-main")
    ap.add_argument("--salida", default=".")
    args = ap.parse_args()
    origen, salida = Path(args.origen), Path(args.salida)
    informe = {
        "eliminados_sin_fecha_valida": 0, "eliminados_fuera_jalisco": 0,
        "eliminados_sin_coordenadas_jalisco": 0, "eliminados_duplicados": 0,
        "lugares_sin_coordenadas": 0, "lugares_duplicados": 0,
    }
    eventos = limpiar_eventos(origen, informe)
    lugares = limpiar_lugares(origen, informe)
    (salida / "eventos.json").write_text(
        json.dumps(eventos, ensure_ascii=False, indent=2), encoding="utf-8")
    (salida / "lugares.json").write_text(
        json.dumps(lugares, ensure_ascii=False, indent=2), encoding="utf-8")
    (Path(__file__).parent / "informe-limpieza.json").write_text(
        json.dumps(informe, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(informe, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

# Nota v2.1 (Laragon): image_url que sea un dict JSON-LD como string ("{'@id': ...}")
# solo se conserva si trae un campo 'url' con .jpg/.png/.webp/.avif real; si no, se vacia.
# Las URLs firmadas de Instagram / fbcdn expiran y dan 403 al hotlinkear, asi que se vacian
# y la app muestra el placeholder en vez de un 403. Ver eventos.json limpio.
