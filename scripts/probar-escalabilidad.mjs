/* Prueba sintética v28: 20,000 eventos sin congelar búsqueda/filtros. */
import { construirIndices, candidatosIndices, agruparPines, paginarLista } from '../js/escalabilidad.js';
import { buscarResultadosAsistente, interpretarConsulta } from '../js/asistente.js';
import { detectFestiveTheme } from '../js/festivos.js';

const categorias = ['events', 'museum', 'theatre', 'park', 'festival'];
const ciudades = ['Guadalajara', 'Zapopan', 'Tlaquepaque', 'Tonalá'];
const eventos = Array.from({ length: 20000 }, (_, i) => {
  const dia = 1 + (i % 28);
  return {
    id: `sintetico-${i}`,
    name: `${i % 10 === 0 ? 'Concierto' : 'Evento'} sintético ${i}`,
    start_date: `2027-01-${String(dia).padStart(2, '0')}`,
    start_time: '19:00',
    latitude: String(20.55 + (i % 200) / 1000),
    longitude: String(-103.5 + (i % 200) / 1000),
    venue_name: `Foro ${i % 100}`,
    venue_city: ciudades[i % ciudades.length],
    summary: i % 7 === 0 ? 'Entrada gratis para familia' : 'Plan cultural',
    category: categorias[i % categorias.length],
    categoryLabel: categorias[i % categorias.length],
    audience: { adults: true, teens: true, kids: i % 7 === 0, bebes: false },
    accessibility: { wheelchair: true, pet: false, smokeFree: true },
  };
});

function medir(nombre, fn) {
  const inicio = performance.now();
  const resultado = fn();
  const ms = performance.now() - inicio;
  console.log(`${nombre}: ${ms.toFixed(1)} ms`);
  return { resultado, ms };
}

const indice = medir('construir índices 20,000', () => construirIndices(eventos));
const busqueda = medir('búsqueda token concierto', () =>
  candidatosIndices(indice.resultado, { texto: 'concierto' }));
const filtro = medir('filtro categoría+fecha+ciudad', () =>
  candidatosIndices(indice.resultado, {
    categoria: 'museum', fechas: ['2027-01-02'], ciudad: 'Zapopan',
  }));
const clusters = medir('clusters zoom bajo', () => agruparPines(
  eventos.map((item) => ({ item, coords: { lat: Number(item.latitude), lng: Number(item.longitude) } })), 9));
const pagina = paginarLista(eventos, 40, 0);
const goygo = medir('GoyGo ranking 20,000', () => buscarResultadosAsistente(
  { eventos }, interpretarConsulta('conciertos gratis'), { limite: 8, hoy: new Date(2027, 0, 1) }));
const tema28 = detectFestiveTheme(new Date(2026, 11, 28, 12));
const temaNavidad = detectFestiveTheme(new Date(2026, 11, 25, 12));
const temaNormal = detectFestiveTheme(new Date(2026, 6, 15, 12));

console.log(`búsqueda: ${busqueda.resultado.length}; filtro: ${filtro.resultado.length}; clusters: ${clusters.resultado.length}; página: ${pagina.items.length}/${pagina.total}; GoyGo: ${goygo.resultado.total}`);
console.log(`temas: 28dic=${tema28.id}, 25dic=${temaNavidad.id}, normal=${temaNormal.id}`);
if (busqueda.resultado.length !== 2000) throw new Error('búsqueda sintética incorrecta');
if (!filtro.resultado.length) throw new Error('filtro sintético vacío');
if (clusters.resultado.length >= eventos.length) throw new Error('clusters no agruparon');
if (pagina.items.length !== 40 || !pagina.hayMas) throw new Error('paginación incorrecta');
if (!goygo.resultado.resultados.length) throw new Error('GoyGo sin resultados sintéticos');
if (tema28.id !== 'ano_nuevo' || temaNavidad.id !== 'navidad' || temaNormal.id !== 'default') {
  throw new Error('tema festivo incorrecto');
}
if (busqueda.ms > 1000 || filtro.ms > 1000 || clusters.ms > 1000 || goygo.ms > 3000) {
  throw new Error('prueba sintética demasiado lenta');
}
console.log('ESCALABILIDAD OK');
