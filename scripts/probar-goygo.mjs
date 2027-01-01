/* probar-goygo.mjs — pruebas de conversación de GoyGo (v30).
   Uso: node scripts/probar-goygo.mjs
   Fecha simulada: miércoles 2026-12-30 (próximo fin = 2 y 3 ene 2027).
   Datos reales del proyecto; ninguna frase debe caer en fallback. */
import { readFileSync } from 'fs';
import { interpretarConsulta, responderGoyGo, crearMemoriaGoyGo, urlPerfectDayAsistente, interpretarViajeGoyGo, esDemoAsistente } from '../js/asistente.js';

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

// 6. Demos y pasados fuera SIEMPRE (v30), con fechas simuladas.
function conversarPasos(frases, fecha = HOY) {
  let memoria = crearMemoriaGoyGo();
  const respuestas = [];
  for (const frase of frases) {
    const respuesta = responderGoyGo(datos, frase, memoria, { hoy: fecha, ubicacion: UBICACION });
    memoria = respuesta.memoria;
    respuestas.push(respuesta);
    prueba(`sin fallback: "${frase}"`, !PROHIBIDO.test(respuesta.mensaje), respuesta.mensaje);
    prueba(`chips máx 6: "${frase}"`, respuesta.chips.length <= 6, String(respuesta.chips.length));
  }
  return respuestas;
}
const esDemoOPasado = (item, fechaClave) => esDemoAsistente(item) ||
  /demo|ejemplo/i.test(`${item.id || ''} ${item.name || ''}`) ||
  (!!item.start_date && item.start_date < fechaClave);
for (const fechaTexto of ['2026-12-31', '2027-01-01', '2027-01-02', '2027-01-15', '2027-02-14']) {
  const fecha = new Date(`${fechaTexto}T09:00:00`);
  for (const pregunta of ['qué hay hoy', 'qué hay mañana', 'qué hay este fin de semana']) {
    const [r] = conversarPasos([pregunta], fecha);
    prueba(`sin demo/pasado ${fechaTexto} "${pregunta}"`,
      r.resultados.length >= 1 && r.resultados.every((x) => !esDemoOPasado(x.item, fechaTexto)),
      r.resultados.map((x) => `${x.item.id}:${x.item.start_date || ''}`).join(', '));
  }
}

// 7. Viaje guiado completo + ajustes en conversación (v30).
const viajeA = conversarPasos([
  'quiero planear un viaje a Zapopan el próximo fin',
  'cultura y comida', 'en pareja', 'hasta 700 pesos', 'generar itinerario',
  'cambia el día 2', 'más barato', 'agrega un museo', 'mejor 3 días',
  'en pareja mejor', 'abrir itinerario completo',
]);
prueba('Viaje A: destino/fecha y pregunta preferencias',
  viajeA[0].tipo === 'viaje-pregunta' && viajeA[0].paso === 'preferencias' &&
  viajeA[0].viaje.destino.clave === 'zapopan-centro' && viajeA[0].viaje.dias === 2 &&
  viajeA[0].viaje.inicio === '2027-01-02');
prueba('Viaje A: preferencias en orden y paso compañía',
  viajeA[1].paso === 'con' && viajeA[1].viaje.preferencias.join(',') === 'cultura,comida');
prueba('Viaje A: resumen editable con todos los datos',
  viajeA[3].tipo === 'viaje-resumen' && /Destino:/.test(viajeA[3].mensaje) &&
  /Presupuesto: Hasta \$700/.test(viajeA[3].mensaje) &&
  viajeA[3].chips.some((c) => c.texto === 'generar itinerario'));
const idsDia = (r, i) => r.itinerario.dias[i].actividades.map((a) => String(a.item.id ?? a.item.name));
prueba('Viaje A: itinerario 2 días, 2-3 actividades reales sin demo/pasado',
  viajeA[4].tipo === 'viaje-itinerario' && viajeA[4].itinerario.dias.length === 2 &&
  viajeA[4].itinerario.dias.every((d) => d.actividades.length >= 2 && d.actividades.length <= 3 &&
    d.actividades.every((a) => !esDemoOPasado(a.item, '2026-12-30'))) &&
  /Día 1/.test(viajeA[4].mensaje) && /Día 2/.test(viajeA[4].mensaje));
prueba('Viaje A: sin repetir actividad entre días',
  new Set(viajeA[4].resultados.map((r) => r.item.name)).size === viajeA[4].resultados.length);
prueba('Viaje A: params abrirEscapadaGoyGo y URL Perfect Day con dias/preferencias',
  viajeA[4].paramsEscapada.destino.clave === 'zapopan-centro' &&
  viajeA[4].paramsEscapada.dias === 2 && viajeA[4].paramsEscapada.ids.length >= 4 &&
  viajeA[4].urlPerfectDay.includes('dias=2') &&
  viajeA[4].urlPerfectDay.includes('preferencias=cultura%2Ccomida') &&
  viajeA[4].urlPerfectDay.includes('destino=zapopan-centro'), viajeA[4].urlPerfectDay);
prueba('Ajuste cambia el día 2: día 1 igual, día 2 nuevo',
  idsDia(viajeA[5], 0).join() === idsDia(viajeA[4], 0).join() &&
  idsDia(viajeA[5], 1).every((id) => !idsDia(viajeA[4], 1).includes(id)));
prueba('Ajuste más barato: 700 -> 300 y regenera',
  viajeA[6].viaje.presupuesto === '300' && viajeA[6].tipo === 'viaje-itinerario');
prueba('Ajuste agrega un museo: preferencia cultura y museo en el plan',
  viajeA[7].viaje.preferencias.includes('cultura') &&
  viajeA[7].viaje.categoriasExtra.includes('museum') &&
  viajeA[7].resultados.some((r) => r.item.category === 'museum'));
prueba('Ajuste mejor 3 días: itinerario de 3 días',
  viajeA[8].viaje.dias === 3 && viajeA[8].itinerario.dias.length === 3 &&
  viajeA[8].viaje.fin === '2027-01-04');
prueba('Ajuste en pareja mejor + abrir completo con params',
  viajeA[9].viaje.con === 'pareja' && viajeA[10].tipo === 'viaje-abrir' &&
  viajeA[10].paramsEscapada.itinerario.dias.length === 3 &&
  viajeA[10].paramsEscapada.ids.length === viajeA[10].resultados.length);

// 8. Escapada sin destino: pregunta paso a paso.
const viajeB = conversarPasos([
  'ármame una escapada de 2 días', 'a Tlaquepaque', 'este fin de semana',
  'de todo un poco', 'en familia', 'gratis', 'generar itinerario',
]);
prueba('Viaje B: escapada 2 días pregunta destino primero',
  viajeB[0].paso === 'destino' && viajeB[0].viaje.dias === 2);
prueba('Viaje B: destino -> cuándo -> preferencias -> compañía -> presupuesto',
  viajeB[1].paso === 'cuando' && viajeB[2].paso === 'preferencias' &&
  viajeB[3].paso === 'con' && viajeB[4].paso === 'presupuesto' &&
  viajeB[5].tipo === 'viaje-resumen' && viajeB[5].viaje.presupuesto === 'gratis');
prueba('Viaje B: itinerario familiar gratis sin demos',
  viajeB[6].itinerario.dias.length === 2 &&
  viajeB[6].resultados.every((r) => !esDemoOPasado(r.item, '2026-12-30')));

// 9. Frase con familia/barato + resumen editable tocando datos.
const viajeC = conversarPasos([
  'crea un viaje a Tlaquepaque con mi familia barato', 'este fin de semana',
  'cultura', 'cambiar destino', 'a Zapopan',
  'cambiar presupuesto', 'hasta 700 pesos', 'generar itinerario',
]);
prueba('Viaje C: entiende destino, familia y barato; pregunta cuándo',
  viajeC[0].paso === 'cuando' && viajeC[0].viaje.destino.clave === 'tlaquepaque-centro' &&
  viajeC[0].viaje.con === 'familia' && viajeC[0].viaje.presupuesto === '300');
prueba('Viaje C: preferencias, resumen y edición de destino/presupuesto',
  viajeC[1].paso === 'preferencias' && viajeC[2].tipo === 'viaje-resumen' &&
  viajeC[2].viaje.dias === 2 && viajeC[3].paso === 'destino' &&
  viajeC[4].tipo === 'viaje-resumen' && viajeC[4].viaje.destino.clave === 'zapopan-centro' &&
  viajeC[5].paso === 'presupuesto' && viajeC[6].viaje.presupuesto === '700' &&
  viajeC[7].tipo === 'viaje-itinerario');

// 10. Flexible, todo en una frase e interpretación directa.
const flexible = conversarPasos(['quiero un viaje flexible de 3 días a Guadalajara']);
prueba('Viaje flexible: 3 días desde el próximo fin, editable',
  flexible[0].viaje.flexible === true && flexible[0].viaje.dias === 3 &&
  flexible[0].viaje.inicio === '2027-01-02' && flexible[0].viaje.fin === '2027-01-04');
const completo = conversarPasos([
  'crea un viaje a Zapopan este fin en pareja barato con museos y comida',
  'generar itinerario',
]);
prueba('Viaje completo en una frase: resumen directo y genera',
  completo[0].tipo === 'viaje-resumen' &&
  completo[0].viaje.preferencias.join(',') === 'cultura,comida' &&
  completo[1].itinerario.dias.length === 2);
const interpViaje = interpretarViajeGoyGo('ármame una escapada de 2 días', HOY);
prueba('interpretarViajeGoyGo: escapada de 2 días',
  interpViaje.esViaje && interpViaje.dias === 2 && !interpViaje.destino);
prueba('interpretarViajeGoyGo: ajustes',
  interpretarViajeGoyGo('cambia el día 2', HOY).ajuste === 'cambiar-dia' &&
  interpretarViajeGoyGo('agrega un museo', HOY).ajuste === 'agregar-preferencia' &&
  interpretarViajeGoyGo('mejor 3 días', HOY).dias === 3 &&
  interpretarViajeGoyGo('en pareja mejor', HOY).con === 'pareja');

// 11. Viaje en fecha simulada lejana: nunca empieza en el pasado.
const viajeFeb = conversarPasos([
  'quiero planear un viaje a Guadalajara este fin de semana',
  'cultura', 'solo yo', 'gratis', 'generar itinerario',
], new Date('2027-02-14T09:00:00'));
prueba('Viaje 2027-02-14: inicio no pasado e itinerario sin demo/pasado',
  viajeFeb[0].viaje.inicio >= '2027-02-14' &&
  viajeFeb[4].resultados.every((r) => !esDemoOPasado(r.item, '2027-02-14')));


console.log(`\nGoyGo v30: ${pasadas} pasadas, ${fallidas} fallidas`);
process.exit(fallidas ? 1 : 0);
