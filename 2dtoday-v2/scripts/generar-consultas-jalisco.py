"""Genera las consultas Overpass de las 16 categorias, por zonas de Jalisco.

Todo Jalisco en una sola consulta da timeout (miles de iglesias y
monumentos). Se parte en una reticula de 16 zonas que cubre el estado
(lat 18.9-22.8, lon -105.7 a -101.5); las zonas se solapan en los bordes
solo en la linea divisoria y actualizar-lugares.py deduplica por osm_id.

Uso:
  python3 scripts/generar-consultas-jalisco.py consultas/
  # genera consultas/zona-01.overpassql ... zona-16.overpassql
  # cada una se corre UNA vez fuera de linea (GitHub Actions o a mano),
  # nunca desde el navegador de cada visitante.
"""
import os
import sys

CATEGORIAS = [
    ("tourism", "museum"), ("tourism", "gallery"),
    ("amenity", "place_of_worship"), ("amenity", "library"),
    ("historic", "monument"), ("historic", "memorial"),
    ("tourism", "zoo"), ("tourism", "aquarium"),
    ("amenity", "cinema"), ("leisure", "stadium"),
    ("tourism", "theme_park"), ("leisure", "bowling_alley"),
    ("leisure", "dance"), ("amenity", "arts_centre"),
    ("amenity", "theatre"), ("amenity", "events_venue"),
]

LAT = [18.9, 19.9, 20.9, 21.9, 22.8]
LON = [-105.7, -104.6, -103.5, -102.4, -101.5]


def consulta(sur, oeste, norte, este):
    lineas = [f'  nwr["{k}"="{v}"]({sur},{oeste},{norte},{este});'
              for k, v in CATEGORIAS]
    return "[out:json][timeout:180];\n(\n" + "\n".join(lineas) + "\n);\nout center;\n"


def main():
    destino = sys.argv[1] if len(sys.argv) > 1 else "consultas"
    os.makedirs(destino, exist_ok=True)
    n = 0
    for i in range(len(LAT) - 1):
        for j in range(len(LON) - 1):
            n += 1
            ruta = os.path.join(destino, f"zona-{n:02d}.overpassql")
            with open(ruta, "w", encoding="utf-8") as f:
                f.write(consulta(LAT[i], LON[j], LAT[i + 1], LON[j + 1]))
            print(f"{ruta}: lat {LAT[i]}-{LAT[i+1]}, lon {LON[j]}-{LON[j+1]}")
    print(f"{n} consultas generadas. Guadalajara (20.67,-103.34) cae en "
          "zona-07 (lat 19.9-20.9, lon -103.5--102.4), con Zapopan y el "
          "area metropolitana repartidos entre zona-06 y zona-07; para una "
          "primera prueba basta el bbox de overpass-16-categorias.txt.")


if __name__ == "__main__":
    main()
