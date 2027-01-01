/* probar-itinerario.mjs — itinerarios v30 con fechas simuladas.
   Uso: node scripts/probar-itinerario.mjs
   Ningún demo/ejemplo ni evento pasado puede entrar a un plan. */
import { readFileSync } from 'fs';
import {
  generarItinerario, reemplazarActividadItinerario, moverActividadItinerario,
  quitarActividadItinerario, esDemoItinerario, precioPublicadoItem,
} from '../js/itinerario.js';

const leer = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const datos = {
  eventos: leer('eventos.json'), lugares: leer('lugares.json'),
  bazares: leer('bazares.json'), carreras: leer('carreras.json'),
  rutasComida: leer('rutas-de-comida.json'), escapadas: leer('escapadas.json'),
  tours: leer('tour.json'), publicidad: leer('publicidad.json'),
};
let pasadas = 0, fallidas = 0;
function prueba(nombre, condicion, detalle = '') {
  if (condicion) { pasadas += 1; console.log(`OK  ${nombre}`); }
  else { fallidas += 1; console.log(`FALLA  ${nombre} ${detalle}`); }
}
const ZAPOPAN = { nombre: 'Centro de Zapopan', ciudad: 'Zapopan', lat: 20.7217, lng: -103.3918 };
const GDL = { nombre: 'Guadalajara', ciudad: 'Guadalajara', lat: 20.6767, lng: -103.3475 };

function sinDemosNiPasados(itinerario, hoyClave) {
  return itinerario.dias.every((dia) => dia.actividades.every((a) =>
    !esDemoItinerario(a.item) &&
    (a.item._esLugar || !a.item.start_date || a.item.start_date >= hoyClave) &&
    !/demo|ejemplo/i.test(`${a.item.id} ${a.item.name}`)));
}

// Fechas simuladas: hoy, mañana, fin de semana y fecha futura.
const casos = [
  ['2026-12-31', 'hoy 31 dic'],
  ['2027-01-01', 'mañana 1 ene'],
  ['2027-01-02', 'fin de semana'],
  ['2027-02-14', 'fecha futura'],
];
for (const [clave, etiqueta] of casos) {
  const hoy = new Date(`${clave}T09:00:00`);
  const it = generarItinerario(datos, {
    destino: ZAPOPAN, inicio: clave, dias: 2,
    preferencias: ['cultura', 'popular'], hoy,
  });
  prueba(`${etiqueta}: 2 días con actividades`, it.dias.length === 2 && it.dias.every((d) => d.actividades.length >= 1),
    JSON.stringify(it.dias.map((d) => d.actividades.length)));
  prueba(`${etiqueta}: sin demos ni pasados`, sinDemosNiPasados(it, clave),
    it.dias.flatMap((d) => d.actividades.map((a) => a.item.name)).join(', '));
  prueba(`${etiqueta}: sin repetidos`, (() => {
    const ids = it.dias.flatMap((d) => d.actividades.map((a) => String(a.item.id)));
    return new Set(ids).size === ids.length;
  })());
  prueba(`${etiqueta}: gastos solo publicados`,
    it.gastos.totalPublicado === it.dias.flatMap((d) => d.actividades)
      .reduce((s, a) => s + (a.precio ?? 0), 0) &&
    it.gastos.sinPublicar === it.dias.flatMap((d) => d.actividades)
      .filter((a) => a.precio === null).length);
}

// Flexible: N días desde hoy; fechas: rango explícito.
const flexible = generarItinerario(datos, {
  destino: GDL, dias: 3, preferencias: ['gratis', 'familia'],
  hoy: new Date('2027-01-01T09:00:00'),
});
prueba('flexible 3 días', flexible.dias.length === 3 && flexible.inicio === '2027-01-01');
const rango = generarItinerario(datos, {
  destino: GDL, inicio: '2027-01-08', fin: '2027-01-10',
  hoy: new Date('2027-01-01T09:00:00'),
});
prueba('rango de fechas 3 días', rango.dias.length === 3 && rango.fin === '2027-01-10');

// Precios: nunca inventados.
prueba('precio vacío = sin publicar', precioPublicadoItem({ name: 'X' }) === null);
prueba('precio 0 = gratis', precioPublicadoItem({ name: 'X', price: 0 }) === 0);
prueba('precio publicado se respeta', precioPublicadoItem({ name: 'X', price: 350 }) === 350);

// Edición: reemplazar una, mover, quitar.
const base = generarItinerario(datos, {
  destino: ZAPOPAN, inicio: '2027-01-02', dias: 2,
  preferencias: ['cultura'], hoy: new Date('2027-01-01T09:00:00'),
});
const antes = base.dias[0].actividades[0].item.id;
reemplazarActividadItinerario(datos, base, 0, 0, { hoy: new Date('2027-01-01T09:00:00') });
prueba('regenerar una actividad cambia solo esa',
  base.dias[0].actividades[0].item.id !== antes && sinDemosNiPasados(base, '2027-01-01'));
const primero = base.dias[0].actividades[0].item.id;
moverActividadItinerario(base, 0, 0, 1);
prueba('mover actividad reordena', base.dias[0].actividades[1].item.id === primero);
const totalAntes = base.dias[0].actividades.length;
quitarActividadItinerario(base, 0, 0);
prueba('quitar actividad', base.dias[0].actividades.length === totalAntes - 1);

// Horas: evento conserva su hora publicada; lugar lleva sugerida.
const conHoras = generarItinerario(datos, {
  destino: GDL, inicio: '2027-01-02', dias: 1,
  hoy: new Date('2027-01-01T09:00:00'),
});
prueba('franjas mañana/tarde/noche presentes',
  conHoras.dias[0].actividades.every((a) => a.franja && (a.horaPublicada || a.horaSugerida)));

console.log(`\nItinerario v30: ${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
