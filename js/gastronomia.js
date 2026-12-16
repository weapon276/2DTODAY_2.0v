/* Gastronomía 2DTODAY: restaurantes y rutas de comida.
   Fuentes: ../rutas-de-comida.json y los lugares de comida de
   ../publicidad.json. Si todavía no hay lugares se muestra un estado vacío
   neutro; nunca se inventan restaurantes, precios, horarios ni reseñas.
   Las reseñas se guardan solo en este dispositivo (localStorage), sin
   cuentas ni publicación pública. */
import { fetchLibertyStyle, to2dtodayStyle } from "./map-style.js";
const $=s=>document.querySelector(s);
const esc=s=>String(s??"").replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const imgSegura=u=>(u&&/^https?:\/\//.test(u)&&!/instagram|cdninstagram|fbcdn\.net/.test(u))?u:"";
const MI_DIA_KEY='2dtoday_mi_dia_v1';
const RESENAS_KEY='2dtoday_resenas_v1';
const RESENAS_KEY_ANTERIOR='2dtoday_resenas_borrador_v1';
let lugares=[],map=null,calificacion=0;

/* Inicio de loadJson */
async function loadJson(name){try{const r=await fetch('../'+name);return r.ok?await r.json():[]}catch{return[]}}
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
      ${estrellas(l.rating,l.reviewsCount)}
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
    map=new maplibregl.Map({container:'gastroMap',style:to2dtodayStyle(base),center:[l.lng,l.lat],zoom:15,attributionControl:true});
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
      ${estrellas(l.rating,l.reviewsCount)}
      <p class="meta">${esc([l.zona,l.ciudad].filter(Boolean).join(' · '))}</p>
      ${l.editorial?`<h3>Reseña editorial</h3><p>${esc(l.editorial)}</p>`:l.summary?`<p>${esc(l.summary)}</p>`:''}
      <div class="acciones">
        <button type="button" class="want" id="btnAgregar"><span class="ms" aria-hidden="true">favorite</span> Agregar a mi día</button>
        <a class="btn-sec" href="${comoLlegar(l)}" target="_blank" rel="noopener"><span class="ms" aria-hidden="true">directions</span> Cómo llegar</a>
        ${l.url?`<a class="btn-sec" href="${esc(l.url)}" target="_blank" rel="noopener">Sitio / redes del lugar</a>`:''}
      </div>
      <div class="ficha-grid">
        <div><h3>Datos prácticos</h3>${datos.length?`<ul class="datos">${datos.map(([icon,k,v])=>`<li><span class="ms" aria-hidden="true">${icon}</span><b>${k}</b><span>${esc(v)}</span></li>`).join('')}</ul>`:'<p class="note">Este lugar aún no publica datos prácticos.</p>'}
        ${l.fotos.length>1?`<h3>Galería</h3><div class="galeria">${l.fotos.slice(1).map(f=>`<img src="${esc(f)}" alt="Foto de ${esc(l.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`).join('')}</div>`:''}</div>
        <div><h3>Ubicación</h3>${Number.isFinite(l.lat)&&Number.isFinite(l.lng)?'<div id="gastroMap" role="img" aria-label="Mapa de '+esc(l.name)+'"></div>':'<p class="note">Sin coordenadas publicadas todavía.</p>'}</div>
      </div>
      <div id="resenasGuardadas" aria-live="polite"></div>
      <form class="resena-form" id="resenaForm" novalidate>
        <h3>Escribe tu reseña</h3>
        <label>Tu calificación
          <span class="rate" id="rateBox" role="radiogroup" aria-label="Calificación de 1 a 5 estrellas">
            ${[1,2,3,4,5].map(n=>`<button type="button" data-star="${n}" role="radio" aria-checked="false" aria-label="${n} estrella(s)">★</button>`).join('')}
          </span></label>
        <label>Tu nombre<input type="text" id="resenaNombre" maxlength="60" autocomplete="name" placeholder="Ej. Ana"></label>
        <label>Tu reseña<textarea id="resenaTexto" maxlength="1000" placeholder="¿Qué pediste? ¿Cómo estuvo?"></textarea></label>
        <label>Fotos (opcional, máx. 3)<input type="file" id="resenaFotos" accept="image/*" multiple></label>
        <p class="note">Tu reseña se guarda en este dispositivo. Las fotos no se guardan.</p>
        <div id="resenaMsg" aria-live="polite"></div>
        <button type="submit" class="want">Guardar reseña</button>
      </form>
    </div></article>`;
  box.scrollIntoView({behavior:'smooth'});
  $('#btnAgregar').onclick=()=>agregarAMiDia(l);
  const rate=$('#rateBox');
  rate.addEventListener('click',e=>{const b=e.target.closest('[data-star]');if(!b)return;calificacion=+b.dataset.star;
    rate.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',+x.dataset.star<=calificacion);x.setAttribute('aria-checked',+x.dataset.star===calificacion);});});
  $('#resenaForm').addEventListener('submit',e=>guardarResena(e,l));
  pintarResenasGuardadas(l);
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
