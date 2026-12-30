/* Perfect Day 2DTODAY: planes con datos reales, sin inventar lugares/precios. */
import { textoAmenidades, tieneAmenidad } from "./amenidades.js"; // v25: qué tiene el lugar
import { iniciarAsistente, abrirAsistente } from "./asistente.js"; // v26: asistente conectado
import { CLOUDFLARE_PUSH_URL } from "./push-client.js"; // v26: base del Worker para actividad
import { esTourActivo, esTourGratis, precioTourValor, tourCaeEnFechas } from "./tours.js"; // v27: tour.json
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
import { detectFestiveTheme, applyFestiveTheme, getCurrentFestiveTheme } from "./festivos.js"; // v28
import { iniciarActualizacionApp } from "./actualizacion.js"; // v28
applyFestiveTheme(detectFestiveTheme());
iniciarActualizacionApp(new URL("../sw.js", import.meta.url).href);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const state={step:1,companion:null,people:4,destination:null,duration:null,days:1,activities:4,budgetMode:null,budget:null,walk:null,tastes:new Set(),origen:null,plans:[],featured:0,filter:'todos',userCoords:null,lastPool:[],savedPlanId:null,amenidades:new Set(),idsAsistente:new Set()}; // v26: amenidades/ids que trae el asistente
const TASTES=[['musica','Música'],['gastronomia','Gastronomía'],['arte','Arte y cultura'],['teatro','Teatro'],['noche','Vida nocturna'],['deportes','Deportes'],['festivales','Festivales'],['aire','Aire libre'],['historia','Historia'],['cine','Cine'],['familiar','Familiar'],['gratis','Gratis']];
const tasteBox=$('#tasteOptions');
tasteBox.innerHTML=TASTES.map(([k,l])=>`<button type="button" data-taste="${k}" aria-pressed="${state.tastes.has(k)}" class="${state.tastes.has(k)?'selected':''}">${l}</button>`).join('');
tasteBox.addEventListener('click',e=>{const b=e.target.closest('[data-taste]');if(!b)return;conservarScroll(()=>{const k=b.dataset.taste;state.tastes.has(k)?state.tastes.delete(k):state.tastes.add(k);b.classList.toggle('selected',state.tastes.has(k));b.setAttribute('aria-pressed',state.tastes.has(k));actualizarBarraContinuar();});});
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
$$('[data-counter]').forEach(b=>b.onclick=()=>conservarScroll(()=>{const k=b.dataset.counter;const limits={people:[1,30],days:[2,14],activities:[1,8]};state[k]=Math.min(limits[k][1],Math.max(limits[k][0],state[k]+ +b.dataset.delta));$('#'+k+'Out').textContent=state[k];}));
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
 state.step=Math.min(TOTAL_PASOS_PD,Math.max(1,n));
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
  if(zona)$('#locationMsg').textContent='📍 Tu plan arranca desde '+zona+'.';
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
 if(Number.isFinite(+item.price)&&String(item.price).trim()!=='')return +item.price;
 const m=String(item.summary||'').match(/\$\s?([\d,]+(?:\.\d+)?)\s*(?:MXN|pesos)?/i);return m?+m[1].replace(/,/g,''):null;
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
const tasteRules={musica:['concierto','música','musica','festival'],gastronomia:['comida','restaurante','taquer','birrier','cantina','gastronom','cata','tortas'],arte:['museum','art_gallery','arts_centre','museo','arte','galer'],teatro:['theatre','teatro','ballet','ópera','opera'],noche:['noche','cantina','bar','concierto','stand'],deportes:['stadium','unidad_deportiva','carrera','deporte','estadio','unidad deportiva','canchas','pista para correr'],festivales:['festival','bazar'],aire:['park','parque','zoo','aquarium','aire','tour'],historia:['museum','monument','historia','patrimonio'],cine:['movie_theater','cine'],familiar:['kids','familia','niño','acuario','zoo','parque'],gratis:['gratis','entrada libre','tour']};
/* Inicio de score */
function score(item){
 const text=`${item.category} ${item.categoryLabel||''} ${item.name} ${item.summary||''} ${textoAmenidades(item)}`.toLowerCase();let s=0;
 for(const t of state.tastes)if((tasteRules[t]||[]).some(k=>text.includes(k)))s+=3;
 if(state.companion==='familia'&&(item.audience?.kids||/familia|niño|acuario|zoo/.test(text)))s+=2;
 if(state.companion==='pareja'&&/theatre|teatro|museum|museo|arte|cata/.test(text))s+=2;
 if(state.companion==='solo'&&/museum|museo|library|biblioteca|arte/.test(text))s+=2;
 if(item.is_sponsored)s+=0.35; // sugerencia ligera, siempre etiquetada Patrocinado
 if((item._esTour||item.category==='tour')&&esTourGratis(item)&&state.tastes.has('gratis'))s+=3; // v27 tour gratis
 if(item.source==='evento')s+=1;
 if(state.idsAsistente.has(String(item.id)))s+=5; // v26: lo que el asistente te mostró va primero
 for(const clave of state.amenidades)if(tieneAmenidad(item,clave))s+=3; // v26: amenidad pedida verificada
 return s;
}
/* Fin de score */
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
/* Inicio de buildPlans */
function buildPlans(pool){
 const sorted=[...pool].sort((a,b)=>score(b)-score(a));const plans=[];const seen=new Set();
 const starts=[11*60,9.5*60,13*60,17*60,19*60,10.5*60,12*60,15*60,18*60];
 for(let v=0;v<starts.length&&plans.length<9;v++){
  const candidates=[...sorted.slice(v%Math.max(1,Math.min(8,sorted.length))),...sorted.slice(0,v%Math.max(1,Math.min(8,sorted.length)))];
  const stops=[];let current=state.userCoords?{lat:state.userCoords[1],lng:state.userCoords[0]}:null;
  while(stops.length<state.activities&&candidates.length){
   let bestI=0,best=-1e9;
   candidates.forEach((c,i)=>{const dist=current?hav(current,c):0;const penalty=state.walk==='mucho'?dist*.8:state.walk==='normal'?dist*.35:dist*.08;const val=score(c)-penalty+(stops.some(x=>x.category===c.category)?-1.2:0);if(val>best){best=val;bestI=i}});
   const [picked]=candidates.splice(bestI,1);if(stops.some(x=>x.id===picked.id&&x.source===picked.source))continue;
   stops.push(picked);current=picked;
  }
  if(stops.length<Math.min(2,state.activities))continue;
  const key=stops.map(x=>x.source+':'+x.id).join('|');if(seen.has(key))continue;seen.add(key);
  let t=starts[v];const{inicio:fechaInicio,dias:totalDias}=rangoFechas();const timeline=stops.map((stop,i)=>{const dur=durationOf(stop);const travel=i?hav(stops[i-1],stop):0;const travelMin=i?Math.max(5,Math.round(travel/(state.walk==='poco'?28:5)*60)):0;if(i)t+=travelMin;const fechaParada=(stop.start_date&&stop.start_date>=fechaInicio&&stop.start_date<=sumarDias(fechaInicio,totalDias-1))?stop.start_date:sumarDias(fechaInicio,totalDias>1?i%totalDias:0);const row={...stop,start:t,end:t+dur,duration:dur,travelKm:travel,travelMin,planDate:fechaParada};t+=dur;return row;});
  const known=timeline.filter(x=>x.priceValue!==null);const total=known.reduce((a,x)=>a+x.priceValue,0);
  plans.push({id:'pd-'+Date.now()+'-'+v,stops:timeline,start:timeline[0].start,end:timeline.at(-1).end,slot:slotOf(timeline[0].start),priceKnown:known.length,priceTotal:total,priceLabel:known.length===timeline.length?(total===0?'Gratis':`$${total.toLocaleString('es-MX')} p/p`):known.length?`Desde $${total.toLocaleString('es-MX')} p/p + paradas sin precio`:'Precio sin publicar'});
 }
 return plans;
}
/* Fin de buildPlans */
let map=null,markers=[];
/* Inicio de drawMap */
async function drawMap(plan){
 const el=$('#pdMap');if(!el||!window.maplibregl)return;
 const coords=plan.stops.map(s=>[Number(s.lng),Number(s.lat)]).filter(c=>Number.isFinite(c[0])&&Number.isFinite(c[1])&&c[0]>=-119&&c[0]<=-86&&c[1]>=14&&c[1]<=33);if(coords.length<1)return;
 if(!map){const base=await fetchLibertyStyle();map=new maplibregl.Map({container:'pdMap',style:to2dtodayStyle(base, getCurrentFestiveTheme()),center:coords[0],zoom:13,attributionControl:true});map.addControl(new maplibregl.NavigationControl(),'top-left');await new Promise(r=>map.once('load',r));}
 markers.forEach(m=>m.remove());markers=[];
if(coords.length>=2){const data={type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:{}};if(map.getSource('pd-route'))map.getSource('pd-route').setData(data);else map.addSource('pd-route',{type:'geojson',data});if(!map.getLayer('pd-route-line'))map.addLayer({id:'pd-route-line',type:'line',source:'pd-route',paint:{'line-color':'#E91E63','line-width':4,'line-dasharray':[2,1.6]}});}
 plan.stops.forEach((s,i)=>{if(!Number.isFinite(Number(s.lng))||!Number.isFinite(Number(s.lat)))return;const d=document.createElement('div');d.className='pd-pin'+(s.is_sponsored?' sponsored-pin':'');d.textContent=i+1;d.title=s.name;markers.push(new maplibregl.Marker({element:d}).setLngLat([Number(s.lng),Number(s.lat)]).addTo(map));});
 const b=coords.reduce((bb,c)=>bb.extend(c),new maplibregl.LngLatBounds(coords[0],coords[0]));map.fitBounds(b,{padding:55,maxZoom:15});
 setTimeout(()=>map.resize(),80);
}
/* Fin de drawMap */
/* Inicio de planTitle */
function planTitle(plan){return plan.stops.map(s=>s.name).join(' + ')}
/* Fin de planTitle */
const MI_DIA_KEY='2dtoday_mi_dia_v1';
/* Inicio de leerMiDia */
function leerMiDia(){try{return JSON.parse(localStorage.getItem(MI_DIA_KEY)||'[]')}catch{return[]}}
/* Fin de leerMiDia */
/* Inicio de guardarMiDia */
function guardarMiDia(planes){localStorage.setItem(MI_DIA_KEY,JSON.stringify(planes.slice(0,30)));pintarBarraMiDia();}
/* Fin de guardarMiDia */
/* Inicio de respuestasActuales */
function respuestasActuales(){const r=rangoFechas();return{companion:state.companion,people:state.people,destination:state.destination,duration:state.duration,days:r.dias,activities:state.activities,budgetMode:state.budgetMode,budget:state.budget===Infinity?'sin-limite':state.budget,walk:state.walk,origen:state.origen,tastes:[...state.tastes],date:r.inicio,endDate:r.fin};}
/* Fin de respuestasActuales */
/* Inicio de toast */
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3600);}
/* Fin de toast */
/* Inicio de savePlan */
async function savePlan(plan,origen='perfectday',respuestas=null){
 const guardado={id:'md-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),title:planTitle(plan),createdAt:new Date().toISOString(),source:origen,answers:respuestas||respuestasActuales(),feedback:null,
  stops:plan.stops.map(x=>({id:x.id,name:x.name,venue_name:x.venue_name||'',venue_city:x.venue_city||'',lat:x.lat,lng:x.lng,latitude:x.lat,longitude:x.lng,category:x.category||'',categoryLabel:x.categoryLabel||'',image:x.image||'',image_url:x.image||'',url:x.url||'',is_sponsored:!!x.is_sponsored,priceValue:x.priceValue??null,start:x.start??null,end:x.end??null,duration:x.duration||75,planDate:x.planDate||x.start_date||rangoFechas().inicio,start_date:x.start_date||'',start_time:x.start_time||''}))};
 const planes=leerMiDia();planes.unshift(guardado);guardarMiDia(planes);state.savedPlanId=guardado.id;
 let favs=[];try{favs=JSON.parse(localStorage.getItem('2dtoday_favorites_v1')||'[]')}catch{}
 for(const x of guardado.stops)if(!favs.some(f=>String(f.id)===String(x.id)))favs.push({id:x.id,title:x.name,dateISO:x.planDate?`${x.planDate}T${fmtTime(x.start??720)}:00-06:00`:null,venue:x.venue_name,lat:x.lat,lng:x.lng,url:x.url,eventData:x});
 localStorage.setItem('2dtoday_favorites_v1',JSON.stringify(favs));
 toast('💛 Plan guardado en Mi día');
 pintarMiDia();return guardado;
}
/* Fin de savePlan */
/* Inicio de renderResults */
function renderResults(){
 const box=$('#results');box.hidden=false;document.body.classList.add('pd-con-resultados');
 const companionLabel={solo:'Solo yo',pareja:'En pareja',familia:'En familia'}[state.companion]||'En compañía';
 if(!state.plans.length){box.innerHTML=`<div class="empty"><h2>Todavía no tenemos planes reales para ${esc(state.destination)}</h2><p>2DTODAY tiene datos completos de Guadalajara y Jalisco. No inventamos lugares, horarios ni precios para otras ciudades.</p><button class="want" style="max-width:360px" onclick="document.querySelector('[data-value=Guadalajara]').click();document.getElementById('pdForm').requestSubmit()">Ver planes en Guadalajara</button></div>`;box.scrollIntoView({behavior:'smooth'});return;}
 const plan=state.plans[state.featured];
 const filtered=state.plans.map((p,i)=>({...p,index:i})).filter(p=>state.filter==='todos'||p.slot===state.filter||(state.filter==='tarde-noche'&&(p.slot==='tarde-noche'||p.slot==='noche')));
 box.innerHTML=`
 <div class="results-head"><h2>Tus planes en ${esc(state.destination)}</h2><p>${state.plans.length} planes con horarios, paradas y precio por persona. Elige uno y guárdalo en tu día.</p>
 <div class="chips"><span class="chip">${companionLabel} · ${state.people}</span><span class="chip">${state.activities} actividades</span><span class="chip">${state.budgetMode==='gratis'?'Gratis':state.budget===Infinity?'Sin límite':'Hasta $'+state.budget}</span><span class="chip">${esc(rangoFechas().inicio)}${state.duration!=='1'?' → '+esc(rangoFechas().fin)+' ('+rangoFechas().dias+' días)':''}</span><button class="chip" id="changeAnswers">Cambiar respuestas</button></div></div>
 <article class="featured"><div class="featured-body"><span class="tag">Hecho a tu medida</span><h3>${esc(planTitle(plan))}</h3>
 <p class="meta">◷ ${fmtTime(plan.start)}–${fmtTime(plan.end)} · ${plan.stops.length} paradas · ${esc(plan.priceLabel)}</p>
 <p>Empiezas a las ${fmtTime(plan.start)} en ${esc(plan.stops[0].name)}${plan.stops.length>1?' y sigues con '+esc(plan.stops.slice(1).map(s=>s.name).join(', '))+'.':'.'}</p>
 <div class="timeline">${plan.stops.map((s,i)=>`${i?`<div class="travel">🚶 ${s.travelMin} min ${state.walk==='poco'?'en transporte':'a pie'} · ${s.travelKm.toFixed(1).replace('.',',')} km</div>`:''}<div class="stop"><div class="num">${i+1}</div><div><b>${esc(s.planDate||'')} · ${fmtTime(s.start)}</b><h4>${esc(s.name)} ${s.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}</h4><p>${esc(s.categoryLabel||s.category||'Parada')} · ~${s.duration} min${s.venue_name?' · '+esc(s.venue_name):''}</p><p>${s.priceValue===null?'Precio sin publicar':'$'+s.priceValue.toLocaleString('es-MX')+' p/p'}</p></div>${s.image?`<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span></span>'}</div>`).join('')}</div>
 <button class="want" id="wantPlan">Quiero este Perfect Day →</button>
 <div class="plan-actions">
  <button type="button" class="btn-sec" id="btnIcs"><span class="ms" aria-hidden="true">calendar_month</span> Calendario (.ics)</button>
  <button type="button" class="btn-sec" id="btnEnviar"><span class="ms" aria-hidden="true">send</span> Enviar</button>
  <a class="btn-sec" id="btnRuta" target="_blank" rel="noopener" href="${rutaExterna(plan)}"><span class="ms" aria-hidden="true">directions</span> Cómo llegar</a>
  <button type="button" class="btn-sec" id="btnOtro"><span class="ms" aria-hidden="true">refresh</span> Armar otro plan</button>
 </div>
 <div class="feedback" id="feedbackBox"><span>¿Te sirvió este plan?</span><button type="button" data-feedback="si">Sí</button><button type="button" data-feedback="no">No</button><span class="note" id="feedbackMsg"></span></div>
 </div>
 <div class="map-wrap"><div id="pdMap"></div><span class="map-note">Ruta · ${plan.stops.length} paradas</span></div></article>
 <div class="more-head"><h2>Más planes para ese día</h2><div class="filters">${[['todos','Todos'],['manana','Mañana'],['tarde-noche','Tarde-noche'],['noche','Noche'],['mediodia','Mediodía']].map(([k,l])=>`<button data-filter="${k}" class="${state.filter===k?'active':''}">${l}</button>`).join('')}</div></div>
 <div class="cards">${filtered.map(p=>`<article class="plan-card"><div class="photo">${p.stops[0].image?`<img src="${esc(p.stops[0].image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<span class="slot">◷ ${slotLabel(p.slot)} · ${fmtTime(p.start)}–${fmtTime(p.end)}</span></div><div class="plan-body"><h3>${esc(planTitle(p))}</h3>${p.stops.map((s,i)=>`<div class="mini-stop"><b>${i+1}</b><div>${esc(s.name)} ${s.is_sponsored?'<span class="sponsored">Patrocinado</span>':''} <span>${esc(s.categoryLabel||s.category||'')}</span></div></div>`).join('')}<div class="card-foot"><span>${esc(p.priceLabel)}</span><button data-plan="${p.index}">Ver plan →</button></div></div></article>`).join('')||'<p>No hay planes en ese horario con tus respuestas.</p>'}</div>`;
 $('#changeAnswers').onclick=()=>showStep(1);
 $('#wantPlan').onclick=async()=>{await savePlan(plan);$('#wantPlan').textContent='💛 Guardado en Mi día · Ver mi día';$('#wantPlan').onclick=()=>abrirMiDia();};
 $('#btnIcs').onclick=()=>descargarIcs(plan);
 $('#btnEnviar').onclick=()=>compartirPlan(plan);
 $('#btnOtro').onclick=()=>showStep(1);
 $$('#feedbackBox [data-feedback]').forEach(b=>b.onclick=()=>{guardarFeedback(plan,b.dataset.feedback);$$('#feedbackBox [data-feedback]').forEach(x=>x.classList.toggle('on',x===b));$('#feedbackMsg').textContent='Gracias, quedó guardado en este dispositivo.';});
 $$('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;renderResults();});
 $$('[data-plan]').forEach(b=>b.onclick=()=>{state.featured=+b.dataset.plan;renderResults();box.scrollIntoView({behavior:'smooth'});});
 drawMap(plan).catch(()=>{const m=$('#pdMap');if(m)m.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora; tu plan sigue disponible en la lista.</p>';});
 box.scrollIntoView({behavior:'smooth'});
}
/* Fin de renderResults */
$('#pdForm').addEventListener('submit',async e=>{
 e.preventDefault();
 for(let n=1;n<=TOTAL_PASOS_PD;n++)if(faltaEnPaso(n)){showStep(n);return;}
 const rango=validarRango();if(!rango){showStep(1);return;}
 const date=rango.inicio;const enRango=x=>x.start_date>=rango.inicio&&x.start_date<=rango.fin;
 const [eventos,lugares,carreras,publicidad,escapadas,tours,rutas]=await Promise.all(['eventos.json','lugares.json','carreras.json','publicidad.json','escapadas.json','tour.json','rutas-de-comida.json'].map(loadJson));
 let pool=[];
 if(state.destination==='Guadalajara'){
  pool=[
   ...eventos.filter(enRango).map(x=>norm(x,'evento')),
   ...lugares.map(x=>norm(x,'lugar')),
   ...carreras.filter(enRango).map(x=>norm(x,'carrera')),
   ...publicidad.filter(x=>x.active!==false&&x.is_sponsored).map(x=>norm(x,'patrocinado')),
   ...escapadas.filter(x=>x.active!==false&&x.is_sponsored&&/jalisco|guadalajara/i.test(`${x.destination_state||''} ${x.destination_city||''} ${x.venue_city||''}`)).map(x=>norm(x,'escapada')),
   // v27: tours gratis/pagados que salen en algún día del rango elegido.
   ...tours.filter(esTourActivo).filter(x=>{const fechas=[];const cur=new Date(rango.inicio+'T12:00:00');const fin=new Date(rango.fin+'T12:00:00');while(cur<=fin&&fechas.length<62){fechas.push(new Date(cur));cur.setDate(cur.getDate()+1);}return tourCaeEnFechas(x,fechas);}).map(x=>norm({...x,_esTour:true,category:'tour',categoryLabel:x.categoryLabel||'Tour'},'tour')),
   ...rutas.filter(x=>x.active!==false).flatMap(r=>(r.stops||[]).map(s=>norm({...s,category:'rutas_comida',categoryLabel:'Gastronomía'},'ruta-comida')))
  ].filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&x.name);
  const limit=state.budgetMode==='gratis'?0:state.budgetMode==='exacto'?(+$('#exactBudget').value||Infinity):state.budget;
  pool=pool.filter(x=>x.priceValue===null||x.priceValue<=limit);
  // Patrocinados: máximo una sugerencia ligera por plan se logra por score bajo;
  // si el único patrocinado no encaja con gustos, no domina el ranking.
 }
 state.lastPool=pool;state.plans=buildPlans(pool);state.featured=0;state.filter='todos';renderResults();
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
function textoPlan(plan){
 const lineas=(plan.stops||[]).map((x,i)=>`${i+1}. ${x.planDate||''} ${x.start!=null?fmtTime(x.start):''} ${x.name}${x.is_sponsored?' (Patrocinado)':''}${x.venue_name?' — '+x.venue_name:''}`);
 return `Mi Perfect Day en 2DTODAY 💛\n${lineas.join('\n')}\nArma el tuyo: ${new URL('../perfectday/',location.href).href}`;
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
     <small style="display:block;color:#71717A">${esc(x.planDate||'')} · ${esc(x.categoryLabel||x.category||'')} · ${x.priceValue==null?'Precio sin publicar':'$'+x.priceValue+' p/p'}${x.venue_name?' · '+esc(x.venue_name):''}</small></div>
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
     const alt=state.lastPool.find(x=>!pl.stops.some(y=>String(y.id)===String(x.id)));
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
    const stops=pl.stops.map(x=>({...x,image:x.image||x.image_url||'',travelKm:0,travelMin:0}));
    state.plans=[{id:pl.id,stops,start:stops[0]?.start??660,end:stops.at(-1)?.end??720,slot:slotOf(stops[0]?.start??660),
     priceLabel:stops.every(x=>x.priceValue!=null)?'$'+stops.reduce((a,x)=>a+x.priceValue,0).toLocaleString('es-MX')+' p/p':'Precio sin publicar en alguna parada'}];
    state.featured=0;state.filter='todos';renderResults();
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
const JSON_PERFECTDAY=['eventos.json','lugares.json','carreras.json','publicidad.json','escapadas.json','tour.json','rutas-de-comida.json'];
let huellaPerfectDay='';
async function revisarCambiosPD(){
  pintarSlotPublicitarioPD();
  const datos=await Promise.all(JSON_PERFECTDAY.map(loadJson));
  const huella=JSON.stringify(datos.map(d=>Array.isArray(d)?d.length:0))+
    JSON.stringify(datos.flatMap(d=>Array.isArray(d)?d.slice(0,3).map(x=>x&&x.id):[]));
  if(!huellaPerfectDay){huellaPerfectDay=huella;return;}
  if(huella===huellaPerfectDay)return;
  huellaPerfectDay=huella;
  const resultadosVisibles=!$('#results').hidden&&state.plans.length;
  if(resultadosVisibles)$('#pdForm').requestSubmit();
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
