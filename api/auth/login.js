// POST /api/auth/login { email, password } — error siempre genérico.
import { handler, guardPost, requireKV, rateLimit, readBody, err, json,
  validEmail, validPassword, verifyPassword, verifyDummy, kvKey, kvGetJSON,
  sha256, crearSesion, publicUser } from "../_seguridad.js";

export default handler(async (req, res) => {
  if (!guardPost(req, res) || !requireKV(res)) return;
  if (!(await rateLimit(req, res, "login", 15, 900))) return;
  const body = await readBody(req, res); if (!body) return;
  const email = validEmail(body.email);
  const password = validPassword(body.password);
  if (!email || !password) return err(res, 401, "Correo o contraseña incorrectos.");

  const ref = await kvGetJSON(kvKey("email", sha256(email)));
  const user = ref?.userId ? await kvGetJSON(kvKey("usuario", ref.userId)) : null;
  if (!user) { await verifyDummy(password); return err(res, 401, "Correo o contraseña incorrectos."); }
  if (!(await verifyPassword(password, user.passwordHash)))
    return err(res, 401, "Correo o contraseña incorrectos.");
  await crearSesion(req, res, user.id);
  return json(res, 200, { ok: true, usuario: publicUser(user) });
});
