/* Perfect Day 2DTODAY: planes con datos reales, sin inventar lugares/precios. */
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const state={step:1,companion:'familia',people:4,destination:'Guadalajara',duration:'1',days:2,activities:4,budgetMode:'rango',budget:700,walk:'normal',tastes:new Set(['arte','gastronomia','familiar']),plans:[],featured:0,filter:'todos',userCoords:null,lastPool:[],savedPlanId:null};
const TASTES=[['musica','Música'],['gastronomia','Gastronomía'],['arte','Arte y cultura'],['teatro','Teatro'],['noche','Vida nocturna'],['deportes','Deportes'],['festivales','Festivales'],['aire','Aire libre'],['historia','Historia'],['cine','Cine'],['familiar','Familiar'],['gratis','Gratis']];
const tasteBox=$('#tasteOptions');
tasteBox.innerHTML=TASTES.map(([k,l])=>`<button type="button" data-taste="${k}" class="${state.tastes.has(k)?'selected':''}">${l}</button>`).join('');
tasteBox.addEventListener('click',e=>{const b=e.target.closest('[data-taste]');if(!b)return;const k=b.dataset.taste;state.tastes.has(k)?state.tastes.delete(k):state.tastes.add(k);b.classList.toggle('selected',state.tastes.has(k));});
$('#selectAllTastes').onclick=()=>{state.tastes=new Set(TASTES.map(x=>x[0]));$$('#tasteOptions button').forEach(b=>b.classList.add('selected'));};
/* Inicio de single */
function single(id,key,parse=v=>v){$(id).addEventListener('click',e=>{const b=e.target.closest('button[data-value]');if(!b)return;$$(id+' button').forEach(x=>x.classList.toggle('selected',x===b));state[key]=parse(b.dataset.value);
 if(id==='#durationOptions'){$('#endWrap').hidden=state.duration==='1';actualizarRango();}
 if(id==='#budgetMode'){$('#budgetOptions').style.display=state.budgetMode==='rango'?'grid':'none';$('#exactWrap').hidden=state.budgetMode!=='exacto';}
});}
/* Fin de single */
single('#companionOptions','companion');single('#destinationOptions','destination');single('#durationOptions','duration');
single('#budgetMode','budgetMode');single('#budgetOptions','budget',v=>v==='sin-limite'?Infinity:+v);single('#walkOptions','walk');
$$('[data-counter]').forEach(b=>b.onclick=()=>{const k=b.dataset.counter;const limits={people:[1,30],days:[2,14],activities:[1,8]};state[k]=Math.min(limits[k][1],Math.max(limits[k][0],state[k]+ +b.dataset.delta));$('#'+k+'Out').textContent=state[k];});
/* Inicio de showStep */
function showStep(n){state.step=Math.min(4,Math.max(1,n));$$('.step').forEach(s=>s.classList.toggle('active',+s.dataset.step===state.step));$('#progressBar').style.width=(state.step*25)+'%';window.scrollTo({top:0,behavior:'smooth'});}
/* Fin de showStep */
$$('[data-next]').forEach(b=>b.onclick=()=>showStep(state.step+1));$$('[data-back]').forEach(b=>b.onclick=()=>showStep(state.step-1));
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
function actualizarRango(){const r=validarRango();$('#daysInfo').textContent=r?(state.duration==='1'?`Un solo día: ${r.inicio}.`:`${r.dias} día(s): del ${r.inicio} al ${r.fin}. Las actividades son por día.`):'';}
/* Fin de actualizarRango */
$('#planDate').addEventListener('change',actualizarRango);$('#planEndDate').addEventListener('change',actualizarRango);actualizarRango();
$('#useLocation').onclick=()=>{if(!navigator.geolocation)return $('#locationMsg').textContent='Tu dispositivo no tiene geolocalización.';
 navigator.geolocation.getCurrentPosition(p=>{state.userCoords=[p.coords.longitude,p.coords.latitude];const inJalisco=p.coords.latitude>18.8&&p.coords.latitude<22.9&&p.coords.longitude>-105.8&&p.coords.longitude<-101.4;
  if(inJalisco){state.destination='Guadalajara';$$('#destinationOptions button').forEach(b=>b.classList.toggle('selected',b.dataset.value==='Guadalajara'));}
  $('#locationMsg').textContent=inJalisco?'Ubicación detectada en Jalisco. Te armamos planes en Guadalajara y Jalisco.':'Ubicación detectada. Por ahora los datos completos de 2DTODAY son de Guadalajara y Jalisco; elige Guadalajara para ver planes reales.';
 },()=>$('#locationMsg').textContent='No se pudo obtener tu ubicación. Elige tu destino.');};

/* Inicio de loadJson */
async function loadJson(name){try{const r=await fetch('../'+name,{cache:'no-store'});return r.ok?await r.json():[]}catch{return[]}}
/* Fin de loadJson */
/* Inicio de priceOf */
function priceOf(item){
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
const tasteRules={musica:['concierto','música','musica','festival'],gastronomia:['comida','restaurante','taquer','birrier','cantina','gastronom','cata','tortas'],arte:['museum','art_gallery','arts_centre','museo','arte','galer'],teatro:['theatre','teatro','ballet','ópera','opera'],noche:['noche','cantina','bar','concierto','stand'],deportes:['stadium','carrera','deporte','estadio'],festivales:['festival','bazar'],aire:['park','parque','zoo','aquarium','aire'],historia:['museum','monument','memorial','historia','patrimonio'],cine:['movie_theater','cine'],familiar:['kids','familia','niño','acuario','zoo','parque'],gratis:['gratis','entrada libre']};
/* Inicio de score */
function score(item){
 const text=`${item.category} ${item.categoryLabel||''} ${item.name} ${item.summary||''}`.toLowerCase();let s=0;
 for(const t of state.tastes)if((tasteRules[t]||[]).some(k=>text.includes(k)))s+=3;
 if(state.companion==='familia'&&(item.audience?.kids||/familia|niño|acuario|zoo/.test(text)))s+=2;
 if(state.companion==='pareja'&&/theatre|teatro|museum|museo|arte|cata/.test(text))s+=2;
 if(state.companion==='amigos'&&/festival|concierto|cantina|noche/.test(text))s+=2;
 if(state.companion==='solo'&&/museum|museo|library|biblioteca|arte/.test(text))s+=2;
 if(item.is_sponsored)s+=0.35; // sugerencia ligera, siempre etiquetada Patrocinado
 if(item.source==='evento')s+=1;
 if(Array.isArray(item.votos))s+=item.votos.length*10; // propuestas votadas del grupo mandan
 return s;
}
/* Fin de score */
/* Inicio de durationOf */
function durationOf(item){const c=item.category;if(c==='museum'||c==='art_gallery'||c==='arts_centre')return 90;if(c==='theatre'||c==='movie_theater')return 120;if(c==='rutas_comida')return 75;if(c==='park')return 60;if(item.source==='carrera')return 90;return 75;}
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
 if(!map){const base=await fetchLibertyStyle();map=new maplibregl.Map({container:'pdMap',style:to2dtodayStyle(base),center:coords[0],zoom:13,attributionControl:true});map.addControl(new maplibregl.NavigationControl(),'top-left');await new Promise(r=>map.once('load',r));}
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
function respuestasActuales(){const r=rangoFechas();return{companion:state.companion,people:state.people,destination:state.destination,duration:state.duration,days:r.dias,activities:state.activities,budgetMode:state.budgetMode,budget:state.budget===Infinity?'sin-limite':state.budget,walk:state.walk,tastes:[...state.tastes],date:r.inicio,endDate:r.fin};}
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
 const box=$('#results');box.hidden=false;
 const companionLabel={solo:'Solo yo',pareja:'En pareja',amigos:'Con amigos',familia:'En familia'}[state.companion];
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
 $('#changeAnswers').onclick=()=>{showStep(1);$('#pdForm').scrollIntoView({behavior:'smooth'});};
 $('#wantPlan').onclick=async()=>{await savePlan(plan);$('#wantPlan').textContent='💛 Guardado en Mi día · Ver mi día';$('#wantPlan').onclick=()=>abrirMiDia();};
 $('#btnIcs').onclick=()=>descargarIcs(plan);
 $('#btnEnviar').onclick=()=>compartirPlan(plan);
 $('#btnOtro').onclick=()=>{showStep(1);$('#pdForm').scrollIntoView({behavior:'smooth'});};
 $$('#feedbackBox [data-feedback]').forEach(b=>b.onclick=()=>{guardarFeedback(plan,b.dataset.feedback);$$('#feedbackBox [data-feedback]').forEach(x=>x.classList.toggle('on',x===b));$('#feedbackMsg').textContent='Gracias, quedó guardado en este dispositivo.';});
 $$('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;renderResults();});
 $$('[data-plan]').forEach(b=>b.onclick=()=>{state.featured=+b.dataset.plan;renderResults();box.scrollIntoView({behavior:'smooth'});});
 drawMap(plan).catch(()=>{const m=$('#pdMap');if(m)m.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora; tu plan sigue disponible en la lista.</p>';});
 box.scrollIntoView({behavior:'smooth'});
}
/* Fin de renderResults */
$('#pdForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const rango=validarRango();if(!rango){showStep(3);$('#dateError').scrollIntoView({behavior:'smooth'});return;}
 const date=rango.inicio;const enRango=x=>x.start_date>=rango.inicio&&x.start_date<=rango.fin;
 const [eventos,lugares,carreras,publicidad,escapadas,rutas]=await Promise.all(['eventos.json','lugares.json','carreras.json','publicidad.json','escapadas.json','rutas-de-comida.json'].map(loadJson));
 let pool=[];
 if(state.destination==='Guadalajara'){
  pool=[
   ...eventos.filter(enRango).map(x=>norm(x,'evento')),
   ...lugares.map(x=>norm(x,'lugar')),
   ...carreras.filter(enRango).map(x=>norm(x,'carrera')),
   ...publicidad.filter(x=>x.active!==false&&x.is_sponsored).map(x=>norm(x,'patrocinado')),
   ...escapadas.filter(x=>x.active!==false&&x.is_sponsored&&/jalisco|guadalajara/i.test(`${x.destination_state||''} ${x.destination_city||''} ${x.venue_city||''}`)).map(x=>norm(x,'escapada')),
   ...rutas.filter(x=>x.active!==false).flatMap(r=>(r.stops||[]).map(s=>norm({...s,category:'rutas_comida',categoryLabel:'Ruta de comida'},'ruta-comida')))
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
const etiquetaRespuestas=a=>!a?'Sin cuestionario (agregado desde Gastronomía o grupo).':
 `Con quién: ${{solo:'Solo yo',pareja:'En pareja',amigos:'Con amigos',familia:'En familia'}[a.companion]||a.companion||'—'} · ${a.people||'—'} persona(s) · ${a.destination||''} · ${a.date||''}${a.endDate&&a.endDate!==a.date?' → '+a.endDate:''} (${a.days||1} día(s)) · ${a.activities||'—'} actividades/día · Presupuesto: ${a.budgetMode==='gratis'?'Gratis':a.budget==='sin-limite'?'Sin límite':'Hasta $'+a.budget} p/p · Caminar: ${a.walk||'—'} · Gustos: ${(a.tastes||[]).join(', ')||'—'}`;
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
   <button type="button" class="btn-sec" data-act="proponer">Proponer al grupo</button>
   <button type="button" class="btn-sec" data-act="borrar">Borrar plan</button>
  </div>
  <div style="margin-top:10px"><button type="button" class="btn-terminado" data-act="terminado" aria-label="Ya terminé este plan, contar si asistí y calificar">Ya terminé mi plan · ¿Asististe? Califícalo</button></div>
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
   if(b.dataset.act==='proponer')proponerDesdeMiDia(pl);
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

/* ---------- Planear con amigos: el enlace lleva el plan completo ---------- */
const GRUPOS_KEY='2dtoday_grupos_v1';
const NOMBRE_KEY='2dtoday_nombre_v1';
let grupoActual=null,miNombreGrupo='';
/* Inicio de miNombreGuardado */
function miNombreGuardado(){try{const v=JSON.parse(localStorage.getItem(NOMBRE_KEY)||'""');return typeof v==='string'?v.trim().slice(0,40):''}catch{return''}}
/* Fin de miNombreGuardado */
/* Inicio de guardarMiNombre */
function guardarMiNombre(nombre){const limpio=String(nombre||'').trim().slice(0,40);if(limpio){miNombreGrupo=limpio;try{localStorage.setItem(NOMBRE_KEY,JSON.stringify(limpio))}catch{}}return limpio;}
/* Fin de guardarMiNombre */
/* Inicio de textoSeguro */
function textoSeguro(v,max){return typeof v==='string'?v.trim().slice(0,max):''}
/* Fin de textoSeguro */
/* Inicio de numeroAcotado */
function numeroAcotado(v,min,max){if(v===null||v===undefined||typeof v==='boolean'||String(v).trim()==='')return null;const n=Number(v);return Number.isFinite(n)&&n>=min&&n<=max?n:null}
/* Fin de numeroAcotado */
/* Inicio de urlSeguraGrupo */
function urlSeguraGrupo(v,esImagen){const u=textoSeguro(v,500);if(!/^https?:\/\//i.test(u))return'';if(esImagen&&/instagram|cdninstagram|fbcdn\.net/i.test(u))return'';return u;}
/* Fin de urlSeguraGrupo */
/* Inicio de listaNombresGrupo */
function listaNombresGrupo(v,max){const salida=[];(Array.isArray(v)?v:[]).forEach(n=>{const nombre=textoSeguro(typeof n==='string'?n:n?.nombre,40);if(nombre&&!salida.includes(nombre)&&salida.length<max)salida.push(nombre);});return salida;}
/* Fin de listaNombresGrupo */
/* Inicio de sanitizarPropuesta */
function sanitizarPropuesta(p){
 if(!p||typeof p!=='object')return null;
 const name=textoSeguro(p.name||p.titulo||p.nombre,120);if(!name)return null;
 return{id:textoSeguro(String(p.id??''),80)||('p-'+Math.random().toString(36).slice(2,9)),name,
  venue_name:textoSeguro(p.venue_name||p.detalle,120),
  lat:numeroAcotado(p.lat??p.latitude,-90,90),lng:numeroAcotado(p.lng??p.longitude,-180,180),
  category:textoSeguro(p.category,60),categoryLabel:textoSeguro(p.categoryLabel,80),
  image:urlSeguraGrupo(p.image||p.image_url,true),url:urlSeguraGrupo(p.url,false),
  is_sponsored:!!p.is_sponsored,priceValue:numeroAcotado(p.priceValue,0,1000000),
  propuestaPor:textoSeguro(p.propuestaPor||p.propuestoPor,40),votos:listaNombresGrupo(p.votos,30),
  votosExtra:numeroAcotado(p.votosExtra,0,999)!=null?Math.floor(p.votosExtra):(typeof p.votos==='number'?Math.min(999,Math.max(0,Math.floor(p.votos))):0)};
}
/* Fin de sanitizarPropuesta */
/* Inicio de sanitizarGrupo */
function sanitizarGrupo(g){
 if(!g||typeof g!=='object')return null;
 const codigo=textoSeguro(g.codigo||g.c,8).toUpperCase(),nombre=textoSeguro(g.nombre||g.n,80);
 if(!/^[A-Z0-9]{4,8}$/.test(codigo)||!nombre)return null;
 let fecha=textoSeguro(g.fecha||g.f,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(fecha)||isNaN(Date.parse(fecha+'T12:00:00')))fecha=hoyISO();
 const propuestas=(Array.isArray(g.propuestas||g.p)?(g.propuestas||g.p):[]).slice(0,40).map(sanitizarPropuesta).filter(Boolean);
 const disponibilidad={},dispCruda=(g.disponibilidad||g.d)&&typeof(g.disponibilidad||g.d)==='object'?(g.disponibilidad||g.d):{};
 Object.keys(dispCruda).slice(0,30).forEach(quien=>{
  const nombreQ=textoSeguro(quien,40);
  const cuando=(Array.isArray(dispCruda[quien])?dispCruda[quien]:[]).filter(t=>['Mañana','Mediodía','Tarde','Noche','Todo el día'].includes(t)).slice(0,5);
  if(nombreQ&&cuando.length)disponibilidad[nombreQ]=cuando;});
 return{codigo,nombre,ciudad:textoSeguro(g.ciudad||g.ci,60)||'Guadalajara',fecha,
  miembros:listaNombresGrupo(g.miembros||g.m,30),propuestas,disponibilidad,
  preferencias:(Array.isArray(g.preferencias||g.pr)?(g.preferencias||g.pr):[]).map(x=>textoSeguro(x,30)).filter(Boolean).slice(0,12),
  creadoEn:textoSeguro(g.creadoEn||g.cr,30),actualizadoEn:textoSeguro(g.actualizadoEn||g.ac,30)};
}
/* Fin de sanitizarGrupo */
/* Inicio de grupoCompacto */
function grupoCompacto(g){
 const c={v:1,c:g.codigo,n:g.nombre,ci:g.ciudad,f:g.fecha,m:g.miembros};
 if(g.propuestas.length)c.p=g.propuestas.map(p=>{const o={id:p.id,name:p.name};
  if(p.venue_name)o.venue_name=p.venue_name;
  if(p.lat!=null)o.lat=Math.round(p.lat*1e5)/1e5;
  if(p.lng!=null)o.lng=Math.round(p.lng*1e5)/1e5;
  if(p.category)o.category=p.category;
  if(p.categoryLabel)o.categoryLabel=p.categoryLabel;
  if(p.image)o.image=p.image;
  if(p.url)o.url=p.url;
  if(p.is_sponsored)o.is_sponsored=true;
  if(p.priceValue!=null)o.priceValue=p.priceValue;
  if(p.propuestaPor)o.propuestaPor=p.propuestaPor;
  if(p.votos.length)o.votos=p.votos;
  if(p.votosExtra)o.votosExtra=p.votosExtra;
  return o;});
 if(Object.keys(g.disponibilidad).length)c.d=g.disponibilidad;
 if(g.preferencias.length)c.pr=g.preferencias;
 if(g.creadoEn)c.cr=g.creadoEn;
 if(g.actualizadoEn)c.ac=g.actualizadoEn;
 return c;
}
/* Fin de grupoCompacto */
/* Inicio de codificarGrupo */
function codificarGrupo(g){
 const bytes=new TextEncoder().encode(JSON.stringify(grupoCompacto(g)));let bin='';
 bytes.forEach(b=>bin+=String.fromCharCode(b));
 return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
/* Fin de codificarGrupo */
/* Inicio de decodificarGrupo */
function decodificarGrupo(codificado){
 if(!codificado||codificado.length>12000||!/^[A-Za-z0-9_-]+$/.test(codificado))return null;
 try{
  let b64=codificado.replace(/-/g,'+').replace(/_/g,'/');
  while(b64.length%4)b64+='=';
  const bin=atob(b64);if(bin.length>9000)return null;
  const datos=JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,ch=>ch.charCodeAt(0))));
  return datos&&datos.v===1?sanitizarGrupo(datos):null;
 }catch{return null}
}
/* Fin de decodificarGrupo */
/* Inicio de enlaceGrupo */
function enlaceGrupo(g){return new URL('../perfectday/#g='+codificarGrupo(g),location.href).href;}
/* Fin de enlaceGrupo */
/* Inicio de extraerInvitacion */
function extraerInvitacion(entrada){
 const texto=String(entrada||'').trim();
 const enHash=texto.match(/(?:^|[#?&])g=([A-Za-z0-9_-]{20,})/);
 if(enHash)return{grupo:decodificarGrupo(enHash[1])};
 if(/^[A-Za-z0-9_-]{40,}$/.test(texto))return{grupo:decodificarGrupo(texto)};
 const codigo=texto.toUpperCase().replace(/[\s-]/g,'');
 return /^[A-Z0-9]{4,8}$/.test(codigo)?{codigo}:{};
}
/* Fin de extraerInvitacion */
/* Inicio de leerGrupos */
function leerGrupos(){
 try{const crudo=JSON.parse(localStorage.getItem(GRUPOS_KEY)||'{}'),mapa={};
  (Array.isArray(crudo)?crudo:Object.values(crudo||{})).forEach(g=>{const s=sanitizarGrupo(g);if(s)mapa[s.codigo]=s;});
  return mapa;}catch{return{}}
}
/* Fin de leerGrupos */
/* Inicio de fusionarGrupo */
function fusionarGrupo(existente,entrante){
 if(!existente)return entrante;
 const entranteEsNuevo=(entrante.actualizadoEn||'')>=(existente.actualizadoEn||'');
 const base=entranteEsNuevo?entrante:existente,otro=entranteEsNuevo?existente:entrante;
 const fusionado={codigo:base.codigo,nombre:base.nombre,ciudad:base.ciudad,fecha:base.fecha,
  miembros:listaNombresGrupo([...base.miembros,...otro.miembros],30),propuestas:[],disponibilidad:{},
  preferencias:base.preferencias.length?base.preferencias:otro.preferencias,
  creadoEn:existente.creadoEn||entrante.creadoEn,actualizadoEn:base.actualizadoEn};
 const porId={};
 [...otro.propuestas,...base.propuestas].forEach(p=>{
  if(!porId[p.id]){porId[p.id]=p;fusionado.propuestas.push(p);}
  else{porId[p.id].votos=listaNombresGrupo([...porId[p.id].votos,...p.votos],30);
   porId[p.id].votosExtra=Math.max(porId[p.id].votosExtra||0,p.votosExtra||0);}});
 fusionado.propuestas=fusionado.propuestas.slice(0,40);
 [otro.disponibilidad,base.disponibilidad].forEach(d=>Object.keys(d||{}).forEach(q=>fusionado.disponibilidad[q]=d[q]));
 return fusionado;
}
/* Fin de fusionarGrupo */
/* Inicio de guardarGrupo */
function guardarGrupo(g){
 g=sanitizarGrupo(g)||g;g.actualizadoEn=new Date().toISOString();
 const gs=leerGrupos();gs[g.codigo]=g;
 try{localStorage.setItem(GRUPOS_KEY,JSON.stringify(gs))}catch{}
 grupoActual=g;pintarGrupo();return g;
}
/* Fin de guardarGrupo */
/* Inicio de importarGrupo */
function importarGrupo(entrante,nombre){
 const gs=leerGrupos();let g=fusionarGrupo(gs[entrante.codigo],entrante);
 if(nombre&&!g.miembros.includes(nombre)&&g.miembros.length<30)g.miembros.push(nombre);
 gs[g.codigo]=g;
 try{localStorage.setItem(GRUPOS_KEY,JSON.stringify(gs))}catch{}
 grupoActual=g;pintarGrupo();return g;
}
/* Fin de importarGrupo */
/* Inicio de nuevoCodigo */
function nuevoCodigo(){const abc='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<6;i++)c+=abc[Math.floor(Math.random()*abc.length)];return leerGrupos()[c]?nuevoCodigo():c;}
/* Fin de nuevoCodigo */
/* Inicio de totalVotos */
function totalVotos(p){return (p.votos?p.votos.length:0)+(p.votosExtra||0)}
/* Fin de totalVotos */
/* Inicio de proponerDesdeMiDia */
function proponerDesdeMiDia(pl){
 if(!grupoActual){toast('Primero crea o únete a un grupo en «Planear con amigos».');$('#amigos').scrollIntoView({behavior:'smooth'});return;}
 const g=grupoActual;(pl.stops||[]).forEach(x=>{if(!g.propuestas.some(p=>String(p.id)===String(x.id)))
  g.propuestas.push({id:x.id,name:x.name,venue_name:x.venue_name||'',lat:x.lat,lng:x.lng,category:x.category||'',categoryLabel:x.categoryLabel||'',image:x.image||'',url:x.url||'',is_sponsored:!!x.is_sponsored,priceValue:x.priceValue??null,propuestaPor:miNombreGrupo||'Mi día',votos:miNombreGrupo?[miNombreGrupo]:[],votosExtra:0});});
 guardarGrupo(g);
 toast('💛 Propuestas agregadas. Comparte de vuelta el enlace actualizado con tu grupo.');$('#amigos').scrollIntoView({behavior:'smooth'});
}
/* Fin de proponerDesdeMiDia */
/* Inicio de pintarGrupo */
function pintarGrupo(){
 const box=$('#grupoPanel'),g=grupoActual;if(!g){box.innerHTML='';return;}
 const enlace=enlaceGrupo(g);
 const textoInvita=encodeURIComponent(`¡Armemos nuestro Perfect Day en 2DTODAY! 💛 Únete a "${g.nombre}" (${g.fecha}) con el código ${g.codigo}: ${enlace}`);
 box.innerHTML=`
 <h3>${esc(g.nombre)} · ${esc(g.ciudad)} · ${esc(g.fecha)}</h3>
 <p class="note">Miembros: ${g.miembros.map(esc).join(', ')||'—'}${miNombreGrupo?` · Tú: <b>${esc(miNombreGrupo)}</b>`:''}</p>
 ${miNombreGrupo&&g.miembros.includes(miNombreGrupo)?'':`<form id="unirmeInvitacion" class="mini-form" novalidate><h3>¿Cómo te llamas?</h3><label>Tu nombre<input type="text" id="invitacionTuNombre" maxlength="40" autocomplete="name" placeholder="Ej. Cintia" value="${esc(miNombreGrupo)}"></label><button type="submit" class="want alt">Unirme a esta salida</button></form>`}
 <div class="codigo" aria-label="Código del grupo">${esc(g.codigo)}</div>
 <div class="invite">
  <a class="btn-sec" target="_blank" rel="noopener" href="https://wa.me/?text=${textoInvita}">Invitar por WhatsApp</a>
  <a class="btn-sec" target="_blank" rel="noopener" href="https://t.me/share/url?url=${encodeURIComponent(enlace)}&text=${encodeURIComponent('Únete a mi Perfect Day en 2DTODAY: "'+g.nombre+'" (código '+g.codigo+')')}">Invitar por Telegram</a>
  <button type="button" class="btn-sec" id="copiarEnlace">Copiar enlace</button>
 </div>
 <p class="note">Cada quien guarda su copia de la salida. Cuando votes o propongas algo, comparte de vuelta este enlace actualizado para que los demás vean tus cambios.</p>
 <h3>Propuestas · vota con corazón</h3>
 <div id="propuestas">${g.propuestas.length?[...g.propuestas].sort((a,b)=>totalVotos(b)-totalVotos(a)).map(p=>`
  <div class="propuesta"><div class="grow"><b>${esc(p.name)}</b> ${p.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}
   <small>${esc(p.categoryLabel||p.category||'')}${p.venue_name?' · '+esc(p.venue_name):''} · propuesto por ${esc(p.propuestaPor||'—')} · ${p.priceValue==null?'Precio sin publicar':'$'+p.priceValue+' p/p'}</small></div>
   <button type="button" class="vote ${miNombreGrupo&&p.votos.includes(miNombreGrupo)?'on':''}" data-voto="${esc(p.id)}" aria-label="Votar por ${esc(p.name)}">♥ ${totalVotos(p)}</button></div>`).join('')
  :'<p class="note">Aún no hay propuestas. Propón desde Mi día o agrega una aquí abajo.</p>'}</div>
 <form id="propuestaManual" class="mini-form" novalidate><h3>Proponer algo</h3>
  <label>Nombre de la propuesta<input type="text" id="propuestaNombre" maxlength="80" placeholder="Ej. Museo, bazar, tacos…"></label>
  <button type="submit" class="want alt">Agregar propuesta</button></form>
 <h3>¿Cuándo puedes?</h3>
 <div class="checks" id="cuandoChecks">${['Mañana','Mediodía','Tarde','Noche','Todo el día'].map(t=>`<label><input type="checkbox" value="${t}" ${g.disponibilidad?.[miNombreGrupo]?.includes(t)?'checked':''}> ${t}</label>`).join('')}</div>
 <h3>Preferencias del grupo</h3>
 <div class="checks" id="prefChecks">${TASTES.map(([k,l])=>`<label><input type="checkbox" value="${k}" ${g.preferencias?.includes(k)?'checked':''}> ${l}</label>`).join('')}</div>
 <button type="button" class="want" id="generarGrupo">Generar Perfect Day del grupo</button>
 <div id="grupoResultado" aria-live="polite"></div>`;
 $('#copiarEnlace').onclick=async()=>{try{await navigator.clipboard.writeText(enlaceGrupo(grupoActual));toast('📋 Enlace actualizado copiado');}catch{prompt('Copia el enlace:',enlaceGrupo(grupoActual));}};
 const formInvitacion=$('#unirmeInvitacion');
 if(formInvitacion)formInvitacion.addEventListener('submit',e=>{e.preventDefault();
  const tu=guardarMiNombre($('#invitacionTuNombre').value);
  if(tu.length<2)return toast('Escribe tu nombre para unirte.');
  if(!g.miembros.includes(tu)&&g.miembros.length<30)g.miembros.push(tu);
  guardarGrupo(g);toast(`💛 ¡Ya estás dentro, ${tu}!`);});
 box.querySelectorAll('[data-voto]').forEach(b=>b.onclick=()=>{
  if(!miNombreGrupo){toast('Primero dime tu nombre para votar.');$('#invitacionTuNombre')?.focus();return;}
  const p=g.propuestas.find(x=>String(x.id)===b.dataset.voto);if(!p)return;
  p.votos=p.votos.includes(miNombreGrupo)?p.votos.filter(v=>v!==miNombreGrupo):[...p.votos,miNombreGrupo].slice(0,30);
  guardarGrupo(g);toast('♥ Voto guardado. Comparte de vuelta el enlace actualizado con tu grupo.');
 });
 $('#propuestaManual').addEventListener('submit',e=>{e.preventDefault();const n=$('#propuestaNombre').value.trim();if(n.length<3)return toast('Escribe el nombre de la propuesta.');
  if(g.propuestas.length>=40)return toast('Esta salida ya tiene muchas propuestas; voten las favoritas.');
  g.propuestas.push({id:'manual-'+Date.now(),name:n,venue_name:'',lat:null,lng:null,category:'',categoryLabel:'Propuesta del grupo',image:'',url:'',is_sponsored:false,priceValue:null,propuestaPor:miNombreGrupo||'Grupo',votos:miNombreGrupo?[miNombreGrupo]:[],votosExtra:0});
  guardarGrupo(g);toast('💛 Propuesta agregada. Comparte de vuelta el enlace actualizado con tu grupo.');});
 const guardarChecks=(id,fn)=>box.querySelectorAll(id+' input').forEach(c=>c.onchange=()=>{fn([...box.querySelectorAll(id+' input:checked')].map(x=>x.value));guardarGrupo(g);});
 guardarChecks('#cuandoChecks',v=>{g.disponibilidad=g.disponibilidad||{};if(miNombreGrupo)g.disponibilidad[miNombreGrupo]=v;});
 guardarChecks('#prefChecks',v=>{g.preferencias=v;});
 $('#generarGrupo').onclick=()=>generarPerfectDayGrupo(g);
}
/* Fin de pintarGrupo */
/* Inicio de generarPerfectDayGrupo */
async function generarPerfectDayGrupo(g){
 const [eventos,lugares,publicidad]=await Promise.all(['eventos.json','lugares.json','publicidad.json'].map(loadJson));
 const gustos=new Set(g.preferencias||[]);const gustosAntes=state.tastes;state.tastes=gustos.size?gustos:state.tastes;
 const votadas=[...g.propuestas].filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)).sort((a,b)=>totalVotos(b)-totalVotos(a))
  .map(p=>({...p,latitude:p.lat,longitude:p.lng,image_url:p.image||'',scoreGrupo:totalVotos(p)*10}));
 let pool=[...eventos.filter(x=>x.start_date===g.fecha).map(x=>norm(x,'evento')),...lugares.map(x=>norm(x,'lugar')),
  ...publicidad.filter(x=>x.active!==false&&x.is_sponsored).map(x=>norm(x,'patrocinado'))]
  .filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&x.name&&!votadas.some(v=>String(v.id)===String(x.id)));
 pool=[...votadas.map(v=>norm(v,'grupo')),...pool.sort((a,b)=>score(b)-score(a))];
 state.tastes=gustosAntes;state.lastPool=pool;
 const fechaAntes=$('#planDate').value,durAntes=state.duration;
 $('#planDate').value=g.fecha;state.duration='1';
 const planes=buildPlans(pool);
 $('#planDate').value=fechaAntes;state.duration=durAntes;actualizarRango();
 const box=$('#grupoResultado');
 if(!planes.length){box.innerHTML='<p class="aviso">No encontramos eventos ni lugares reales para esa fecha en Guadalajara y Jalisco. Prueba otra fecha.</p>';return;}
 const plan=planes[0];
 box.innerHTML=`<h3>Perfect Day del grupo: ${esc(g.nombre)}</h3>
  <p class="meta">${esc(g.fecha)} · ${fmtTime(plan.start)}–${fmtTime(plan.end)} · ${esc(plan.priceLabel)}</p>
  <div class="timeline">${plan.stops.map((x,i)=>`<div class="stop"><div class="num">${i+1}</div><div><b>${fmtTime(x.start)}</b><h4>${esc(x.name)} ${x.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}</h4><p>${esc(x.categoryLabel||x.category||'')} · ${x.priceValue==null?'Precio sin publicar':'$'+x.priceValue+' p/p'}</p></div><span></span></div>`).join('')}</div>
  <button type="button" class="want" id="guardarGrupoPlan">Quiero este Perfect Day (guardar en Mi día)</button>`;
 $('#guardarGrupoPlan').onclick=async()=>{await savePlan(plan,'grupo',{companion:'amigos',people:g.miembros.length||2,destination:g.ciudad,duration:'1',days:1,activities:plan.stops.length,budgetMode:'rango',budget:'sin-limite',walk:state.walk,tastes:[...(g.preferencias||[])],date:g.fecha,endDate:g.fecha});abrirMiDia();};
 box.scrollIntoView({behavior:'smooth'});
}
/* Fin de generarPerfectDayGrupo */
$('#grupoFecha').value=hoyISO();$('#grupoFecha').min=hoyISO();
/* Inicio de alCrearGrupo */
function alCrearGrupo(e){
 e.preventDefault();
 const nombre=$('#grupoNombre').value.trim(),ciudad=$('#grupoCiudad').value.trim()||'Guadalajara',
  fecha=$('#grupoFecha').value,tu=guardarMiNombre($('#grupoTuNombre').value);
 if(nombre.length<2)return toast('Ponle nombre al plan.');
 if(!fecha||fecha<hoyISO())return toast('Elige una fecha de hoy en adelante.');
 if(tu.length<2)return toast('Escribe tu nombre.');
 const g=sanitizarGrupo({codigo:nuevoCodigo(),nombre,ciudad,fecha,miembros:[tu],propuestas:[],
  disponibilidad:{},preferencias:[...state.tastes],creadoEn:new Date().toISOString()});
 guardarGrupo(g);toast('💛 Grupo creado. Comparte el enlace de invitación con tus amigos.');
}
/* Fin de alCrearGrupo */
$('#grupoCrear').addEventListener('submit',alCrearGrupo);
/* Inicio de alUnirseGrupo */
function alUnirseGrupo(e){
 e.preventDefault();
 const tu=guardarMiNombre($('#grupoNombreUnirse').value);
 const invitacion=extraerInvitacion($('#grupoCodigo').value);
 if(invitacion.grupo){
  const g=importarGrupo(invitacion.grupo,tu.length>=2?tu:'');
  toast(tu.length>=2?`💛 ¡Ya estás dentro de "${g.nombre}"!`:`Aquí está "${g.nombre}". Dime tu nombre para unirte.`);
  return;
 }
 if(invitacion.codigo){
  const g=leerGrupos()[invitacion.codigo];
  if(g){
   if(tu.length>=2&&!g.miembros.includes(tu)&&g.miembros.length<30)g.miembros.push(tu);
   guardarGrupo(g);toast(`💛 Salida encontrada: "${g.nombre}".`);return;
  }
  toast('Con solo el código no alcanzo a ver esa salida en este dispositivo. Pídele a tu grupo el enlace completo de invitación y pégalo aquí: con eso entras de inmediato.');
  return;
 }
 toast('Pega el enlace completo de invitación que te compartieron, o el código de la salida.');
}
/* Fin de alUnirseGrupo */
$('#grupoUnirse').addEventListener('submit',alUnirseGrupo);
$('#heroAmigos').onclick=()=>$('#amigos').scrollIntoView({behavior:'smooth'});
$('#heroMiDia').onclick=abrirMiDia;
/* Inicio de initPerfectDayExtra */
(function initPerfectDayExtra(){
 pintarBarraMiDia();pintarMiDia();
 miNombreGrupo=miNombreGuardado();
 if(miNombreGrupo){$('#grupoTuNombre').value=miNombreGrupo;$('#grupoNombreUnirse').value=miNombreGrupo;}
 const invitacion=extraerInvitacion(location.hash);
 const codigo=new URLSearchParams(location.search).get('grupo');
 if(invitacion.grupo){
  const g=importarGrupo(invitacion.grupo,miNombreGrupo);
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  toast(miNombreGrupo?`💛 ¡Ya estás dentro de "${g.nombre}"!`:`Te invitaron a "${g.nombre}". Dime tu nombre para unirte.`);
  setTimeout(()=>$('#amigos').scrollIntoView({behavior:'smooth'}),300);
 }else if(codigo){
  $('#grupoCodigo').value=codigo.toUpperCase();
  const g=leerGrupos()[codigo.toUpperCase()];
  if(g){grupoActual=g;pintarGrupo();}
  else toast('Ese enlace solo trae el código y la salida aún no está en este dispositivo. Pídele a tu grupo el enlace completo de invitación y pégalo aquí abajo.');
  setTimeout(()=>$('#amigos').scrollIntoView({behavior:'smooth'}),300);
 }
 if(location.hash==='#mi-dia')abrirMiDia();
})();
/* Fin de initPerfectDayExtra */

/* ===== v19 Perfect Day: asistencia y calificación al terminar, espacio
   publicitario propio y auto-actualización JSON =====
   Worker base: la misma URL Cloudflare existente de js/push-client.js
   (CLOUDFLARE_PUSH_URL). Sin login ni base de datos propia: si el Worker
   no responde, asistencia/calificación/actividad quedan en localStorage. */
const WORKER_BASE='https://cintia.weapon276.workers.dev';
const ASISTENCIAS_KEY='2dtoday_asistencias_v1';
const CALIFICACIONES_KEY='2dtoday_calificaciones_v1';
const ACTIVIDAD_KEY='2dtoday_actividad_v1';
let planEnCalificacion=null;
const respuestasAsistencia={}; /* itemId -> {asistio:boolean|null, estrellas:number} */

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

/* Inicio de actividadYaPreguntada */
function actividadYaPreguntada(planId,itemId){
  return leerListaLocalPD(ASISTENCIAS_KEY)
    .some(a=>String(a.planId)===String(planId)&&String(a.itemId)===String(itemId));
}
/* Fin de actividadYaPreguntada */
/* Inicio de planYaTermino */
/* Un plan terminó si todas sus actividades tienen fecha/hora ya pasada. */
function planYaTermino(pl,ahora=new Date()){
  const stops=pl.stops||[];if(!stops.length)return false;
  return stops.every(x=>{
    const fecha=x.planDate||x.start_date||pl.answers?.date;
    if(!fecha)return false;
    const finMin=x.end??((x.start??720)+(x.duration||75));
    const fin=new Date(`${fecha}T${fmtTime(finMin)}:00`);
    return !isNaN(fin)&&fin<ahora;
  });
}
/* Fin de planYaTermino */
/* Inicio de abrirModalAsistencia */
/* Modal "¿Asististe al evento? ¿Qué tal te pareció?" por actividad.
   Sin asistencia no se califica: las estrellas se activan solo con "Sí, asistí". */
function abrirModalAsistencia(pl){
  const modal=$('#modalAsistencia'),lista=$('#modalAsistenciaLista');
  if(!modal||!lista||!(pl.stops||[]).length)return;
  planEnCalificacion=pl;
  Object.keys(respuestasAsistencia).forEach(k=>delete respuestasAsistencia[k]);
  lista.innerHTML=pl.stops.map((x,i)=>`
   <div class="asistencia-item" data-item="${esc(String(x.id))}">
    <h3>${i+1}. ${esc(x.name)}</h3>
    <p class="note" style="margin:0">${esc(x.planDate||x.start_date||'')} ${x.start!=null?'· '+fmtTime(x.start):''}${x.venue_name?' · '+esc(x.venue_name):''}</p>
    <p style="margin:10px 0 0;font-weight:800">¿Asististe al evento?</p>
    <div class="asistencia-opciones" role="group" aria-label="¿Asististe a ${esc(x.name)}?">
      <button type="button" data-asistio="si" aria-pressed="false">Sí, asistí</button>
      <button type="button" data-asistio="no" class="no" aria-pressed="false">No fui</button>
    </div>
    <p style="margin:6px 0 0;font-weight:800">¿Qué tal te pareció?</p>
    <div class="rate-asistencia" role="radiogroup" aria-label="Calificación de ${esc(x.name)} de 1 a 5 estrellas">
      ${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" role="radio" aria-checked="false" aria-label="${n} estrella(s)" disabled>★</button>`).join('')}
    </div>
   </div>`).join('');
  lista.querySelectorAll('.asistencia-item').forEach(item=>{
    const id=item.dataset.item;respuestasAsistencia[id]={asistio:null,estrellas:0};
    item.querySelectorAll('[data-asistio]').forEach(b=>b.onclick=()=>{
      const asistio=b.dataset.asistio==='si';
      respuestasAsistencia[id].asistio=asistio;
      if(!asistio)respuestasAsistencia[id].estrellas=0;
      item.querySelectorAll('[data-asistio]').forEach(x=>{
        x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b);});
      item.querySelectorAll('[data-star]').forEach(x=>{
        x.disabled=!asistio;
        x.classList.toggle('on',asistio&&+x.dataset.star<=respuestasAsistencia[id].estrellas);
        x.setAttribute('aria-checked',asistio&&+x.dataset.star===respuestasAsistencia[id].estrellas);});
    });
    item.querySelectorAll('[data-star]').forEach(b=>b.onclick=()=>{
      if(respuestasAsistencia[id].asistio!==true)return; /* sin asistencia no califica */
      respuestasAsistencia[id].estrellas=+b.dataset.star;
      item.querySelectorAll('[data-star]').forEach(x=>{
        x.classList.toggle('on',+x.dataset.star<=respuestasAsistencia[id].estrellas);
        x.setAttribute('aria-checked',+x.dataset.star===respuestasAsistencia[id].estrellas);});
    });
  });
  modal.hidden=false;
  $('#modalAsistenciaGuardar').focus();
}
/* Fin de abrirModalAsistencia */
/* Inicio de cerrarModalAsistencia */
function cerrarModalAsistencia(){const m=$('#modalAsistencia');if(m)m.hidden=true;planEnCalificacion=null;}
/* Fin de cerrarModalAsistencia */
/* Inicio de guardarAsistenciaYCalificacion */
/* Guarda asistencia + calificación compartida y publica al Worker con respaldo. */
async function guardarAsistenciaYCalificacion(){
  const pl=planEnCalificacion;if(!pl)return cerrarModalAsistencia();
  const nombre=miNombreGuardado()||'Visitante',fecha=new Date().toISOString();
  const asistencias=leerListaLocalPD(ASISTENCIAS_KEY);
  const calificaciones=leerListaLocalPD(CALIFICACIONES_KEY);
  let calificadas=0,sinResponder=0;
  for(const x of pl.stops||[]){
    const r=respuestasAsistencia[String(x.id)]||{asistio:null,estrellas:0};
    if(r.asistio===null){sinResponder++;continue;}
    const registro={planId:pl.id,itemId:String(x.id),itemNombre:x.name,
      asistio:r.asistio,estrellas:r.asistio?r.estrellas:0,nombre,fecha};
    const i=asistencias.findIndex(a=>String(a.planId)===String(pl.id)&&String(a.itemId)===String(x.id));
    if(i>=0)asistencias[i]=registro;else asistencias.unshift(registro);
    if(r.asistio&&r.estrellas>=1){
      calificadas++;
      calificaciones.unshift({itemId:String(x.id),itemNombre:x.name,
        estrellas:r.estrellas,nombre,fecha});
      try{await workerFetchPD('/calificaciones',{method:'POST',body:JSON.stringify(
        {itemId:String(x.id),estrellas:r.estrellas,nombre})});}catch{}
      await registrarActividadPD('calificó',x);
    }else if(r.asistio){
      await registrarActividadPD('asistió a',x);
    }
  }
  guardarListaLocalPD(ASISTENCIAS_KEY,asistencias);
  guardarListaLocalPD(CALIFICACIONES_KEY,calificaciones);
  cerrarModalAsistencia();
  toast(calificadas?`💛 ¡Gracias! Tus estrellas ya cuentan en el promedio de ${calificadas} actividad(es).`
    :sinResponder?'Guardado. Cuando quieras, termina de contar cómo te fue.':'Guardado, ¡gracias por contar!');
  pintarMiDia();
}
/* Fin de guardarAsistenciaYCalificacion */
/* Inicio de revisarPlanesTerminados */
/* Al abrir Perfect Day, si un plan ya pasó y no se ha preguntado, se ofrece calificar. */
function revisarPlanesTerminados(){
  const pendiente=leerMiDia().find(pl=>planYaTermino(pl)&&
    (pl.stops||[]).some(x=>!actividadYaPreguntada(pl.id,x.id)));
  if(pendiente)setTimeout(()=>{if($('#modalAsistencia')?.hidden)abrirModalAsistencia(pendiente);},900);
}
/* Fin de revisarPlanesTerminados */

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
    box.innerHTML='<p class="slot-titulo">Espacio publicitario disponible</p><a href="../legal/contacto.html">Anúnciate aquí</a>';
  }
}
/* Fin de pintarSlotPublicitarioPD */
/* Inicio de autoActualizarPerfectDay */
/* Re-fetch no-store cada 60 s y al volver a la pestaña de los JSON que usa
   esta página; si cambiaron y hay planes en pantalla, se repintan sin recargar. */
const JSON_PERFECTDAY=['eventos.json','lugares.json','carreras.json','publicidad.json','escapadas.json','rutas-de-comida.json'];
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
  const modalAbierto=!$('#modalAsistencia')?.hidden;
  if(resultadosVisibles&&!modalAbierto)$('#pdForm').requestSubmit();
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
  revisarPlanesTerminados();
  $('#modalAsistenciaCerrar')?.addEventListener('click',cerrarModalAsistencia);
  $('#modalAsistenciaGuardar')?.addEventListener('click',guardarAsistenciaYCalificacion);
  $('#modalAsistencia')?.addEventListener('click',e=>{if(e.target.id==='modalAsistencia')cerrarModalAsistencia();});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('#modalAsistencia')?.hidden)cerrarModalAsistencia();});
})();
/* Fin de initPerfectDayV19 */
