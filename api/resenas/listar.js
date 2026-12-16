// GET /api/resenas/listar?lugar=<id> — solo reseñas APROBADAS, sin datos
// de cuenta. GET /api/resenas/listar?mias=1 — las del usuario en sesión
// (incluye pendientes, para su dashboard).
import { handler, guardGet, requireKV, rateLimit, err, json, requireUser,
  validId, kvKey, kvGetJSON, sha256 } from "../_seguridad.js";

const vista = (r) => ({ id: r.id, lugar: r.lugar, lugarNombre: r.lugarNombre || "",
  calificacion: r.calificacion, texto: r.texto, autorNombre: r.autorNombre,
  estado: r.estado, creadaEn: r.creadaEn });

export default handler(async (req, res) => {
  if (!guardGet(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "resenas-listar", 120, 900))) return;
  if (req.query?.mias === "1") {
    const user = await requireUser(req, res); if (!user) return;
    const mias = await kvGetJSON(kvKey("resenas-usuario", user.id));
    return json(res, 200, { ok: true, resenas: (Array.isArray(mias) ? mias : []).map(vista) });
  }
  const lugar = validId(req.query?.lugar, 80);
  if (!lugar) return err(res, 400, "Indica el lugar: ?lugar=<id>.");
  const lista = await kvGetJSON(kvKey("resenas-lugar", sha256(lugar).slice(0, 40)));
  const aprobadas = (Array.isArray(lista) ? lista : []).filter((r) => r.estado === "aprobada");
  return json(res, 200, { ok: true, resenas: aprobadas.map(vista) });
});
