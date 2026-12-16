// Ayudas internas de grupos (no es endpoint: empieza con "_").
import { kvKey, kvGetJSON, kvSetJSON, validId } from "../_seguridad.js";

export const grupoKey = (codigo) => kvKey("grupo", codigo);
export const cargarGrupo = (codigo) => kvGetJSON(grupoKey(codigo));
export const guardarGrupo = (g) => kvSetJSON(grupoKey(g.codigo), g);

// Vista pública: nombres y conteo de votos, nunca ids de cuenta ni correos.
/* Inicio de vistaGrupo */
export function vistaGrupo(g) {
  const nombreDe = (id) => g.miembros.find((m) => m.id === id)?.nombre || "Alguien";
  return {
    codigo: g.codigo, nombre: g.nombre, creadoEn: g.creadoEn,
    miembros: g.miembros.map((m) => ({ nombre: m.nombre, conCuenta: m.tipo === "cuenta" })),
    propuestas: g.propuestas.map((p) => ({
      id: p.id, titulo: p.titulo, detalle: p.detalle || "",
      propuestoPor: nombreDe(p.propuestoPor),
      votos: p.votos.length, votantes: p.votos.map(nombreDe),
    })),
  };
}
/* Fin de vistaGrupo */
// Identifica al miembro: sesión (id de cuenta) o miembroId de invitado.
/* Inicio de miembroDe */
export function miembroDe(g, user, body) {
  if (user) { const m = g.miembros.find((x) => x.id === user.id); if (m) return m; }
  const id = validId(body?.miembroId, 64);
  return id ? g.miembros.find((x) => x.id === id) || null : null;
}
/* Fin de miembroDe */
// Índice de grupos por usuario (para el dashboard).
/* Inicio de ligarGrupoAUsuario */
export async function ligarGrupoAUsuario(userId, codigo, nombre) {
  const key = kvKey("grupos-usuario", userId);
  const lista = (await kvGetJSON(key)) || [];
  if (Array.isArray(lista) && !lista.some((x) => x.codigo === codigo)) {
    lista.unshift({ codigo, nombre, unidoEn: new Date().toISOString() });
    await kvSetJSON(key, lista.slice(0, 100));
  }
}
/* Fin de ligarGrupoAUsuario */
