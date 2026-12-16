// js/cuenta.js — Cuenta y dashboard de 2DTODAY (rutas relativas: funciona en
// Laragon, GitHub Pages y Vercel). Sin backend (404/503 en /api) entra en
// MODO LOCAL claramente etiquetado: lee localStorage y nunca finge que una
// cuenta o un guardado en servidor existan. Sin AdSense en esta página.
(function () {
  "use strict";
  var API = "../api/"; // relativo a cuenta/
  var estado = { backend: false, usuario: null, grupo: null, miembroId: null };
  /* Inicio de $ */
  var $ = function (id) { return document.getElementById(id); }
  /* Fin de $ */;
  /* Inicio de esc */
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* Fin de esc */;
  /* Inicio de leerLocal */
  function leerLocal(clave) {
    try { var v = JSON.parse(localStorage.getItem(clave) || "null"); return v; }
    catch (e) { return null; }
  }
  /* Fin de leerLocal */
  /* Inicio de comoLista */
  function comoLista(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") return Object.keys(v).map(function (k) { return v[k]; });
    return [];
  }
  /* Fin de comoLista */
  // Claves locales conocidas (las de Perfect Day/grupos/reseñas + la real de planes).
  /* Inicio de planesLocales */
  var planesLocales = function () {
    return comoLista(leerLocal("2dtoday_mi_dia_v1"))
      .concat(comoLista(leerLocal("2dtoday_perfectday_plans_v1")));
  }
  /* Fin de planesLocales */;
  /* Inicio de gruposLocales */
  var gruposLocales = function () { return comoLista(leerLocal("2dtoday_grupos_v1")); }
  /* Fin de gruposLocales */;
  /* Inicio de resenasLocales */
  var resenasLocales = function () { return comoLista(leerLocal("2dtoday_resenas_v1")); }
  /* Fin de resenasLocales */;

  /* Inicio de api */
  function api(ruta, opciones) {
    opciones = opciones || {};
    opciones.headers = { "Content-Type": "application/json" };
    opciones.credentials = "same-origin";
    if (opciones.body && typeof opciones.body !== "string")
      opciones.body = JSON.stringify(opciones.body);
    return fetch(API + ruta, opciones).then(function (r) {
      return r.text().then(function (t) {
        var data = null;
        try { data = JSON.parse(t); } catch (e) { /* 404 HTML de Laragon/Pages */ }
        return { status: r.status, data: data };
      });
    });
  }
  /* Fin de api */
  /* Inicio de msg */
  function msg(id, texto, ok) {
    var el = $(id); el.textContent = texto || "";
    el.className = "msg" + (texto ? (ok ? " ok" : " error") : "");
  }
  /* Fin de msg */
  /* Inicio de tituloDe */
  function tituloDe(p) {
    return p.titulo || p.title || p.nombre || p.name ||
      (p.plan && (p.plan.titulo || p.plan.title)) || "Mi Perfect Day";
  }
  /* Fin de tituloDe */
  /* Inicio de fechaDe */
  function fechaDe(p) {
    return p.fecha || p.date || p.guardadoEn || p.creadoEn || p.createdAt || "";
  }
  /* Fin de fechaDe */
  /* Inicio de pintarLista */
  function pintarLista(id, items, vacio, render) {
    $(id).innerHTML = items.length ? items.map(render).join("")
      : '<div class="item"><small>' + esc(vacio) + "</small></div>";
  }
  /* Fin de pintarLista */
  /* Inicio de renderPlan */
  var renderPlan = function (p) {
    return '<div class="item"><b>' + esc(tituloDe(p)) + "</b><small>" +
      esc(String(fechaDe(p)).slice(0, 10)) + "</small></div>";
  }
  /* Fin de renderPlan */;
  /* Inicio de renderGrupo */
  var renderGrupo = function (g) {
    return '<div class="item"><b>' + esc(g.nombre || g.name || "Salida en grupo") +
      '</b><small>Código: <strong>' + esc(g.codigo || g.code || "—") + "</strong></small></div>";
  }
  /* Fin de renderGrupo */;
  /* Inicio de renderResena */
  var renderResena = function (r) {
    var est = r.estado || r.status || "local";
    return '<div class="item"><b>' + esc(r.lugarNombre || r.lugar || r.place || "Lugar") +
      ' <span class="chip' + (est === "pendiente" ? " pendiente" : "") + '">' + esc(est) +
      "</span></b><small>" + esc("★".repeat(Math.max(0, Math.min(5, +r.calificacion || +r.rating || 0)))) +
      " " + esc(r.texto || r.text || "") + "</small></div>";
  }
  /* Fin de renderResena */;

  /* Inicio de pintarLocal */
  function pintarLocal() {
    var planes = planesLocales(), grupos = gruposLocales(), resenas = resenasLocales();
    pintarLista("lista-planes", planes, "Aún no guardas un Perfect Day en este dispositivo.", renderPlan);
    pintarLista("lista-grupos", grupos, "Aún no tienes salidas en grupo en este dispositivo.", renderGrupo);
    pintarLista("lista-resenas", resenas, "Aún no escribes reseñas en este dispositivo.", renderResena);
    $("resumen-local").innerHTML =
      '<div class="item"><b>' + planes.length + " plan(es) · " + grupos.length +
      " grupo(s) · " + resenas.length + " reseña(s)</b><small>Guardados solo en este navegador.</small></div>";
    return { planes: planes, grupos: grupos, resenas: resenas };
  }
  /* Fin de pintarLocal */

  /* Inicio de pintarSesion */
  function pintarSesion() {
    var u = estado.usuario;
    $("seccion-acceso").classList.toggle("oculto", !!u);
    $("seccion-perfil").classList.toggle("oculto", !u);
    document.querySelectorAll(".solo-invitado").forEach(function (el) {
      el.classList.toggle("oculto", !!u);
    });
    if (u) {
      $("perfil-nombre").textContent = "Hola, " + u.nombre;
      $("perfil-inicial").textContent = (u.nombre || "?").trim().charAt(0).toUpperCase();
      $("perfil-detalle").textContent = u.email +
        (u.creadoEn ? " · Cuenta desde " + String(u.creadoEn).slice(0, 10) : "");
    }
  }
  /* Fin de pintarSesion */

  /* Inicio de cargarDatosCuenta */
  function cargarDatosCuenta() {
    if (!estado.usuario) return;
    api("planes/listar").then(function (r) {
      if (r.data && r.data.ok) {
        $("planes-origen").textContent = "Planes guardados en tu cuenta.";
        pintarLista("lista-planes", r.data.planes,
          "Tu cuenta aún no tiene planes. Arma tu Perfect Day y guárdalo.", renderPlan);
        $("btn-sync-planes").classList.toggle("oculto", !planesLocales().length);
      }
    });
    api("grupos/ver").then(function (r) {
      if (r.data && r.data.ok)
        pintarLista("lista-grupos", r.data.grupos, "Aún no estás en ninguna salida.", renderGrupo);
    });
    api("resenas/listar?mias=1").then(function (r) {
      if (r.data && r.data.ok)
        pintarLista("lista-resenas", r.data.resenas, "Aún no escribes reseñas.", renderResena);
    });
  }
  /* Fin de cargarDatosCuenta */

  /* Inicio de pintarGrupo */
  function pintarGrupo(g) {
    estado.grupo = g;
    var propuestas = (g.propuestas || []).map(function (p) {
      return '<div class="item"><button class="voto" type="button" data-votar="' + esc(p.id) +
        '">♥ ' + (+p.votos || 0) + "</button><b>" + esc(p.titulo) + "</b><small>" +
        esc(p.detalle || "") + " · propuesto por " + esc(p.propuestoPor || "") + "</small></div>";
    }).join("");
    $("detalle-grupo").innerHTML =
      '<p style="margin-top:16px">Comparte este código con tu grupo:</p>' +
      '<div class="codigo">' + esc(g.codigo) + "</div>" +
      "<p><strong>" + esc(g.nombre) + "</strong> · " +
      (g.miembros || []).map(function (m) { return esc(m.nombre); }).join(", ") + "</p>" +
      '<div class="lista">' + (propuestas ||
        '<div class="item"><small>Aún no hay propuestas. ¡Propón el primer plan!</small></div>') + "</div>" +
      '<form id="form-proponer"><label for="propuesta-titulo">Proponer un plan</label>' +
      '<input id="propuesta-titulo" maxlength="140" placeholder="Ej. Tacos en Santa Tere y luego el Degollado">' +
      '<button class="btn btn-amarillo" type="submit">Proponer</button></form>';
    $("form-proponer").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var titulo = $("propuesta-titulo").value.trim();
      if (!titulo) return;
      if (!estado.backend) return msg("msg-grupo", "Proponer requiere la cuenta real en Vercel.", false);
      api("grupos/proponer", { method: "POST", body: {
        codigo: g.codigo, titulo: titulo, miembroId: estado.miembroId } })
        .then(function (r) {
          if (r.data && r.data.ok) { pintarGrupo(r.data.grupo); msg("msg-grupo", "Propuesta agregada.", true); }
          else msg("msg-grupo", (r.data && r.data.error) || "No se pudo proponer.", false);
        });
    });
    $("detalle-grupo").querySelectorAll("[data-votar]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!estado.backend) return msg("msg-grupo", "Votar requiere la cuenta real en Vercel.", false);
        api("grupos/votar", { method: "POST", body: {
          codigo: g.codigo, propuestaId: btn.getAttribute("data-votar"),
          miembroId: estado.miembroId } })
          .then(function (r) {
            if (r.data && r.data.ok) pintarGrupo(r.data.grupo);
            else msg("msg-grupo", (r.data && r.data.error) || "No se pudo votar.", false);
          });
      });
    });
  }
  /* Fin de pintarGrupo */

  // ---- Acceso -------------------------------------------------------------
  /* Inicio de tab */
  function tab(cual) {
    $("tab-login").classList.toggle("activo", cual === "login");
    $("tab-registro").classList.toggle("activo", cual === "registro");
    $("form-login").classList.toggle("oculto", cual !== "login");
    $("form-registro").classList.toggle("oculto", cual !== "registro");
    msg("msg-acceso", "");
  }
  /* Fin de tab */
  $("tab-login").addEventListener("click", function () { tab("login"); });
  $("tab-registro").addEventListener("click", function () { tab("registro"); });

  /* Inicio de acceso */
  function acceso(ruta, body, btn) {
    if (!estado.backend)
      return msg("msg-acceso",
        "La cuenta real estará disponible al publicar en Vercel con las variables configuradas. Por ahora estás en modo local.", false);
    btn.disabled = true;
    api(ruta, { method: "POST", body: body }).then(function (r) {
      btn.disabled = false;
      if (r.data && r.data.ok) {
        estado.usuario = r.data.usuario; pintarSesion(); cargarDatosCuenta();
        msg("msg-acceso", "", true);
      } else msg("msg-acceso", (r.data && r.data.error) || "No se pudo. Inténtalo de nuevo.", false);
    }).catch(function () { btn.disabled = false; msg("msg-acceso", "Sin conexión con el servidor.", false); });
  }
  /* Fin de acceso */
  $("form-login").addEventListener("submit", function (ev) {
    ev.preventDefault();
    acceso("auth/login", { email: $("login-email").value,
      password: $("login-password").value }, ev.target.querySelector("button"));
  });
  $("form-registro").addEventListener("submit", function (ev) {
    ev.preventDefault();
    acceso("auth/registro", { nombre: $("reg-nombre").value,
      email: $("reg-email").value, password: $("reg-password").value },
      ev.target.querySelector("button"));
  });
  $("btn-logout").addEventListener("click", function () {
    api("auth/logout", { method: "POST", body: {} }).then(function () {
      estado.usuario = null; pintarSesion(); pintarLocal();
      $("planes-origen").textContent = "Tus planes guardados en este dispositivo.";
    });
  });
  $("btn-sync-planes").addEventListener("click", function () {
    var planes = planesLocales(), btn = this; btn.disabled = true;
    var cadena = Promise.resolve(), guardados = 0;
    planes.forEach(function (p) {
      cadena = cadena.then(function () {
        return api("planes/guardar", { method: "POST",
          body: { titulo: tituloDe(p), plan: p } }).then(function (r) {
            if (r.data && r.data.ok) guardados++;
          });
      });
    });
    cadena.then(function () {
      btn.disabled = false; cargarDatosCuenta();
      msg("msg-acceso", guardados + " plan(es) guardados en tu cuenta.", true);
    });
  });

  // ---- Grupos -------------------------------------------------------------
  $("form-crear-grupo").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var nombre = $("grupo-nombre").value.trim();
    if (!nombre) return msg("msg-grupo", "Ponle un nombre a la salida.", false);
    if (!estado.backend) {
      // Modo local honesto: se guarda solo en este dispositivo, sin código
      // canjeable por otros hasta publicar en Vercel.
      var codigo = Array.from({ length: 6 }, function () {
        return "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 31)];
      }).join("");
      var grupos = gruposLocales();
      grupos.unshift({ codigo: codigo, nombre: nombre, local: true,
        miembros: [{ nombre: $("grupo-tu-nombre").value.trim() || "Yo" }], propuestas: [] });
      try { localStorage.setItem("2dtoday_grupos_v1", JSON.stringify(grupos)); } catch (e) {}
      pintarLocal(); pintarGrupo(grupos[0]);
      return msg("msg-grupo",
        "Salida guardada solo en este dispositivo (modo local). El código será canjeable por tu grupo al publicar en Vercel.", true);
    }
    api("grupos/crear", { method: "POST", body: { nombre: nombre,
      tuNombre: $("grupo-tu-nombre").value.trim() } }).then(function (r) {
        if (r.data && r.data.ok) {
          estado.miembroId = r.data.miembroId; pintarGrupo(r.data.grupo);
          msg("msg-grupo", "¡Salida creada! Comparte el código " + r.data.codigo + ".", true);
          cargarDatosCuenta();
        } else msg("msg-grupo", (r.data && r.data.error) || "No se pudo crear.", false);
      });
  });
  $("form-unirse").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var codigo = $("unirse-codigo").value.toUpperCase().replace(/[\s-]/g, "");
    if (!/^[A-Z0-9]{6}$/.test(codigo))
      return msg("msg-grupo", "El código son 6 letras o números, como HKQR5Z.", false);
    if (!estado.backend) {
      var local = gruposLocales().filter(function (g) {
        return String(g.codigo || g.code || "").toUpperCase() === codigo;
      })[0];
      if (local) { pintarGrupo(local); return msg("msg-grupo", "Salida encontrada en este dispositivo.", true); }
      return msg("msg-grupo",
        "En modo local solo se reconocen salidas de este dispositivo. Canjear códigos de otros requiere publicar en Vercel.", false);
    }
    api("grupos/unirse", { method: "POST", body: { codigo: codigo,
      tuNombre: $("unirse-tu-nombre").value.trim() } }).then(function (r) {
        if (r.data && r.data.ok) {
          estado.miembroId = r.data.miembroId; pintarGrupo(r.data.grupo);
          msg("msg-grupo", "¡Ya estás dentro de la salida!", true);
          cargarDatosCuenta();
        } else msg("msg-grupo", (r.data && r.data.error) || "No se pudo unir.", false);
      });
  });

  // ---- Arranque: detectar backend real vs modo local ----------------------
  pintarLocal(); pintarSesion();
  api("auth/yo").then(function (r) {
    if (r.data && r.data.ok) {
      estado.backend = true;
      estado.usuario = r.data.autenticado ? r.data.usuario : null;
      pintarSesion(); cargarDatosCuenta();
    } else {
      estado.backend = false;
      $("aviso-local").classList.remove("oculto");
      $("planes-origen").textContent = "Planes guardados en este dispositivo (modo local).";
    }
  }).catch(function () {
    estado.backend = false;
    $("aviso-local").classList.remove("oculto");
  });
})();
