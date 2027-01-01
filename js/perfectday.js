/* Perfect Day 2DTODAY: planes con datos reales, sin inventar lugares/precios. */
import { iniciarAsistente, abrirAsistente } from "./asistente.js"; // v26: asistente conectado
import { CLOUDFLARE_PUSH_URL } from "./push-client.js"; // v26: base del Worker para actividad
import { precioTourValor } from "./tours.js"; // v27: precio de tour (0 = gratis)
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
import { detectFestiveTheme, applyFestiveTheme, getCurrentFestiveTheme } from "./festivos.js"; // v28
import { iniciarActualizacionApp } from "./actualizacion.js"; // v28
import { generarItinerario, reemplazarActividadItinerario, moverActividadItinerario, quitarActividadItinerario, resumenGastosItinerario, etiquetaPrecioItinerario, esDemoItinerario, precioPublicadoItem, PREFERENCIAS_VIAJE } from "./itinerario.js"; // v30: motor compartido de itinerarios
applyFestiveTheme(detectFestiveTheme());
iniciarActualizacionApp(new URL("../sw.js", import.meta.url).href);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const state={step:1,companion:null,people:4,destination:null,duration:null,days:1,activities:4,budgetMode:null,budget:null,walk:null,tastes:new Set(),preferenciasViaje:new Set(),origen:null,plans:[],itinerarios:[],itinerario:null,datosCrudos:null,featured:0,filter:'todos',pestana:'plan',vistaDia:'todos',actividadActiva:null,itinerarioEditado:false,guardadosPorPlanId:new Map(),zonaNombre:'',userCoords:null,lastPool:[],savedPlanId:null,amenidades:new Set(),idsAsistente:new Set()}; // v30: itinerario editable + pestañas Plan/Gastos
const TASTES=[['musica','Música'],['gastronomia','Gastronomía'],['arte','Arte y cultura'],['teatro','Teatro'],['noche','Vida nocturna'],['deportes','Deportes'],['festivales','Festivales'],['aire','Aire libre'],['historia','Historia'],['cine','Cine'],['familiar','Familiar'],['gratis','Gratis']];
const tasteBox=$('#tasteOptions');
tasteBox.innerHTML=TASTES.map(([k,l])=>`<button type="button" data-taste="${k}" aria-pressed="${state.tastes.has(k)}" class="${state.tastes.has(k)?'selected':''}">${l}</button>`).join('');
tasteBox.addEventListener('click',e=>{const b=e.target.closest('[data-taste]');if(!b)return;conservarScroll(()=>{const k=b.dataset.taste;state.tastes.has(k)?state.tastes.delete(k):state.tastes.add(k);b.classList.toggle('selected',state.tastes.has(k));b.setAttribute('aria-pressed',state.tastes.has(k));actualizarBarraContinuar();});});
/* Inicio de pintarPreferenciasViajePD */
/* Estilo de viaje opcional (v30): mismas claves del motor de
   itinerarios; se suma a los intereses, nunca bloquea Continuar. */
function pintarPreferenciasViajePD(){
 const caja=$('#prefViajeOptions');if(!caja)return;
 caja.innerHTML=PREFERENCIAS_VIAJE.map(pref=>`<button type="button" data-pref-viaje="${pref.clave}" aria-pressed="${state.preferenciasViaje.has(pref.clave)}" class="${state.preferenciasViaje.has(pref.clave)?'selected':''}"><span class="ms" aria-hidden="true">${pref.icono}</span> ${pref.etiqueta}</button>`).join('');
}
/* Fin de pintarPreferenciasViajePD */
pintarPreferenciasViajePD();
$('#prefViajeOptions')?.addEventListener('click',e=>{const b=e.target.closest('[data-pref-viaje]');if(!b)return;conservarScroll(()=>{const k=b.dataset.prefViaje;state.preferenciasViaje.has(k)?state.preferenciasViaje.delete(k):state.preferenciasViaje.add(k);b.classList.toggle('selected',state.preferenciasViaje.has(k));b.setAttribute('aria-pressed',state.preferenciasViaje.has(k));});});
$('#selectAllTastes').onclick=()=>conservarScroll(()=>{state.tastes=new Set(TASTES.map(x=>x[0]));$$('#tasteOptions button').forEach(b=>{b.classList.add('selected');b.setAttribute('aria-pressed','true');});actualizarBarraContinuar();});
/* Inicio de single */
function single(id,key,parse=v=>v){$(id).addEventListener('click',e=>{const b=e.target.closest('button[data-value]');if(!b)return;
 /* Elegir solo actualiza el estado: nunca regresa arriba ni pierde el lugar. */
 conservarScroll(()=>{
  $$(id+' button').forEach(x=>{x.classList.toggle('selected',x===b);x.setAttribute('aria-pressed',x===b);});
  state[key]=parse(b.dataset.value);
  if(id==='#durationOptions'){$('#endWrap').hidden=state.duration==='1';actualizarRango();}
  if(id==='#budgetMode'){$('#budgetOptions').style.display=state.budgetMode==='rango'?'grid':'none';$('#exactWrap').hidden=state.budgetMode!=='exacto';}
  if(id==='#origenOptions'&&state.origen!=='mi-ubicacion')state.userCoords=null;
  actualizarBarraContinuar();
 });});}
/* Fin de single */
single('#companionOptions','companion');single('#destinationOptions','destination');single('#durationOptions','duration');
single('#budgetMode','budgetMode');single('#budgetOptions','budget',v=>v==='sin-limite'?Infinity:+v);single('#walkOptions','walk');single('#origenOptions','origen');
$$('[data-counter]').forEach(b=>b.onclick=()=>conservarScroll(()=>{const k=b.dataset.counter;const limits={people:[1,30],days:[2,14],activities:[1,6]} /* v30: máximo 6 por día, franjas del itinerario */;state[k]=Math.min(limits[k][1],Math.max(limits[k][0],state[k]+ +b.dataset.delta));$('#'+k+'Out').textContent=state[k];}));
/* ===== Wizard Perfect Day v24: 7 pasos cortos, barra fija Continuar.
   Solo se toma el flujo por pasos como referencia; diseño, colores y
   textos son de 2DTODAY. Elegir una opción NUNCA mueve el scroll:
   solo avanzar/retroceder de paso lleva suave al inicio del paso. ===== */
const TOTAL_PASOS_PD=7;
/* Inicio de conservarScroll */
/* Ejecuta el cambio de estado y restaura el scroll si el navegador lo
   movió al enfocar el botón o al cambiar la altura del paso. */
function conservarScroll(fn){
 const y=window.scrollY;
 fn();
 if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
 requestAnimationFrame(()=>{if(Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);});
}
/* Fin de conservarScroll */
/* Inicio de faltaEnPaso */
/* Devuelve qué falta elegir en el paso, o '' si ya se puede continuar. */
function faltaEnPaso(n){
 if(n===1){
  if(!state.duration)return 'Elige si es un solo día o varios';
  const inicio=$('#planDate').value,fin=state.duration==='1'?inicio:($('#planEndDate').value||inicio);
  if(!inicio)return 'Elige la fecha de inicio';
  if(inicio<hoyISO())return 'La fecha no puede ser antes de hoy';
  if(state.duration!=='1'&&fin<inicio)return 'La fecha de fin debe ser igual o después de la de inicio';
  return '';
 }
 if(n===2)return state.companion?'':'Elige con quién vas';
 if(n===3){
  if(!state.budgetMode)return 'Elige Gratis, Rango o Exacto';
  if(state.budgetMode==='rango'&&state.budget==null)return 'Elige un rango de presupuesto';
  if(state.budgetMode==='exacto'&&!(+$('#exactBudget').value>0))return 'Escribe tu presupuesto exacto por persona';
  return '';
 }
 if(n===4)return state.tastes.size?'':'Elige al menos un interés';
 if(n===5)return state.destination?'':'Elige tu destino';
 if(n===6)return state.walk?'':'Elige cuánto quieres caminar';
 if(n===7)return state.origen?'':'Elige desde dónde empiezas';
 return '';
}
/* Fin de faltaEnPaso */
/* Inicio de actualizarBarraContinuar */
/* Pinta indicador de pasos y barra fija: Continuar deshabilitado hasta
   elegir, con el texto de qué falta; Atrás discreto desde el paso 2. */
function actualizarBarraContinuar(){
 const falta=faltaEnPaso(state.step);
 const btn=$('#pdContinuar'),atras=$('#pdAtras'),txt=$('#pdFalta');
 if(btn){btn.disabled=!!falta;btn.textContent=state.step===TOTAL_PASOS_PD?'Ver mis planes 💛':'Continuar →';}
 if(atras)atras.hidden=state.step===1;
 if(txt){txt.textContent=`Paso ${state.step} de ${TOTAL_PASOS_PD} · ${falta||'Listo, toca '+(state.step===TOTAL_PASOS_PD?'Ver mis planes':'Continuar')}`;
  txt.classList.toggle('listo',!falta);}
 $$('#pdPasos li').forEach(li=>{
  const n=+li.dataset.paso,hecho=n<state.step&&!faltaEnPaso(n);
  li.classList.toggle('actual',n===state.step);
  li.classList.toggle('hecho',hecho);
  const b=li.querySelector('button');
  if(b){b.disabled=n>state.step&&[...Array(n-1).keys()].some(i=>faltaEnPaso(i+1));
   b.setAttribute('aria-current',n===state.step?'step':'false');
   const num=b.querySelector('.pd-num');if(num)num.textContent=hecho?'✓':n;}
 });
}
/* Fin de actualizarBarraContinuar */
/* Inicio de showStep */
/* Al avanzar/retroceder sí lleva suave al inicio del paso nuevo (el
   formulario), no al principio de la página. Sin scroll al cargar. */
function showStep(n,opciones={}){
 const pasoAnterior=state.step;
 state.step=Math.min(TOTAL_PASOS_PD,Math.max(1,n));
 const formDir=$('#pdForm');if(formDir)formDir.dataset.direccion=state.step>=pasoAnterior?'adelante':'atras';
 $$('.step').forEach(s=>s.classList.toggle('active',+s.dataset.step===state.step));
 $('#progressBar').style.width=(state.step/TOTAL_PASOS_PD*100)+'%';
 document.body.classList.remove('pd-con-resultados');
 actualizarBarraContinuar();
 if(opciones.scroll!==false){
  const form=$('#pdForm');
  const y=form.getBoundingClientRect().top+window.scrollY-6;
  window.scrollTo({top:Math.max(0,y),behavior:'smooth'});
 }
}
/* Fin de showStep */
/* Inicio de bindingsBarraContinuar */
$('#pdContinuar').onclick=()=>{
 if(faltaEnPaso(state.step))return;
 if(state.step<TOTAL_PASOS_PD)showStep(state.step+1);
 else $('#pdForm').requestSubmit();
};
$('#pdAtras').onclick=()=>showStep(state.step-1);
$$('#pdPasos [data-ir-paso]').forEach(b=>b.onclick=()=>{
 const n=+b.dataset.irPaso;
 if(n===state.step)return;
 if(n<state.step||![...Array(n-1).keys()].some(i=>faltaEnPaso(i+1)))showStep(n);
});
/* La barra fija solo vive mientras el cuestionario está en pantalla:
   no tapa Mi día ni los resultados. */
(function vigilarBarraPD(){
 const barra=$('#pdBarra'),form=$('#pdForm');
 if(!barra||!form||!('IntersectionObserver' in window))return;
 new IntersectionObserver(entradas=>{
  barra.hidden=!entradas[0].isIntersecting;
 },{rootMargin:'-40px 0px -40px 0px'}).observe(form);
})();
/* Fin de bindingsBarraContinuar */
/* Inicio de aplicarPrefillAsistente (v26) */
/* Prellenado desde el asistente u otros enlaces: ?interes=arte,musica
   &fecha=hoy|manana|finde|7dias|2026-12-25&con=pareja
   &presupuesto=gratis|300|700|1500|sin-limite&ciudad=guadalajara
   &amenidades=asadores,pista_correr&ids=id1,id2 (también en el hash).
   Valores no reconocidos se ignoran. Con paramsOverride lo usa el
   asistente dentro de esta misma página para ajustar el cuestionario
   sin navegar: una sola experiencia. */
function aplicarPrefillAsistente(paramsOverride=null){
 const params=paramsOverride||new URLSearchParams(location.search);
 if(!paramsOverride){
  const hash=location.hash.replace(/^#/,'');
  if(hash.includes('=')&&!hash.startsWith('g='))new URLSearchParams(hash).forEach((v,k)=>{if(!params.has(k))params.set(k,v);});
 }
 const sinAcentos=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
 const aliasInteres={musica:'musica',conciertos:'musica',comida:'gastronomia',gastronomia:'gastronomia',comer:'gastronomia',arte:'arte',cultura:'arte',teatro:'teatro',theatre:'teatro',noche:'noche',deportes:'deportes',carreras:'deportes',unidad_deportiva:'deportes',bowling_alley:'deportes',festivales:'festivales',festival:'festivales',bazar:'festivales',escapadas:'aire',tour:'aire',aire:'aire','aire-libre':'aire',park:'aire',historia:'historia',museum:'arte',monument:'historia',art_gallery:'arte',library:'arte',cine:'cine',movie_theater:'cine',familiar:'familiar',familia:'familiar',gratis:'gratis'};
 const interes=params.get('interes')||params.get('intereses')||params.get('gusto');
 if(interes)interes.split(/[,|]/).forEach(crudo=>{
  const clave=aliasInteres[sinAcentos(crudo).replace(/\s+/g,'-')];
  if(clave)state.tastes.add(clave);
 });
 $$('#tasteOptions button').forEach(b=>{
  const on=state.tastes.has(b.dataset.taste);
  b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);
 });
 const fechaCruda=sinAcentos(params.get('fecha'));
 const fechaDePalabra={hoy:0,manana:1,'7dias':0,mes:0}[fechaCruda];
 let fecha=/^\d{4}-\d{2}-\d{2}$/.test(fechaCruda)?fechaCruda:'';
 if(fechaDePalabra!==undefined)fecha=sumarDias(hoyISO(),fechaDePalabra);
 if(fechaCruda==='finde'){
  const hoy=new Date();fecha=sumarDias(hoyISO(),(6-hoy.getDay()+7)%7);
 }
 if(fecha&&fecha>=hoyISO()){
  if(!state.duration){state.duration='1';$$('#durationOptions button').forEach(b=>{const on=b.dataset.value==='1';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});$('#endWrap').hidden=true;}
  $('#planDate').value=fecha;
  if($('#planEndDate').value<fecha)$('#planEndDate').value=sumarDias(fecha,1);
  actualizarRango();
 }
 const ciudad=sinAcentos(params.get('ciudad')||params.get('destino'));
 const destinos={'guadalajara':'Guadalajara','jalisco':'Guadalajara','ciudad de mexico':'Ciudad de México','cdmx':'Ciudad de México','monterrey':'Monterrey','medellin':'Medellín'};
 if(destinos[ciudad]){
  state.destination=destinos[ciudad];
  $$('#destinationOptions button').forEach(b=>{
   const on=b.dataset.value===state.destination;
   b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);
  });
 }
 /* v24: el asistente también manda con/presupuesto/cerca. */
 const con=sinAcentos(params.get('con')||params.get('companion'));
 if(['solo','pareja','familia'].includes(con)){
  state.companion=con;
  $$('#companionOptions button').forEach(b=>{const on=b.dataset.value===con;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
 }
 const presupuesto=sinAcentos(params.get('presupuesto'));
 if(presupuesto==='gratis'||['300','700','1500','sin-limite'].includes(presupuesto)){
  state.budgetMode=presupuesto==='gratis'?'gratis':'rango';
  state.budget=presupuesto==='gratis'?null:presupuesto==='sin-limite'?Infinity:+presupuesto;
  $$('#budgetMode button').forEach(b=>{const on=b.dataset.value===state.budgetMode;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
  $('#budgetOptions').style.display=state.budgetMode==='rango'?'grid':'none';
  $('#exactWrap').hidden=true;
  $$('#budgetOptions button').forEach(b=>{const on=b.dataset.value===presupuesto;b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
 }
 /* v26: amenidades e ids que el asistente mostró mandan en el puntaje. */
 const amenidades=(params.get('amenidades')||'').split(/[,|]/).map(x=>sinAcentos(x)).filter(Boolean);
 if(amenidades.length){
  state.amenidades=new Set(amenidades);
  if(amenidades.some(a=>['asadores','banquitas','kioskos','area_perros'].includes(a)))state.tastes.add('aire');
  if(amenidades.some(a=>['pista_correr','canchas'].includes(a)))state.tastes.add('deportes');
  if(amenidades.includes('juegos_ninos'))state.tastes.add('familiar');
  $$('#tasteOptions button').forEach(b=>{const on=state.tastes.has(b.dataset.taste);b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
 }
 /* v30: estilo de viaje de GoyGo (?interes=fotografia,pausado o ?estilo=). */
 const estiloCrudo=[params.get('estilo')||'',params.get('preferencias')||'',interes||''].join(',');
 estiloCrudo.split(/[,|]/).forEach(crudo=>{
  const clave=sinAcentos(crudo).replace(/\s+/g,'-');
  if(PREFERENCIAS_VIAJE.some(pref=>pref.clave===clave))state.preferenciasViaje.add(clave);
 });
 pintarPreferenciasViajePD();
 const ids=(params.get('ids')||'').split(/[,|]/).map(x=>x.trim()).filter(Boolean).slice(0,12);
 if(ids.length)state.idsAsistente=new Set(ids);
 if(params.get('cerca')==='1'&&!state.origen){
  state.origen='mi-ubicacion';
  $$('#origenOptions button').forEach(b=>{const on=b.dataset.value==='mi-ubicacion';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
 }
 /* v29 GoyGo: rango (hasta) y zona donde se queda la persona. La zona
    entra como origen del plan con sus coordenadas, sin pedir GPS. */
 const hasta=sinAcentos(params.get('hasta'));
 if(/^\d{4}-\d{2}-\d{2}$/.test(hasta)&&hasta>=$('#planDate').value){
  state.duration='varios';
  $$('#durationOptions button').forEach(b=>{const on=b.dataset.value==='varios';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
  $('#endWrap').hidden=false;
  $('#planEndDate').value=hasta;
  actualizarRango();
 }
 const zonaLat=Number(params.get('lat')),zonaLng=Number(params.get('lng'));
 if(Number.isFinite(zonaLat)&&Number.isFinite(zonaLng)&&zonaLat>14&&zonaLat<33&&zonaLng>-119&&zonaLng<-86){
  state.userCoords=[zonaLng,zonaLat];
  state.origen='mi-ubicacion';
  $$('#origenOptions button').forEach(b=>{const on=b.dataset.value==='mi-ubicacion';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
  const zona=params.get('zona');
  if(zona){state.zonaNombre=zona;$('#locationMsg').textContent='📍 Tu plan arranca desde '+zona+'.';}
  if(!state.destination){
   state.destination='Guadalajara';
   $$('#destinationOptions button').forEach(b=>{const on=b.dataset.value==='Guadalajara';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
  }
 }
 actualizarBarraContinuar();
}
/* Fin de aplicarPrefillAsistente (v26) */
/* Inicio de hoyISO */
const hoyISO=()=>{const t=new Date();return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`}
/* Fin de hoyISO */;
/* Inicio de sumarDias */
const sumarDias=(iso,n)=>{const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
/* Fin de sumarDias */;
$('#planDate').value=hoyISO();$('#planDate').min=hoyISO();
$('#planEndDate').value=sumarDias(hoyISO(),1);$('#planEndDate').min=hoyISO();
/* Inicio de rangoFechas */
function rangoFechas(){const inicio=$('#planDate').value;const fin=state.duration==='1'?inicio:($('#planEndDate').value||inicio);
 const dias=inicio&&fin?Math.round((new Date(fin+'T12:00:00')-new Date(inicio+'T12:00:00'))/864e5)+1:0;return{inicio,fin,dias};}
/* Fin de rangoFechas */
/* Inicio de validarRango */
function validarRango(){const{inicio,fin,dias}=rangoFechas();const err=$('#dateError');let msg='';
 if(!inicio)msg='Elige la fecha de inicio.';
 else if(inicio<hoyISO())msg='La fecha de inicio no puede ser antes de hoy.';
 else if(state.duration!=='1'&&fin<inicio)msg='La fecha de fin debe ser igual o después de la de inicio.';
 err.hidden=!msg;err.textContent=msg;state.days=Math.max(1,dias||1);return msg?null:{inicio,fin,dias:state.days};}
/* Fin de validarRango */
/* Inicio de actualizarRango */
function actualizarRango(){const r=validarRango();$('#daysInfo').textContent=r?(state.duration==='1'?`Un solo día: ${r.inicio}.`:`${r.dias} día(s): del ${r.inicio} al ${r.fin}. Las actividades son por día.`):'';actualizarBarraContinuar();}
/* Fin de actualizarRango */
$('#planDate').addEventListener('change',actualizarRango);$('#planEndDate').addEventListener('change',actualizarRango);actualizarRango();
$('#exactBudget').addEventListener('input',actualizarBarraContinuar);
showStep(1,{scroll:false});aplicarPrefillAsistente();
$('#useLocation').onclick=()=>{if(!navigator.geolocation)return $('#locationMsg').textContent='Tu dispositivo no tiene geolocalización.';
 navigator.geolocation.getCurrentPosition(p=>{state.userCoords=[p.coords.longitude,p.coords.latitude];const inJalisco=p.coords.latitude>18.8&&p.coords.latitude<22.9&&p.coords.longitude>-105.8&&p.coords.longitude<-101.4;
  state.origen='mi-ubicacion';$$('#origenOptions button').forEach(b=>{const on=b.dataset.value==='mi-ubicacion';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
  if(inJalisco){state.destination='Guadalajara';$$('#destinationOptions button').forEach(b=>{const on=b.dataset.value==='Guadalajara';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});}
  actualizarBarraContinuar();
  $('#locationMsg').textContent=inJalisco?'Ubicación detectada en Jalisco. Te armamos planes en Guadalajara y Jalisco.':'Ubicación detectada. Por ahora los datos completos de 2DTODAY son de Guadalajara y Jalisco; elige Guadalajara para ver planes reales.';
 },()=>$('#locationMsg').textContent='No se pudo obtener tu ubicación. Elige tu destino.');};

/* Inicio de loadJson */
async function loadJson(name){try{const r=await fetch('../'+name,{cache:'no-cache'});return r.ok?await r.json():[]}catch{return[]}}
/* Fin de loadJson */
/* Inicio de priceOf */
function priceOf(item){
 if(item._esTour||item.category==='tour')return precioTourValor(item); // v27: 0 = gratis
 return precioPublicadoItem(item); // v30: solo precio publicado, nunca estimado
}
/* Fin de priceOf */
/* Inicio de coordenadasValidasPerfectDay */
/* "" no es coordenada (+"" === 0): queda null y no se pinta ni se mide. */
function coordenadasValidasPerfectDay(latitud,longitud){
 const textoLat=String(latitud??'').trim(),textoLng=String(longitud??'').trim();
 if(!textoLat||!textoLng)return{lat:null,lng:null};
 const lat=Number(textoLat),lng=Number(textoLng);
 return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=14&&lat<=33&&lng>=-119&&lng<=-86?{lat,lng}:{lat:null,lng:null};
}
/* Fin de coordenadasValidasPerfectDay */
/* Inicio de norm */
function norm(item,source){return {...item,source,...coordenadasValidasPerfectDay(item.latitude??item.lat,item.longitude??item.lng),priceValue:(item.priceValue!==undefined&&item.priceValue!==null)?item.priceValue:priceOf(item),image:imgSegura(item.image_url)}}
/* Fin de norm */
/* Inicio de hav */
function hav(a,b){const R=6371,r=x=>x*Math.PI/180;const dLa=r(b.lat-a.lat),dLo=r(b.lng-a.lng);const h=Math.sin(dLa/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h));}
/* Fin de hav */
/* ===== Perfect Day interactivo v30: itinerario por días con el motor
   compartido js/itinerario.js. Sin demos/plantillas en ningún plan,
   precios solo publicados y horas sugeridas siempre etiquetadas. ===== */
/* Inicio de esDemoPD */
/* Demo, ejemplo o plantilla: jamás entra a un plan (también en el
   pool propio de Perfect Day y al cambiar desde Mi día). */
function esDemoPD(item){
 return !item||esDemoItinerario(item)||!!item._plantilla||
  /^plantilla/i.test(String(item.id||''))||/^plantilla/i.test(String(item.name||item.title||''));
}
/* Fin de esDemoPD */
/* Inicio de preferenciasDesdeGustosPD */
/* Intereses del cuestionario + estilo de viaje -> claves del motor. */
function preferenciasDesdeGustosPD(){
 const mapa={musica:['musica'],gastronomia:['comida'],arte:['cultura'],teatro:['cultura','noche'],
  noche:['noche'],deportes:['aventura'],festivales:['popular','musica'],aire:['aventura','pausado'],
  historia:['cultura'],cine:['noche'],familiar:['familia'],gratis:['gratis']};
 const claves=new Set(state.preferenciasViaje);
 for(const gusto of state.tastes)for(const clave of mapa[gusto]||[])claves.add(clave);
 if(state.companion==='familia')claves.add('familia');
 if(state.budgetMode==='gratis')claves.add('gratis');
 return [...claves];
}
/* Fin de preferenciasDesdeGustosPD */
/* Inicio de presupuestoElegidoPD */
/* Presupuesto por persona elegido en el cuestionario; null = sin
   límite o sin definir. Nunca se confunde con el total publicado. */
function presupuestoElegidoPD(){
 if(state.budgetMode==='gratis')return 0;
 if(state.budgetMode==='exacto'){const v=+$('#exactBudget')?.value;return Number.isFinite(v)&&v>0?v:null;}
 if(state.budgetMode==='rango')return Number.isFinite(state.budget)?state.budget:null;
 return null;
}
/* Fin de presupuestoElegidoPD */
/* Inicio de presupuestoMotorPD */
/* Clave que entiende el motor para puntuar; el exacto se acerca al
   rango menor y la comparación de Gastos usa el valor exacto. */
function presupuestoMotorPD(){
 const elegido=presupuestoElegidoPD();
 if(elegido===null)return null;
 if(elegido===0)return 'gratis';
 if(elegido<=300)return '300';
 if(elegido<=700)return '700';
 return '1500';
}
/* Fin de presupuestoMotorPD */
/* Inicio de destinoItinerarioPD */
/* Punto desde el que el motor mide cercanía: zona de GoyGo o GPS si
   lo hay; si no, el centro de Guadalajara. */
function destinoItinerarioPD(){
 if(state.userCoords)return{nombre:state.zonaNombre||'Tu ubicación',ciudad:'Guadalajara',lat:state.userCoords[1],lng:state.userCoords[0]};
 return{nombre:'Centro de Guadalajara',ciudad:'Guadalajara',lat:20.6767,lng:-103.3475};
}
/* Fin de destinoItinerarioPD */
/* Inicio de datosParaItinerarioPD */
/* Datos limpios para el motor: fuera demos/plantillas y fuera lo que
   publica un precio mayor que el presupuesto por persona (lo sin
   precio se queda, etiquetado, porque no se puede inventar).
   Gastronomía entra por negocio de la ruta, como antes. */
function datosParaItinerarioPD(datos){
 const limite=presupuestoElegidoPD();
 const limpio=lista=>(Array.isArray(lista)?lista:[]).filter(item=>
  item&&!esDemoPD(item)&&(limite===null||precioPublicadoItem(item)===null||precioPublicadoItem(item)<=limite));
 const rutasComida=limpio(datos?.rutasComida).flatMap(ruta=>
  (ruta.stops||[]).filter(parada=>!esDemoPD(parada)).map(parada=>({
   ...parada,id:parada.id||`${ruta.id}-${parada.name}`,category:'rutas_comida',
   categoryLabel:'Gastronomía',venue_city:parada.venue_city||ruta.venue_city||'Guadalajara',
   is_sponsored:true})));
 return{
  eventos:limpio(datos?.eventos),lugares:limpio(datos?.lugares),
  carreras:limpio(datos?.carreras),bazares:limpio(datos?.bazares),
  escapadas:limpio(datos?.escapadas),tours:limpio(datos?.tours),rutasComida,
 };
}
/* Fin de datosParaItinerarioPD */
/* Inicio de datosActualesPD */
/* Datos para cambiar/regenerar: los del último plan o, si entraste
   directo a Mi día, los que ya cargó GoyGo en esta página. */
function datosActualesPD(){return state.datosCrudos||datosAsistentePD||{};}
/* Fin de datosActualesPD */
/* Inicio de poolLimpioPD */
/* Pool plano sin demos para cambiar actividades desde Mi día. */
function poolLimpioPD(datos){
 const limpios=datosParaItinerarioPD(datos);
 return[
  ...limpios.eventos.map(x=>norm(x,'evento')),...limpios.lugares.map(x=>norm(x,'lugar')),
  ...limpios.carreras.map(x=>norm(x,'carrera')),...limpios.bazares.map(x=>norm(x,'bazar')),
  ...limpios.tours.map(x=>norm({...x,_esTour:true,category:'tour',categoryLabel:x.categoryLabel||'Tour'},'tour')),
  ...limpios.rutasComida.map(x=>norm(x,'ruta-comida')),
 ].filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&x.name&&!esDemoPD(x));
}
/* Fin de poolLimpioPD */
/* Inicio de opcionesItinerarioPD */
function opcionesItinerarioPD(extra={}){
 const rango=rangoFechas();
 return{
  destino:destinoItinerarioPD(),inicio:rango.inicio,fin:rango.fin,
  preferencias:preferenciasDesdeGustosPD(),con:state.companion,
  presupuesto:presupuestoMotorPD(),
  actividadesPorDia:Math.min(6,Math.max(1,state.activities)),
  idsPreferidos:[...state.idsAsistente],...extra,
 };
}
/* Fin de opcionesItinerarioPD */
/* Inicio de idsItinerarioPD */
function idsItinerarioPD(itinerario){
 return(itinerario?.dias||[]).flatMap(dia=>(dia.actividades||[]).map(a=>String(a.item?.id??a.item?.name)));
}
/* Fin de idsItinerarioPD */
/* Inicio de generarVariantesPD */
/* Plan principal + hasta 2 combinaciones distintas (excluyendo lo ya
   usado) para comparar sin perder el itinerario editable. */
function generarVariantesPD(){
 const datos=datosParaItinerarioPD(datosActualesPD());
 const base=preferenciasDesdeGustosPD();
 const variantesPreferencias=[base,
  [...new Set([...base,'popular','pausado'])],
  [...new Set([...base,'fotografia','cultura'])]];
 const itinerarios=[];const excluidos=[];const clavesVistas=new Set();
 for(const preferencias of variantesPreferencias){
  const itinerario=generarItinerario(datos,opcionesItinerarioPD({preferencias,excluirIds:[...excluidos]}));
  const ids=idsItinerarioPD(itinerario);
  if(!ids.length)continue;
  const clave=ids.join('|');
  if(clavesVistas.has(clave))continue;
  clavesVistas.add(clave);
  itinerario._pdId='pd-'+Date.now()+'-'+itinerarios.length+'-'+Math.random().toString(36).slice(2,6);
  itinerarios.push(itinerario);
  excluidos.push(...ids);
  if(itinerarios.length>=3)break;
 }
 return itinerarios;
}
/* Fin de generarVariantesPD */
/* Inicio de minutosDeHoraPD */
function minutosDeHoraPD(hora){
 const[h,m]=String(hora||'').split(':').map(Number);
 return Number.isFinite(h)?h*60+(Number.isFinite(m)?m:0):720;
}
/* Fin de minutosDeHoraPD */
/* Inicio de planDesdeItinerarioPD */
/* Vista plana del itinerario para compartir, .ics, Mi día y tarjetas:
   una sola fuente de verdad, el itinerario editado. */
function planDesdeItinerarioPD(itinerario){
 const stops=[];
 (itinerario?.dias||[]).forEach((dia,indiceDia)=>{
  (dia.actividades||[]).forEach((actividad,indiceActividad)=>{
   const item=actividad.item||{};
   const hora=actividad.horaPublicada||actividad.horaSugerida||'12:00';
   const inicio=minutosDeHoraPD(hora);
   const duracion=durationOf(item);
   const anterior=stops.length&&stops.at(-1).planDate===dia.fecha?stops.at(-1):null;
   const coords=actividad.coords||coordenadasValidasPerfectDay(item.latitude??item.lat,item.longitude??item.lng);
   const travelKm=anterior&&Number.isFinite(coords.lat)?hav(anterior,coords):0;
   stops.push({...item,
    id:item.id,name:item.name||item.title||'Actividad',
    lat:coords.lat,lng:coords.lng,latitude:coords.lat,longitude:coords.lng,
    image:imgSegura(item.image_url||item.image),priceValue:actividad.precio??precioPublicadoItem(item),
    planDate:dia.fecha,indiceDia,indiceActividad,franja:actividad.franja||'',
    horaPublicada:actividad.horaPublicada||'',horaSugerida:actividad.horaSugerida||'',
    motivo:actividad.motivo||'',distanciaKm:actividad.distanciaKm??null,
    start:inicio,end:inicio+duracion,duration:duracion,travelKm,
    travelMin:anterior?Math.max(5,Math.round(travelKm/(state.walk==='poco'?28:5)*60)):0});
  });
 });
 const gastos=resumenGastosItinerario(itinerario);
 return{id:itinerario?._pdId||'pd-sin-id',itinerario,stops,gastos,
  start:stops[0]?.start??660,end:stops.at(-1)?.end??720,slot:slotOf(stops[0]?.start??660),
  priceKnown:gastos.conPrecio,priceTotal:gastos.totalPublicado,
  priceLabel:gastos.sinPublicar===0?(gastos.totalPublicado===0?'Gratis':`$${gastos.totalPublicado.toLocaleString('es-MX')} p/p publicado`)
   :gastos.conPrecio?`$${gastos.totalPublicado.toLocaleString('es-MX')} p/p publicado + ${gastos.sinPublicar} sin precio`
   :'Precio sin publicar'};
}
/* Fin de planDesdeItinerarioPD */
/* Inicio de sincronizarPlanesPD */
function sincronizarPlanesPD(){
 state.plans=state.itinerarios.map(planDesdeItinerarioPD);
 state.itinerario=state.itinerarios[state.featured]||null;
 state.savedPlanId=state.itinerario?state.guardadosPorPlanId.get(state.itinerario._pdId)||null:null;
}
/* Fin de sincronizarPlanesPD */
/* Inicio de fechaBonitaPD */
function fechaBonitaPD(iso){
 if(!iso)return'';
 const texto=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'numeric',month:'long'})
  .format(new Date(iso+'T12:00:00'));
 return texto.charAt(0).toUpperCase()+texto.slice(1);
}
/* Fin de fechaBonitaPD */
/* Inicio de etiquetaHoraPD */
/* Hora publicada tal cual; la del plan siempre dice «sugerida». */
function etiquetaHoraPD(actividad){
 if(actividad.horaPublicada)return`${actividad.horaPublicada} · hora publicada`;
 if(actividad.horaSugerida)return`${actividad.horaSugerida} · hora sugerida`;
 return'Hora sin publicar';
}
/* Fin de etiquetaHoraPD */
const FRANJAS_PD=[['Mañana','10:00'],['Mediodía','13:00'],['Tarde','16:30'],['Noche','19:30']];
/* Inicio de reasignarFranjasDiaPD */
/* Tras reordenar, lo sin hora publicada toma la franja de su nueva
   posición; un evento conserva su hora y franja publicadas. */
function reasignarFranjasDiaPD(dia){
 let posicionSugerida=0;
 for(const actividad of dia?.actividades||[]){
  if(actividad.horaPublicada)continue;
  const[franja,hora]=FRANJAS_PD[Math.min(FRANJAS_PD.length-1,posicionSugerida)];
  actividad.franja=franja;actividad.horaSugerida=hora;posicionSugerida++;
 }
}
/* Fin de reasignarFranjasDiaPD */
/* Inicio de leerFavoritosPD */
function leerFavoritosPD(){
 try{const v=JSON.parse(localStorage.getItem('2dtoday_favorites_v1')||'[]');return Array.isArray(v)?v:[];}
 catch{return[];}
}
/* Fin de leerFavoritosPD */
/* Inicio de esFavoritoPD */
function esFavoritoPD(id){return leerFavoritosPD().some(f=>String(f.id)===String(id));}
/* Fin de esFavoritoPD */
/* Inicio de alternarFavoritoPD */
/* Corazón por actividad, mismo formato que el mapa
   (2dtoday_favorites_v1: id, title, dateISO, venue, lat, lng, url,
   eventData). Un lugar permanente va sin fecha para que no se
   oculte como «ya pasó»; un evento lleva su fecha publicada. */
function alternarFavoritoPD(actividad,fechaDia){
 const item=actividad.item||{};
 const id=String(item.id??item.name??'');
 if(!id)return false;
 const favoritos=leerFavoritosPD();
 const indice=favoritos.findIndex(f=>String(f.id)===id);
 if(indice>=0){
  favoritos.splice(indice,1);
  try{localStorage.setItem('2dtoday_favorites_v1',JSON.stringify(favoritos));}catch{}
  toast('Quitado de favoritos');
  return false;
 }
 const esLugar=item._esLugar||item._tipo==='lugar';
 const fechaEvento=!esLugar&&item.start_date?item.start_date:null;
 const hora=actividad.horaPublicada||actividad.horaSugerida||'12:00';
 const limpio={...item};delete limpio._tipo;delete limpio._esLugar;
 favoritos.push({id,title:item.name||item.title||'Actividad',
  dateISO:fechaEvento?`${fechaEvento}T${hora}:00-06:00`:null,
  venue:item.venue_name||'',lat:actividad.coords?.lat??item.latitude??item.lat??null,
  lng:actividad.coords?.lng??item.longitude??item.lng??null,
  url:item.url||'',eventData:limpio});
 try{localStorage.setItem('2dtoday_favorites_v1',JSON.stringify(favoritos));}catch{}
 toast('❤️ Guardado en favoritos');
 return true;
}
/* Fin de alternarFavoritoPD */
/* Inicio de durationOf */
function durationOf(item){const c=item.category;if(c==='tour'){const m=String(item.duration||'').match(/(\d+(?:\.\d+)?)\s*h/);return m?Math.round(+m[1]*60):120;}if(c==='museum'||c==='art_gallery'||c==='arts_centre')return 90;if(c==='theatre'||c==='movie_theater')return 120;if(c==='rutas_comida')return 75;if(c==='park'||c==='unidad_deportiva')return 60;if(item.source==='carrera')return 90;return 75;}
/* Fin de durationOf */
/* Inicio de fmtTime */
function fmtTime(min){return `${String(Math.floor(min/60)%24).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`}
/* Fin de fmtTime */
/* Inicio de slotOf */
function slotOf(min){return min<12*60?'manana':min<17*60?'mediodia':min<20*60?'tarde-noche':'noche'}
/* Fin de slotOf */
/* Inicio de slotLabel */
function slotLabel(s){return {manana:'Mañana',mediodia:'Mediodía','tarde-noche':'Tarde-noche',noche:'Noche'}[s]||s}
/* Fin de slotLabel */
let map=null,markers=[],mapPopup=null,mapCreando=null,mapContenedor=null;
/* Inicio de paradasVisiblesMapaPD */
/* Paradas que pinta el mapa según la vista: completo o un solo día.
   El número del pin es el orden en esa vista. */
function paradasVisiblesMapaPD(){
 const itinerario=state.itinerario;if(!itinerario)return[];
 const paradas=[];let numero=0;
 (itinerario.dias||[]).forEach((dia,indiceDia)=>{
  if(state.vistaDia!=='todos'&&state.vistaDia!==indiceDia)return;
  (dia.actividades||[]).forEach((actividad,indiceActividad)=>{
   if(!actividad.coords)return;
   numero++;
   paradas.push({dia,indiceDia,actividad,indiceActividad,numero});
  });
 });
 return paradas;
}
/* Fin de paradasVisiblesMapaPD */
/* Inicio de asegurarMapaPD */
/* Crea el mapa una sola vez por contenedor; si el contenedor cambió
   (nuevo resultado), el mapa viejo se retira y se crea otro. */
async function asegurarMapaPD(centro){
 const el=$('#pdMap');if(!el||!window.maplibregl)return null;
 if(map&&mapContenedor!==el){try{map.remove();}catch{}map=null;markers=[];mapPopup=null;}
 if(map)return map;
 if(mapCreando)return mapCreando;
 mapContenedor=el;
 mapCreando=(async()=>{
  const base=await fetchLibertyStyle();
  if(mapContenedor!==el||!document.body.contains(el))return null;
  map=new maplibregl.Map({container:el,style:to2dtodayStyle(base,getCurrentFestiveTheme()),
   center:centro,zoom:13,attributionControl:true});
  map.addControl(new maplibregl.NavigationControl(),'top-left');
  await new Promise(resolver=>map.once('load',resolver));
  return map;
 })();
 try{return await mapCreando;}finally{mapCreando=null;}
}
/* Fin de asegurarMapaPD */
/* Inicio de pintarMapaItinerarioPD */
/* Mapa en vivo: pines numerados + ruta del día o del plan completo.
   Al tocar una actividad vuela a su pin y lo resalta; al tocar un
   pin resalta su tarjeta. Sin recrear el mapa en cada edición. */
async function pintarMapaItinerarioPD(opciones={}){
 const el=$('#pdMap');if(!el)return;
 const paradas=paradasVisiblesMapaPD();
 const nota=$('#pdMapNote');
 if(nota)nota.textContent=paradas.length
  ?`${state.vistaDia==='todos'?'Plan completo':'Día '+(state.vistaDia+1)} · ${paradas.length} parada(s) · toca una actividad o un pin`
  :'Sin paradas con ubicación en esta vista';
 if(!window.maplibregl){
  el.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora; tu itinerario sigue disponible en la lista.</p>';
  return;
 }
 if(!paradas.length)return;
 const coords=paradas.map(p=>[p.actividad.coords.lng,p.actividad.coords.lat]);
 const mapa=await asegurarMapaPD(coords[0]);
 if(!mapa||mapContenedor!==el)return;
 markers.forEach(m=>m.remove());markers=[];
 const ruta={type:'FeatureCollection',features:coords.length>=2
  ?[{type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:{}}]:[]};
 if(mapa.getSource('pd-route'))mapa.getSource('pd-route').setData(ruta);
 else mapa.addSource('pd-route',{type:'geojson',data:ruta});
 if(!mapa.getLayer('pd-route-line'))mapa.addLayer({id:'pd-route-line',type:'line',source:'pd-route',
  paint:{'line-color':'#E91E63','line-width':4,'line-dasharray':[2,1.6]}});
 paradas.forEach(parada=>{
  const item=parada.actividad.item||{};
  const pin=document.createElement('button');
  pin.type='button';
  pin.className='pd-pin'+(item.is_sponsored?' sponsored-pin':'');
  pin.dataset.dia=parada.indiceDia;pin.dataset.actividad=parada.indiceActividad;
  pin.textContent=parada.numero;
  pin.title=item.name||'Actividad';
  pin.setAttribute('aria-label',`Parada ${parada.numero}: ${item.name||'Actividad'}`);
  pin.addEventListener('click',evento=>{
   evento.stopPropagation();
   marcarActividadActivaPD(parada.indiceDia,parada.indiceActividad,{enfocarMapa:true,scrollTarjeta:true});
  });
  markers.push(new maplibregl.Marker({element:pin})
   .setLngLat([parada.actividad.coords.lng,parada.actividad.coords.lat]).addTo(mapa));
 });
 const activa=state.actividadActiva;
 const paradaActiva=activa?paradas.find(p=>p.indiceDia===activa.dia&&p.indiceActividad===activa.actividad):null;
 if(opciones.enfocarActiva&&paradaActiva){
  mapa.flyTo({center:[paradaActiva.actividad.coords.lng,paradaActiva.actividad.coords.lat],
   zoom:Math.max(mapa.getZoom(),15),essential:true});
  mostrarPopupActividadPD(paradaActiva);
 }else if(opciones.ajustar!==false){
  const limites=coords.reduce((b,c)=>b.extend(c),new maplibregl.LngLatBounds(coords[0],coords[0]));
  mapa.fitBounds(limites,{padding:55,maxZoom:15});
 }
 resaltarPinActivoPD();
 setTimeout(()=>{try{mapa.resize();}catch{}},80);
}
/* Fin de pintarMapaItinerarioPD */
/* Inicio de mostrarPopupActividadPD */
function mostrarPopupActividadPD(parada){
 if(!map||!window.maplibregl)return;
 const item=parada.actividad.item||{};
 if(!mapPopup)mapPopup=new maplibregl.Popup({offset:24,closeButton:true});
 mapPopup.setLngLat([parada.actividad.coords.lng,parada.actividad.coords.lat])
  .setHTML(`<b>${parada.numero}. ${esc(item.name||'Actividad')}</b><br>${esc(etiquetaHoraPD(parada.actividad))}<br>${esc(etiquetaPrecioItinerario(parada.actividad.precio))}${item.is_sponsored?'<br><span class="sponsored">Patrocinado</span>':''}`)
  .addTo(map);
}
/* Fin de mostrarPopupActividadPD */
/* Inicio de resaltarPinActivoPD */
function resaltarPinActivoPD(){
 const activa=state.actividadActiva;
 $$('#pdMap .pd-pin').forEach(pin=>{
  pin.classList.toggle('activa',!!activa&&+pin.dataset.dia===activa.dia&&+pin.dataset.actividad===activa.actividad);
 });
}
/* Fin de resaltarPinActivoPD */
/* Inicio de marcarActividadActivaPD */
/* Resalta tarjeta + pin sin repintar todo: no se pierde el scroll
   ni el foco al seleccionar. */
function marcarActividadActivaPD(indiceDia,indiceActividad,opciones={}){
 state.actividadActiva={dia:indiceDia,actividad:indiceActividad};
 $$('#results .pd-actividad').forEach(tarjeta=>{
  const esActiva=+tarjeta.dataset.dia===indiceDia&&+tarjeta.dataset.actividad===indiceActividad;
  tarjeta.classList.toggle('activa',esActiva);
  if(esActiva&&opciones.scrollTarjeta)tarjeta.scrollIntoView({behavior:'smooth',block:'center'});
 });
 resaltarPinActivoPD();
 if(opciones.enfocarMapa){
  const parada=paradasVisiblesMapaPD().find(p=>p.indiceDia===indiceDia&&p.indiceActividad===indiceActividad);
  if(parada&&map){
   map.flyTo({center:[parada.actividad.coords.lng,parada.actividad.coords.lat],
    zoom:Math.max(map.getZoom(),15),essential:true});
   mostrarPopupActividadPD(parada);
  }else if(parada){
   pintarMapaItinerarioPD({enfocarActiva:true,ajustar:false}).catch(()=>{});
  }
 }
}
/* Fin de marcarActividadActivaPD */
/* Inicio de planTitle */
function planTitle(plan){
 const nombres=(plan.stops||[]).map(s=>s.name);
 return nombres.length>4?nombres.slice(0,4).join(' + ')+` + ${nombres.length-4} más`:nombres.join(' + ');
}
/* Fin de planTitle */
const MI_DIA_KEY='2dtoday_mi_dia_v1';
/* Inicio de leerMiDia */
function leerMiDia(){try{return JSON.parse(localStorage.getItem(MI_DIA_KEY)||'[]')}catch{return[]}}
/* Fin de leerMiDia */
/* Inicio de guardarMiDia */
function guardarMiDia(planes){localStorage.setItem(MI_DIA_KEY,JSON.stringify(planes.slice(0,30)));pintarBarraMiDia();}
/* Fin de guardarMiDia */
/* Inicio de respuestasActuales */
function respuestasActuales(){const r=rangoFechas();return{companion:state.companion,people:state.people,destination:state.destination,duration:state.duration,days:r.dias,activities:state.activities,budgetMode:state.budgetMode,budget:state.budget===Infinity?'sin-limite':state.budget,walk:state.walk,origen:state.origen,tastes:[...state.tastes],preferenciasViaje:[...state.preferenciasViaje],date:r.inicio,endDate:r.fin};}
/* Fin de respuestasActuales */
/* Inicio de toast */
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3600);}
/* Fin de toast */
/* Inicio de paradasGuardablesPD */
/* Paradas serializables del itinerario editado para Mi día. */
function paradasGuardablesPD(plan){
 return(plan.stops||[]).map(x=>({id:x.id,name:x.name,venue_name:x.venue_name||'',venue_city:x.venue_city||'',
  lat:x.lat,lng:x.lng,latitude:x.lat,longitude:x.lng,category:x.category||'',categoryLabel:x.categoryLabel||'',
  image:x.image||'',image_url:x.image||'',url:x.url||'',is_sponsored:!!x.is_sponsored,
  priceValue:x.priceValue??null,start:x.start??null,end:x.end??null,duration:x.duration||75,
  planDate:x.planDate||x.start_date||rangoFechas().inicio,start_date:x.start_date||'',start_time:x.start_time||'',
  franja:x.franja||'',horaPublicada:x.horaPublicada||'',horaSugerida:x.horaSugerida||'',
  motivo:x.motivo||'',summary:x.summary||''}));
}
/* Fin de paradasGuardablesPD */
/* Inicio de itinerarioGuardablePD */
function itinerarioGuardablePD(itinerario){
 if(!itinerario)return null;
 return{destino:itinerario.destino||null,inicio:itinerario.inicio,fin:itinerario.fin,
  preferencias:itinerario.preferencias||[],con:itinerario.con||null,presupuesto:itinerario.presupuesto||null,
  dias:(itinerario.dias||[]).map(dia=>({fecha:dia.fecha,actividades:(dia.actividades||[]).map(a=>({
   id:a.item?.id,name:a.item?.name||a.item?.title||'',franja:a.franja||'',
   horaPublicada:a.horaPublicada||'',horaSugerida:a.horaSugerida||'',precio:a.precio??null}))}))};
}
/* Fin de itinerarioGuardablePD */
/* Inicio de savePlan */
/* Guarda en Mi día el itinerario tal como quedó editado (orden,
   franjas y horas). Los favoritos por actividad son aparte, con su
   corazón; guardar el plan ya no marca todo como favorito. */
async function savePlan(plan,origen='perfectday',respuestas=null){
 const guardado={id:'md-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),title:planTitle(plan),
  createdAt:new Date().toISOString(),source:origen,answers:respuestas||respuestasActuales(),feedback:null,
  stops:paradasGuardablesPD(plan),itinerario:itinerarioGuardablePD(plan.itinerario||state.itinerario)};
 const planes=leerMiDia();planes.unshift(guardado);guardarMiDia(planes);
 state.savedPlanId=guardado.id;
 if(plan.id)state.guardadosPorPlanId.set(plan.id,guardado.id);
 toast('💛 Plan guardado en Mi día');
 pintarMiDia();return guardado;
}
/* Fin de savePlan */
/* Inicio de actualizarMiDiaGuardadoPD */
/* Si este plan ya estaba en Mi día y lo sigues editando, Mi día se
   actualiza con el itinerario editado, sin duplicar el plan. */
function actualizarMiDiaGuardadoPD(){
 if(!state.savedPlanId||!state.itinerario)return;
 const plan=state.plans[state.featured];if(!plan)return;
 const planes=leerMiDia();
 const guardado=planes.find(x=>x.id===state.savedPlanId);if(!guardado)return;
 guardado.title=planTitle(plan);
 guardado.stops=paradasGuardablesPD(plan);
 guardado.itinerario=itinerarioGuardablePD(state.itinerario);
 guardado.updatedAt=new Date().toISOString();
 guardarMiDia(planes);pintarMiDia();
}
/* Fin de actualizarMiDiaGuardadoPD */
/* Inicio de htmlActividadPD */
/* Tarjeta grande tocable de una actividad: número, franja, hora
   (publicada o sugerida), precio publicado o sin publicar, corazón
   y botones subir/bajar/cambiar/quitar + asa para arrastrar. */
function htmlActividadPD(dia,indiceDia,actividad,indiceActividad,numero,totalDia){
 const item=actividad.item||{};
 const imagen=imgSegura(item.image_url||item.image);
 const favorito=esFavoritoPD(item.id);
 const activa=state.actividadActiva&&state.actividadActiva.dia===indiceDia&&state.actividadActiva.actividad===indiceActividad;
 const plan=state.plans[state.featured];
 const parada=plan?.stops.find(s=>s.indiceDia===indiceDia&&s.indiceActividad===indiceActividad);
 const traslado=parada&&indiceActividad>0&&parada.travelKm>0
  ?`<p class="pd-traslado">${state.walk==='poco'?'🚗':'🚶'} ~${parada.travelMin} min ${state.walk==='poco'?'en transporte':'a pie'} · ${parada.travelKm.toFixed(1).replace('.',',')} km desde la parada anterior</p>`:'';
 const detalle=item.url?`<a class="pd-detalle" href="${esc(item.url)}" target="_blank" rel="noopener">Detalles ↗</a>`:'';
 const comoLlegar=actividad.coords
  ?`<a class="pd-detalle" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${actividad.coords.lat},${actividad.coords.lng}">Cómo llegar</a>`:'';
 return`<article class="pd-actividad${activa?' activa':''}" data-dia="${indiceDia}" data-actividad="${indiceActividad}" tabindex="0" aria-label="Actividad ${numero}: ${esc(item.name||'')}">
  <div class="num">${numero}</div>
  <div class="pd-actividad-cuerpo">
   <p class="pd-hora"><span class="ms" aria-hidden="true">schedule</span> ${esc(etiquetaHoraPD(actividad))}</p>
   <h4>${esc(item.name||item.title||'Actividad')} ${item.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}</h4>
   <p>${esc(item.categoryLabel||item.category||'Parada')}${item.venue_name?' · '+esc(item.venue_name):''}${item.venue_city?' · '+esc(item.venue_city):''}</p>
   ${actividad.motivo?`<p class="pd-motivo">${esc(actividad.motivo)}</p>`:''}
   ${traslado}
   <p class="pd-precio">${esc(etiquetaPrecioItinerario(actividad.precio))}${actividad.precio!==null&&actividad.precio!==undefined?' por persona':''}</p>
   <div class="pd-actividad-enlaces">${detalle}${comoLlegar}</div>
   <div class="pd-actividad-tools" role="group" aria-label="Editar ${esc(item.name||'actividad')}">
    <button type="button" class="pd-asa" data-arrastrar aria-label="Arrastrar para reordenar" title="Arrastrar para reordenar"><span class="ms" aria-hidden="true">drag_indicator</span></button>
    <button type="button" data-pd-act="subir" ${indiceActividad===0?'disabled':''} aria-label="Subir actividad"><span class="ms" aria-hidden="true">arrow_upward</span></button>
    <button type="button" data-pd-act="bajar" ${indiceActividad===totalDia-1?'disabled':''} aria-label="Bajar actividad"><span class="ms" aria-hidden="true">arrow_downward</span></button>
    <button type="button" data-pd-act="cambiar"><span class="ms" aria-hidden="true">refresh</span> Cambiar</button>
    <button type="button" data-pd-act="quitar"><span class="ms" aria-hidden="true">close</span> Quitar</button>
    <button type="button" class="pd-fav${favorito?' on':''}" data-pd-act="favorito" aria-pressed="${favorito}" aria-label="${favorito?'Quitar de favoritos':'Guardar en favoritos'}"><span class="ms" aria-hidden="true">${favorito?'favorite':'favorite_border'}</span></button>
   </div>
  </div>
  ${imagen?`<img src="${esc(imagen)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span class="pd-sin-foto" aria-hidden="true"><span class="ms">photo_camera</span></span>'}
 </article>`;
}
/* Fin de htmlActividadPD */
/* Inicio de htmlDiaPD */
/* Un día del itinerario agrupado por franja mañana/mediodía/tarde/
   noche, con su botón de regenerar solo ese día. */
function htmlDiaPD(dia,indiceDia){
 let numero=0;
 (state.itinerario.dias||[]).slice(0,state.vistaDia==='todos'?indiceDia:indiceDia).forEach(d=>{numero+=(d.actividades||[]).length;});
 if(state.vistaDia!=='todos')numero=0;
 let franjaActual='';
 const tarjetas=(dia.actividades||[]).map((actividad,indiceActividad)=>{
  numero++;
  const encabezado=actividad.franja&&actividad.franja!==franjaActual
   ?`<h5 class="pd-franja"><span class="ms" aria-hidden="true">${{Mañana:'wb_sunny',Mediodía:'light_mode',Tarde:'wb_twilight',Noche:'nightlife'}[actividad.franja]||'schedule'}</span> ${esc(actividad.franja)}</h5>`:'';
  franjaActual=actividad.franja||franjaActual;
  return encabezado+htmlActividadPD(dia,indiceDia,actividad,indiceActividad,numero,(dia.actividades||[]).length);
 }).join('');
 return`<section class="pd-dia" data-dia="${indiceDia}">
  <div class="pd-dia-cabeza">
   <h4>Día ${indiceDia+1} · ${esc(fechaBonitaPD(dia.fecha))}</h4>
   <button type="button" class="pd-btn-chico" data-pd-act="regenerar-dia" data-dia="${indiceDia}"><span class="ms" aria-hidden="true">refresh</span> Regenerar día</button>
  </div>
  ${tarjetas||'<p class="note">Este día quedó sin actividades. Regenera el día o el plan completo.</p>'}
 </section>`;
}
/* Fin de htmlDiaPD */
/* Inicio de htmlPanelPlanPD */
function htmlPanelPlanPD(){
 const itinerario=state.itinerario,plan=state.plans[state.featured];
 if(!itinerario||!plan)return'';
 const dias=itinerario.dias||[];
 const selectorDias=dias.length>1?`<div class="pd-dia-selector" role="group" aria-label="Ver itinerario completo o por día">
   <button type="button" data-pd-act="vista-dia" data-vista="todos" class="${state.vistaDia==='todos'?'active':''}" aria-pressed="${state.vistaDia==='todos'}">Completo</button>
   ${dias.map((dia,i)=>`<button type="button" data-pd-act="vista-dia" data-vista="${i}" class="${state.vistaDia===i?'active':''}" aria-pressed="${state.vistaDia===i}">Día ${i+1}</button>`).join('')}
  </div>`:'';
 const cuerpo=dias.map((dia,i)=>state.vistaDia==='todos'||state.vistaDia===i?htmlDiaPD(dia,i):'').join('');
 const guardado=!!state.savedPlanId;
 return`<span class="tag">Hecho a tu medida</span>
 <h3>${esc(planTitle(plan))}</h3>
 <p class="meta">${dias.length} día(s) · ${plan.stops.length} actividades · ${esc(plan.priceLabel)}</p>
 <p class="note">Toca una actividad para verla en el mapa. Puedes reordenarla con las flechas o arrastrándola, cambiar solo esa, quitarla o guardarla con el corazón.</p>
 ${selectorDias}
 <div class="pd-dias">${cuerpo}</div>
 <button type="button" class="want" data-pd-act="guardar">${guardado?'💛 Guardado en Mi día · Ver mi día':'Quiero este Perfect Day →'}</button>
 <div class="plan-actions">
  <button type="button" class="btn-sec" data-pd-act="regenerar-plan"><span class="ms" aria-hidden="true">refresh</span> Regenerar plan</button>
  <button type="button" class="btn-sec" data-pd-act="compartir"><span class="ms" aria-hidden="true">send</span> Compartir plan</button>
  <button type="button" class="btn-sec" data-pd-act="ics"><span class="ms" aria-hidden="true">calendar_month</span> Calendario (.ics)</button>
  <a class="btn-sec" target="_blank" rel="noopener" href="${rutaExterna(plan)}"><span class="ms" aria-hidden="true">directions</span> Cómo llegar</a>
 </div>
 <div class="feedback" id="feedbackBox"><span>¿Te sirvió este plan?</span><button type="button" data-pd-act="feedback" data-valor="si">Sí</button><button type="button" data-pd-act="feedback" data-valor="no">No</button><span class="note" id="feedbackMsg"></span></div>`;
}
/* Fin de htmlPanelPlanPD */
/* Inicio de htmlPanelGastosPD */
/* Gastos solo con precios publicados: total por día y total,
   presupuesto elegido contra publicado y nota de sin precio. */
function htmlPanelGastosPD(){
 const itinerario=state.itinerario;if(!itinerario)return'';
 const gastos=resumenGastosItinerario(itinerario);
 const elegido=presupuestoElegidoPD();
 const personas=Math.max(1,state.people||1);
 const dinero=v=>'$'+Number(v||0).toLocaleString('es-MX')+' MXN';
 const diferencia=elegido===null?null:gastos.totalPublicado-elegido;
 const porcentaje=elegido&&elegido>0?Math.min(100,Math.round(gastos.totalPublicado/elegido*100)):null;
 const filasDia=gastos.porDia.map((dia,i)=>`<div class="pd-gasto-dia">
   <div><b>Día ${i+1} · ${esc(fechaBonitaPD(dia.fecha))}</b>
   <small>${dia.actividades} actividad(es) · ${dia.conPrecio} con precio publicado · ${dia.sinPublicar} sin publicar</small></div>
   <strong>${dinero(dia.totalPublicado)}<small> por persona</small></strong>
  </div>`).join('');
 const filasActividades=(itinerario.dias||[]).flatMap((dia,indiceDia)=>
  (dia.actividades||[]).map(actividad=>`<div class="pd-gasto-actividad">
    <span><small>Día ${indiceDia+1} · ${esc(actividad.franja||'')}</small>${esc(actividad.item?.name||'Actividad')}${actividad.item?.is_sponsored?' <span class="sponsored">Patrocinado</span>':''}</span>
    <b class="${actividad.precio===null||actividad.precio===undefined?'sin-precio':''}">${esc(etiquetaPrecioItinerario(actividad.precio))}</b>
   </div>`)).join('');
 return`<h3><span class="ms" aria-hidden="true">payments</span> Gastos del plan</h3>
 <p class="note">Solo sumamos precios publicados en 2DTODAY. Lo que no publica precio dice «Precio sin publicar» y no se suma: nunca inventamos un costo.</p>
 <div class="pd-gastos-resumen">
  <div><small>Total publicado por persona</small><strong>${dinero(gastos.totalPublicado)}</strong></div>
  <div><small>Total publicado · ${personas} persona(s)</small><strong>${dinero(gastos.totalPublicado*personas)}</strong></div>
  <div><small>Tu presupuesto por persona</small><strong>${elegido===null?'Sin límite':dinero(elegido)}</strong></div>
  <div><small>Publicado contra tu presupuesto</small><strong>${diferencia===null?'—':diferencia<=0?`Te quedan ${dinero(Math.abs(diferencia))}`:`Te pasas por ${dinero(diferencia)}`}</strong></div>
 </div>
 ${porcentaje!==null?`<div class="pd-gastos-barra" role="img" aria-label="El total publicado es el ${porcentaje}% de tu presupuesto"><span style="width:${porcentaje}%" class="${porcentaje>=100?'llena':porcentaje>=75?'cerca':''}"></span></div><p class="note">${porcentaje}% de tu presupuesto por persona, solo con precios publicados.</p>`:''}
 <p class="aviso ${gastos.sinPublicar?'':'ok'}">${esc(gastos.nota)} Transporte y comida solo cuentan si su precio está publicado en la actividad.</p>
 <h4>Por día</h4>${filasDia}
 <h4>Por actividad</h4>${filasActividades||'<p class="note">Sin actividades en el plan.</p>'}`;
}
/* Fin de htmlPanelGastosPD */
/* Inicio de htmlAlternativasPD */
function htmlAlternativasPD(){
 if(state.itinerarios.length<2)return'<p class="note">Con tus respuestas armamos esta combinación; regenera el plan para ver otra.</p>';
 return state.itinerarios.map((itinerario,indice)=>{
  const plan=state.plans[indice];if(!plan)return'';
  const primera=plan.stops.find(s=>s.image);
  return`<article class="plan-card${indice===state.featured?' pd-card-activa':''}">
   <div class="photo">${primera?`<img src="${esc(primera.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
   <span class="slot">${(itinerario.dias||[]).length} día(s) · ${plan.stops.length} actividades</span></div>
   <div class="plan-body"><h3>${esc(planTitle(plan))}</h3>
   ${plan.stops.slice(0,4).map((s,i)=>`<div class="mini-stop"><b>${i+1}</b><div>${esc(s.name)} ${s.is_sponsored?'<span class="sponsored">Patrocinado</span>':''} <span>${esc(s.franja||'')} · ${esc(etiquetaPrecioItinerario(s.priceValue))}</span></div></div>`).join('')}
   <div class="card-foot"><span>${esc(plan.priceLabel)}</span>
   <button type="button" data-pd-act="ver-alternativa" data-indice="${indice}" ${indice===state.featured?'disabled':''}>${indice===state.featured?'En pantalla':'Ver este plan →'}</button></div>
   </div></article>`;
 }).join('');
}
/* Fin de htmlAlternativasPD */
/* Inicio de actualizarResultadosUI */
/* Repinta Plan/Gastos/alternativas sin recrear el mapa ni regresar
   arriba: el scroll se conserva en cada edición. */
function actualizarResultadosUI(opciones={}){
 const y=window.scrollY;
 const panelPlan=$('#pdPanelPlan'),panelGastos=$('#pdPanelGastos'),alternativas=$('#pdAlternativas');
 if(panelPlan)panelPlan.innerHTML=htmlPanelPlanPD();
 if(panelGastos)panelGastos.innerHTML=htmlPanelGastosPD();
 if(alternativas)alternativas.innerHTML=htmlAlternativasPD();
 $$('#results [data-pd-tab]').forEach(boton=>{
  const activa=boton.dataset.pdTab===state.pestana;
  boton.classList.toggle('active',activa);
  boton.setAttribute('aria-selected',activa);
 });
 if(panelPlan)panelPlan.hidden=state.pestana!=='plan';
 if(panelGastos)panelGastos.hidden=state.pestana!=='gastos';
 if(opciones.conservarScroll!==false&&Math.abs(window.scrollY-y)>1)window.scrollTo(0,y);
}
/* Fin de actualizarResultadosUI */
/* Inicio de trasEdicionItinerarioPD */
/* Después de mover/quitar/cambiar/regenerar: gastos, tarjetas,
   mapa en vivo y Mi día quedan con el itinerario editado. */
function trasEdicionItinerarioPD(opciones={}){
 if(state.itinerario)state.itinerario.gastos=resumenGastosItinerario(state.itinerario);
 state.itinerarioEditado=true;
 sincronizarPlanesPD();
 actualizarResultadosUI();
 actualizarMiDiaGuardadoPD();
 pintarMapaItinerarioPD({ajustar:!!opciones.ajustarMapa,enfocarActiva:!!opciones.enfocarActiva})
  .catch(()=>{});
 if(opciones.mensaje)toast(opciones.mensaje);
}
/* Fin de trasEdicionItinerarioPD */
/* Inicio de regenerarDiaPD */
function regenerarDiaPD(indiceDia){
 const itinerario=state.itinerario,dia=itinerario?.dias?.[indiceDia];
 if(!dia)return;
 const otrosIds=(itinerario.dias||[]).flatMap((d,i)=>i===indiceDia?[]:(d.actividades||[]).map(a=>String(a.item?.id??a.item?.name)));
 const actualIds=(dia.actividades||[]).map(a=>String(a.item?.id??a.item?.name));
 const nuevo=generarItinerario(datosParaItinerarioPD(datosActualesPD()),
  opcionesItinerarioPD({inicio:dia.fecha,fin:dia.fecha,dias:1,excluirIds:[...otrosIds,...actualIds]}));
 const actividades=nuevo.dias[0]?.actividades||[];
 if(!actividades.length){toast('No hay otra combinación real para ese día con tus respuestas.');return;}
 dia.actividades=actividades;
 state.actividadActiva=null;
 trasEdicionItinerarioPD({ajustarMapa:true,mensaje:`Día ${indiceDia+1} regenerado 💛`});
}
/* Fin de regenerarDiaPD */
/* Inicio de regenerarPlanPD */
function regenerarPlanPD(){
 const excluidos=idsItinerarioPD(state.itinerario);
 const nuevo=generarItinerario(datosParaItinerarioPD(datosActualesPD()),
  opcionesItinerarioPD({excluirIds:excluidos}));
 if(!idsItinerarioPD(nuevo).length){toast('No hay otra combinación real con tus respuestas. Cambia intereses o fechas.');return;}
 nuevo._pdId='pd-'+Date.now()+'-'+Math.random().toString(36).slice(2,6);
 state.itinerarios[state.featured]=nuevo;
 state.actividadActiva=null;state.vistaDia='todos';
 trasEdicionItinerarioPD({ajustarMapa:true,mensaje:'Plan regenerado 💛'});
}
/* Fin de regenerarPlanPD */
/* Inicio de cambiarActividadPD */
/* Cambia SOLO una actividad; las demás quedan como están. */
function cambiarActividadPD(indiceDia,indiceActividad){
 const itinerario=state.itinerario;
 const anterior=itinerario?.dias?.[indiceDia]?.actividades?.[indiceActividad];
 if(!anterior)return;
 const idAnterior=String(anterior.item?.id??anterior.item?.name);
 reemplazarActividadItinerario(datosParaItinerarioPD(datosActualesPD()),itinerario,indiceDia,indiceActividad,{
  preferencias:preferenciasDesdeGustosPD(),con:state.companion,presupuesto:presupuestoMotorPD()});
 const nueva=itinerario.dias[indiceDia].actividades[indiceActividad];
 if(!nueva||String(nueva.item?.id??nueva.item?.name)===idAnterior){
  toast('No hay otra propuesta real para cambiar esta actividad con tus respuestas.');
  return;
 }
 state.actividadActiva={dia:indiceDia,actividad:indiceActividad};
 trasEdicionItinerarioPD({enfocarActiva:true,mensaje:'Actividad cambiada 💛'});
}
/* Fin de cambiarActividadPD */
/* Inicio de moverActividadPD */
function moverActividadPD(indiceDia,desde,hasta){
 const dia=state.itinerario?.dias?.[indiceDia];
 if(!dia||desde===hasta)return;
 moverActividadItinerario(state.itinerario,indiceDia,desde,hasta);
 reasignarFranjasDiaPD(dia);
 state.actividadActiva={dia:indiceDia,actividad:hasta};
 trasEdicionItinerarioPD({enfocarActiva:true});
}
/* Fin de moverActividadPD */
/* Inicio de bindingsResultadosPD */
/* Delegación de eventos de resultados: pestañas, días, edición,
   favoritos, compartir y arrastre con pointer (celular y compu). */
function bindingsResultadosPD(){
 const caja=$('#results');
 if(!caja||caja.dataset.pdBind)return;
 caja.dataset.pdBind='1';
 caja.addEventListener('click',async evento=>{
  const boton=evento.target.closest('[data-pd-act],[data-pd-tab]');
  const tarjeta=evento.target.closest('.pd-actividad');
  if(!boton){
   if(tarjeta&&!evento.target.closest('a'))marcarActividadActivaPD(+tarjeta.dataset.dia,+tarjeta.dataset.actividad,{enfocarMapa:true});
   return;
  }
  if(boton.dataset.pdTab){
   state.pestana=boton.dataset.pdTab;
   actualizarResultadosUI();
   return;
  }
  const accion=boton.dataset.pdAct;
  const indiceDia=tarjeta?+tarjeta.dataset.dia:+(boton.dataset.dia??-1);
  const indiceActividad=tarjeta?+tarjeta.dataset.actividad:-1;
  const plan=state.plans[state.featured];
  if(accion==='vista-dia'){
   state.vistaDia=boton.dataset.vista==='todos'?'todos':+boton.dataset.vista;
   actualizarResultadosUI();
   pintarMapaItinerarioPD({ajustar:true}).catch(()=>{});
  }
  else if(accion==='subir')moverActividadPD(indiceDia,indiceActividad,indiceActividad-1);
  else if(accion==='bajar')moverActividadPD(indiceDia,indiceActividad,indiceActividad+1);
  else if(accion==='quitar'){
   quitarActividadItinerario(state.itinerario,indiceDia,indiceActividad);
   reasignarFranjasDiaPD(state.itinerario.dias[indiceDia]);
   state.actividadActiva=null;
   trasEdicionItinerarioPD({ajustarMapa:true,mensaje:'Actividad quitada del plan'});
  }
  else if(accion==='cambiar')cambiarActividadPD(indiceDia,indiceActividad);
  else if(accion==='favorito'){
   const dia=state.itinerario.dias[indiceDia];
   alternarFavoritoPD(dia.actividades[indiceActividad],dia.fecha);
   actualizarResultadosUI();
  }
  else if(accion==='regenerar-dia')regenerarDiaPD(indiceDia);
  else if(accion==='regenerar-plan')regenerarPlanPD();
  else if(accion==='guardar'){
   if(state.savedPlanId)abrirMiDia();
   else{await savePlan(plan);actualizarResultadosUI();}
  }
  else if(accion==='compartir')compartirPlan(plan);
  else if(accion==='ics')descargarIcs(plan);
  else if(accion==='feedback'){
   guardarFeedback(plan,boton.dataset.valor);
   $$('#feedbackBox [data-pd-act=feedback]').forEach(x=>x.classList.toggle('on',x===boton));
   const msg=$('#feedbackMsg');if(msg)msg.textContent='Gracias, quedó guardado en este dispositivo.';
  }
  else if(accion==='ver-alternativa'){
   state.featured=+boton.dataset.indice;
   state.actividadActiva=null;state.vistaDia='todos';state.pestana='plan';
   sincronizarPlanesPD();
   actualizarResultadosUI();
   pintarMapaItinerarioPD({ajustar:true}).catch(()=>{});
   $('#results').scrollIntoView({behavior:'smooth'});
  }
  else if(accion==='cambiar-respuestas')showStep(1);
  else if(accion==='ver-guadalajara'){
   document.querySelector('[data-value=Guadalajara]')?.click();
   $('#pdForm').requestSubmit();
  }
 });
 caja.addEventListener('keydown',evento=>{
  const tarjeta=evento.target.closest?.('.pd-actividad');
  if(tarjeta&&evento.target===tarjeta&&(evento.key==='Enter'||evento.key===' ')){
   evento.preventDefault();
   marcarActividadActivaPD(+tarjeta.dataset.dia,+tarjeta.dataset.actividad,{enfocarMapa:true});
  }
 });
 /* Arrastre con pointer desde el asa: funciona con dedo y mouse.
    Al soltar sobre otra tarjeta del mismo día se reordena. */
 let arrastre=null;
 caja.addEventListener('pointerdown',evento=>{
  const asa=evento.target.closest('[data-arrastrar]');
  if(!asa)return;
  const tarjeta=asa.closest('.pd-actividad');if(!tarjeta)return;
  evento.preventDefault();
  arrastre={dia:+tarjeta.dataset.dia,desde:+tarjeta.dataset.actividad,hasta:+tarjeta.dataset.actividad,tarjeta};
  tarjeta.classList.add('arrastrando');
  asa.setPointerCapture?.(evento.pointerId);
 });
 caja.addEventListener('pointermove',evento=>{
  if(!arrastre)return;
  const bajo=document.elementFromPoint(evento.clientX,evento.clientY)?.closest?.('.pd-actividad');
  $$('#results .pd-actividad.destino-arrastre').forEach(t=>t.classList.remove('destino-arrastre'));
  if(bajo&&+bajo.dataset.dia===arrastre.dia){
   arrastre.hasta=+bajo.dataset.actividad;
   if(bajo!==arrastre.tarjeta)bajo.classList.add('destino-arrastre');
  }
 });
 const soltarArrastre=()=>{
  if(!arrastre)return;
  const{dia,desde,hasta,tarjeta}=arrastre;arrastre=null;
  tarjeta.classList.remove('arrastrando');
  $$('#results .pd-actividad.destino-arrastre').forEach(t=>t.classList.remove('destino-arrastre'));
  if(desde!==hasta)moverActividadPD(dia,desde,hasta);
 };
 caja.addEventListener('pointerup',soltarArrastre);
 caja.addEventListener('pointercancel',soltarArrastre);
}
/* Fin de bindingsResultadosPD */
/* Inicio de renderResults */
function renderResults(opciones={}){
 const box=$('#results');box.hidden=false;document.body.classList.add('pd-con-resultados');
 bindingsResultadosPD();
 const companionLabel={solo:'Solo yo',pareja:'En pareja',familia:'En familia'}[state.companion]||'En compañía';
 if(!state.itinerarios.length||!state.plans.length){
  box.innerHTML=`<div class="empty"><h2>Todavía no tenemos planes reales para ${esc(state.destination||'ese destino')}</h2><p>2DTODAY tiene datos completos de Guadalajara y Jalisco. No inventamos lugares, horarios ni precios para otras ciudades.</p><button type="button" class="want" style="max-width:360px" data-pd-act="ver-guadalajara">Ver planes en Guadalajara</button></div>`;
  if(opciones.scroll!==false)box.scrollIntoView({behavior:'smooth'});
  return;
 }
 sincronizarPlanesPD();
 const rango=rangoFechas();
 const gustos=[...state.tastes].map(g=>(TASTES.find(t=>t[0]===g)||[])[1]||g);
 const estilos=[...state.preferenciasViaje].map(clave=>(PREFERENCIAS_VIAJE.find(p=>p.clave===clave)||{}).etiqueta||clave);
 box.innerHTML=`
 <div class="results-head"><h2>Tu itinerario en ${esc(state.destination)}</h2>
 <p>Plan por día con mapa en vivo: toca, reordena, cambia o quita actividades y revisa los gastos con precios publicados.</p>
 <div class="chips"><span class="chip">${companionLabel} · ${state.people} persona(s)</span>
 <span class="chip">${state.activities} actividades por día</span>
 <span class="chip">${state.budgetMode==='gratis'?'Gratis':presupuestoElegidoPD()===null?'Sin límite':'Hasta $'+presupuestoElegidoPD().toLocaleString('es-MX')+' p/p'}</span>
 <span class="chip">${esc(fechaBonitaPD(rango.inicio))}${rango.dias>1?' → '+esc(fechaBonitaPD(rango.fin))+' ('+rango.dias+' días)':''}</span>
 ${gustos.length?`<span class="chip">${esc(gustos.join(' · '))}</span>`:''}
 ${estilos.length?`<span class="chip">${esc(estilos.join(' · '))}</span>`:''}
 <button type="button" class="chip" data-pd-act="cambiar-respuestas">Cambiar respuestas</button></div></div>
 <div class="pd-tabs" role="tablist" aria-label="Plan y gastos">
  <button type="button" role="tab" data-pd-tab="plan"><span class="ms" aria-hidden="true">route</span> Plan</button>
  <button type="button" role="tab" data-pd-tab="gastos"><span class="ms" aria-hidden="true">payments</span> Gastos</button>
 </div>
 <div class="pd-layout">
  <div class="pd-col">
   <article class="featured pd-featured" id="pdPanelPlan" role="tabpanel"></article>
   <article class="featured pd-featured" id="pdPanelGastos" role="tabpanel" hidden></article>
  </div>
  <div class="map-wrap pd-map-wrap"><div id="pdMap"></div><span class="map-note" id="pdMapNote">Ruta del plan</span></div>
 </div>
 <div class="more-head"><h2>Otras combinaciones para tus fechas</h2></div>
 <div class="cards" id="pdAlternativas"></div>`;
 actualizarResultadosUI({conservarScroll:false});
 pintarMapaItinerarioPD({ajustar:true}).catch(()=>{
  const m=$('#pdMap');if(m)m.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora; tu itinerario sigue disponible en la lista.</p>';
 });
 if(opciones.scroll!==false)box.scrollIntoView({behavior:'smooth'});
}
/* Fin de renderResults */
$('#pdForm').addEventListener('submit',async e=>{
 e.preventDefault();
 for(let n=1;n<=TOTAL_PASOS_PD;n++)if(faltaEnPaso(n)){showStep(n);return;}
 const rango=validarRango();if(!rango){showStep(1);return;}
 const[eventosDatos,lugaresDatos,carrerasDatos,bazaresDatos,escapadasDatos,toursDatos,rutasDatos]=await Promise.all(
  ['eventos.json','lugares.json','carreras.json','bazares.json','escapadas.json','tour.json','rutas-de-comida.json'].map(loadJson));
 state.datosCrudos={eventos:eventosDatos,lugares:lugaresDatos,carreras:carrerasDatos,bazares:bazaresDatos,
  escapadas:escapadasDatos,tours:toursDatos,rutasComida:rutasDatos};
 state.lastPool=poolLimpioPD(state.datosCrudos);
 state.itinerarios=state.destination==='Guadalajara'?generarVariantesPD():[];
 state.featured=0;state.filter='todos';state.pestana='plan';state.vistaDia='todos';
 state.actividadActiva=null;state.itinerarioEditado=false;
 sincronizarPlanesPD();
 renderResults();
});

/* ---------- Compartir, calendario .ics, feedback ---------- */
/* Inicio de rutaExterna */
function rutaExterna(plan){
 const pts=(plan.stops||[]).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng));
 if(!pts.length)return 'https://www.google.com/maps';
 const dest=`${pts.at(-1).lat},${pts.at(-1).lng}`;
 const way=pts.slice(0,-1).map(x=>`${x.lat},${x.lng}`).join('|');
 return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${way?'&waypoints='+encodeURIComponent(way):''}`;
}
/* Fin de rutaExterna */
/* Inicio de textoPlan */
/* Texto para compartir: itinerario por día y franja, con hora
   publicada o sugerida y precio publicado o sin publicar. */
function textoPlan(plan){
 const lineas=[];
 let fechaActual='';
 for(const x of plan.stops||[]){
  if(x.planDate&&x.planDate!==fechaActual){fechaActual=x.planDate;lineas.push('',fechaBonitaPD(fechaActual));}
  const hora=x.horaPublicada?x.horaPublicada+' (hora publicada)':x.horaSugerida?x.horaSugerida+' (hora sugerida)':(x.start!=null?fmtTime(x.start):'');
  lineas.push(`${x.franja?x.franja+' · ':''}${hora} ${x.name}${x.is_sponsored?' (Patrocinado)':''}${x.venue_name?' — '+x.venue_name:''} · ${etiquetaPrecioItinerario(x.priceValue??null)}`);
 }
 const gastos=plan.gastos||(plan.itinerario?resumenGastosItinerario(plan.itinerario):null);
 if(gastos)lineas.push('',`Total publicado: $${gastos.totalPublicado.toLocaleString('es-MX')} MXN por persona. ${gastos.nota}`);
 return `Mi Perfect Day en 2DTODAY 💛\n${lineas.join('\n').trim()}\nArma el tuyo: ${new URL('../perfectday/',location.href).href}`;
}
/* Fin de textoPlan */
/* Inicio de compartirPlan */
async function compartirPlan(plan){
 const texto=textoPlan(plan),url=new URL('../perfectday/',location.href).href;
 if(navigator.share){try{await navigator.share({title:'Mi Perfect Day · 2DTODAY',text:texto,url});return;}catch{}}
 try{await navigator.clipboard.writeText(texto);toast('📋 Plan copiado, pégalo donde quieras');}
 catch{prompt('Copia tu plan:',texto);}
}
/* Fin de compartirPlan */
/* Inicio de descargarIcs */
function descargarIcs(plan){
 const escIcs=t=>String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
 const stamp=d=>d.replace(/[-:]/g,'');
 const eventos=(plan.stops||[]).map((x,i)=>{
  const fecha=(x.planDate||rangoFechas().inicio).replace(/-/g,'');
  const ini=fmtTime(x.start??720).replace(':','')+'00',fin=fmtTime(x.end??((x.start??720)+(x.duration||75))).replace(':','')+'00';
  return ['BEGIN:VEVENT',`UID:${plan.id||'perfectday'}-${i}@2dtoday.com.mx`,`DTSTAMP:${stamp(new Date().toISOString().slice(0,19))}Z`,
   `DTSTART;TZID=America/Mexico_City:${fecha}T${ini}`,`DTEND;TZID=America/Mexico_City:${fecha}T${fin}`,
   `SUMMARY:${escIcs(x.name)}`,`LOCATION:${escIcs([x.venue_name,x.venue_city].filter(Boolean).join(', '))}`,
   `DESCRIPTION:${escIcs((x.is_sponsored?'Patrocinado · ':'')+(x.priceValue==null?'Precio sin publicar':'$'+x.priceValue+' p/p')+(x.url?' · '+x.url:''))}`,'END:VEVENT'].join('\r\n');
 });
 const ics=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//2DTODAY//Perfect Day//ES',...eventos,'END:VCALENDAR'].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download='mi-perfect-day-2dtoday.ics';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('📅 Calendario descargado (.ics)');
}
/* Fin de descargarIcs */
/* Inicio de guardarFeedback */
function guardarFeedback(plan,valor){
 const clave='2dtoday_perfectday_feedback_v1';let fb={};try{fb=JSON.parse(localStorage.getItem(clave)||'{}')}catch{}
 fb[plan.id||planTitle(plan)]={valor,fecha:new Date().toISOString()};localStorage.setItem(clave,JSON.stringify(fb));
 if(state.savedPlanId){const ps=leerMiDia();const g=ps.find(x=>x.id===state.savedPlanId);if(g){g.feedback=valor;guardarMiDia(ps);}}
}
/* Fin de guardarFeedback */

/* ---------- Mi día ---------- */
/* Inicio de pintarBarraMiDia */
function pintarBarraMiDia(){
 const planes=leerMiDia(),bar=$('#miDiaBar');if(!bar)return;
 bar.hidden=!planes.length;
 if(planes.length)bar.innerHTML=`<span><span class="ms" aria-hidden="true">favorite</span> Mi día · ${planes.length} plan(es)</span><button type="button" id="barVerMiDia">Ver mi día</button>`;
 const b=$('#barVerMiDia');if(b)b.onclick=abrirMiDia;
}
/* Fin de pintarBarraMiDia */
/* Inicio de abrirMiDia */
function abrirMiDia(){pintarMiDia();const el=$('#mi-dia');el.hidden=false;el.scrollIntoView({behavior:'smooth'});}
/* Fin de abrirMiDia */
const etiquetaRespuestas=a=>!a?'Sin cuestionario (agregado desde Gastronomía o el asistente).':
 `Con quién: ${{solo:'Solo yo',pareja:'En pareja',familia:'En familia'}[a.companion]||'En compañía'} · ${a.people||'—'} persona(s) · ${a.destination||''} · ${a.date||''}${a.endDate&&a.endDate!==a.date?' → '+a.endDate:''} (${a.days||1} día(s)) · ${a.activities||'—'} actividades/día · Presupuesto: ${a.budgetMode==='gratis'?'Gratis':a.budget==='sin-limite'?'Sin límite':a.budget==null?'Sin definir':'Hasta $'+a.budget} p/p · Caminar: ${a.walk||'—'}${a.origen?' · Origen: '+({'mi-ubicacion':'Mi ubicación','centro':'Centro','sin-origen':'Sin origen fijo'}[a.origen]||a.origen):''} · Gustos: ${(a.tastes||[]).join(', ')||'—'}`;
/* Inicio de pintarMiDia */
function pintarMiDia(){
 const box=$('#mi-dia'),planes=leerMiDia();
 box.innerHTML=`<h2><span class="ms" aria-hidden="true">favorite</span> Mi día</h2>
 <p class="sub">Tus planes guardados. Puedes ver cómo los planeaste, cambiar fecha y hora de inicio, reordenar, quitar o cambiar actividades.</p>
 ${planes.length?planes.map((pl,pi)=>`
 <article class="mi-dia-card" data-plan="${pi}">
  <h3>${esc(pl.title||'Mi Perfect Day')}</h3>
  <p class="meta">${(pl.stops||[]).length} actividad(es) · guardado el ${esc((pl.createdAt||'').slice(0,10))}
   ${pl.feedback?` · ¿Te sirvió? ${pl.feedback==='si'?'Sí':'No'}`:''}</p>
  <div class="answers"><b>Así lo planeé:</b> ${esc(etiquetaRespuestas(pl.answers))}</div>
  <div class="date-range">
   <label>Fecha de inicio<input type="date" data-edit="fecha" value="${esc(pl.stops?.[0]?.planDate||pl.answers?.date||hoyISO())}"></label>
   <label>Hora de inicio<input type="time" data-edit="hora" value="${fmtTime(pl.stops?.[0]?.start??660)}"></label>
  </div>
  <div>${(pl.stops||[]).map((x,i)=>`
   <div class="edit-stop" data-stop="${i}">
    <input type="time" data-edit="hora-parada" value="${fmtTime(x.start??660)}" aria-label="Hora de ${esc(x.name)}">
    <div><b>${i+1}. ${esc(x.name)}</b> ${x.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}
     <small style="display:block;color:#71717A">${esc(x.planDate||'')} · ${esc(x.franja||'')} · ${esc(x.horaPublicada?x.horaPublicada+' hora publicada':x.horaSugerida?x.horaSugerida+' hora sugerida':'')} · ${esc(x.categoryLabel||x.category||'')} · ${esc(etiquetaPrecioItinerario(x.priceValue??null))}${x.venue_name?' · '+esc(x.venue_name):''}</small></div>
    <div class="tools">
     <button type="button" data-act="subir" ${i===0?'disabled':''} aria-label="Subir">↑</button>
     <button type="button" data-act="bajar" ${i===pl.stops.length-1?'disabled':''} aria-label="Bajar">↓</button>
     <button type="button" data-act="cambiar">Cambiar</button>
     <button type="button" data-act="quitar">Quitar</button>
    </div></div>`).join('')||'<p class="note">Este plan no tiene actividades.</p>'}</div>
  <div class="plan-actions">
   <button type="button" class="btn-sec" data-act="ver">Ver como Perfect Day</button>
   <button type="button" class="btn-sec" data-act="compartir">Compartir</button>
   <button type="button" class="btn-sec" data-act="ics">Calendario (.ics)</button>
   <a class="btn-sec" target="_blank" rel="noopener" href="${rutaExterna(pl)}">Cómo llegar</a>
   <button type="button" class="btn-sec" data-act="borrar">Borrar plan</button>
  </div>
 </article>`).join(''):'<div class="empty"><h3>Aún no tienes planes en Mi día</h3><p>Arma tu Perfect Day arriba y toca «Quiero este Perfect Day», o agrega un lugar desde Gastronomía.</p></div>'}`;
 box.querySelectorAll('.mi-dia-card').forEach(card=>{
  const pi=+card.dataset.plan;
  const mutar=fn=>{const ps=leerMiDia();if(!ps[pi])return;fn(ps[pi]);ps[pi].updatedAt=new Date().toISOString();guardarMiDia(ps);pintarMiDia();};
  card.querySelector('[data-edit=fecha]').addEventListener('change',e=>mutar(pl=>{const antes=pl.stops?.[0]?.planDate;pl.stops.forEach(x=>{if(x.planDate===antes||!antes)x.planDate=e.target.value;});if(pl.answers)pl.answers.date=e.target.value;}));
  card.querySelector('[data-edit=hora]').addEventListener('change',e=>{const [h,m]=e.target.value.split(':').map(Number);mutar(pl=>{let t=h*60+m;pl.stops.forEach(x=>{x.start=t;x.end=t+(x.duration||75);t=x.end+15;});});});
  card.querySelectorAll('.edit-stop').forEach(row=>{
   const si=+row.dataset.stop;
   row.querySelector('[data-edit=hora-parada]').addEventListener('change',e=>{const [h,m]=e.target.value.split(':').map(Number);mutar(pl=>{pl.stops[si].start=h*60+m;pl.stops[si].end=pl.stops[si].start+(pl.stops[si].duration||75);});});
   row.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>mutar(pl=>{
    if(b.dataset.act==='subir'&&si>0)[pl.stops[si-1],pl.stops[si]]=[pl.stops[si],pl.stops[si-1]];
    if(b.dataset.act==='bajar'&&si<pl.stops.length-1)[pl.stops[si+1],pl.stops[si]]=[pl.stops[si],pl.stops[si+1]];
    if(b.dataset.act==='quitar')pl.stops.splice(si,1);
    if(b.dataset.act==='cambiar'){
     const alt=state.lastPool.find(x=>!esDemoPD(x)&&!pl.stops.some(y=>String(y.id)===String(x.id)));
     if(alt)pl.stops[si]={...pl.stops[si],id:alt.id,name:alt.name,venue_name:alt.venue_name||'',venue_city:alt.venue_city||'',lat:alt.lat,lng:alt.lng,latitude:alt.lat,longitude:alt.lng,category:alt.category||'',categoryLabel:alt.categoryLabel||'',image:alt.image||'',image_url:alt.image||'',url:alt.url||'',is_sponsored:!!alt.is_sponsored,priceValue:alt.priceValue??null};
     else toast('Arma un plan nuevo para tener otras propuestas con qué cambiar.');
    }
    pl.title=pl.stops.map(x=>x.name).join(' + ')||pl.title;
   }));
  });
  card.querySelectorAll(':scope > .plan-actions [data-act], :scope > div > [data-act=terminado]').forEach(b=>b.onclick=()=>{
   const pl=leerMiDia()[pi];if(!pl)return;
   if(b.dataset.act==='compartir')compartirPlan(pl);
   if(b.dataset.act==='ics')descargarIcs(pl);
   if(b.dataset.act==='borrar'){const ps=leerMiDia();ps.splice(pi,1);guardarMiDia(ps);pintarMiDia();toast('Plan borrado de Mi día');}
   if(b.dataset.act==='terminado')abrirModalAsistencia(pl);
   if(b.dataset.act==='ver'){
    /* v30: el plan guardado vuelve como itinerario editable por
       días; editarlo actualiza ese mismo plan en Mi día. */
    const diasMap=new Map();
    for(const x of pl.stops||[]){
     const fecha=x.planDate||pl.answers?.date||hoyISO();
     if(!diasMap.has(fecha))diasMap.set(fecha,{fecha,actividades:[]});
     diasMap.get(fecha).actividades.push({
      item:{...x,name:x.name,image_url:x.image_url||x.image||''},
      coords:coordenadasValidasPerfectDay(x.lat??x.latitude,x.lng??x.longitude),
      distanciaKm:null,precio:x.priceValue??precioPublicadoItem(x),
      horaPublicada:x.horaPublicada||'',horaSugerida:x.horaSugerida||(x.horaPublicada?'':fmtTime(x.start??660)),
      franja:x.franja||slotLabel(slotOf(x.start??660)),motivo:x.motivo||''});
    }
    const itinerario={_pdId:pl.id,destino:destinoItinerarioPD(),
     inicio:[...diasMap.keys()][0]||hoyISO(),fin:[...diasMap.keys()].at(-1)||hoyISO(),
     dias:[...diasMap.values()],preferencias:pl.answers?.preferenciasViaje||[],
     con:pl.answers?.companion||null,presupuesto:null};
    itinerario.gastos=resumenGastosItinerario(itinerario);
    state.itinerarios=[itinerario];state.featured=0;state.filter='todos';
    state.pestana='plan';state.vistaDia='todos';state.actividadActiva=null;
    state.itinerarioEditado=true;
    state.guardadosPorPlanId.set(pl.id,pl.id);
    sincronizarPlanesPD();renderResults();
   }
  });
 });
 pintarBarraMiDia();
}
/* Fin de pintarMiDia */

/* ---------- Asistente conectado con Perfect Day (v26) ----------
   El mismo bot sin IA del mapa vive aquí: sus preguntas (cuándo, con
   quién, presupuesto, intereses) ajustan este cuestionario en sitio
   y sus resultados se pueden aplicar con "Armar mi Perfect Day con
   esto" sin salir de la página. Una sola experiencia. */
const NOMBRE_KEY='2dtoday_nombre_v1';
/* Inicio de miNombreGuardado */
function miNombreGuardado(){try{const v=JSON.parse(localStorage.getItem(NOMBRE_KEY)||'""');return typeof v==='string'?v.trim().slice(0,40):''}catch{return''}}
/* Fin de miNombreGuardado */
/* Inicio de aplicarConsultaAsistente */
/* Lo que respondiste en el asistente entra al cuestionario: fecha,
   con quién, presupuesto, intereses, amenidades e ids mostrados. */
function aplicarConsultaAsistente(consulta,resultados){
 const params=new URLSearchParams();
 params.set('desde','asistente');
 if(consulta?.rango?.[0])params.set('fecha',consulta.rango[0]);
 else if(consulta?.fecha)params.set('fecha',consulta.fecha);
 if(consulta?.rango?.[1]&&consulta.rango[1]!==consulta.rango[0])params.set('hasta',consulta.rango[1]);
 if(consulta?.zona){params.set('zona',consulta.zona.etiqueta);params.set('lat',String(consulta.zona.lat));params.set('lng',String(consulta.zona.lng));}
 if(consulta?.categoria)params.set('interes',consulta.categoria);
 const estiloConsulta=consulta?.preferencias||consulta?.estilo||consulta?.preferenciasViaje;
 if(Array.isArray(estiloConsulta)&&estiloConsulta.length)params.set('estilo',estiloConsulta.join(','));
 if(consulta?.con)params.set('con',consulta.con);
 else if(consulta?.familia)params.set('con','familia');
 if(consulta?.presupuesto)params.set('presupuesto',consulta.presupuesto);
 else if(consulta?.gratis)params.set('presupuesto','gratis');
 if(consulta?.ciudad)params.set('ciudad',consulta.ciudad);
 if(consulta?.cerca)params.set('cerca','1');
 if(consulta?.amenidades?.length)params.set('amenidades',consulta.amenidades.join(','));
 const ids=(resultados||[]).map(r=>r.item?.id).filter(Boolean).slice(0,8);
 if(ids.length)params.set('ids',ids.join(','));
 aplicarPrefillAsistente(params);
 if(!state.destination){
  state.destination='Guadalajara';
  $$('#destinationOptions button').forEach(b=>{const on=b.dataset.value==='Guadalajara';b.classList.toggle('selected',on);b.setAttribute('aria-pressed',on);});
 }
 actualizarBarraContinuar();
 let paso=1;
 while(paso<TOTAL_PASOS_PD&&!faltaEnPaso(paso))paso++;
 showStep(paso);
 toast('💛 Ajusté tu Perfect Day con lo que pediste a GoyGo. Revisa y toca Continuar.');
}
/* Fin de aplicarConsultaAsistente */
/* Inicio de initAsistentePerfectDay */
let datosAsistentePD=null;
async function cargarDatosAsistentePD(){
 const [eventos,lugares,bazares,carreras,rutasComida,escapadas,tours,publicidad]=await Promise.all(
  ['eventos.json','lugares.json','bazares.json','carreras.json','rutas-de-comida.json','escapadas.json','tour.json','publicidad.json'].map(loadJson));
 datosAsistentePD={eventos,lugares,bazares,carreras,rutasComida,escapadas,tours,publicidad};
}
function initAsistentePerfectDay(){
 iniciarAsistente({
  obtenerDatos:()=>datosAsistentePD||{},
  obtenerUbicacion:()=>state.userCoords?{lat:state.userCoords[1],lng:state.userCoords[0]}:null,
  abrirItem:(item)=>{location.href='../?openEvent='+encodeURIComponent(String(item.id??''));},
  buscarCercaDeMi:()=>{showStep(7);$('#useLocation')?.click();},
  cerrarOtrosPaneles:()=>{},
  aplicarAPerfectDay:aplicarConsultaAsistente,
  basePerfectDay:'./',
 });
 cargarDatosAsistentePD().catch(()=>{});
 const hero=$('#heroAsistente');
 if(hero)hero.onclick=()=>abrirAsistente();
}
/* Fin de initAsistentePerfectDay */
/* Inicio de initPerfectDayExtra */
(function initPerfectDayExtra(){
 pintarBarraMiDia();pintarMiDia();
 initAsistentePerfectDay();
 $('#heroMiDia').onclick=abrirMiDia;
 /* Enlaces viejos de una función retirada: mensaje amable, sin romper. */
 if(location.hash.startsWith('#g=')){
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  toast('Ese enlace era de una función que ya no está. Arma tu Perfect Day aquí o pregúntale a GoyGo. 💛');
 }
 if(location.hash==='#mi-dia')abrirMiDia();
})();
/* Fin de initPerfectDayExtra */

/* ===== Perfect Day: espacio publicitario propio y auto-actualización
   JSON. v21: sin calificación de eventos ni modal de asistencia. ===== */

/* Inicio de debounce */
function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};}
/* Fin de debounce */
/* Inicio de urlSeguraPD */
function urlSeguraPD(u){const t=String(u??'').trim();return /^https?:\/\/[^\s"'<>]+$/i.test(t)?t:'';}
/* Fin de urlSeguraPD */
/* Inicio de leerListaLocalPD */
function leerListaLocalPD(clave){try{const v=JSON.parse(localStorage.getItem(clave)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}
/* Fin de leerListaLocalPD */
/* Inicio de guardarListaLocalPD */
function guardarListaLocalPD(clave,lista){try{localStorage.setItem(clave,JSON.stringify(lista.slice(0,200)));}catch{}}
/* Fin de guardarListaLocalPD */
const WORKER_BASE=CLOUDFLARE_PUSH_URL;
const ACTIVIDAD_KEY='2dtoday_actividad_v1';
/* Inicio de workerFetchPD */
async function workerFetchPD(ruta,opciones={}){
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),4500);
  try{
    const r=await fetch(WORKER_BASE+ruta,{...opciones,signal:ctrl.signal,
      headers:{'Content-Type':'application/json',...(opciones.headers||{})}});
    if(!r.ok)throw new Error('Worker '+r.status);
    return await r.json().catch(()=>({}));
  }finally{clearTimeout(timer);}
}
/* Fin de workerFetchPD */
/* Inicio de registrarActividadPD */
async function registrarActividadPD(accion,item){
  const entrada={nombre:miNombreGuardado()||'Alguien',accion,itemId:String(item.id||''),
    itemNombre:item.name||'',tipo:item.categoryLabel||item.category||'evento',
    fecha:new Date().toISOString()};
  guardarListaLocalPD(ACTIVIDAD_KEY,[entrada,...leerListaLocalPD(ACTIVIDAD_KEY)]);
  try{await workerFetchPD('/actividad',{method:'POST',body:JSON.stringify(entrada)});}catch{}
}
/* Fin de registrarActividadPD */


/* Inicio de pintarSlotPublicitarioPD */
async function pintarSlotPublicitarioPD(){
  const box=$('#slotPublicitario');if(!box)return;
  const id=box.dataset.slot||'perfectday';let slot=null;
  try{
    const datos=await loadJson('espacios-publicitarios.json');
    slot=((datos&&Array.isArray(datos.slots))?datos.slots:[]).find(x=>x&&x.id===id&&x.activo!==false);
  }catch{}
  if(slot&&slot.vendido&&(slot.imagen||slot.titulo)){
    const img=urlSeguraPD(slot.imagen),url=urlSeguraPD(slot.url);
    const contenido=`${img?`<img src="${esc(img)}" alt="${esc(slot.titulo||slot.anunciante||'Publicidad')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
      ${slot.titulo?`<p class="slot-titulo">${esc(slot.titulo)}</p>`:''}
      ${slot.texto?`<p class="slot-texto">${esc(slot.texto)}</p>`:''}`;
    box.innerHTML=url?`<a href="${esc(url)}" target="_blank" rel="noopener sponsored">${contenido}</a>`:contenido;
  }else{
    box.innerHTML='<p class="slot-titulo">Espacio publicitario disponible</p>';
  }
}
/* Fin de pintarSlotPublicitarioPD */
/* Inicio de autoActualizarPerfectDay */
/* Re-fetch no-store cada 60 s y al volver a la pestaña de los JSON que usa
   esta página; si cambiaron y hay planes en pantalla, se repintan sin recargar. */
const JSON_PERFECTDAY=['eventos.json','lugares.json','carreras.json','bazares.json','escapadas.json','tour.json','rutas-de-comida.json'];
let huellaPerfectDay='';
async function revisarCambiosPD(){
  pintarSlotPublicitarioPD();
  const datos=await Promise.all(JSON_PERFECTDAY.map(loadJson));
  const huella=JSON.stringify(datos.map(d=>Array.isArray(d)?d.length:0))+
    JSON.stringify(datos.flatMap(d=>Array.isArray(d)?d.slice(0,3).map(x=>x&&x.id):[]));
  if(!huellaPerfectDay){huellaPerfectDay=huella;return;}
  if(huella===huellaPerfectDay)return;
  huellaPerfectDay=huella;
  /* v30: datos frescos para cambiar/regenerar, pero un itinerario
     ya editado por la persona nunca se pisa solo. */
  const[ev,lu,ca,ba,es,to,ru]=datos;
  state.datosCrudos={eventos:ev,lugares:lu,carreras:ca,bazares:ba,escapadas:es,tours:to,rutasComida:ru};
  state.lastPool=poolLimpioPD(state.datosCrudos);
  const resultadosVisibles=!$('#results').hidden&&state.plans.length;
  if(resultadosVisibles&&!state.itinerarioEditado)$('#pdForm').requestSubmit();
}
function autoActualizarPerfectDay(){
  revisarCambiosPD();
  setInterval(()=>{if(!document.hidden)revisarCambiosPD();},60000);
  document.addEventListener('visibilitychange',debounce(()=>{if(!document.hidden)revisarCambiosPD();},300));
}
/* Fin de autoActualizarPerfectDay */
/* Inicio de initPerfectDayV19 */
(function initPerfectDayV19(){
  pintarSlotPublicitarioPD();
  autoActualizarPerfectDay();
})();
/* Fin de initPerfectDayV19 */
