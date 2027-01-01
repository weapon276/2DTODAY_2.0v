/* probar-clusters.mjs — zoom/clusters delicados v30.
   La celda se achica de forma continua con el zoom (sin saltos de
   umbral) y el cluster más grande se abre gradualmente. */
import { agruparPines, tamanoCeldaCluster } from '../js/escalabilidad.js';

let pasadas = 0, fallidas = 0;
function prueba(nombre, condicion, detalle = '') {
  if (condicion) { pasadas += 1; console.log(`OK  ${nombre}`); }
  else { fallidas += 1; console.log(`FALLA  ${nombre} ${detalle}`); }
}

const zooms = [6, 7, 8, 9, 10, 11, 11.5, 12, 12.2];
const celdas = zooms.map((z) => tamanoCeldaCluster(z));
prueba('celda decrece de forma continua',
  celdas.every((c, i) => i === 0 || c < celdas[i - 1]), celdas.join(','));
prueba('sin saltos bruscos entre zooms cercanos',
  zooms.every((z) => {
    const a = tamanoCeldaCluster(z), b = tamanoCeldaCluster(z + 0.1);
    return !a || !b || b / a > 0.9;
  }));
prueba('a zoom 12.3 ya no agrupa', tamanoCeldaCluster(12.3) === 0);

const entradas = Array.from({ length: 21 }, (_, i) => ({
  item: { id: i, name: `Lugar ${i}` },
  coords: { lat: 20.67 + i * 0.001, lng: -103.35 + i * 0.001 },
}));
const maxPorZoom = [9, 10, 11, 11.5, 12, 12.3].map((z) =>
  Math.max(...agruparPines(entradas, z).map((g) => g.total)));
prueba('cluster mayor se abre gradualmente',
  maxPorZoom.every((m, i) => i === 0 || m <= maxPorZoom[i - 1]), maxPorZoom.join(','));
prueba('a zoom alto cada pin va solo',
  agruparPines(entradas, 13).every((g) => !g.cluster && g.total === 1));
const conClave = agruparPines(entradas, 10).filter((g) => g.cluster);
prueba('cluster trae clave estable de celda',
  conClave.length > 0 && conClave.every((g) => typeof g.claveCelda === 'string'));

console.log(`\nClusters v30: ${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
