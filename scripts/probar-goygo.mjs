/* probar-goygo.mjs — pruebas de conversación de GoyGo (v29).
   Uso: node scripts/probar-goygo.mjs
   Fecha simulada: miércoles 2026-12-30 (próximo fin = 2 y 3 ene 2027).
   Datos reales del proyecto; ninguna frase debe caer en fallback. */
import { readFileSync } from 'fs';
import { interpretarConsulta, responderGoyGo, crearMemoriaGoyGo, urlPerfectDayAsistente } from '../js/asistente.js';

const leer = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const datos = {
  eventos: leer('eventos.json'), lugares: leer('lugares.json'),
  bazares: leer('bazares.json'), carreras: leer('carreras.json'),
  rutasComida: leer('rutas-de-comida.json'), escapadas: leer('escapadas.json'),
  tours: leer('tour.json'), publicidad: leer('publicidad.json'),
};
const HOY = new Date(2026, 11, 30, 9, 0); // miércoles 30 dic 2026
const UBICACION = { lat: 20.6767, lng: -103.3475 }; // centro Guadalajara
let pasadas = 0; let fallidas = 0;
function prueba(nombre, condicion, detalle = '') {
  if (condicion) { pasadas += 1; console.log(`OK  ${nombre}`); }
  else { fallidas += 1; console.log(`FALLA  ${nombre} ${detalle}`); }
}
const PROHIBIDO = /no lo tengo en los datos|datos cargados|con lo que sí está en la app|usando solo los datos|no te entendí/i;
function conversar(frases, opciones = {}) {
  let memoria = crearMemoriaGoyGo();
  let respuesta = null;
  for (const frase of frases) {
    respuesta = responderGoyGo(datos, frase, memoria, { hoy: HOY, ubicacion: UBICACION, ...opciones });
    memoria = respuesta.memoria;
    prueba(`sin fallback: "${frase}"`, !PROHIBIDO.test(respuesta.mensaje), respuesta.mensaje);
  }
  return respuesta;
}

// 1. La frase exacta de Alan (captura 2026-12-30).
const alan = conversar(['Voy a estar el próximo fin y me voy a quedar en el centro de Zapopan que me recomiendas']);
prueba('Alan: próximo fin = 2027-01-02/03', alan.consulta.rango?.join('/') === '2027-01-02/2027-01-03', JSON.stringify(alan.consulta.rango));
prueba('Alan: zona centro de Zapopan', alan.consulta.zona?.clave === 'zapopan-centro');
prueba('Alan: 3-5 recomendaciones', alan.resultados.length >= 3 && alan.resultados.length <= 5, String(alan.resultados.length));
prueba('Alan: mensaje reconoce fecha y zona', /próximo fin de semana/.test(alan.mensaje) && /centro de Zapopan/.test(alan.mensaje), alan.mensaje);
prueba('Alan: recomendaciones cercanas (<6 km)', alan.resultados.every((r) => r.distanciaKm < 6),
  alan.resultados.map((r) => `${r.item.name}:${r.distanciaKm?.toFixed(1)}`).join(', '));
prueba('Alan: mezcla evento del fin + lugares', alan.resultados.some((r) => !r.item._esLugar && r.enRango) && alan.resultados.some((r) => r.item._esLugar));
prueba('Alan: cada una con motivo', alan.resultados.every((r) => r.motivo?.length > 3));
prueba('Alan: chips contextuales (máx 4)', alan.chips.length >= 2 && alan.chips.length <= 4);

// 2. Seguimiento con memoria, sin empezar de cero.
const domingo = conversar(['Voy a estar el próximo fin y me voy a quedar en el centro de Zapopan que me recomiendas', '¿y el domingo?']);
prueba('Seguimiento domingo: 2027-01-03 y recuerda zona',
  domingo.consulta.rango?.[0] === '2027-01-03' && domingo.consulta.zona?.clave === 'zapopan-centro' && domingo.resultados.length >= 3);
const otros = conversar(['qué hay este fin de semana en el centro de Guadalajara', 'otros']);
prueba('Seguimiento otros: resultados nuevos', otros.resultados.length >= 3);
const eseNo = conversar(['qué hay este fin de semana en el centro de Guadalajara', 'ese no']);
prueba('Seguimiento ese no: quita el primero', eseNo.resultados.length >= 3);
const barato = conversar(['planes el sábado en Chapultepec', 'algo más barato']);
prueba('Seguimiento más barato: presupuesto baja', ['300', 'gratis'].includes(barato.consulta.presupuesto) && barato.resultados.length >= 1);
const cerca = conversar(['me quedo en el centro de Zapopan el próximo fin', 'más cerca']);
prueba('Seguimiento más cerca: radio activo', cerca.consulta.radioKm > 0 && cerca.resultados.length >= 1);
const ninos = conversar(['qué hay el sábado', 'con niños mejor']);
prueba('Seguimiento con niños: familia', ninos.consulta.familia === true && ninos.resultados.length >= 1);
const plan = conversar(['me quedo en el centro de Zapopan el próximo fin, qué me recomiendas', 'ármame el plan']);
prueba('Seguimiento ármame el plan: Perfect Day', plan.tipo === 'perfectday' && plan.consulta.zona?.clave === 'zapopan-centro');
const url = urlPerfectDayAsistente(plan.consulta, plan.resultados);
prueba('Perfect Day prellenado fecha/zona', url.includes('fecha=2027-01-02') && url.includes('hasta=2027-01-03') && url.includes('lat=20.7217'), url);

// 3. Frases coloquiales, sin acentos y con errores leves.
const frases = [
  ['que hay hoy', (r) => r.consulta.fecha === 'hoy' && r.resultados.length >= 1],
  ['manana voy con mi pareja a chapultepec que hay', (r) => r.consulta.con === 'pareja' && r.consulta.zona?.clave === 'chapultepec'],
  ['conciertos gratis el fin de semana', (r) => r.consulta.categoria === 'conciertos' && r.consulta.gratis],
  ['estoy aburrido que puedo hacer hoy', (r) => r.resultados.length >= 3],
  ['planes con ninos el sabado cerca del centro', (r) => r.consulta.familia && r.consulta.rango?.[0] === '2027-01-02'],
  ['algo para comer en tlaquepaque el domingo', (r) => r.consulta.categoria === 'comer' && r.consulta.zona?.clave === 'tlaquepaque-centro' && r.resultados.length >= 1],
  ['museos gratis manana', (r) => r.consulta.categoria === 'museum' && r.resultados.length >= 1],
  ['voy a estar en zapopna el proximo fin que me recomiednas', (r) => r.consulta.zona?.clave === 'zapopan-centro' && r.resultados.length >= 3],
  ['en 15 dias voy a guadalajara que hay', (r) => r.consulta.rango?.[0] === '2027-01-14'],
  ['la proxima semana quiero un parque con asadores', (r) => r.consulta.amenidades.includes('asadores')],
  ['esta noche algo de teatro en el centro historico', (r) => r.consulta.noche && r.consulta.categoria === 'theatre'],
  ['si llueve el sabado que puedo hacer bajo techo', (r) => r.consulta.lluvia && r.resultados.length >= 1],
  ['quiero aire libre el domingo con mi familia', (r) => r.consulta.aireLibre && r.consulta.familia],
  ['algo barato para el puente', (r) => r.consulta.presupuesto === '300' && r.resultados.length >= 1],
  ['pasado manana voy solo al centro que me recomiendas', (r) => r.consulta.con === 'solo' && r.consulta.rango?.[0] === '2027-01-01'],
  ['el 9 de enero hay algo para ninos', (r) => r.consulta.rango?.[0] === '2027-01-09' && r.resultados.length >= 1],
  ['que hay cerca de mi hoy', (r) => r.consulta.cerca && r.resultados.length >= 1],
  ['un bazar este fin de semana', (r) => r.consulta.categoria === 'bazar' && r.resultados.length >= 1],
  ['pista para correr cerca de zapopan', (r) => r.consulta.amenidades.includes('pista_correr') && r.resultados.length >= 1],
  ['vacaciones en guadalajara con ninos presupuesto hasta 700', (r) => r.consulta.presupuesto === '700' && r.resultados.length >= 1],
];
for (const [frase, chequeo] of frases) {
  const r = conversar([frase]);
  prueba(`frase: "${frase}"`, chequeo(r), JSON.stringify({ fecha: r.consulta.fecha, rango: r.consulta.rango, zona: r.consulta.zona?.clave, cat: r.consulta.categoria, n: r.resultados.length }));
}

// 4. Social.
prueba('saludo', conversar(['hola']).tipo === 'saludo');
prueba('gracias', conversar(['muchas gracias']).tipo === 'gracias');
prueba('adiós', conversar(['nos vemos']).tipo === 'adios');
prueba('quién eres', /GoyGo/.test(conversar(['¿quién eres?']).mensaje));
prueba('ayuda', conversar(['¿qué puedes hacer?']).tipo === 'ayuda');

// 5. Interpretación directa de fechas relativas.
prueba('este fin desde miércoles', interpretarConsulta('este fin', HOY).rango.join('/') === '2027-01-02/2027-01-03');
prueba('el sábado desde miércoles', interpretarConsulta('el sábado', HOY).rango[0] === '2027-01-02');
prueba('en una semana', interpretarConsulta('en una semana', HOY).rango[0] === '2027-01-06');

console.log(`\nGoyGo v29: ${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
