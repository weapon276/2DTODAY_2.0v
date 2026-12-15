/* Perfect Day 2DTODAY: planes con datos reales, sin inventar lugares/precios. */
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const state={step:1,companion:'familia',people:4,destination:'Guadalajara',duration:'1',days:2,activities:4,budgetMode:'rango',budget:700,walk:'normal',tastes:new Set(['arte','gastronomia','familiar']),plans:[],featured:0,filter:'todos',userCoords:null};
const TASTES=[['musica','Música'],['gastronomia','Gastronomía'],['arte','Arte y cultura'],['teatro','Teatro'],['noche','Vida nocturna'],['deportes','Deportes'],['festivales','Festivales'],['aire','Aire libre'],['historia','Historia'],['cine','Cine'],['familiar','Familiar'],['gratis','Gratis']];
const tasteBox=$('#tasteOptions');
tasteBox.innerHTML=TASTES.map(([k,l])=>`<button type="button" data-taste="${k}" class="${state.tastes.has(k)?'selected':''}">${l}</button>`).join('');
tasteBox.addEventListener('click',e=>{const b=e.target.closest('[data-taste]');if(!b)return;const k=b.dataset.taste;state.tastes.has(k)?state.tastes.delete(k):state.tastes.add(k);b.classList.toggle('selected',state.tastes.has(k));});
$('#selectAllTastes').onclick=()=>{state.tastes=new Set(TASTES.map(x=>x[0]));$$('#tasteOptions button').forEach(b=>b.classList.add('selected'));};
function single(id,key,parse=v=>v){$(id).addEventListener('click',e=>{const b=e.target.closest('button[data-value]');if(!b)return;$$(id+' button').forEach(x=>x.classList.toggle('selected',x===b));state[key]=parse(b.dataset.value);
 if(id==='#durationOptions')$('#daysWrap').hidden=state.duration==='1';
 if(id==='#budgetMode'){$('#budgetOptions').style.display=state.budgetMode==='rango'?'grid':'none';$('#exactWrap').hidden=state.budgetMode!=='exacto';}
});}
single('#companionOptions','companion');single('#destinationOptions','destination');single('#durationOptions','duration');
single('#budgetMode','budgetMode');single('#budgetOptions','budget',v=>v==='sin-limite'?Infinity:+v);single('#walkOptions','walk');
$$('[data-counter]').forEach(b=>b.onclick=()=>{const k=b.dataset.counter;const limits={people:[1,30],days:[2,14],activities:[1,8]};state[k]=Math.min(limits[k][1],Math.max(limits[k][0],state[k]+ +b.dataset.delta));$('#'+k+'Out').textContent=state[k];});
function showStep(n){state.step=Math.min(4,Math.max(1,n));$$('.step').forEach(s=>s.classList.toggle('active',+s.dataset.step===state.step));$('#progressBar').style.width=(state.step*25)+'%';window.scrollTo({top:0,behavior:'smooth'});}
$$('[data-next]').forEach(b=>b.onclick=()=>showStep(state.step+1));$$('[data-back]').forEach(b=>b.onclick=()=>showStep(state.step-1));
const today=new Date();$('#planDate').value=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
$('#useLocation').onclick=()=>{if(!navigator.geolocation)return $('#locationMsg').textContent='Tu dispositivo no tiene geolocalización.';
 navigator.geolocation.getCurrentPosition(p=>{state.userCoords=[p.coords.longitude,p.coords.latitude];const inJalisco=p.coords.latitude>18.8&&p.coords.latitude<22.9&&p.coords.longitude>-105.8&&p.coords.longitude<-101.4;
  if(inJalisco){state.destination='Guadalajara';$$('#destinationOptions button').forEach(b=>b.classList.toggle('selected',b.dataset.value==='Guadalajara'));}
  $('#locationMsg').textContent=inJalisco?'Ubicación detectada en Jalisco. Te armamos planes en Guadalajara y Jalisco.':'Ubicación detectada. Por ahora los datos completos de 2DTODAY son de Guadalajara y Jalisco; elige Guadalajara para ver planes reales.';
 },()=>$('#locationMsg').textContent='No se pudo obtener tu ubicación. Elige tu destino.');};

async function loadJson(name){try{const r=await fetch('../'+name);return r.ok?await r.json():[]}catch{return[]}}
function priceOf(item){
 if(Number.isFinite(+item.price)&&String(item.price).trim()!=='')return +item.price;
 const m=String(item.summary||'').match(/\$\s?([\d,]+(?:\.\d+)?)\s*(?:MXN|pesos)?/i);return m?+m[1].replace(/,/g,''):null;
}
function norm(item,source){return {...item,source,lat:+item.latitude,lng:+item.longitude,priceValue:priceOf(item),image:imgSegura(item.image_url)}}
function hav(a,b){const R=6371,r=x=>x*Math.PI/180;const dLa=r(b.lat-a.lat),dLo=r(b.lng-a.lng);const h=Math.sin(dLa/2)**2+Math.cos(r(a.lat))*Math.cos(r(b.lat))*Math.sin(dLo/2)**2;return 2*R*Math.asin(Math.sqrt(h));}
const tasteRules={musica:['concierto','música','musica','festival'],gastronomia:['comida','restaurante','taquer','birrier','cantina','gastronom','cata','tortas'],arte:['museum','art_gallery','arts_centre','museo','arte','galer'],teatro:['theatre','teatro','ballet','ópera','opera'],noche:['noche','cantina','bar','concierto','stand'],deportes:['stadium','carrera','deporte','estadio'],festivales:['festival','bazar'],aire:['park','parque','zoo','aquarium','aire'],historia:['museum','monument','memorial','historia','patrimonio'],cine:['movie_theater','cine'],familiar:['kids','familia','niño','acuario','zoo','parque'],gratis:['gratis','entrada libre']};
function score(item){
 const text=`${item.category} ${item.categoryLabel||''} ${item.name} ${item.summary||''}`.toLowerCase();let s=0;
 for(const t of state.tastes)if((tasteRules[t]||[]).some(k=>text.includes(k)))s+=3;
 if(state.companion==='familia'&&(item.audience?.kids||/familia|niño|acuario|zoo/.test(text)))s+=2;
 if(state.companion==='pareja'&&/theatre|teatro|museum|museo|arte|cata/.test(text))s+=2;
 if(state.companion==='amigos'&&/festival|concierto|cantina|noche/.test(text))s+=2;
 if(state.companion==='solo'&&/museum|museo|library|biblioteca|arte/.test(text))s+=2;
 if(item.is_sponsored)s+=0.35; // sugerencia ligera, siempre etiquetada Patrocinado
 if(item.source==='evento')s+=1;
 return s;
}
function durationOf(item){const c=item.category;if(c==='museum'||c==='art_gallery'||c==='arts_centre')return 90;if(c==='theatre'||c==='movie_theater')return 120;if(c==='rutas_comida')return 75;if(c==='park')return 60;if(item.source==='carrera')return 90;return 75;}
function fmtTime(min){return `${String(Math.floor(min/60)%24).padStart(2,'0')}:${String(min%60).padStart(2,'0')}`}
function slotOf(min){return min<12*60?'manana':min<17*60?'mediodia':min<20*60?'tarde-noche':'noche'}
function slotLabel(s){return {manana:'Mañana',mediodia:'Mediodía','tarde-noche':'Tarde-noche',noche:'Noche'}[s]||s}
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
  let t=starts[v];const timeline=stops.map((stop,i)=>{const dur=durationOf(stop);const travel=i?hav(stops[i-1],stop):0;const travelMin=i?Math.max(5,Math.round(travel/(state.walk==='poco'?28:5)*60)):0;if(i)t+=travelMin;const row={...stop,start:t,end:t+dur,duration:dur,travelKm:travel,travelMin};t+=dur;return row;});
  const known=timeline.filter(x=>x.priceValue!==null);const total=known.reduce((a,x)=>a+x.priceValue,0);
  plans.push({id:'pd-'+Date.now()+'-'+v,stops:timeline,start:timeline[0].start,end:timeline.at(-1).end,slot:slotOf(timeline[0].start),priceKnown:known.length,priceTotal:total,priceLabel:known.length===timeline.length?(total===0?'Gratis':`$${total.toLocaleString('es-MX')} p/p`):known.length?`Desde $${total.toLocaleString('es-MX')} p/p + paradas sin precio`:'Precio sin publicar'});
 }
 return plans;
}
let map=null,markers=[];
async function drawMap(plan){
 const el=$('#pdMap');if(!el||!window.maplibregl)return;
 if(!map){const base=await fetchLibertyStyle();map=new maplibregl.Map({container:'pdMap',style:to2dtodayStyle(base),center:[plan.stops[0].lng,plan.stops[0].lat],zoom:13,attributionControl:true});map.addControl(new maplibregl.NavigationControl(),'top-left');await new Promise(r=>map.once('load',r));}
 markers.forEach(m=>m.remove());markers=[];
 const coords=plan.stops.map(s=>[s.lng,s.lat]);const data={type:'Feature',geometry:{type:'LineString',coordinates:coords},properties:{}};
 if(map.getSource('pd-route'))map.getSource('pd-route').setData(data);else map.addSource('pd-route',{type:'geojson',data});
 if(!map.getLayer('pd-route-line'))map.addLayer({id:'pd-route-line',type:'line',source:'pd-route',paint:{'line-color':'#E91E63','line-width':4,'line-dasharray':[2,1.6]}});
 plan.stops.forEach((s,i)=>{const d=document.createElement('div');d.className='pd-pin'+(s.is_sponsored?' sponsored-pin':'');d.textContent=i+1;d.title=s.name;markers.push(new maplibregl.Marker({element:d}).setLngLat([s.lng,s.lat]).addTo(map));});
 const b=coords.reduce((bb,c)=>bb.extend(c),new maplibregl.LngLatBounds(coords[0],coords[0]));map.fitBounds(b,{padding:55,maxZoom:15});
 setTimeout(()=>map.resize(),80);
}
function planTitle(plan){return plan.stops.map(s=>s.name).join(' + ')}
function savePlan(plan){
 const key='2dtoday_perfectday_plans_v1';let saved=[];try{saved=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
 saved.unshift({savedAt:new Date().toISOString(),answers:{...state,tastes:[...state.tastes],date:$('#planDate').value},plan});localStorage.setItem(key,JSON.stringify(saved.slice(0,20)));
 let favs=[];try{favs=JSON.parse(localStorage.getItem('2dtoday_favorites_v1')||'[]')}catch{}
 for(const s of plan.stops)if(!favs.some(f=>String(f.id)===String(s.id)))favs.push({id:s.id,title:s.name,dateISO:s.start_date?`${s.start_date}T${s.start_time||'12:00'}:00-06:00`:null,venue:s.venue_name||'',lat:s.lat,lng:s.lng,url:s.url||'',eventData:s});
 localStorage.setItem('2dtoday_favorites_v1',JSON.stringify(favs));
 const t=document.createElement('div');t.className='toast';t.textContent='💛 Plan guardado en tus favoritos';document.body.appendChild(t);setTimeout(()=>t.remove(),3200);
}
function renderResults(){
 const box=$('#results');box.hidden=false;
 const companionLabel={solo:'Solo yo',pareja:'En pareja',amigos:'Con amigos',familia:'En familia'}[state.companion];
 if(!state.plans.length){box.innerHTML=`<div class="empty"><h2>Todavía no tenemos planes reales para ${esc(state.destination)}</h2><p>2DTODAY tiene datos completos de Guadalajara y Jalisco. No inventamos lugares, horarios ni precios para otras ciudades.</p><button class="want" style="max-width:360px" onclick="document.querySelector('[data-value=Guadalajara]').click();document.getElementById('pdForm').requestSubmit()">Ver planes en Guadalajara</button></div>`;box.scrollIntoView({behavior:'smooth'});return;}
 const plan=state.plans[state.featured];
 const filtered=state.plans.map((p,i)=>({...p,index:i})).filter(p=>state.filter==='todos'||p.slot===state.filter||(state.filter==='tarde-noche'&&(p.slot==='tarde-noche'||p.slot==='noche')));
 box.innerHTML=`
 <div class="results-head"><h2>Tus planes en ${esc(state.destination)}</h2><p>${state.plans.length} planes con horarios, paradas y precio por persona. Elige uno y guárdalo en tu día.</p>
 <div class="chips"><span class="chip">${companionLabel} · ${state.people}</span><span class="chip">${state.activities} actividades</span><span class="chip">${state.budgetMode==='gratis'?'Gratis':state.budget===Infinity?'Sin límite':'Hasta $'+state.budget}</span><span class="chip">${esc($('#planDate').value)}</span><button class="chip" id="changeAnswers">Cambiar respuestas</button></div></div>
 <article class="featured"><div class="featured-body"><span class="tag">Hecho a tu medida</span><h3>${esc(planTitle(plan))}</h3>
 <p class="meta">◷ ${fmtTime(plan.start)}–${fmtTime(plan.end)} · ${plan.stops.length} paradas · ${esc(plan.priceLabel)}</p>
 <p>Empiezas a las ${fmtTime(plan.start)} en ${esc(plan.stops[0].name)}${plan.stops.length>1?' y sigues con '+esc(plan.stops.slice(1).map(s=>s.name).join(', '))+'.':'.'}</p>
 <div class="timeline">${plan.stops.map((s,i)=>`${i?`<div class="travel">🚶 ${s.travelMin} min ${state.walk==='poco'?'en transporte':'a pie'} · ${s.travelKm.toFixed(1).replace('.',',')} km</div>`:''}<div class="stop"><div class="num">${i+1}</div><div><b>${fmtTime(s.start)}</b><h4>${esc(s.name)} ${s.is_sponsored?'<span class="sponsored">Patrocinado</span>':''}</h4><p>${esc(s.categoryLabel||s.category||'Parada')} · ~${s.duration} min${s.venue_name?' · '+esc(s.venue_name):''}</p><p>${s.priceValue===null?'Precio sin publicar':'$'+s.priceValue.toLocaleString('es-MX')+' p/p'}</p></div>${s.image?`<img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'<span></span>'}</div>`).join('')}</div>
 <button class="want" id="wantPlan">Quiero este plan →</button></div>
 <div class="map-wrap"><div id="pdMap"></div><span class="map-note">Ruta · ${plan.stops.length} paradas</span></div></article>
 <div class="more-head"><h2>Más planes para ese día</h2><div class="filters">${[['todos','Todos'],['manana','Mañana'],['tarde-noche','Tarde-noche'],['noche','Noche'],['mediodia','Mediodía']].map(([k,l])=>`<button data-filter="${k}" class="${state.filter===k?'active':''}">${l}</button>`).join('')}</div></div>
 <div class="cards">${filtered.map(p=>`<article class="plan-card"><div class="photo">${p.stops[0].image?`<img src="${esc(p.stops[0].image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<span class="slot">◷ ${slotLabel(p.slot)} · ${fmtTime(p.start)}–${fmtTime(p.end)}</span></div><div class="plan-body"><h3>${esc(planTitle(p))}</h3>${p.stops.map((s,i)=>`<div class="mini-stop"><b>${i+1}</b><div>${esc(s.name)} ${s.is_sponsored?'<span class="sponsored">Patrocinado</span>':''} <span>${esc(s.categoryLabel||s.category||'')}</span></div></div>`).join('')}<div class="card-foot"><span>${esc(p.priceLabel)}</span><button data-plan="${p.index}">Ver plan →</button></div></div></article>`).join('')||'<p>No hay planes en ese horario con tus respuestas.</p>'}</div>`;
 $('#changeAnswers').onclick=()=>{showStep(1);$('#pdForm').scrollIntoView({behavior:'smooth'});};
 $('#wantPlan').onclick=()=>savePlan(plan);
 $$('[data-filter]').forEach(b=>b.onclick=()=>{state.filter=b.dataset.filter;renderResults();});
 $$('[data-plan]').forEach(b=>b.onclick=()=>{state.featured=+b.dataset.plan;renderResults();box.scrollIntoView({behavior:'smooth'});});
 drawMap(plan).catch(()=>{const m=$('#pdMap');if(m)m.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora; tu plan sigue disponible en la lista.</p>';});
 box.scrollIntoView({behavior:'smooth'});
}
$('#pdForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const date=$('#planDate').value;
 const [eventos,lugares,carreras,publicidad,escapadas,rutas]=await Promise.all(['eventos.json','lugares.json','carreras.json','publicidad.json','escapadas.json','rutas-de-comida.json'].map(loadJson));
 let pool=[];
 if(state.destination==='Guadalajara'){
  pool=[
   ...eventos.filter(x=>x.start_date===date).map(x=>norm(x,'evento')),
   ...lugares.map(x=>norm(x,'lugar')),
   ...carreras.filter(x=>x.start_date===date).map(x=>norm(x,'carrera')),
   ...publicidad.filter(x=>x.active!==false&&x.is_sponsored).map(x=>norm(x,'patrocinado')),
   ...escapadas.filter(x=>x.active!==false&&x.is_sponsored&&/jalisco|guadalajara/i.test(`${x.destination_state||''} ${x.destination_city||''} ${x.venue_city||''}`)).map(x=>norm(x,'escapada')),
   ...rutas.filter(x=>x.active!==false).flatMap(r=>(r.stops||[]).map(s=>norm({...s,category:'rutas_comida',categoryLabel:'Ruta de comida'},'ruta-comida')))
  ].filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&x.name);
  const limit=state.budgetMode==='gratis'?0:state.budgetMode==='exacto'?(+$('#exactBudget').value||Infinity):state.budget;
  pool=pool.filter(x=>x.priceValue===null||x.priceValue<=limit);
  // Patrocinados: máximo una sugerencia ligera por plan se logra por score bajo;
  // si el único patrocinado no encaja con gustos, no domina el ranking.
 }
 state.plans=buildPlans(pool);state.featured=0;state.filter='todos';renderResults();
});
