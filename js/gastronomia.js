/* Gastronomía 2DTODAY: restaurantes y Gastronomía.
   Fuentes: ../rutas-de-comida.json y los lugares de comida de
   ../publicidad.json. Si todavía no hay lugares se muestra un estado vacío
   neutro; nunca se inventan restaurantes, precios, horarios ni reseñas.
   Las reseñas y calificaciones van al Worker compartido de 2DTODAY y,
   si no responde, quedan guardadas para mostrarse aquí (localStorage). */
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
import { detectFestiveTheme, applyFestiveTheme, getCurrentFestiveTheme } from "./festivos.js"; // v28
import { iniciarActualizacionApp } from "./actualizacion.js"; // v28
applyFestiveTheme(detectFestiveTheme());
iniciarActualizacionApp(new URL("../sw.js", import.meta.url).href);
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const MI_DIA_KEY='2dtoday_mi_dia_v1';
const RESENAS_KEY='2dtoday_resenas_v1';
const RESENAS_KEY_ANTERIOR='2dtoday_resenas_borrador_v1';
let lugares=[],map=null,calificacion=0;

/* Inicio de loadJson */
async function loadJson(name){try{const r=await fetch('../'+name,{cache:'no-cache'});return r.ok?await r.json():[]}catch{return[]}}
/* Fin de loadJson */
const esGastro=x=>/comida|restaurante|taquer|birrier|cantina|gastronom|pizza|hamburgues|mariscos|caf[eé]|cocina|tortas|bar\b/i
  .test(`${x.category||''} ${x.categoryLabel||''} ${x.name||''} ${x.summary||''} ${x.cuisine||x.cocina||''}`);

/* Inicio de coordenadasValidasGastro */
/* "" no es coordenada (+"" === 0): sin pin, nunca en 0,0. */
function coordenadasValidasGastro(latitud,longitud){
  const textoLat=String(latitud??'').trim(),textoLng=String(longitud??'').trim();
  if(!textoLat||!textoLng)return{lat:null,lng:null};
  const lat=Number(textoLat),lng=Number(textoLng);
  return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=14&&lat<=33&&lng>=-119&&lng<=-86
    ?{lat,lng}:{lat:null,lng:null};
}
/* Fin de coordenadasValidasGastro */
/* Inicio de normalizar */
function normalizar(x,rutaNombre){
  const fotos=[x.image_url,x.photo,x.foto,...(Array.isArray(x.photos)?x.photos:[]),...(Array.isArray(x.gallery)?x.gallery:[]),...(Array.isArray(x.galeria)?x.galeria:[])]
    .map(f=>imgSegura(typeof f==='string'?f:(f&&f.url))).filter(Boolean);
  return {
    id:String(x.id||x.name||''),name:x.name||'',ruta:rutaNombre||x.route_name||x.ruta||'',
    zona:x.zone||x.zona||x.venue_name||'',ciudad:x.venue_city||x.city||x.ciudad||'',
    ...coordenadasValidasGastro(x.latitude??x.lat,x.longitude??x.lng),
    rating:Number.isFinite(+x.rating)?+x.rating:(Number.isFinite(+x.stars)?+x.stars:null),
    reviewsCount:Number.isFinite(+x.reviews_count)?+x.reviews_count:(Number.isFinite(+x.reviews)?+x.reviews:null),
    editorial:x.editorial_review||x.resena_editorial||x.editorial||'',
    summary:x.summary||x.description||x.descripcion||'',
    cocina:x.cuisine||x.cocina||'',direccion:x.address||x.direccion||'',
    ticket:x.ticket||x.price_label||(x.price!==undefined&&x.price!==''?x.price:''),
    horario:typeof x.hours==='string'?x.hours:(x.horario||x.opening_hours||''),
    hours:(x.hours&&typeof x.hours==='object')?x.hours:null,
    dias:Array.isArray(x.dias)?x.dias:(Array.isArray(x.days)?x.days:[]),
    telefono:String(x.telefono||x.phone||x.contacto_telefono||''),
    whatsapp:String(x.whatsapp||''),
    web:(x.web||x.website||''),
    redes:(x.redes&&typeof x.redes==='object')?x.redes:{},
    url:x.url||'',fotos:[...new Set(fotos)],is_sponsored:true,raw:x
  };
}
/* Fin de normalizar */
/* Inicio de estrellas */
function estrellas(r,count){
  if(r===null||r===undefined)return '<span class="stars"><small>Sin calificación publicada todavía</small></span>';
  const full=Math.round(r);
  return `<span class="stars" role="img" aria-label="${r} de 5 estrellas">${'★'.repeat(full)}<span class="off">${'★'.repeat(5-full)}</span> <small>${r.toFixed(1)}${count?` · ${count} reseña(s)`:''}</small></span>`;
}
/* Fin de estrellas */
/* Inicio de toast */
function toast(msg){const t=document.createElement('div');t.className='toast';t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),3600);}
/* Fin de toast */
/* Inicio de leerMiDia */
function leerMiDia(){try{return JSON.parse(localStorage.getItem(MI_DIA_KEY)||'[]')}catch{return[]}}
/* Fin de leerMiDia */
/* Inicio de pintarBarraMiDia */
function pintarBarraMiDia(){
  const planes=leerMiDia(),bar=$('#miDiaBar');
  bar.hidden=!planes.length;
  if(planes.length)bar.innerHTML=`<span><span class="ms" aria-hidden="true">favorite</span> Mi día · ${planes.length} plan(es)</span><a href="../perfectday/#mi-dia">Ver mi día</a>`;
}
/* Fin de pintarBarraMiDia */
/* Inicio de agregarAMiDia */
function agregarAMiDia(lugar){
  const planes=leerMiDia();
  const stop={id:lugar.id,name:lugar.name,venue_name:lugar.zona,venue_city:lugar.ciudad,lat:lugar.lat,lng:lugar.lng,
    latitude:lugar.lat,longitude:lugar.lng,category:'rutas_comida',categoryLabel:'Gastronomía',image:lugar.fotos[0]||'',
    image_url:lugar.fotos[0]||'',url:lugar.url,is_sponsored:true,priceValue:null,start:null,duration:75};
  if(planes.length){planes[0].stops=planes[0].stops||[];if(!planes[0].stops.some(s=>String(s.id)===String(stop.id)))planes[0].stops.push(stop);planes[0].updatedAt=new Date().toISOString();}
  else planes.unshift({id:'md-'+Date.now(),title:'Mi día en Guadalajara',createdAt:new Date().toISOString(),source:'gastronomia',syncStatus:'local',answers:null,feedback:null,stops:[stop]});
  localStorage.setItem(MI_DIA_KEY,JSON.stringify(planes.slice(0,30)));
  pintarBarraMiDia();toast(`💛 ${lugar.name} se agregó a tu día`);
}
/* Fin de agregarAMiDia */
const comoLlegar=l=>`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(Number.isFinite(l.lat)&&Number.isFinite(l.lng)?`${l.lat},${l.lng}`:`${l.name} ${l.ciudad}`)}`;

/* Inicio de pintarLista */
function pintarLista(){
  const box=$('#gastroLista');
  if(!lugares.length){
    box.innerHTML=`<div class="empty"><h2>Por el momento no tenemos restaurantes disponibles</h2>
    <p>Estamos preparando esta sección con lugares para comer en Guadalajara y Jalisco.</p>
    <p>Mientras tanto, arma tu día con eventos y lugares:</p>
    <p><a class="btn-sec" style="display:inline-block" href="../perfectday/">Armar mi Perfect Day</a> <a class="btn-sec" style="display:inline-block" href="../">Ver el mapa</a></p></div>`;
    return;
  }
  box.innerHTML=`<h2>Dónde comer</h2><p class="note">${lugares.length} lugar(es) en Guadalajara y Jalisco.</p>
  <div class="gastro-grid">${lugares.map((l,i)=>`
    <button type="button" class="gastro-card" data-lugar="${i}" aria-label="Ver ficha de ${esc(l.name)}">
      <span class="photo">${l.fotos[0]?`<img src="${esc(l.fotos[0])}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</span>
      <span class="body"><span class="sponsored">Patrocinado</span><h3>${esc(l.name)}</h3>
      ${estrellasPromedio(l)}
      ${badgeAbierto(l)}
      <p>${esc([l.zona,l.ciudad].filter(Boolean).join(' · '))}</p>
      ${l.cocina?`<p>${esc(l.cocina)}</p>`:''}${l.ruta?`<p>Ruta: ${esc(l.ruta)}</p>`:''}</span>
    </button>`).join('')}</div>`;
  box.querySelectorAll('[data-lugar]').forEach(b=>b.onclick=()=>pintarFicha(lugares[+b.dataset.lugar]));
}
/* Fin de pintarLista */

/* Inicio de pintarMapa */
async function pintarMapa(l){
  const el=$('#gastroMap');if(!el||!window.maplibregl||!Number.isFinite(l.lat)||!Number.isFinite(l.lng))return;
  try{
    if(map){map.remove();map=null;}
    const base=await fetchLibertyStyle();
    map=new maplibregl.Map({container:'gastroMap',style:to2dtodayStyle(base, getCurrentFestiveTheme()),center:[l.lng,l.lat],zoom:15,attributionControl:true});
    map.addControl(new maplibregl.NavigationControl(),'top-left');
    const d=document.createElement('div');d.className='gastro-pin';d.innerHTML='<span class="ms">restaurant</span>';d.title=l.name;
    new maplibregl.Marker({element:d}).setLngLat([l.lng,l.lat]).addTo(map);
  }catch{el.innerHTML='<p style="padding:20px">No se pudo cargar el mapa ahora.</p>';}
}
/* Fin de pintarMapa */

/* Inicio de pintarFicha */
function pintarFicha(l){
  calificacion=0;
  const box=$('#gastroFicha');box.hidden=false;
  const datos=[
    ['restaurant','Cocina',l.cocina],['location_on','Zona',[l.zona,l.ciudad].filter(Boolean).join(' · ')],
    ['home_pin','Dirección',l.direccion],['payments','Ticket promedio',l.ticket],['schedule','Horario',l.horario],
    ['route','Ruta',l.ruta]
  ].filter(([, ,v])=>v!==''&&v!==null&&v!==undefined);
  box.innerHTML=`<article class="ficha">
    <div class="ficha-hero">${l.fotos[0]?`<img src="${esc(l.fotos[0])}" alt="Foto de ${esc(l.name)}" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</div>
    <div class="ficha-body">
      <span class="sponsored">Patrocinado</span>
      <h2>${esc(l.name)}</h2>
      ${estrellasPromedio(l)} ${badgeAbierto(l)}
      ${contactoNegocio(l)}
      <p class="meta">${esc([l.zona,l.ciudad].filter(Boolean).join(' · '))}</p>
      ${l.editorial?`<h3>Reseña editorial</h3><p>${esc(l.editorial)}</p>`:l.summary?`<p>${esc(l.summary)}</p>`:''}
      <div class="acciones">
        <button type="button" class="want" id="btnAgregar"><span class="ms" aria-hidden="true">favorite</span> Agregar a mi día</button>
        <a class="btn-sec" href="${comoLlegar(l)}" target="_blank" rel="noopener"><span class="ms" aria-hidden="true">directions</span> Cómo llegar</a>
        ${l.url?`<a class="btn-sec" href="${esc(l.url)}" target="_blank" rel="noopener">Sitio / redes del lugar</a>`:''}
      </div>
      <div class="ficha-grid">
        <div><h3>Datos prácticos</h3>${datos.length?`<ul class="datos">${datos.map(([icon,k,v])=>`<li><span class="ms" aria-hidden="true">${icon}</span><b>${k}</b><span>${esc(v)}</span></li>`).join('')}</ul>`:'<p class="note">Este lugar aún no publica datos prácticos.</p>'}
        ${l.fotos.length?`<h3>Fotos</h3><div class="galeria">${l.fotos.map(f=>`<img src="${esc(f)}" alt="Foto de ${esc(l.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</div>`:''}${horariosNegocio(l)}</div>
        <div><h3>Ubicación</h3>${Number.isFinite(l.lat)&&Number.isFinite(l.lng)?'<div id="gastroMap" role="img" aria-label="Mapa de '+esc(l.name)+'"></div>':'<p class="note">Sin coordenadas publicadas todavía.</p>'}</div>
      </div>
      <div id="resenasGuardadas" aria-live="polite"></div><div id="comentariosLugar" class="comentarios" aria-live="polite"><p class="note">Cargando comentarios…</p></div>
      <form class="resena-form" id="resenaForm" novalidate>
        <h3>Escribe tu reseña</h3>
        <label>Tu calificación
          <span class="rate" id="rateBox" role="radiogroup" aria-label="Calificación de 1 a 5 estrellas">
            ${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" role="radio" aria-checked="false" aria-label="${n} estrella(s)">★</button>`).join('')}
          </span></label>
        <label>Tu nombre<input type="text" id="resenaNombre" maxlength="60" autocomplete="name" placeholder="Ej. Ana"></label>
        <label>Tu reseña<textarea id="resenaTexto" maxlength="1000" placeholder="¿Qué pediste? ¿Cómo estuvo?"></textarea></label>
        <label>Foto por enlace (opcional)<input type="url" id="resenaFotoUrl" maxlength="500" placeholder="https://… enlace directo a tu foto"></label>
        <label>O elige una foto para verla aquí (opcional, máx. 3)<input type="file" id="resenaFotos" accept="image/*" multiple></label>
        <div id="resenaPreview" class="resena-preview" aria-live="polite"></div>
        <p class="note">La foto que elijas de tu galería solo se ve en vista previa aquí; para que otros la vean, pega el enlace directo de la foto.</p>
        <div id="resenaMsg" aria-live="polite"></div>
        <button type="submit" class="want">Guardar reseña</button>
      </form>
    </div></article>`;
  box.scrollIntoView({behavior:'smooth'});
  $('#btnAgregar').onclick=()=>agregarAMiDia(l);
  const rate=$('#rateBox');
  rate.addEventListener('click',e=>{const b=e.target.closest('[data-star]');if(!b)return;calificacion=+b.dataset.star;
    rate.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',+x.dataset.star<=calificacion);x.setAttribute('aria-checked',+x.dataset.star===calificacion);});});
  $('#resenaForm').addEventListener('submit',e=>guardarResenaV19(e,l));
  lugarActual=l;
  const fotoUrlInput=$('#resenaFotoUrl');
  fotoUrlInput.addEventListener('input',debounce(()=>pintarPreviewFoto(l),350));
  $('#resenaFotos').addEventListener('change',()=>pintarPreviewFoto(l));
  const nombrePrevio=nombreGuardado();if(nombrePrevio)$('#resenaNombre').value=nombrePrevio;
  pintarComentarios(l);
  pintarMapa(l);
}
/* Fin de pintarFicha */

/* Inicio de leerResenasGuardadas */
function leerResenasGuardadas(){
  const leer=clave=>{try{const v=JSON.parse(localStorage.getItem(clave)||'[]');return Array.isArray(v)?v:[]}catch{return[]}};
  const actuales=leer(RESENAS_KEY),anteriores=leer(RESENAS_KEY_ANTERIOR);
  if(!anteriores.length)return actuales;
  /* Migración suave: lo guardado antes pasa a la clave actual, sin duplicar. */
  const claveDe=r=>[r.lugar_id||r.lugar||r.lugarNombre||'',r.nombre||'',r.texto||'',r.guardadoEn||''].join('|');
  const vistas=new Set(actuales.map(claveDe));
  const normalizarEstado=r=>({...r,lugarNombre:r.lugarNombre||r.lugar_nombre||'',estado:'guardada'});
  const todas=[...actuales.map(normalizarEstado),...anteriores.filter(r=>!vistas.has(claveDe(r))).map(normalizarEstado)];
  try{localStorage.setItem(RESENAS_KEY,JSON.stringify(todas.slice(0,50)));localStorage.removeItem(RESENAS_KEY_ANTERIOR);}catch{}
  return todas;
}
/* Fin de leerResenasGuardadas */

/* Inicio de pintarResenasGuardadas */
function pintarResenasGuardadas(lugar){
  const box=$('#resenasGuardadas');if(!box)return;
  const mias=leerResenasGuardadas().filter(r=>String(r.lugar_id??r.lugar??'')===String(lugar.id)||r.lugarNombre===lugar.name);
  box.innerHTML=mias.length?`<h3>Tus reseñas guardadas en este dispositivo</h3>${mias.map(r=>`
    <article class="resena-guardada">
      ${estrellas(Number(r.calificacion)||null,0)}
      <p>${esc(r.texto||'')}</p>
      <p class="note">${esc(r.nombre||'')} · Guardada en este dispositivo</p>
    </article>`).join('')}`:'';
}
/* Fin de pintarResenasGuardadas */

/* Inicio de guardarResena */
function guardarResena(e,lugar){
  e.preventDefault();
  const nombre=$('#resenaNombre').value.trim(),texto=$('#resenaTexto').value.trim(),fotos=[...$('#resenaFotos').files];
  const msg=$('#resenaMsg');const error=t=>{msg.innerHTML=`<p class="aviso error">${esc(t)}</p>`;};
  if(!calificacion)return error('Elige una calificación de 1 a 5 estrellas.');
  if(nombre.length<2)return error('Escribe tu nombre (mínimo 2 letras).');
  if(texto.length<10)return error('Tu reseña debe tener al menos 10 caracteres.');
  if(fotos.length>3)return error('Máximo 3 fotos por reseña.');
  if(fotos.some(f=>!f.type.startsWith('image/')))return error('Las fotos deben ser imágenes.');
  /* Solo se guardan los nombres de las fotos, nunca los archivos. */
  const resena={lugar_id:lugar.id,lugar:String(lugar.id),lugarNombre:lugar.name,lugar_nombre:lugar.name,
    calificacion,nombre,texto,fotos:fotos.map(f=>f.name),
    guardadoEn:new Date().toISOString(),estado:'guardada'};
  try{
    const guardadas=leerResenasGuardadas();
    const repetida=guardadas.some(r=>String(r.lugar_id??r.lugar??'')===String(lugar.id)&&r.nombre===nombre&&r.texto===texto&&+r.calificacion===calificacion);
    if(!repetida)localStorage.setItem(RESENAS_KEY,JSON.stringify([resena,...guardadas].slice(0,50)));
  }catch{return error('No se pudo guardar tu reseña en este dispositivo. Inténtalo de nuevo.');}
  msg.innerHTML=`<p class="aviso ok">¡Gracias! Tu reseña quedó guardada.${fotos.length?' Las fotos no se guardaron en este dispositivo.':''}</p>`;
  e.target.reset();calificacion=0;$('#rateBox').querySelectorAll('button').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-checked','false');});
  pintarResenasGuardadas(lugar);
}
/* Fin de guardarResena */

(async()=>{
  const [rutas,publicidad]=await Promise.all([loadJson('rutas-de-comida.json'),loadJson('publicidad.json')]);
  const deRutas=(Array.isArray(rutas)?rutas:[]).filter(r=>r&&r.active!==false).flatMap(r=>{
    if(Array.isArray(r.stops)&&r.stops.length)return r.stops.filter(s=>s&&s.active!==false).map(s=>normalizar({...s,is_sponsored:true},r.name||r.title||''));
    return r.name?[normalizar(r,'')]:[];
  });
  const dePublicidad=(Array.isArray(publicidad)?publicidad:[])
    .filter(x=>x&&x.active!==false&&x.is_sponsored&&esGastro(x)).map(x=>normalizar(x,''));
  const vistos=new Set();
  lugares=[...deRutas,...dePublicidad].filter(l=>l.name&&!vistos.has(l.id+l.name)&&(vistos.add(l.id+l.name),true));
  pintarLista();pintarBarraMiDia();
  const wanted=new URLSearchParams(location.search).get('lugar');
  const inicial=wanted&&lugares.find(l=>String(l.id)===wanted);
  if(inicial)pintarFicha(inicial);
})();

/* ===== v19 Gastronomía: Worker compartido, promedio ponderado, comentarios,
   detalle de negocio, espacio publicitario y auto-actualización JSON =====
   Worker base: la misma URL Cloudflare existente de js/push-client.js
   (CLOUDFLARE_PUSH_URL). Sin login ni base de datos propia: si el Worker
   no responde, todo queda en localStorage con las claves compartidas. */
const WORKER_BASE='https://cintia.weapon276.workers.dev';
const CALIFICACIONES_KEY='2dtoday_calificaciones_v1';
const ACTIVIDAD_KEY='2dtoday_actividad_v1';
const NOMBRE_KEY='2dtoday_nombre_v1';
let lugarActual=null;
const calificacionesWorker={}; /* itemId -> {promedio,total} ya confirmado por el Worker */

/* Inicio de debounce */
function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};}
/* Fin de debounce */
/* Inicio de urlSegura */
function urlSegura(u){const t=String(u??'').trim();return /^https?:\/\/[^\s"'<>]+$/i.test(t)?t:'';}
/* Fin de urlSegura */
/* Inicio de nombreGuardado */
function nombreGuardado(){try{const v=JSON.parse(localStorage.getItem(NOMBRE_KEY)||'""');return typeof v==='string'?v.trim().slice(0,40):'';}catch{return '';}}
/* Fin de nombreGuardado */
/* Inicio de guardarNombre */
function guardarNombre(n){const limpio=String(n||'').trim().slice(0,40);if(limpio)try{localStorage.setItem(NOMBRE_KEY,JSON.stringify(limpio));}catch{}return limpio;}
/* Fin de guardarNombre */
/* Inicio de leerListaLocal */
function leerListaLocal(clave){try{const v=JSON.parse(localStorage.getItem(clave)||'[]');return Array.isArray(v)?v:[];}catch{return [];}}
/* Fin de leerListaLocal */
/* Inicio de guardarListaLocal */
function guardarListaLocal(clave,lista){try{localStorage.setItem(clave,JSON.stringify(lista.slice(0,200)));}catch{}}
/* Fin de guardarListaLocal */
/* Inicio de workerFetch */
/* Petición al Worker con tiempo límite: si falla o tarda, se usa el respaldo local. */
async function workerFetch(ruta,opciones={}){
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),4500);
  try{
    const r=await fetch(WORKER_BASE+ruta,{...opciones,signal:ctrl.signal,
      headers:{'Content-Type':'application/json',...(opciones.headers||{})}});
    if(!r.ok)throw new Error('Worker '+r.status);
    return await r.json().catch(()=>({}));
  }finally{clearTimeout(timer);}
}
/* Fin de workerFetch */
/* Inicio de registrarActividad */
/* Actividad para el feed: primero local (nunca se pierde) y luego al Worker. */
async function registrarActividad(accion,lugar){
  const entrada={nombre:nombreGuardado()||'Alguien',accion,itemId:String(lugar.id||''),
    itemNombre:lugar.name||'',tipo:'gastronomia',fecha:new Date().toISOString()};
  guardarListaLocal(ACTIVIDAD_KEY,[entrada,...leerListaLocal(ACTIVIDAD_KEY)]);
  try{await workerFetch('/actividad',{method:'POST',body:JSON.stringify(entrada)});}catch{}
}
/* Fin de registrarActividad */

/* Inicio de promedioPonderado */
/* Promedio general ponderado: la calificación editorial pesa por su número
   de reseñas y cada estrella de usuario suma como una reseña más.
   promedio = (rating_editorial*reviews_count + suma_usuarios)/(reviews_count+n_usuarios)
   Si el Worker ya confirmó el agregado de usuarios se usa ese (suma =
   promedio_worker*total_worker); si no, se suman las calificaciones locales.
   Nunca se suman ambos, para no contar dos veces la misma estrella. */
function promedioPonderado(l){
  const editorial=(l.rating!==null&&l.rating!==undefined&&Number.isFinite(+l.rating))?+l.rating:null;
  const pesoEditorial=editorial!==null?Math.max(0,Math.floor(+l.reviewsCount||0)):0;
  let sumaUsuarios=0,nUsuarios=0;
  const delWorker=calificacionesWorker[String(l.id)];
  if(delWorker&&Number.isFinite(+delWorker.promedio)&&+delWorker.total>0){
    nUsuarios=Math.floor(+delWorker.total);sumaUsuarios=+delWorker.promedio*nUsuarios;
  }else{
    const locales=leerListaLocal(CALIFICACIONES_KEY)
      .filter(c=>String(c.itemId)===String(l.id)&&+c.estrellas>=1&&+c.estrellas<=5);
    nUsuarios=locales.length;sumaUsuarios=locales.reduce((a,c)=>a+(+c.estrellas),0);
  }
  const denominador=pesoEditorial+nUsuarios;
  if(!denominador)return{promedio:editorial,total:pesoEditorial,nUsuarios};
  return{promedio:((editorial||0)*pesoEditorial+sumaUsuarios)/denominador,
    total:denominador,nUsuarios};
}
/* Fin de promedioPonderado */
/* Inicio de estrellasPromedio */
function estrellasPromedio(l){
  const{promedio,total,nUsuarios}=promedioPonderado(l);
  if(promedio===null||promedio===undefined)
    return '<span class="stars"><small>Sin calificación todavía · sé la primera persona en calificar</small></span>';
  return estrellas(promedio,total)+
    (nUsuarios?` <span class="promedio-detalle">incluye ${nUsuarios} calificación(es) de visitantes</span>`:'');
}
/* Fin de estrellasPromedio */
/* Inicio de cargarCalificacionWorker */
async function cargarCalificacionWorker(l){
  try{
    const d=await workerFetch('/calificaciones?itemId='+encodeURIComponent(l.id));
    if(d&&Number.isFinite(+d.promedio)&&+d.total>0)
      calificacionesWorker[String(l.id)]={promedio:+d.promedio,total:Math.floor(+d.total)};
    return true;
  }catch{return false;}
}
/* Fin de cargarCalificacionWorker */

/* Inicio de estadoAbierto */
/* Abierto ahora / Cerrado desde hours:{lunes:"09:00-18:00",...} y dias[].
   Sin horario publicado no se inventa: no se muestra distintivo. */
const DIAS_SEMANA=['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const DIAS_ETIQUETA={domingo:'Domingo',lunes:'Lunes',martes:'Martes',miercoles:'Miércoles',jueves:'Jueves',viernes:'Viernes',sabado:'Sábado'};
function normalizarDia(d){return String(d||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function estadoAbierto(l,ahora=new Date()){
  if(!l.hours||typeof l.hours!=='object')return null;
  const hoy=DIAS_SEMANA[ahora.getDay()];
  if(Array.isArray(l.dias)&&l.dias.length&&!l.dias.map(normalizarDia).includes(hoy))
    return{abierto:false,texto:'Cerrado hoy'};
  const rango=String(l.hours[hoy]||l.hours[DIAS_ETIQUETA[hoy]]||'').trim();
  const m=rango.match(/(\d{1,2}):(\d{2})\s*[-–a]\s*(\d{1,2}):(\d{2})/);
  if(!m)return rango?null:{abierto:false,texto:'Cerrado hoy'};
  const abre=+m[1]*60+(+m[2]),cierra=+m[3]*60+(+m[4]),min=ahora.getHours()*60+ahora.getMinutes();
  const abierto=cierra>abre?(min>=abre&&min<cierra):(min>=abre||min<cierra);
  return abierto?{abierto:true,texto:`Abierto ahora · cierra ${m[3].padStart(2,'0')}:${m[4]}`}
                :{abierto:false,texto:`Cerrado · abre ${m[1].padStart(2,'0')}:${m[2]}`};
}
/* Fin de estadoAbierto */
/* Inicio de badgeAbierto */
function badgeAbierto(l){
  const e=estadoAbierto(l);if(!e)return '';
  return `<span class="abierto ${e.abierto?'si':'no'}"><span class="punto" aria-hidden="true"></span>${esc(e.texto)}</span>`;
}
/* Fin de badgeAbierto */
/* Inicio de horariosNegocio */
function horariosNegocio(l){
  if(!l.hours||typeof l.hours!=='object')return '';
  const hoy=DIAS_SEMANA[new Date().getDay()];
  const filas=['lunes','martes','miercoles','jueves','viernes','sabado','domingo']
    .map(d=>`<li class="${d===hoy?'hoy':''}"><span>${DIAS_ETIQUETA[d]}${d===hoy?' (hoy)':''}</span><span>${esc(String(l.hours[d]||'Cerrado'))}</span></li>`).join('');
  return `<h3>Horarios</h3><ul class="horarios">${filas}</ul>`;
}
/* Fin de horariosNegocio */
/* Inicio de contactoNegocio */
/* Ficha tipo Google Maps: teléfono, WhatsApp, web y redes, solo si están publicados. */
function contactoNegocio(l){
  const enlaces=[];
  const tel=String(l.telefono||'').replace(/[^\d+]/g,'');
  if(tel)enlaces.push(`<a href="tel:${esc(tel)}" aria-label="Llamar a ${esc(l.name)}"><span class="ms" aria-hidden="true">call</span> ${esc(l.telefono)}</a>`);
  const wa=String(l.whatsapp||l.telefono||'').replace(/\D/g,'');
  if(l.whatsapp&&wa)enlaces.push(`<a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(l.name)}"><span class="ms" aria-hidden="true">chat</span> WhatsApp</a>`);
  const web=urlSegura(l.web);
  if(web)enlaces.push(`<a href="${esc(web)}" target="_blank" rel="noopener"><span class="ms" aria-hidden="true">language</span> Sitio web</a>`);
  Object.entries(l.redes||{}).forEach(([red,url])=>{
    const segura=urlSegura(url);if(!segura)return;
    enlaces.push(`<a href="${esc(segura)}" target="_blank" rel="noopener">${esc(red)}</a>`);
  });
  return enlaces.length?`<div class="contacto-negocio">${enlaces.join('')}</div>`:'';
}
/* Fin de contactoNegocio */

/* Inicio de normalizarResena */
/* Una sola forma para reseñas del Worker y locales (incluye el formato anterior). */
function normalizarResena(r){
  if(!r||typeof r!=='object')return null;
  const fotos=(Array.isArray(r.fotos)?r.fotos:[]).map(f=>urlSegura(typeof f==='string'?f:(f&&f.url))).filter(Boolean);
  return{itemId:String(r.itemId??r.lugar_id??r.lugar??''),itemNombre:r.itemNombre||r.lugarNombre||r.lugar_nombre||'',
    nombre:String(r.nombre||'Visitante').slice(0,60),
    estrellas:Math.max(0,Math.min(5,Math.round(+r.estrellas||+r.calificacion||0))),
    texto:String(r.texto||'').slice(0,1000),fotos,fecha:r.fecha||r.guardadoEn||''};
}
/* Fin de normalizarResena */
/* Inicio de pintarComentarios */
/* Comentarios de cada persona: Worker + locales, sin duplicar la misma reseña. */
async function pintarComentarios(l){
  const box=$('#comentariosLugar');if(!box)return;
  let delWorker=[];
  try{
    const d=await workerFetch('/resenas?itemId='+encodeURIComponent(l.id));
    delWorker=(Array.isArray(d.resenas)?d.resenas:[]).map(normalizarResena).filter(Boolean);
  }catch{/* sin Worker: se muestran las guardadas aquí */}
  const locales=leerResenasGuardadas().map(normalizarResena).filter(Boolean)
    .filter(r=>r.itemId===String(l.id)||r.itemNombre===l.name);
  const vistas=new Set(),todas=[];
  [...delWorker,...locales].forEach(r=>{
    const clave=[r.nombre,r.texto,r.estrellas].join('|');
    if(!vistas.has(clave)){vistas.add(clave);todas.push(r);}
  });
  todas.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  if(lugarActual!==l)return; /* la persona ya abrió otra ficha */
  box.innerHTML=`<h3>Comentarios (${todas.length})</h3>`+(todas.length?todas.map(r=>`
    <article class="comentario">
      <div class="quien"><span class="avatar" aria-hidden="true">${esc((r.nombre||'V').charAt(0).toUpperCase())}</span>
      <b>${esc(r.nombre)}</b>${estrellas(r.estrellas||null,0)}
      ${r.fecha?`<small class="note">${esc(String(r.fecha).slice(0,10))}</small>`:''}</div>
      ${r.texto?`<p>${esc(r.texto)}</p>`:''}
      ${r.fotos.length?`<div class="fotos-resena">${r.fotos.map(f=>`<img src="${esc(f)}" alt="Foto de la reseña de ${esc(r.nombre)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</div>`:''}
    </article>`).join('')
    :'<p class="note">Todavía no hay comentarios. Cuenta cómo te fue y ayuda a quien busca dónde comer.</p>');
}
/* Fin de pintarComentarios */
/* Inicio de pintarPreviewFoto */
/* Vista previa local: la foto elegida no se sube a ningún servidor. */
function pintarPreviewFoto(l){
  const box=$('#resenaPreview');if(!box)return;
  const url=urlSegura($('#resenaFotoUrl')?.value);
  const archivos=[...($('#resenaFotos')?.files||[])].filter(f=>f.type.startsWith('image/')).slice(0,3);
  box.innerHTML=(url?`<img src="${esc(url)}" alt="Vista previa de tu foto por enlace" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:'')
    +archivos.map(f=>`<img src="${URL.createObjectURL(f)}" alt="Vista previa de ${esc(f.name)} (solo se ve aquí)">`).join('');
}
/* Fin de pintarPreviewFoto */
/* Inicio de guardarResenaV19 */
/* Guarda reseña + estrellas: local siempre (respaldo) y al Worker si responde.
   Las estrellas del usuario entran al promedio general ponderado. */
async function guardarResenaV19(e,lugar){
  e.preventDefault();
  const nombre=$('#resenaNombre').value.trim(),texto=$('#resenaTexto').value.trim();
  const fotoUrl=urlSegura($('#resenaFotoUrl').value),archivos=[...$('#resenaFotos').files];
  const msg=$('#resenaMsg');const error=t=>{msg.innerHTML=`<p class="aviso error">${esc(t)}</p>`;};
  if(!calificacion)return error('Elige una calificación de 1 a 5 estrellas.');
  if(nombre.length<2)return error('Escribe tu nombre (mínimo 2 letras).');
  if(texto.length<10)return error('Tu reseña debe tener al menos 10 caracteres.');
  if($('#resenaFotoUrl').value.trim()&&!fotoUrl)return error('El enlace de la foto debe empezar con http:// o https://');
  if(archivos.length>3)return error('Máximo 3 fotos por reseña.');
  if(archivos.some(f=>!f.type.startsWith('image/')))return error('Las fotos deben ser imágenes.');
  guardarNombre(nombre);
  const fecha=new Date().toISOString(),fotos=fotoUrl?[fotoUrl]:[];
  const resena={itemId:String(lugar.id),itemNombre:lugar.name,lugar_id:lugar.id,lugar:String(lugar.id),
    lugarNombre:lugar.name,lugar_nombre:lugar.name,estrellas:calificacion,calificacion,
    nombre,texto,fotos,fecha,guardadoEn:fecha,estado:'guardada'};
  const guardadas=leerResenasGuardadas();
  if(!guardadas.some(r=>String(r.lugar_id??r.lugar??'')===String(lugar.id)&&r.nombre===nombre&&r.texto===texto))
    try{localStorage.setItem(RESENAS_KEY,JSON.stringify([resena,...guardadas].slice(0,50)));}catch{}
  guardarListaLocal(CALIFICACIONES_KEY,
    [{itemId:String(lugar.id),itemNombre:lugar.name,estrellas:calificacion,nombre,fecha},
     ...leerListaLocal(CALIFICACIONES_KEY)]);
  let publicado=false;
  try{
    await workerFetch('/resenas',{method:'POST',body:JSON.stringify(
      {itemId:String(lugar.id),nombre,estrellas:calificacion,texto,fotos})});
    await workerFetch('/calificaciones',{method:'POST',body:JSON.stringify(
      {itemId:String(lugar.id),estrellas:calificacion,nombre,tipo:'gastronomia',itemNombre:lugar.name})});
    publicado=true;
  }catch{/* respaldo local ya guardado */}
  await registrarActividad('calificó',lugar);
  if(publicado)await cargarCalificacionWorker(lugar);
  msg.innerHTML=`<p class="aviso ok">¡Gracias, ${esc(nombre)}! Tu reseña ${publicado?'ya se publicó':'quedó guardada y se mostrará aquí'} y tus ${calificacion} estrella(s) ya cuentan en el promedio.${archivos.length?' La foto de tu galería solo fue vista previa; para compartirla pega su enlace directo.':''}</p>`;
  e.target.reset();calificacion=0;
  $('#rateBox').querySelectorAll('button').forEach(x=>{x.classList.remove('on');x.setAttribute('aria-checked','false');});
  const preview=$('#resenaPreview');if(preview)preview.innerHTML='';
  pintarLista();pintarComentarios(lugar);
  const ficha=$('#gastroFicha .ficha-body');
  if(ficha){const actual=lugares.find(x=>String(x.id)===String(lugar.id))||lugar;
    const prom=ficha.querySelector('.stars');if(prom)prom.outerHTML=estrellasPromedio(actual);}
}
/* Fin de guardarResenaV19 */

/* Inicio de pintarSlotPublicitario */
/* Espacio propio desde espacios-publicitarios.json; si no está vendido, placeholder. */
async function pintarSlotPublicitario(){
  const box=$('#slotPublicitario');if(!box)return;
  const id=box.dataset.slot||'gastronomia';
  let slot=null;
  try{
    const datos=await loadJson('espacios-publicitarios.json');
    slot=((datos&&Array.isArray(datos.slots))?datos.slots:[]).find(x=>x&&x.id===id&&x.activo!==false);
  }catch{}
  if(slot&&slot.vendido&&(slot.imagen||slot.titulo)){
    const img=urlSegura(slot.imagen),url=urlSegura(slot.url);
    const contenido=`${img?`<img src="${esc(img)}" alt="${esc(slot.titulo||slot.anunciante||'Publicidad')}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`:''}
      ${slot.titulo?`<p class="slot-titulo">${esc(slot.titulo)}</p>`:''}
      ${slot.texto?`<p class="slot-texto">${esc(slot.texto)}</p>`:''}`;
    box.innerHTML=url?`<a href="${esc(url)}" target="_blank" rel="noopener sponsored">${contenido}</a>`:contenido;
  }else{
    box.innerHTML=`<p class="slot-titulo">Espacio publicitario disponible</p>`;
  }
}
/* Fin de pintarSlotPublicitario */
/* Inicio de cargarLugares */
/* Misma carga de la lista, reutilizable para la auto-actualización. */
async function cargarLugares(){
  const [rutas,publicidad]=await Promise.all([loadJson('rutas-de-comida.json'),loadJson('publicidad.json')]);
  const deRutas=(Array.isArray(rutas)?rutas:[]).filter(r=>r&&r.active!==false).flatMap(r=>{
    if(Array.isArray(r.stops)&&r.stops.length)return r.stops.filter(s=>s&&s.active!==false).map(s=>normalizar({...s,is_sponsored:true},r.name||r.title||''));
    return r.name?[normalizar(r,'')]:[];
  });
  const dePublicidad=(Array.isArray(publicidad)?publicidad:[])
    .filter(x=>x&&x.active!==false&&x.is_sponsored&&esGastro(x)).map(x=>normalizar(x,''));
  const vistos=new Set();
  return[...deRutas,...dePublicidad].filter(l=>l.name&&!vistos.has(l.id+l.name)&&(vistos.add(l.id+l.name),true));
}
/* Fin de cargarLugares */
/* Inicio de autoActualizarGastronomia */
/* Re-fetch no-store cada 60 s y al volver a la pestaña; repinta solo si cambió
   y nunca mientras la persona escribe su reseña. */
let huellaGastro='';
async function revisarCambiosGastro(){
  const nuevos=await cargarLugares();
  const huella=JSON.stringify(nuevos.map(l=>[l.id,l.name,l.rating,l.reviewsCount,l.fotos]));
  pintarSlotPublicitario();
  if(!huellaGastro){huellaGastro=huella;return;}
  if(huella===huellaGastro)return;
  huellaGastro=huella;lugares=nuevos;pintarLista();
  const escribiendo=document.activeElement&&$('#gastroFicha')?.contains(document.activeElement);
  if(lugarActual&&!escribiendo){
    const actualizado=lugares.find(l=>String(l.id)===String(lugarActual.id));
    if(actualizado)pintarFicha(actualizado);
  }
}
function autoActualizarGastronomia(){
  revisarCambiosGastro();
  setInterval(()=>{if(!document.hidden)revisarCambiosGastro();},60000);
  document.addEventListener('visibilitychange',debounce(()=>{if(!document.hidden)revisarCambiosGastro();},300));
}
/* Fin de autoActualizarGastronomia */
/* Inicio de initGastronomiaV19 */
(async function initGastronomiaV19(){
  pintarSlotPublicitario();
  autoActualizarGastronomia();
  /* Promedios con estrellas de visitantes desde el Worker, sin bloquear la lista. */
  const intentar=async()=>{
    if(!lugares.length)return false;
    await Promise.all(lugares.slice(0,30).map(cargarCalificacionWorker));
    pintarLista();return true;
  };
  if(!await intentar())setTimeout(intentar,1200);
})();
/* Fin de initGastronomiaV19 */
