#!/usr/bin/env python3
"""
validar-carreras.py — 2DTODAY v2.0
Valida carreras.json sin inventar datos.

- Cada carrera debe tener los campos base de evento (id, name,
  start_date, start_time, latitude, longitude, venue_name, venue_city,
  summary, image_url, url, category, categoryLabel, color, audience,
  accessibility) más end_date, end_time, route, streets, start_street,
  end_street, start_point_name y end_point_name.
- Fechas válidas (YYYY-MM-DD) y end >= start.
- Ruta: si route_status es "por confirmar", la ruta puede estar vacía
  (se avisa, no se pinta nada en el mapa); en cualquier otro caso la
  ruta debe tener al menos 2 coordenadas dentro de Jalisco y cada tramo
  debe tener name, from, to y distance_km.
- La distancia calculada de la geometría (Haversine) debe coincidir
  con la suma de los tramos con tolerancia de 0.05 km.
- Los horarios de cierre por tramo deben ser HH:MM o "por confirmar".

Uso:  python3 scripts/validar-carreras.py [ruta a carreras.json]
Sale con 0 si no hay errores (las advertencias no fallan) y 1 si los hay.
"""
import json
import math
import re
import sys
from datetime import datetime
from pathlib import Path

BASE = ["id", "name", "start_date", "start_time", "latitude", "longitude",
        "venue_name", "venue_city", "summary", "image_url", "url",
        "category", "categoryLabel", "color", "audience", "accessibility"]
PROPIOS = ["end_date", "end_time", "route", "streets", "start_street",
           "end_street", "start_point_name", "end_point_name"]
HORA = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")


def hav(a, b):
    r = 6371.0
    la1, lo1 = math.radians(a[1]), math.radians(a[0])
    la2, lo2 = math.radians(b[1]), math.radians(b[0])
    h = (math.sin((la2 - la1) / 2) ** 2
         + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2)
    return 2 * r * math.asin(math.sqrt(h))


def longitud(coords):
    return sum(hav(coords[i], coords[i + 1]) for i in range(len(coords) - 1))


def fecha_ok(v):
    try:
        datetime.strptime(v, "%Y-%m-%d")
        return True
    except (TypeError, ValueError):
        return False


def main():
    ruta = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent.parent / "carreras.json"
    carreras = json.loads(ruta.read_text(encoding="utf-8"))
    errores, avisos = [], []

    for c in carreras:
        nombre = c.get("name") or c.get("id") or "?"
        for campo in BASE + PROPIOS:
            if campo not in c:
                errores.append(f"{nombre}: falta el campo {campo}")
        if not fecha_ok(c.get("start_date")) or not fecha_ok(c.get("end_date")):
            errores.append(f"{nombre}: fecha inválida ({c.get('start_date')} / {c.get('end_date')})")
            continue
        if c["end_date"] < c["start_date"]:
            errores.append(f"{nombre}: end_date anterior a start_date")
        if not HORA.match(str(c.get("start_time") or "")):
            errores.append(f"{nombre}: start_time inválida ({c.get('start_time')})")

        coords = (c.get("route") or {}).get("coordinates") or []
        status = (c.get("route_status") or "").strip().lower()
        if status == "por confirmar":
            if coords:
                avisos.append(f"{nombre}: route_status es 'por confirmar' pero trae coordenadas; se ignorarán hasta confirmar.")
            else:
                avisos.append(f"{nombre}: ruta por confirmar, no se pinta en el mapa (solo el pin del recinto).")
            continue
        if len(coords) < 2:
            errores.append(f"{nombre}: la ruta necesita al menos 2 coordenadas")
            continue
        for lng, lat in coords:
            if not (18.9 <= lat <= 22.8 and -105.7 <= lng <= -101.5):
                errores.append(f"{nombre}: coordenada fuera de Jalisco ({lng}, {lat})")
        streets = c.get("streets") or []
        if not streets:
            errores.append(f"{nombre}: sin tramos (streets vacío) teniendo ruta")
            continue
        for t in streets:
            for campo in ("name", "from", "to", "distance_km"):
                if campo not in t or t[campo] in ("", None):
                    errores.append(f"{nombre}: tramo sin {campo}: {t}")
            for campo in ("closure_start", "closure_end"):
                v = str(t.get(campo) or "")
                if v != "por confirmar" and not HORA.match(v):
                    errores.append(f"{nombre}: {campo} inválido en tramo {t.get('name')}: {v}")
        suma = round(sum(float(t.get("distance_km") or 0) for t in streets), 2)
        real = round(longitud(coords), 2)
        if abs(suma - real) > 0.05:
            errores.append(f"{nombre}: suma de tramos ({suma} km) no coincide con la geometría ({real} km)")
        else:
            print(f"OK {nombre}: ruta {real} km, {len(streets)} tramos, suma {suma} km")

    for a in avisos:
        print("AVISO:", a)
    for e in errores:
        print("ERROR:", e)
    print(f"{len(carreras)} carreras revisadas, {len(errores)} errores, {len(avisos)} avisos")
    return 1 if errores else 0


if __name__ == "__main__":
    sys.exit(main())
