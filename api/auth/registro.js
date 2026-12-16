// POST /api/auth/registro { nombre, email, password }
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validEmail, validTexto, validPassword, hashPassword, kvKey, kvGetJSON,
  kvSetJSON, kvDel, sha256, nuevoId, crearSesion, publicUser } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "registro", 10, 3600))) return;
  const body = await readBody(req, res); if (!body) return;
  const nombre = validTexto(body.nombre, 2, 80);
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  if (!nombre || !email || !password)
    return err(res, 400, "Revisa tus datos: nombre, correo válido y contraseña de al menos 10 caracteres.");

  const emailKey = kvKey("email", sha256(email));
  const user = { id: nuevoId(), nombre, email,
    passwordHash: await hashPassword(password), creadoEn: new Date().toISOString() };
  // NX: reserva el correo atómicamente. Error genérico: no revela si existía.
  if (!(await kvSetJSON(emailKey, { userId: user.id }, { nx: true })))
    return err(res, 409, "No se pudo completar el registro con esos datos. Si ya tienes cuenta, inicia sesión.");
  try { await kvSetJSON(kvKey("usuario", user.id), user); }
  catch (e) { await kvDel(emailKey).catch(() => {}); throw e; }
  await crearSesion(req, res, user.id);
  return json(res, 201, { ok: true, usuario: publicUser(user) });
});
