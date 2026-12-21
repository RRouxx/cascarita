// ══════════════════════════════════════════════════════════════════════════════════════════════
// 👤 RUTAS DE CUENTA DE CASCARITA (2026-12-20) — /api/cuenta/* y /api/auth/google
// La página es estática (/cuenta/index.html); aquí solo hay JSON. Portado de SM PRO (cuentasrutas.js).
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Lo que protege, en orden de importancia:
//   1. La contraseña nunca se guarda ni viaja de regreso: PBKDF2 (cuentas.js).
//   2. Los enlaces del correo son de un solo uso y se guardan como hash (tokens_cuenta).
//   3. Límite de intentos por IP y por cuenta (intentos_cuenta), y «olvidé» contesta igual exista o no
//      el correo: nadie puede usarlo para averiguar quién tiene cuenta.
//   4. Un POST que viene de otro sitio se rechaza (Origin), además de SameSite=Lax en la cookie.
//   5. Cada dispositivo es una fila en `sesiones`: cerrarla, cambiar la contraseña o borrar la cuenta
//      apaga la cookie aunque siga firmada (usuarioDe en sesion.js).
//   6. Turnstile (anti-bot) en el registro, el mismo de los comentarios.
// ══════════════════════════════════════════════════════════════════════════════════════════════

import {
  validarUsuario, validarCorreo, normalizarCorreo, validarContrasena, hashContrasena, verificarContrasena,
  tokenAleatorio, sha256, dispositivoDe, avatarValido, urlAvatar, clubValido, usuarioSugerido, LIMITES,
  PBKDF2_ITER, AVATAR_INICIAL, correoVerificar, correoReset, enviarCorreo, correoActivo,
} from "./cuentas.js";
import { firmarSesion, cookieSesion, cookieBorrar, usuarioDe, verificarSesion, leerCookie, DIAS_SESION } from "./sesion.js";

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra } });
const ipDe = (req) => req.headers.get("cf-connecting-ip") || "sin-ip";

// ── Consultas ─────────────────────────────────────────────────────────────────────────────────
// Correo del admin Y confirmado (escribir el correo del admin al registrarse no basta).
const esDueno = (env, yo) => !!(yo && yo.verificado && yo.email && String(env.ADMIN_EMAILS || "").toLowerCase().split(",").map(x => x.trim()).includes(String(yo.email).toLowerCase()));
const COLS = "id, email, nombre, avatar, usuario, usuario_llave, avatar_id, club, pass_hash, pass_sal, pass_iter, verificado, google_sub, usuario_cambio, COALESCE(oculto,0) AS oculto";
const filaPorId = (env, id) => env.cascarita.prepare(`SELECT ${COLS} FROM usuarios WHERE id = ?`).bind(id).first();
const filaPorCorreo = (env, c) => env.cascarita.prepare(`SELECT ${COLS} FROM usuarios WHERE email = ?`).bind(normalizarCorreo(c)).first();
const filaPorLlave = (env, k) => env.cascarita.prepare(`SELECT ${COLS} FROM usuarios WHERE usuario_llave = ?`).bind(k).first();
const filaPorGoogle = (env, sub) => env.cascarita.prepare(`SELECT ${COLS} FROM usuarios WHERE google_sub = ?`).bind(sub).first();

async function excedido(env, clave, [max, ventana]) {
  try {
    const r = await env.cascarita.prepare("SELECT COUNT(*) AS n FROM intentos_cuenta WHERE clave = ? AND ms > ?").bind(clave, Date.now() - ventana).first();
    return ((r && r.n) || 0) >= max;
  } catch { return false; }
}
async function anotar(env, clave) {
  try {
    await env.cascarita.prepare("INSERT INTO intentos_cuenta (clave, ms) VALUES (?, ?)").bind(clave, Date.now()).run();
    if (Math.random() < 0.05) await env.cascarita.prepare("DELETE FROM intentos_cuenta WHERE ms < ?").bind(Date.now() - 86400e3).run();
  } catch {}
}
const limpiarIntentos = (env, clave) => env.cascarita.prepare("DELETE FROM intentos_cuenta WHERE clave = ?").bind(clave).run().catch(() => {});

// ── Lo que el navegador ve de la cuenta (nunca hash, sal ni google_sub) ──────────────────────
export function perfilPublico(f) {
  if (!f) return null;
  return { id: f.id, nombre: f.nombre, avatar: f.avatar, usuario: f.usuario || null, avatarId: f.avatar_id || null,
    club: f.club || null, perfilCompleto: !!f.usuario };
}

// ── La sesión: una fila en `sesiones` + la cookie firmada ─────────────────────────────────────
export async function abrirSesion(env, fila, req) {
  const sid = tokenAleatorio(16), ahora = Date.now();
  await env.cascarita.prepare(
    "INSERT INTO sesiones (id, usuario_id, creado, ultimo, expira, dispositivo, lugar) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(sid, fila.id, ahora, ahora, ahora + DIAS_SESION * 86400e3, dispositivoDe(req.headers.get("user-agent")),
    (req.cf && req.cf.city) || null).run();
  return { sid, cookie: cookieSesion(await firmarSesion({ uid: fila.id, nombre: fila.nombre, avatar: fila.avatar, sid }, env)) };
}
// La cookie lleva nombre y avatar (los rankings los leen de ahí para «tu lugar»): al cambiarlos se reemite.
async function reemitir(env, fila, sid) {
  return cookieSesion(await firmarSesion({ uid: fila.id, nombre: fila.nombre, avatar: fila.avatar, sid }, env));
}
const cerrarOtras = (env, uid, sid) => env.cascarita.prepare("DELETE FROM sesiones WHERE usuario_id = ? AND id <> ?").bind(uid, sid || "").run();

async function mandarVerificacion(env, fila, origen) {
  const t = tokenAleatorio();
  await env.cascarita.prepare("INSERT INTO tokens_cuenta (hash, usuario_id, tipo, expira) VALUES (?, ?, 'verificar', ?)")
    .bind(await sha256(t), fila.id, Date.now() + 48 * 3600e3).run();
  return enviarCorreo(env, fila.email, correoVerificar(fila.usuario || fila.nombre, origen + "/cuenta/?verificar=" + encodeURIComponent(t)));
}
// Marca usado y devuelve el token si es válido (de ese tipo, sin usar, sin vencer). Atómico: UPDATE … RETURNING.
// Lo mira sin gastarlo: una contraseña que no cumple no debe quemar el enlace.
async function mirarToken(env, t, tipo) {
  if (!t) return null;
  try {
    return await env.cascarita.prepare("SELECT usuario_id FROM tokens_cuenta WHERE hash = ? AND tipo = ? AND usado = 0 AND expira > ?")
      .bind(await sha256(String(t)), tipo, Date.now()).first();
  } catch { return null; }
}
async function usarToken(env, t, tipo) {
  if (!t) return null;
  try {
    return await env.cascarita.prepare(
      "UPDATE tokens_cuenta SET usado = 1 WHERE hash = ? AND tipo = ? AND usado = 0 AND expira > ? RETURNING usuario_id"
    ).bind(await sha256(String(t)), tipo, Date.now()).first();
  } catch { return null; }
}

// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🔑 GOOGLE (ID token de Google Identity Services, el botón de siempre)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// 1) ya lo había usado (google_sub) → entra a esa fila (sea "g:" o una cuenta "c:" que lo ligó);
// 2) primera vez, pero su correo CONFIRMADO por Google ya tiene cuenta → se liga y entra;
// 3) nuevo → fila "g:<sub>" SIN usuario: la página le pide elegir usuario y avatar (perfilCompleto=false).
// Ya NO se copia el nombre ni la foto de Google a los rankings (decisión de RRoux, 20-dic).
export async function authGoogle(request, env) {
  if (!env.SESSION_SECRET) return json({ error: "login no configurado aún (falta SESSION_SECRET)" }, 503);
  const body = await request.json().catch(() => null);
  const credential = body && body.credential;
  if (!credential) return json({ error: "falta credential" }, 400);

  const r = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential));
  if (!r.ok) return json({ error: "token inválido" }, 401);
  const info = await r.json();
  if (env.GOOGLE_CLIENT_ID && info.aud !== env.GOOGLE_CLIENT_ID) return json({ error: "audiencia incorrecta" }, 401);
  if (!["accounts.google.com", "https://accounts.google.com"].includes(info.iss)) return json({ error: "emisor incorrecto" }, 401);
  if (!info.sub) return json({ error: "sin sub" }, 401);
  const correo = info.email ? normalizarCorreo(info.email) : "";
  const correoOk = info.email_verified === true || info.email_verified === "true";

  let fila = await filaPorGoogle(env, info.sub);
  if (!fila && correo && correoOk) {
    const porCorreo = await filaPorCorreo(env, correo);
    if (porCorreo) {
      if (porCorreo.google_sub) return json({ error: "Ese correo ya está ligado a otra cuenta de Google." }, 409);
      await env.cascarita.prepare("UPDATE usuarios SET google_sub = ?, verificado = 1 WHERE id = ?").bind(info.sub, porCorreo.id).run();
      fila = await filaPorId(env, porCorreo.id);
    }
  }
  if (!fila) {
    const uid = "g:" + info.sub;
    await env.cascarita.prepare(
      `INSERT INTO usuarios (id, email, nombre, avatar, avatar_id, google_sub, verificado) VALUES (?, ?, 'Jugador', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET google_sub = excluded.google_sub`
    ).bind(uid, correoOk ? correo : "", urlAvatar(AVATAR_INICIAL), AVATAR_INICIAL, info.sub, correoOk ? 1 : 0).run();
    fila = await filaPorId(env, uid);
  }
  const s = await abrirSesion(env, fila, request);
  return json({ ok: true, usuario: perfilPublico(fila), sugerido: fila.usuario ? null : usuarioSugerido(info.given_name || info.name, correo) },
    200, { "Set-Cookie": s.cookie });
}

// ══════════════════════════════════════════════════════════════════════════════════════════════
// El enrutador de /api/cuenta/*. Devuelve una Response, o null si la ruta no es de cuentas.
//   deps = { verificarTurnstile, borrarUsuarioTodo }
// ══════════════════════════════════════════════════════════════════════════════════════════════
export async function rutasCuenta(request, env, url, ctx, deps) {
  const p = url.pathname;
  if (!p.startsWith("/api/cuenta")) return null;
  const m = request.method;
  const login = await usuarioDe(request, env);
  const yo = login ? await filaPorId(env, login.uid) : null;
  const origen = url.origin;

  // ── Lecturas ──
  if (m === "GET") {
    if (p === "/api/cuenta") {
      if (!yo) return json({ usuario: null, correoActivo: correoActivo(env) });
      const { results } = await env.cascarita.prepare(
        "SELECT id, creado, ultimo, dispositivo, lugar FROM sesiones WHERE usuario_id = ? AND expira > ? ORDER BY ultimo DESC LIMIT 20"
      ).bind(yo.id, Date.now()).all();
      return json({
        usuario: perfilPublico(yo),
        correo: yo.email || "", verificado: !!yo.verificado, tienePass: !!yo.pass_hash, google: !!yo.google_sub,
        correoActivo: correoActivo(env),
        sesiones: (results || []).map(s => ({ id: s.id, actual: s.id === login.sid, creado: s.creado, ultimo: s.ultimo, dispositivo: s.dispositivo, lugar: s.lugar })),
      });
    }
    if (p === "/api/cuenta/usuario") {
      const v = validarUsuario(url.searchParams.get("u"), esDueno(env, yo));
      if (!v.ok) return json({ libre: false, error: v.error });
      const ya = await filaPorLlave(env, v.llave);
      const libre = !ya || !!(yo && ya.id === yo.id);
      return json({ libre, error: libre ? null : "Ya está ocupado." });
    }
    return json({ error: "no encontrado" }, 404);
  }
  if (m !== "POST") return json({ error: "método no permitido" }, 405);

  // Un formulario de OTRO sitio no puede actuar sobre la cuenta.
  const org = request.headers.get("Origin");
  if (org && org !== origen) return json({ error: "Origen no permitido." }, 403);
  const b = (await request.json().catch(() => null)) || {};
  const ip = ipDe(request);

  if (p === "/api/cuenta/registro") {
    if (!env.SESSION_SECRET) return json({ error: "Las cuentas aún no están activas." }, 503);
    if (yo) return json({ error: "Ya tienes la sesión abierta. Sal primero para crear otra cuenta." }, 409);
    if (await excedido(env, "registro:" + ip, LIMITES.registro)) return json({ error: "Demasiados registros desde aquí. Intenta en una hora." }, 429);
    const vu = validarUsuario(b.usuario); if (!vu.ok) return json({ error: vu.error, campo: "usuario" }, 400);
    const vc = validarCorreo(b.correo); if (!vc.ok) return json({ error: vc.error, campo: "correo" }, 400);
    const vp = validarContrasena(b.contrasena, { usuario: vu.usuario, correo: vc.correo }); if (!vp.ok) return json({ error: vp.error, campo: "contrasena" }, 400);
    if (b.edad !== true) return json({ error: "Para crear una cuenta confirma que tienes 13 años o más.", campo: "edad" }, 400);
    if (!(await deps.verificarTurnstile(env, b.turnstileToken, ip))) return json({ error: "No pudimos comprobar que no eres un robot. Recarga e intenta de nuevo." }, 403);
    await anotar(env, "registro:" + ip);
    if (await filaPorLlave(env, vu.llave)) return json({ error: "Ese nombre de usuario ya está ocupado.", campo: "usuario" }, 409);
    if (await filaPorCorreo(env, vc.correo)) return json({ error: "Ya hay una cuenta con ese correo. Entra con tu contraseña o con Google.", campo: "correo" }, 409);
    const avatarId = avatarValido(b.avatar) ? b.avatar : AVATAR_INICIAL;
    const h = await hashContrasena(b.contrasena);
    const uid = "c:" + tokenAleatorio(12);
    try {
      await env.cascarita.prepare(
        `INSERT INTO usuarios (id, email, nombre, avatar, usuario, usuario_llave, avatar_id, club, pass_hash, pass_sal, pass_iter, verificado, usuario_cambio)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL)`
      ).bind(uid, vc.correo, vu.usuario, urlAvatar(avatarId), vu.usuario, vu.llave, avatarId, clubValido(b.club) ? String(b.club) : null,
        h.hash, h.sal, h.iter).run();
    } catch (e) {
      // Dos registros simultáneos con el mismo usuario o correo: el índice único lo frena.
      return json({ error: "Ese usuario o correo se acaba de ocupar. Prueba con otro." }, 409);
    }
    const nueva = await filaPorId(env, uid);
    const envio = mandarVerificacion(env, nueva, origen).catch(() => null);
    if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
    const s = await abrirSesion(env, nueva, request);
    return json({ ok: true, usuario: perfilPublico(nueva) }, 200, { "Set-Cookie": s.cookie });
  }

  if (p === "/api/cuenta/entrar") {
    if (!env.SESSION_SECRET) return json({ error: "Las cuentas aún no están activas." }, 503);
    if (await excedido(env, "entrar:" + ip, LIMITES.entrarIp)) return json({ error: "Demasiados intentos. Espera 15 minutos." }, 429);
    const id = String(b.id || "").trim();
    const f = id.includes("@") ? await filaPorCorreo(env, id) : await filaPorLlave(env, id.toLowerCase());
    if (f && await excedido(env, "cuenta:" + f.id, LIMITES.entrarCuenta)) return json({ error: "Esta cuenta tiene demasiados intentos fallidos. Espera 15 minutos o recupera tu contraseña." }, 429);
    // Sin cuenta (o sin contraseña) se calcula IGUAL un hash: si no, el tiempo diría qué correos existen.
    const bien = f && f.pass_hash ? await verificarContrasena(b.contrasena, f) : (await hashContrasena(String(b.contrasena || ""), PBKDF2_ITER), false);
    if (!bien) {
      await anotar(env, "entrar:" + ip);
      if (f) await anotar(env, "cuenta:" + f.id);
      if (f && !f.pass_hash && f.google_sub) return json({ error: "Esa cuenta entra con Google. Usa el botón de Google (o crea una contraseña con «¿Olvidaste tu contraseña?»)." }, 401);
      return json({ error: "El correo, el usuario o la contraseña no coinciden." }, 401);
    }
    await limpiarIntentos(env, "cuenta:" + f.id);
    const s = await abrirSesion(env, f, request);
    return json({ ok: true, usuario: perfilPublico(f) }, 200, { "Set-Cookie": s.cookie });
  }

  if (p === "/api/cuenta/olvide") {
    const vc = validarCorreo(b.correo); if (!vc.ok) return json({ error: vc.error }, 400);
    if (!correoActivo(env)) return json({ error: "La recuperación por correo todavía no está activa. Escríbenos a help@cascaritas.com.mx." }, 503);
    const generico = { ok: true, mensaje: "Si hay una cuenta con ese correo, te llegó un enlace. Revisa también la carpeta de spam." };
    if (await excedido(env, "olvide:" + vc.correo, LIMITES.olvide) || await excedido(env, "olvideip:" + ip, LIMITES.registro)) return json(generico);
    await anotar(env, "olvide:" + vc.correo); await anotar(env, "olvideip:" + ip);
    const f = await filaPorCorreo(env, vc.correo);
    if (f) {
      const t = tokenAleatorio();
      await env.cascarita.prepare("INSERT INTO tokens_cuenta (hash, usuario_id, tipo, expira) VALUES (?, ?, 'reset', ?)")
        .bind(await sha256(t), f.id, Date.now() + 3600e3).run();
      const envio = enviarCorreo(env, f.email, correoReset(f.usuario || f.nombre, origen + "/cuenta/?nueva=" + encodeURIComponent(t))).catch(() => null);
      if (ctx && ctx.waitUntil) ctx.waitUntil(envio); else await envio;
    }
    return json(generico);
  }

  if (p === "/api/cuenta/reset") {
    const VENCIDO = "El enlace venció o ya se usó. Pide otro en «¿Olvidaste tu contraseña?».";
    const r = await mirarToken(env, b.t, "reset");
    if (!r) return json({ error: VENCIDO }, 400);
    const f = await filaPorId(env, r.usuario_id);
    if (!f) return json({ error: "La cuenta ya no existe." }, 404);
    const vp = validarContrasena(b.contrasena, { usuario: f.usuario, correo: f.email });
    if (!vp.ok) return json({ error: vp.error }, 400);
    if (!await usarToken(env, b.t, "reset")) return json({ error: VENCIDO }, 400);
    const h = await hashContrasena(b.contrasena);
    // Abrió un enlace que llegó a ese correo: el correo es suyo.
    await env.cascarita.prepare("UPDATE usuarios SET pass_hash = ?, pass_sal = ?, pass_iter = ?, verificado = 1 WHERE id = ?").bind(h.hash, h.sal, h.iter, f.id).run();
    await cerrarOtras(env, f.id, "");
    await limpiarIntentos(env, "cuenta:" + f.id);
    const s = await abrirSesion(env, await filaPorId(env, f.id), request);
    return json({ ok: true }, 200, { "Set-Cookie": s.cookie });
  }

  if (p === "/api/cuenta/verificar") {
    const r = await usarToken(env, b.t, "verificar");
    if (!r) return json({ error: "El enlace venció o ya se usó. Pide otro desde Mi cuenta." }, 400);
    await env.cascarita.prepare("UPDATE usuarios SET verificado = 1 WHERE id = ?").bind(r.usuario_id).run();
    return json({ ok: true });
  }

  // ── De aquí en adelante, solo con sesión ──
  if (!yo) return json({ error: "Entra a tu cuenta." }, 401);

  if (p === "/api/cuenta/salir") {
    if (login.sid) await env.cascarita.prepare("DELETE FROM sesiones WHERE id = ?").bind(login.sid).run().catch(() => {});
    return json({ ok: true }, 200, { "Set-Cookie": cookieBorrar() });
  }

  if (p === "/api/cuenta/perfil") {
    // Sirve para COMPLETAR el perfil (Google por primera vez: usuario obligatorio) y para EDITARLO.
    const sets = [], vals = [];
    if (b.usuario != null && b.usuario !== yo.usuario) {
      const vu = validarUsuario(b.usuario, esDueno(env, yo)); if (!vu.ok) return json({ error: vu.error, campo: "usuario" }, 400);
      if (yo.usuario && vu.llave !== yo.usuario_llave) {   // solo cambiar mayúsculas no cuenta como cambio
        const ult = Date.parse(yo.usuario_cambio || "");   // ISO con Z (lo escribe esta misma ruta)
        if (Number.isFinite(ult) && Date.now() - ult < 30 * 86400e3) {
          const cuando = new Date(ult + 30 * 86400e3).toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "long" });
          return json({ error: "Cambiaste tu usuario hace menos de 30 días. Podrás cambiarlo a partir del " + cuando + ".", campo: "usuario" }, 400);
        }
      }
      const ya = await filaPorLlave(env, vu.llave);
      if (ya && ya.id !== yo.id) return json({ error: "Ese nombre de usuario ya está ocupado.", campo: "usuario" }, 409);
      sets.push("usuario = ?", "usuario_llave = ?", "nombre = ?"); vals.push(vu.usuario, vu.llave, vu.usuario);
      if (yo.usuario && vu.llave !== yo.usuario_llave) { sets.push("usuario_cambio = ?"); vals.push(new Date().toISOString()); }
    }
    if (!yo.usuario && !sets.length) return json({ error: "Elige tu nombre de usuario.", campo: "usuario" }, 400);
    if (b.avatar != null && b.avatar !== yo.avatar_id) {
      if (!avatarValido(b.avatar)) return json({ error: "Ese avatar no existe." }, 400);
      sets.push("avatar_id = ?", "avatar = ?"); vals.push(b.avatar, urlAvatar(b.avatar));
    } else if (!yo.avatar_id) {
      // Cuentas de Google de antes del 20-dic: su foto de Google deja de salir en los rankings.
      sets.push("avatar_id = ?", "avatar = ?"); vals.push(AVATAR_INICIAL, urlAvatar(AVATAR_INICIAL));
    }
    if (b.club !== undefined && String(b.club || "") !== String(yo.club || "")) {
      if (b.club && !clubValido(b.club)) return json({ error: "Ese club no está en la lista." }, 400);
      sets.push("club = ?"); vals.push(b.club ? String(b.club) : null);
    }
    if (!sets.length) return json({ ok: true, usuario: perfilPublico(yo), mensaje: "No había nada que cambiar." });
    try {
      await env.cascarita.prepare("UPDATE usuarios SET " + sets.join(", ") + " WHERE id = ?").bind(...vals, yo.id).run();
    } catch { return json({ error: "Ese nombre de usuario se acaba de ocupar. Prueba con otro.", campo: "usuario" }, 409); }
    const nueva = await filaPorId(env, yo.id);
    return json({ ok: true, usuario: perfilPublico(nueva) }, 200, { "Set-Cookie": await reemitir(env, nueva, login.sid) });
  }

  if (p === "/api/cuenta/contrasena") {
    // Con contraseña: pide la actual. Sin contraseña (solo Google): la sesión de Google es la prueba.
    if (yo.pass_hash && !(await verificarContrasena(b.actual, yo))) return json({ error: "Tu contraseña actual no coincide.", campo: "actual" }, 401);
    const vp = validarContrasena(b.contrasena, { usuario: yo.usuario, correo: yo.email }); if (!vp.ok) return json({ error: vp.error, campo: "contrasena" }, 400);
    const h = await hashContrasena(b.contrasena);
    await env.cascarita.prepare("UPDATE usuarios SET pass_hash = ?, pass_sal = ?, pass_iter = ? WHERE id = ?").bind(h.hash, h.sal, h.iter, yo.id).run();
    await cerrarOtras(env, yo.id, login.sid);
    return json({ ok: true, mensaje: yo.pass_hash ? "Contraseña cambiada. Cerramos tu sesión en los demás dispositivos." : "Listo: ya puedes entrar también con tu correo y esta contraseña." });
  }

  if (p === "/api/cuenta/reenviar") {
    if (yo.verificado) return json({ ok: true, mensaje: "Tu correo ya está confirmado." });
    if (!correoActivo(env)) return json({ error: "El envío de correos todavía no está activo." }, 503);
    if (await excedido(env, "reenviar:" + yo.id, LIMITES.reenviar)) return json({ error: "Ya te mandamos varios. Espera una hora." }, 429);
    await anotar(env, "reenviar:" + yo.id);
    const r = await mandarVerificacion(env, yo, origen);
    return r.ok ? json({ ok: true, mensaje: "Te lo mandamos de nuevo. Revisa también spam." }) : json({ error: "No se pudo mandar el correo. Intenta más tarde." }, 502);
  }

  if (p === "/api/cuenta/sesiones/cerrar") {
    if (b.sid && b.sid !== login.sid) await env.cascarita.prepare("DELETE FROM sesiones WHERE id = ? AND usuario_id = ?").bind(String(b.sid), yo.id).run();
    return json({ ok: true });
  }
  if (p === "/api/cuenta/sesiones/otras") {
    await cerrarOtras(env, yo.id, login.sid);
    return json({ ok: true });
  }

  if (p === "/api/cuenta/borrar") {
    // Derecho de cancelación. Si la cuenta tiene contraseña, se pide (una cookie robada no basta).
    if (yo.pass_hash && !(await verificarContrasena(b.contrasena, yo))) return json({ error: "La contraseña no coincide.", campo: "contrasena" }, 401);
    await deps.borrarUsuarioTodo(env.cascarita, yo.id);
    return json({ ok: true, borrado: true }, 200, { "Set-Cookie": cookieBorrar() });
  }

  return json({ error: "no encontrado" }, 404);
}

export const __testCuentas = { perfilPublico, verificarSesion, leerCookie };
