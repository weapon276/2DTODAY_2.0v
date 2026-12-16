// POST /api/planes/guardar { titulo?, fecha?, plan } — Perfect Day del usuario.
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  requireUser, validTexto, sanitizeDeep, kvKey, kvGetJSON, kvSetJSON, nuevoId } from "../_seguridad.js";

const MAX_PLANES = 100;
export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "planes", 60, 3600))) return;
  const user = await requireUser(req, res); if (!user) return;
  const body = await readBody(req, res, 65536); if (!body) return;
  if (!body.plan || typeof body.plan !== "object")
    return err(res, 400, "Falta el plan a guardar.");
  const plan = sanitizeDeep(body.plan);
  if (JSON.stringify(plan).length > 40000) return err(res, 413, "El plan es demasiado grande.");
  const titulo = validTexto(body.titulo ?? plan.titulo ?? plan.title ?? "Mi Perfect Day", 1, 120) || "Mi Perfect Day";
  const fecha = typeof body.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.fecha) ? body.fecha : null;

  const key = kvKey("planes", user.id);
  const lista = (await kvGetJSON(key)) || [];
  if (!Array.isArray(lista)) return err(res, 500, "Algo salió mal. Inténtalo de nuevo.");
  if (lista.length >= MAX_PLANES) return err(res, 409, `Ya tienes ${MAX_PLANES} planes guardados.`);
  const registro = { id: nuevoId(), titulo, fecha, plan, guardadoEn: new Date().toISOString() };
  lista.unshift(registro);
  await kvSetJSON(key, lista);
  return json(res, 201, { ok: true, plan: registro });
});
