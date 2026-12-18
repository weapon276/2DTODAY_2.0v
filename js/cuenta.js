// js/cuenta.js — Mi 2DTODAY: dashboard guardado en este dispositivo
// (rutas relativas: funciona en Laragon, GitHub Pages y Vercel).
// Las salidas en grupo viajan completas dentro del enlace de invitación
// (hash #g= con el plan codificado), así que quien lo abre se une,
// vota y propone en su copia, y comparte de vuelta su enlace actualizado.
(function () {
  "use strict";
  var CLAVE_MI_DIA = "2dtoday_mi_dia_v1";
  var CLAVE_PLANES = "2dtoday_perfectday_plans_v1";
  var CLAVE_GRUPOS = "2dtoday_grupos_v1";
  var CLAVE_RESENAS = "2dtoday_resenas_v1";
  var CLAVE_BORRADORES = "2dtoday_resenas_borrador_v1";
  var CLAVE_FAVORITOS = "2dtoday_favorites_v1";
  var CLAVE_NOMBRE = "2dtoday_nombre_v1";
  var CLAVE_CALIFICACIONES = "2dtoday_calificaciones_v1";
  var CLAVE_ASISTENCIAS = "2dtoday_asistencias_v1";
  var CLAVE_ACTIVIDAD = "2dtoday_actividad_v1";
  /* Worker base: la misma URL Cloudflare existente de js/push-client.js. */
  var WORKER_BASE = "https://cintia.weapon276.workers.dev";
  var MAX_ENLACE = 12000; // caracteres máximos del plan codificado en el hash
  var estado = { grupoCodigo: null };

  /* Inicio de $ */
  function $(id) { return document.getElementById(id); }
  /* Fin de $ */

  /* Inicio de esc */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* Fin de esc */

  /* Inicio de leerLocal */
  function leerLocal(clave) {
    try { return JSON.parse(localStorage.getItem(clave) || "null"); }
    catch (e) { return null; }
  }
  /* Fin de leerLocal */

  /* Inicio de guardarLocal */
  function guardarLocal(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); return true; }
    catch (e) { return false; }
  }
  /* Fin de guardarLocal */

  /* Inicio de comoLista */
  function comoLista(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") return Object.keys(v).map(function (k) { return v[k]; });
    return [];
  }
  /* Fin de comoLista */

  /* Inicio de miNombre */
  function miNombre() {
    var v = leerLocal(CLAVE_NOMBRE);
    return typeof v === "string" ? v.trim().slice(0, 40) : "";
  }
  /* Fin de miNombre */

  /* Inicio de guardarMiNombre */
  function guardarMiNombre(nombre) {
    var limpio = String(nombre || "").trim().slice(0, 40);
    if (limpio) guardarLocal(CLAVE_NOMBRE, limpio);
    return limpio;
  }
  /* Fin de guardarMiNombre */

  /* Inicio de hoyISO */
  function hoyISO() {
    var t = new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") +
      "-" + String(t.getDate()).padStart(2, "0");
  }
  /* Fin de hoyISO */

  /* Inicio de msg */
  function msg(id, texto, ok) {
    var el = $(id); if (!el) return;
    el.textContent = texto || "";
    el.className = "msg" + (texto ? (ok ? " ok" : " error") : "");
  }
  /* Fin de msg */

  // ---- Enlace de invitación: el plan completo viaja en el hash -----------
  /* Inicio de textoSeguro */
  function textoSeguro(v, max) {
    return typeof v === "string" ? v.trim().slice(0, max) : "";
  }
  /* Fin de textoSeguro */

  /* Inicio de numeroAcotado */
  function numeroAcotado(v, min, max) {
    if (v === null || v === undefined || typeof v === "boolean" || String(v).trim() === "") return null;
    var n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? n : null;
  }
  /* Fin de numeroAcotado */

  /* Inicio de urlSegura */
  function urlSegura(v, esImagen) {
    var u = textoSeguro(v, 500);
    if (!/^https?:\/\//i.test(u)) return "";
    if (esImagen && /instagram|cdninstagram|fbcdn\.net/i.test(u)) return "";
    return u;
  }
  /* Fin de urlSegura */

  /* Inicio de listaNombres */
  function listaNombres(v, max) {
    var salida = [];
    (Array.isArray(v) ? v : []).forEach(function (n) {
      var nombre = textoSeguro(typeof n === "string" ? n : (n && n.nombre), 40);
      if (nombre && salida.indexOf(nombre) < 0 && salida.length < max) salida.push(nombre);
    });
    return salida;
  }
  /* Fin de listaNombres */

  /* Inicio de sanitizarPropuesta */
  function sanitizarPropuesta(p) {
    if (!p || typeof p !== "object") return null;
    var nombre = textoSeguro(p.name || p.titulo || p.nombre, 120);
    if (!nombre) return null;
    var precio = numeroAcotado(p.priceValue, 0, 1000000);
    var votosExtra = numeroAcotado(p.votosExtra, 0, 999);
    return {
      id: textoSeguro(String(p.id == null ? "" : p.id), 80) || ("p-" + Math.random().toString(36).slice(2, 9)),
      name: nombre,
      venue_name: textoSeguro(p.venue_name || p.detalle, 120),
      lat: numeroAcotado(p.lat != null ? p.lat : p.latitude, -90, 90),
      lng: numeroAcotado(p.lng != null ? p.lng : p.longitude, -180, 180),
      category: textoSeguro(p.category, 60),
      categoryLabel: textoSeguro(p.categoryLabel, 80),
      image: urlSegura(p.image || p.image_url, true),
      url: urlSegura(p.url, false),
      is_sponsored: !!p.is_sponsored,
      priceValue: precio,
      propuestaPor: textoSeguro(p.propuestaPor || p.propuestoPor, 40),
      votos: listaNombres(p.votos, 30),
      votosExtra: votosExtra ? Math.floor(votosExtra)
        : (typeof p.votos === "number" ? Math.min(999, Math.max(0, Math.floor(p.votos))) : 0)
    };
  }
  /* Fin de sanitizarPropuesta */

  /* Inicio de sanitizarGrupo */
  function sanitizarGrupo(g) {
    if (!g || typeof g !== "object") return null;
    var codigo = textoSeguro(g.codigo || g.c, 8).toUpperCase();
    var nombre = textoSeguro(g.nombre || g.n, 80);
    if (!/^[A-Z0-9]{4,8}$/.test(codigo) || !nombre) return null;
    var fecha = textoSeguro(g.fecha || g.f, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(Date.parse(fecha + "T12:00:00"))) fecha = hoyISO();
    var propuestas = [];
    (Array.isArray(g.propuestas || g.p) ? (g.propuestas || g.p) : []).slice(0, 40)
      .forEach(function (p) { var s = sanitizarPropuesta(p); if (s) propuestas.push(s); });
    var disponibilidad = {};
    var dispCruda = (g.disponibilidad || g.d) && typeof (g.disponibilidad || g.d) === "object"
      ? (g.disponibilidad || g.d) : {};
    Object.keys(dispCruda).slice(0, 30).forEach(function (quien) {
      var nombreQ = textoSeguro(quien, 40);
      var cuando = (Array.isArray(dispCruda[quien]) ? dispCruda[quien] : [])
        .filter(function (t) {
          return ["Mañana", "Mediodía", "Tarde", "Noche", "Todo el día"].indexOf(t) >= 0;
        }).slice(0, 5);
      if (nombreQ && cuando.length) disponibilidad[nombreQ] = cuando;
    });
    return {
      codigo: codigo,
      nombre: nombre,
      ciudad: textoSeguro(g.ciudad || g.ci, 60) || "Guadalajara",
      fecha: fecha,
      miembros: listaNombres(g.miembros || g.m, 30),
      propuestas: propuestas,
      disponibilidad: disponibilidad,
      preferencias: (Array.isArray(g.preferencias || g.pr) ? (g.preferencias || g.pr) : [])
        .map(function (x) { return textoSeguro(x, 30); }).filter(Boolean).slice(0, 12),
      creadoEn: textoSeguro(g.creadoEn || g.cr, 30),
      actualizadoEn: textoSeguro(g.actualizadoEn || g.ac, 30)
    };
  }
  /* Fin de sanitizarGrupo */

  /* Inicio de grupoCompacto */
  function grupoCompacto(g) {
    // Campos mínimos y sin vacíos, para que el enlace quede lo más corto posible.
    var c = { v: 1, c: g.codigo, n: g.nombre, ci: g.ciudad, f: g.fecha, m: g.miembros };
    if (g.propuestas.length) c.p = g.propuestas.map(function (p) {
      var o = { id: p.id, name: p.name };
      if (p.venue_name) o.venue_name = p.venue_name;
      if (p.lat != null) o.lat = Math.round(p.lat * 1e5) / 1e5;
      if (p.lng != null) o.lng = Math.round(p.lng * 1e5) / 1e5;
      if (p.category) o.category = p.category;
      if (p.categoryLabel) o.categoryLabel = p.categoryLabel;
      if (p.image) o.image = p.image;
      if (p.url) o.url = p.url;
      if (p.is_sponsored) o.is_sponsored = true;
      if (p.priceValue != null) o.priceValue = p.priceValue;
      if (p.propuestaPor) o.propuestaPor = p.propuestaPor;
      if (p.votos.length) o.votos = p.votos;
      if (p.votosExtra) o.votosExtra = p.votosExtra;
      return o;
    });
    if (Object.keys(g.disponibilidad).length) c.d = g.disponibilidad;
    if (g.preferencias.length) c.pr = g.preferencias;
    if (g.creadoEn) c.cr = g.creadoEn;
    if (g.actualizadoEn) c.ac = g.actualizadoEn;
    return c;
  }
  /* Fin de grupoCompacto */

  /* Inicio de codificarGrupo */
  function codificarGrupo(g) {
    var bytes = new TextEncoder().encode(JSON.stringify(grupoCompacto(g)));
    var bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  /* Fin de codificarGrupo */

  /* Inicio de decodificarGrupo */
  function decodificarGrupo(codificado) {
    if (!codificado || codificado.length > MAX_ENLACE ||
        !/^[A-Za-z0-9_-]+$/.test(codificado)) return null;
    try {
      var b64 = codificado.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      var bin = atob(b64);
      if (bin.length > 9000) return null;
      var bytes = Uint8Array.from(bin, function (ch) { return ch.charCodeAt(0); });
      var datos = JSON.parse(new TextDecoder().decode(bytes));
      if (!datos || datos.v !== 1) return null;
      return sanitizarGrupo(datos);
    } catch (e) { return null; }
  }
  /* Fin de decodificarGrupo */

  /* Inicio de enlaceInvitacion */
  function enlaceInvitacion(g) {
    // Relativo a la raíz real de la app: cuenta/ y perfectday/ están un
    // nivel abajo, así funciona en Laragon, GitHub Pages y Vercel.
    return new URL("../perfectday/#g=" + codificarGrupo(g), location.href).href;
  }
  /* Fin de enlaceInvitacion */

  /* Inicio de extraerInvitacion */
  function extraerInvitacion(entrada) {
    var texto = String(entrada || "").trim();
    var enHash = texto.match(/(?:^|[#?&])g=([A-Za-z0-9_-]{20,})/);
    if (enHash) return { grupo: decodificarGrupo(enHash[1]) };
    if (/^[A-Za-z0-9_-]{40,}$/.test(texto)) return { grupo: decodificarGrupo(texto) };
    var codigo = texto.toUpperCase().replace(/[\s-]/g, "");
    if (/^[A-Z0-9]{4,8}$/.test(codigo)) return { codigo: codigo };
    return {};
  }
  /* Fin de extraerInvitacion */

  // ---- Grupos guardados en este dispositivo ------------------------------
  /* Inicio de leerGrupos */
  function leerGrupos() {
    var crudo = leerLocal(CLAVE_GRUPOS), mapa = {};
    comoLista(crudo).forEach(function (g) {
      var s = sanitizarGrupo(g);
      if (s) mapa[s.codigo] = s;
    });
    return mapa;
  }
  /* Fin de leerGrupos */

  /* Inicio de guardarGrupos */
  function guardarGrupos(mapa) { return guardarLocal(CLAVE_GRUPOS, mapa); }
  /* Fin de guardarGrupos */

  /* Inicio de fusionarGrupo */
  function fusionarGrupo(existente, entrante) {
    if (!existente) return entrante;
    var entranteEsNuevo = (entrante.actualizadoEn || "") >= (existente.actualizadoEn || "");
    var base = entranteEsNuevo ? entrante : existente;
    var otro = entranteEsNuevo ? existente : entrante;
    var fusionado = {
      codigo: base.codigo, nombre: base.nombre, ciudad: base.ciudad, fecha: base.fecha,
      miembros: listaNombres(base.miembros.concat(otro.miembros), 30),
      propuestas: [], disponibilidad: {}, preferencias: base.preferencias.length
        ? base.preferencias : otro.preferencias,
      creadoEn: existente.creadoEn || entrante.creadoEn,
      actualizadoEn: entranteEsNuevo ? entrante.actualizadoEn : existente.actualizadoEn
    };
    var porId = {};
    otro.propuestas.concat(base.propuestas).forEach(function (p) {
      if (!porId[p.id]) { porId[p.id] = p; fusionado.propuestas.push(p); }
      else {
        porId[p.id].votos = listaNombres(porId[p.id].votos.concat(p.votos), 30);
        porId[p.id].votosExtra = Math.max(porId[p.id].votosExtra || 0, p.votosExtra || 0);
      }
    });
    fusionado.propuestas = fusionado.propuestas.slice(0, 40);
    [otro.disponibilidad, base.disponibilidad].forEach(function (d) {
      Object.keys(d || {}).forEach(function (quien) { fusionado.disponibilidad[quien] = d[quien]; });
    });
    return fusionado;
  }
  /* Fin de fusionarGrupo */

  /* Inicio de guardarGrupo */
  function guardarGrupo(g) {
    g.actualizadoEn = new Date().toISOString();
    var mapa = leerGrupos();
    mapa[g.codigo] = g;
    guardarGrupos(mapa);
    return g;
  }
  /* Fin de guardarGrupo */

  /* Inicio de importarGrupo */
  function importarGrupo(entrante, nombre) {
    var mapa = leerGrupos();
    var fusionado = fusionarGrupo(mapa[entrante.codigo], entrante);
    if (nombre && fusionado.miembros.indexOf(nombre) < 0 &&
        fusionado.miembros.length < 30) fusionado.miembros.push(nombre);
    mapa[fusionado.codigo] = fusionado;
    guardarGrupos(mapa);
    return fusionado;
  }
  /* Fin de importarGrupo */

  /* Inicio de nuevoCodigo */
  function nuevoCodigo() {
    var abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", codigo = "", mapa = leerGrupos();
    for (var i = 0; i < 6; i++) codigo += abc[Math.floor(Math.random() * abc.length)];
    return mapa[codigo] ? nuevoCodigo() : codigo;
  }
  /* Fin de nuevoCodigo */

  /* Inicio de totalVotos */
  function totalVotos(p) { return (p.votos ? p.votos.length : 0) + (p.votosExtra || 0); }
  /* Fin de totalVotos */

  // ---- Planes y reseñas guardados ----------------------------------------
  /* Inicio de planesLocales */
  function planesLocales() {
    return comoLista(leerLocal(CLAVE_MI_DIA)).concat(comoLista(leerLocal(CLAVE_PLANES)));
  }
  /* Fin de planesLocales */

  /* Inicio de resenasLocales */
  function resenasLocales() {
    return comoLista(leerLocal(CLAVE_RESENAS)).concat(comoLista(leerLocal(CLAVE_BORRADORES)));
  }
  /* Fin de resenasLocales */

  /* Inicio de tituloDe */
  function tituloDe(p) {
    return p.title || p.titulo || p.nombre || p.name ||
      (p.plan && (p.plan.title || p.plan.titulo)) || "Mi Perfect Day";
  }
  /* Fin de tituloDe */

  /* Inicio de esViaje */
  function esViaje(p) {
    var a = p.answers || {};
    return p.source === "viaje" || a.duration === "varios" || (+a.days || 1) > 1 ||
      (a.endDate && a.date && a.endDate !== a.date);
  }
  /* Fin de esViaje */

  /* Inicio de fechaDePlan */
  function fechaDePlan(p) {
    var a = p.answers || {};
    return a.date || (p.stops && p.stops[0] && p.stops[0].planDate) ||
      String(p.createdAt || p.guardadoEn || "").slice(0, 10);
  }
  /* Fin de fechaDePlan */

  // ---- Pintar el dashboard ------------------------------------------------
  /* Inicio de pintarPlanes */
  function pintarPlanes() {
    var planes = planesLocales();
    $("lista-planes").innerHTML = planes.length ? planes.map(function (p, i) {
      var paradas = Array.isArray(p.stops) ? p.stops.length : 0;
      return '<div class="item"><b>' + esc(tituloDe(p)) + ' <span class="chip">' +
        (esViaje(p) ? "Viaje" : "Perfect Day") + "</span></b><small>" +
        esc(fechaDePlan(p)) + (paradas ? " · " + paradas + " parada(s)" : "") + "</small>" +
        '<div class="fila-botones"><a class="btn btn-amarillo btn-chico" href="../perfectday/#mi-dia">Abrir en Perfect Day</a>' +
        (paradas ? '<button class="btn btn-borde btn-chico" type="button" data-compartir-plan="' + i +
          '">Compartir como salida en grupo</button>' : "") + "</div></div>";
    }).join("") : '<div class="item"><small>Aún no guardas un Perfect Day. Arma el primero y aparecerá aquí.</small></div>';
    $("lista-planes").querySelectorAll("[data-compartir-plan]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        compartirPlanComoSalida(planesLocales()[+btn.getAttribute("data-compartir-plan")]);
      });
    });
    return planes;
  }
  /* Fin de pintarPlanes */

  /* Inicio de pintarGrupos */
  function pintarGrupos() {
    var mapa = leerGrupos();
    var grupos = Object.keys(mapa).map(function (k) { return mapa[k]; });
    $("lista-grupos").innerHTML = grupos.length ? grupos.map(function (g) {
      return '<div class="item"><b>' + esc(g.nombre) + '</b><small>Código <strong>' +
        esc(g.codigo) + "</strong> · " + esc(g.fecha) + " · " +
        esc(g.miembros.join(", ") || "Sin miembros todavía") + "</small>" +
        '<div class="fila-botones">' +
        '<a class="btn btn-azul btn-chico" href="' + esc(enlaceInvitacion(g)) + '">Abrir en Perfect Day</a>' +
        '<button class="btn btn-borde btn-chico" type="button" data-ver-grupo="' + esc(g.codigo) + '">Ver y votar aquí</button>' +
        '<button class="btn btn-borde btn-chico" type="button" data-copiar-grupo="' + esc(g.codigo) + '">Copiar enlace</button>' +
        "</div></div>";
    }).join("") : '<div class="item"><small>Aún no tienes salidas en grupo. Crea la primera o pega el enlace que te compartieron.</small></div>';
    $("lista-grupos").querySelectorAll("[data-ver-grupo]").forEach(function (btn) {
      btn.addEventListener("click", function () { pintarDetalleGrupo(btn.getAttribute("data-ver-grupo")); });
    });
    $("lista-grupos").querySelectorAll("[data-copiar-grupo]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var g = leerGrupos()[btn.getAttribute("data-copiar-grupo")];
        if (g) copiarTexto(enlaceInvitacion(g), "Enlace de invitación copiado. Compártelo con tu grupo.");
      });
    });
    return grupos;
  }
  /* Fin de pintarGrupos */

  /* Inicio de pintarResenas */
  function pintarResenas() {
    var resenas = resenasLocales();
    $("lista-resenas").innerHTML = resenas.length ? resenas.map(function (r) {
      var estrellas = Math.max(0, Math.min(5, +r.estrellas || +r.calificacion || +r.rating || 0));
      return '<div class="item"><b>' + esc(r.itemNombre || r.lugar_nombre || r.lugarNombre || r.lugar || r.place || "Lugar") +
        '</b><small>' + esc("★".repeat(estrellas)) + " " + esc(r.texto || r.text || "") +
        (r.guardadoEn ? " · " + esc(String(r.guardadoEn).slice(0, 10)) : "") + "</small></div>";
    }).join("") : '<div class="item"><small>Aún no escribes reseñas. Pásate por Gastronomía y cuenta cómo te fue.</small></div>';
    return resenas;
  }
  /* Fin de pintarResenas */

  /* Inicio de pintarResumen */
  function pintarResumen(planes, grupos, resenas) {
    var favoritos = comoLista(leerLocal(CLAVE_FAVORITOS)).length;
    $("resumen-local").innerHTML =
      '<div class="item"><b>' + planes.length + " plan(es) · " + grupos.length +
      " salida(s) en grupo · " + resenas.length + " reseña(s) · " + favoritos +
      ' favorito(s)</b><small>Listo para cuando vuelvas.</small></div>';
  }
  /* Fin de pintarResumen */

  /* Inicio de pintarTodo */
  function pintarTodo() {
    var planes = pintarPlanes(), grupos = pintarGrupos(), resenas = pintarResenas();
    pintarResumen(planes, grupos, resenas);
    pintarFavoritos(); pintarCalificaciones(); pintarActividad();
    pintarConteos(planes, grupos, resenas);
  }
  /* Fin de pintarTodo */

  /* Inicio de copiarTexto */
  function copiarTexto(texto, aviso) {
    function listo() { msg("msg-grupo", aviso, true); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(texto).then(listo, function () { prompt("Copia el enlace:", texto); });
    } else prompt("Copia el enlace:", texto);
  }
  /* Fin de copiarTexto */

  /* Inicio de botonesCompartir */
  function botonesCompartir(g) {
    var enlace = enlaceInvitacion(g);
    var texto = "¡Armemos nuestro Perfect Day en 2DTODAY! 💛 Únete a \"" + g.nombre +
      "\" (" + g.fecha + ") con el código " + g.codigo + ": " + enlace;
    return '<div class="fila-botones">' +
      '<a class="btn btn-verde btn-chico" target="_blank" rel="noopener" href="https://wa.me/?text=' +
        encodeURIComponent(texto) + '">Invitar por WhatsApp</a>' +
      '<a class="btn btn-azul btn-chico" target="_blank" rel="noopener" href="https://t.me/share/url?url=' +
        encodeURIComponent(enlace) + "&text=" +
        encodeURIComponent("Únete a mi Perfect Day en 2DTODAY: \"" + g.nombre + "\" (código " + g.codigo + ")") +
        '">Invitar por Telegram</a>' +
      '<button class="btn btn-borde btn-chico" type="button" id="btn-copiar-enlace">Copiar enlace</button>' +
      '<a class="btn btn-amarillo btn-chico" href="' + esc(enlace) + '">Abrir en Perfect Day</a></div>';
  }
  /* Fin de botonesCompartir */

  /* Inicio de pintarDetalleGrupo */
  function pintarDetalleGrupo(codigo) {
    var g = leerGrupos()[codigo];
    var caja = $("detalle-grupo");
    if (!g) { caja.innerHTML = ""; estado.grupoCodigo = null; return; }
    estado.grupoCodigo = g.codigo;
    var yo = miNombre();
    var soyMiembro = yo && g.miembros.indexOf(yo) >= 0;
    var propuestas = g.propuestas.slice()
      .sort(function (a, b) { return totalVotos(b) - totalVotos(a); })
      .map(function (p) {
        return '<div class="item"><button class="voto' +
          (yo && p.votos.indexOf(yo) >= 0 ? " on" : "") + '" type="button" data-votar="' +
          esc(p.id) + '">♥ ' + totalVotos(p) + "</button><b>" + esc(p.name) +
          (p.is_sponsored ? ' <span class="chip">Patrocinado</span>' : "") + "</b><small>" +
          esc([p.categoryLabel || p.category, p.venue_name,
            p.priceValue == null ? "Precio sin publicar" : "$" + p.priceValue + " p/p",
            p.propuestaPor ? "propuesto por " + p.propuestaPor : ""].filter(Boolean).join(" · ")) +
          "</small></div>";
      }).join("");
    caja.innerHTML =
      '<p style="margin-top:16px">Comparte este enlace con tu grupo; el código <strong>' +
      esc(g.codigo) + "</strong> es solo para reconocer la salida:</p>" +
      '<div class="codigo">' + esc(g.codigo) + "</div>" +
      "<p><strong>" + esc(g.nombre) + "</strong> · " + esc(g.ciudad) + " · " + esc(g.fecha) +
      "<br>Miembros: " + esc(g.miembros.join(", ") || "—") +
      (yo ? " · Tú: <strong>" + esc(yo) + "</strong>" : "") + "</p>" +
      botonesCompartir(g) +
      "<p>Cada quien guarda su copia de la salida. Cuando votes o propongas algo, comparte de vuelta el enlace actualizado para que los demás vean tus cambios.</p>" +
      (soyMiembro ? "" :
        '<form id="form-unirme-detalle"><label for="detalle-tu-nombre">¿Cómo te llamas?</label>' +
        '<input id="detalle-tu-nombre" maxlength="40" autocomplete="name" placeholder="Tu nombre" value="' +
        esc(yo) + '"><button class="btn btn-verde" type="submit">Unirme a esta salida</button></form>') +
      '<div class="lista" style="margin-top:12px">' + (propuestas ||
        '<div class="item"><small>Aún no hay propuestas. ¡Propón el primer plan!</small></div>') + "</div>" +
      '<form id="form-proponer"><label for="propuesta-titulo">Proponer un plan</label>' +
      '<input id="propuesta-titulo" maxlength="120" placeholder="Ej. Tacos en Santa Tere y luego el Degollado">' +
      '<button class="btn btn-amarillo" type="submit">Proponer</button></form>';

    $("btn-copiar-enlace").addEventListener("click", function () {
      copiarTexto(enlaceInvitacion(leerGrupos()[g.codigo]),
        "Enlace actualizado copiado. Compártelo de vuelta con tu grupo.");
    });
    var formUnirme = $("form-unirme-detalle");
    if (formUnirme) formUnirme.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var nombre = guardarMiNombre($("detalle-tu-nombre").value);
      if (nombre.length < 2) return msg("msg-grupo", "Escribe tu nombre para unirte.", false);
      var actual = leerGrupos()[g.codigo];
      if (actual.miembros.indexOf(nombre) < 0 && actual.miembros.length < 30)
        actual.miembros.push(nombre);
      guardarGrupo(actual); pintarTodo(); pintarDetalleGrupo(g.codigo);
      msg("msg-grupo", "¡Ya estás dentro de la salida, " + nombre + "!", true);
    });
    caja.querySelectorAll("[data-votar]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var nombre = miNombre();
        if (!nombre) {
          msg("msg-grupo", "Primero dime tu nombre para votar.", false);
          var campo = $("detalle-tu-nombre"); if (campo) campo.focus();
          return;
        }
        var actual = leerGrupos()[g.codigo];
        var p = actual.propuestas.filter(function (x) {
          return String(x.id) === btn.getAttribute("data-votar");
        })[0];
        if (!p) return;
        p.votos = p.votos.indexOf(nombre) >= 0
          ? p.votos.filter(function (v) { return v !== nombre; })
          : p.votos.concat(nombre).slice(0, 30);
        guardarGrupo(actual); pintarDetalleGrupo(g.codigo);
        msg("msg-grupo", "Voto guardado. Comparte de vuelta el enlace actualizado para que tu grupo lo vea.", true);
      });
    });
    $("form-proponer").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var titulo = $("propuesta-titulo").value.trim().slice(0, 120);
      if (titulo.length < 3) return msg("msg-grupo", "Escribe el nombre de tu propuesta.", false);
      var actual = leerGrupos()[g.codigo];
      if (actual.propuestas.length >= 40)
        return msg("msg-grupo", "Esta salida ya tiene muchas propuestas; voten las favoritas.", false);
      var nombre = miNombre();
      actual.propuestas.push(sanitizarPropuesta({
        id: "manual-" + Date.now(), name: titulo, categoryLabel: "Propuesta del grupo",
        propuestaPor: nombre || "Grupo", votos: nombre ? [nombre] : []
      }));
      guardarGrupo(actual); pintarTodo(); pintarDetalleGrupo(g.codigo);
      msg("msg-grupo", "Propuesta agregada. Comparte de vuelta el enlace actualizado con tu grupo.", true);
    });
  }
  /* Fin de pintarDetalleGrupo */

  /* Inicio de compartirPlanComoSalida */
  function compartirPlanComoSalida(plan) {
    if (!plan) return;
    var yo = miNombre();
    var g = sanitizarGrupo({
      codigo: nuevoCodigo(),
      nombre: tituloDe(plan).slice(0, 80),
      ciudad: (plan.answers && plan.answers.destination) || "Guadalajara",
      fecha: fechaDePlan(plan) || hoyISO(),
      miembros: yo ? [yo] : [],
      propuestas: (plan.stops || []).slice(0, 40).map(function (x) {
        return { id: x.id, name: x.name, venue_name: x.venue_name, lat: x.lat, lng: x.lng,
          category: x.category, categoryLabel: x.categoryLabel, image: x.image || x.image_url,
          url: x.url, is_sponsored: x.is_sponsored, priceValue: x.priceValue,
          propuestaPor: yo || "Mi día", votos: yo ? [yo] : [] };
      }),
      preferencias: (plan.answers && plan.answers.tastes) || [],
      creadoEn: new Date().toISOString()
    });
    if (!g) return;
    guardarGrupo(g); pintarTodo(); pintarDetalleGrupo(g.codigo);
    msg("msg-grupo", "Salida creada desde tu plan. Comparte el enlace de invitación con tu grupo.", true);
    $("detalle-grupo").scrollIntoView({ behavior: "smooth" });
  }
  /* Fin de compartirPlanComoSalida */

  // ---- Formularios ---------------------------------------------------------
  /* Inicio de alGuardarNombre */
  function alGuardarNombre(ev) {
    ev.preventDefault();
    var nombre = guardarMiNombre($("mi-nombre").value);
    if (nombre.length < 2) return msg("msg-nombre", "Escribe tu nombre (mínimo 2 letras).", false);
    pintarPerfil();
    msg("msg-nombre", "¡Hola, " + nombre + "! Así te verá tu grupo.", true);
    if (estado.grupoCodigo) pintarDetalleGrupo(estado.grupoCodigo);
  }
  /* Fin de alGuardarNombre */

  /* Inicio de pintarPerfil */
  function pintarPerfil() {
    var nombre = miNombre();
    $("mi-nombre").value = nombre;
    $("perfil-inicial").textContent = nombre ? nombre.charAt(0).toUpperCase() : "💛";
    if (nombre) {
      if (!$("grupo-tu-nombre").value) $("grupo-tu-nombre").value = nombre;
      if (!$("unirse-tu-nombre").value) $("unirse-tu-nombre").value = nombre;
    }
  }
  /* Fin de pintarPerfil */

  /* Inicio de alCrearGrupo */
  function alCrearGrupo(ev) {
    ev.preventDefault();
    var nombre = $("grupo-nombre").value.trim();
    var yo = guardarMiNombre($("grupo-tu-nombre").value || miNombre());
    var fecha = $("grupo-fecha").value || hoyISO();
    if (nombre.length < 2) return msg("msg-grupo", "Ponle un nombre a la salida.", false);
    if (yo.length < 2) return msg("msg-grupo", "Escribe tu nombre para crear la salida.", false);
    var g = guardarGrupo(sanitizarGrupo({
      codigo: nuevoCodigo(), nombre: nombre, ciudad: "Guadalajara", fecha: fecha,
      miembros: [yo], propuestas: [], creadoEn: new Date().toISOString()
    }));
    pintarPerfil(); pintarTodo(); pintarDetalleGrupo(g.codigo);
    msg("msg-grupo", "¡Salida creada! Comparte el enlace de invitación con tu grupo.", true);
  }
  /* Fin de alCrearGrupo */

  /* Inicio de alUnirse */
  function alUnirse(ev) {
    ev.preventDefault();
    var yo = guardarMiNombre($("unirse-tu-nombre").value || miNombre());
    var invitacion = extraerInvitacion($("unirse-entrada").value);
    if (invitacion.grupo) {
      var g = importarGrupo(invitacion.grupo, yo.length >= 2 ? yo : "");
      pintarPerfil(); pintarTodo(); pintarDetalleGrupo(g.codigo);
      msg("msg-grupo", yo.length >= 2
        ? "¡Ya estás dentro de \"" + g.nombre + "\"!"
        : "Aquí está \"" + g.nombre + "\". Dime tu nombre para unirte.", true);
      return;
    }
    if (invitacion.codigo) {
      var local = leerGrupos()[invitacion.codigo];
      if (local) {
        if (yo.length >= 2 && local.miembros.indexOf(yo) < 0 && local.miembros.length < 30) {
          local.miembros.push(yo); guardarGrupo(local);
        }
        pintarPerfil(); pintarTodo(); pintarDetalleGrupo(local.codigo);
        msg("msg-grupo", "Salida encontrada: \"" + local.nombre + "\".", true);
        return;
      }
      return msg("msg-grupo",
        "Con solo el código no alcanzo a ver esa salida en este dispositivo. Pídele a tu grupo el enlace completo de invitación y pégalo aquí: con eso entras de inmediato.", false);
    }
    msg("msg-grupo", "Pega el enlace completo de invitación que te compartieron, o el código de la salida.", false);
  }
  /* Fin de alUnirse */

  /* Inicio de abrirInvitacionDelEnlace */
  function abrirInvitacionDelEnlace() {
    var invitacion = extraerInvitacion(location.hash);
    var codigoUrl = new URLSearchParams(location.search).get("grupo");
    if (invitacion.grupo) {
      var yo = miNombre();
      var g = importarGrupo(invitacion.grupo, yo);
      pintarTodo(); pintarDetalleGrupo(g.codigo);
      msg("msg-grupo", yo
        ? "¡Ya estás dentro de \"" + g.nombre + "\"!"
        : "Te invitaron a \"" + g.nombre + "\". Dime tu nombre para unirte.", true);
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      $("detalle-grupo").scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (codigoUrl) {
      var local = leerGrupos()[codigoUrl.toUpperCase()];
      if (local) { pintarDetalleGrupo(local.codigo); return; }
      msg("msg-grupo",
        "Ese enlace solo trae el código y la salida aún no está en este dispositivo. Pídele a tu grupo el enlace completo de invitación y pégalo aquí abajo.", false);
    }
  }
  /* Fin de abrirInvitacionDelEnlace */

  /* Inicio de iniciarCuenta */
  function iniciarCuenta() {
    $("grupo-fecha").value = hoyISO();
    $("grupo-fecha").min = hoyISO();
    pintarPerfil(); pintarTodo();
    $("form-nombre").addEventListener("submit", alGuardarNombre);
    $("form-crear-grupo").addEventListener("submit", alCrearGrupo);
    $("form-unirse").addEventListener("submit", alUnirse);
    abrirInvitacionDelEnlace();
  }
  /* Fin de iniciarCuenta */


  // ---- v19: favoritos, calificaciones, actividad, slot y auto-actualización --
  /* Inicio de debounceCuenta */
  function debounceCuenta(fn, ms) {
    var t; return function () { var a = arguments; clearTimeout(t);
      t = setTimeout(function () { fn.apply(null, a); }, ms); };
  }
  /* Fin de debounceCuenta */

  /* Inicio de workerFetchCuenta */
  function workerFetchCuenta(ruta, opciones) {
    opciones = opciones || {};
    var ctrl = ("AbortController" in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 4500) : null;
    var init = { method: opciones.method || "GET",
      headers: { "Content-Type": "application/json" } };
    if (opciones.body) init.body = opciones.body;
    if (ctrl) init.signal = ctrl.signal;
    return fetch(WORKER_BASE + ruta, init).then(function (r) {
      if (timer) clearTimeout(timer);
      if (!r.ok) throw new Error("Worker " + r.status);
      return r.json().catch(function () { return {}; });
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
  }
  /* Fin de workerFetchCuenta */

  /* Inicio de estrellasTexto */
  function estrellasTexto(n) {
    n = Math.max(0, Math.min(5, Math.round(+n || 0)));
    return '<span class="estrellas" role="img" aria-label="' + n + ' de 5 estrellas">' +
      "★".repeat(n) + "☆".repeat(5 - n) + "</span>";
  }
  /* Fin de estrellasTexto */

  /* Inicio de pintarConteos */
  function pintarConteos(planes, grupos, resenas) {
    var conteos = {
      favoritos: comoLista(leerLocal(CLAVE_FAVORITOS)).length,
      planes: planes.length, grupos: grupos.length, resenas: resenas.length,
      calificaciones: comoLista(leerLocal(CLAVE_CALIFICACIONES)).length,
      actividad: comoLista(leerLocal(CLAVE_ACTIVIDAD)).length
    };
    document.querySelectorAll("[data-conteo]").forEach(function (el) {
      var k = el.getAttribute("data-conteo");
      if (conteos[k] != null) el.textContent = conteos[k];
    });
  }
  /* Fin de pintarConteos */

  /* Inicio de pintarFavoritos */
  function pintarFavoritos() {
    var caja = $("lista-favoritos"); if (!caja) return;
    var hoy = hoyISO();
    var favoritos = comoLista(leerLocal(CLAVE_FAVORITOS)).filter(function (f) {
      var fecha = String(f.dateISO || f.fecha || "").slice(0, 10);
      return !fecha || fecha >= hoy; /* favoritos ya pasados no se muestran */
    });
    caja.innerHTML = favoritos.length ? favoritos.map(function (f) {
      return '<div class="item"><b>' + esc(f.title || f.name || f.nombre || "Favorito") +
        "</b><small>" + esc([String(f.dateISO || "").slice(0, 10), f.venue || ""]
          .filter(Boolean).join(" · ")) + "</small></div>";
    }).join("") : '<div class="item"><small>Aún no marcas favoritos. Toca el corazón en un evento o lugar y aparecerá aquí.</small></div>';
  }
  /* Fin de pintarFavoritos */

  /* Inicio de pintarCalificaciones */
  function pintarCalificaciones() {
    var caja = $("lista-calificaciones"); if (!caja) return;
    var calificaciones = comoLista(leerLocal(CLAVE_CALIFICACIONES));
    var asistencias = comoLista(leerLocal(CLAVE_ASISTENCIAS))
      .filter(function (a) { return a.asistio; });
    var filas = calificaciones.map(function (c) {
      return '<div class="item"><b>' + esc(c.itemNombre || c.itemId || "Actividad") +
        "</b><small>" + estrellasTexto(c.estrellas) + " " +
        esc(String(c.fecha || "").slice(0, 10)) + "</small></div>";
    });
    if (!filas.length && asistencias.length) filas = asistencias.map(function (a) {
      return '<div class="item"><b>' + esc(a.itemNombre || a.itemId || "Actividad") +
        "</b><small>Asististe" + (a.estrellas ? " · " + estrellasTexto(a.estrellas) : "") +
        " · " + esc(String(a.fecha || "").slice(0, 10)) + "</small></div>";
    });
    caja.innerHTML = filas.length ? filas.join("") :
      '<div class="item"><small>Aún no calificas nada. Al terminar un plan en Perfect Day te preguntamos si asististe y qué tal te pareció.</small></div>';
  }
  /* Fin de pintarCalificaciones */

  /* Inicio de textoActividad */
  function textoActividad(a) {
    var quien = esc(a.nombre || "Alguien"), accion = esc(a.accion || "participó en"),
        que = esc(a.itemNombre || a.itemId || "");
    return "<b>" + quien + "</b> " + accion + (que ? " <b>" + que + "</b>" : "");
  }
  /* Fin de textoActividad */

  /* Inicio de pintarActividad */
  /* Feed: actividad del Worker + la propia guardada, sin duplicar. */
  function pintarActividad() {
    var caja = $("lista-actividad"); if (!caja) return;
    var locales = comoLista(leerLocal(CLAVE_ACTIVIDAD));
    var pintar = function (delWorker) {
      var vistas = {}, todas = [];
      delWorker.concat(locales).forEach(function (a) {
        if (!a || typeof a !== "object") return;
        var clave = [a.nombre, a.accion, a.itemId, String(a.fecha || "").slice(0, 16)].join("|");
        if (!vistas[clave]) { vistas[clave] = 1; todas.push(a); }
      });
      todas.sort(function (a, b) {
        return String(b.fecha || "").localeCompare(String(a.fecha || "")); });
      caja.innerHTML = todas.length ? todas.slice(0, 20).map(function (a) {
        return '<div class="item"><small>' + textoActividad(a) +
          (a.fecha ? " · " + esc(String(a.fecha).slice(0, 10)) : "") + "</small></div>";
      }).join("") : '<div class="item"><small>Todavía no hay actividad. Califica un lugar o termina un plan y aparecerá aquí.</small></div>';
      var conteo = document.querySelector('[data-conteo="actividad"]');
      if (conteo) conteo.textContent = todas.length;
    };
    pintar([]);
    workerFetchCuenta("/actividad").then(function (d) {
      var lista = Array.isArray(d) ? d : (Array.isArray(d.actividad) ? d.actividad : []);
      pintar(lista);
    }).catch(function () { /* sin Worker: queda la actividad guardada */ });
  }
  /* Fin de pintarActividad */

  /* Inicio de pintarSlotPublicitarioCuenta */
  function pintarSlotPublicitarioCuenta() {
    var caja = $("slotPublicitario"); if (!caja) return;
    var id = caja.getAttribute("data-slot") || "cuenta";
    fetch("../espacios-publicitarios.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (datos) {
        var slot = datos && Array.isArray(datos.slots) ? datos.slots.filter(function (x) {
          return x && x.id === id && x.activo !== false; })[0] : null;
        if (slot && slot.vendido && (slot.imagen || slot.titulo)) {
          var img = urlSegura(slot.imagen, true), url = urlSegura(slot.url, false);
          var contenido = (img ? '<img src="' + esc(img) + '" alt="' +
              esc(slot.titulo || slot.anunciante || "Publicidad") +
              '" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">' : "") +
            (slot.titulo ? '<p class="slot-titulo">' + esc(slot.titulo) + "</p>" : "") +
            (slot.texto ? "<p>" + esc(slot.texto) + "</p>" : "");
          caja.innerHTML = url ? '<a href="' + esc(url) +
            '" target="_blank" rel="noopener sponsored">' + contenido + "</a>" : contenido;
        } else {
          caja.innerHTML = '<p class="slot-titulo">Espacio publicitario disponible</p>' +
            '<a href="../legal/contacto.html">Anúnciate aquí</a>';
        }
      }).catch(function () { /* placeholder ya visible en el HTML */ });
  }
  /* Fin de pintarSlotPublicitarioCuenta */

  /* Inicio de autoActualizarCuenta */
  /* Re-fetch no-store cada 60 s y al volver a la pestaña: slot y feed repintan
     sin recargar si hay algo nuevo. */
  function autoActualizarCuenta() {
    var revisar = debounceCuenta(function () {
      pintarSlotPublicitarioCuenta(); pintarActividad();
      pintarConteos(planesLocales(), Object.keys(leerGrupos()).map(function (k) {
        return leerGrupos()[k]; }), resenasLocales());
    }, 300);
    setInterval(function () { if (!document.hidden) revisar(); }, 60000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) revisar(); });
  }
  /* Fin de autoActualizarCuenta */

  iniciarCuenta();
  pintarSlotPublicitarioCuenta();
  autoActualizarCuenta();
})();
