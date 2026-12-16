// POST /api/resenas/crear { lugar, lugarNombre?, calificacion 1-5, texto }
// Requiere sesión. Nace en estado "pendiente" (moderación): no se publica
// en listar hasta aprobarla (cambiar estado a "aprobada" en KV).
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  requireUser, validTexto, validId, kvKey, kvGetJSON, kvSetJSON, sha256, nuevoId } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "resenas", 10, 3600))) return;
  const user = await requireUser(req, res); if (!user) return;
  const body = await readBody(req, res); if (!body) return;
  const lugar = validId(body.lugar, 80);
  const texto = validTexto(body.texto, 10, 1000);
  const calificacion = Number(body.calificacion);
  const lugarNombre = body.lugarNombre ? validTexto(body.lugarNombre, 1, 120) : "";
  if (!lugar || !texto || lugarNombre === null ||
      !Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5)
    return err(res, 400, "Revisa el lugar, la calificación (1 a 5) y tu reseña (10 a 1000 caracteres).");

  const resena = { id: nuevoId(), lugar, lugarNombre, calificacion, texto,
    autorId: user.id, autorNombre: user.nombre, estado: "pendiente",
    creadaEn: new Date().toISOString() };
  const keyLugar = kvKey("resenas-lugar", sha256(lugar).slice(0, 40));
  const delLugar = (await kvGetJSON(keyLugar)) || [];
  if (Array.isArray(delLugar)) { delLugar.unshift(resena); await kvSetJSON(keyLugar, delLugar.slice(0, 500)); }
  const keyMias = kvKey("resenas-usuario", user.id);
  const mias = (await kvGetJSON(keyMias)) || [];
  if (Array.isArray(mias)) { mias.unshift(resena); await kvSetJSON(keyMias, mias.slice(0, 200)); }
  return json(res, 201, { ok: true, estado: "pendiente",
    mensaje: "Gracias. Tu reseña quedó en revisión y se publicará al aprobarse." });
});
