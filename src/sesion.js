// ============================================================
// Sesión de Cascarita: cookie `sesion` = JWT HS256 firmado con SESSION_SECRET (Web Crypto).
// Antes vivía dentro de index.js; se separó (20-dic) para que las rutas de cuentas la compartan.
//
// Payload: { uid, nombre, avatar, sid?, exp }.
//   · uid    = usuarios.id ("g:<sub>" Google, "c:<aleatorio>" correo y contraseña)
//   · sid    = fila de la tabla `sesiones`. Si existe, la sesión es REVOCABLE: cerrar sesión en otro
//              dispositivo, cambiar la contraseña o borrar la cuenta borra la fila y la cookie deja de
//              valer aunque siga firmada. Las cookies de antes del 20-dic no traen sid: valen hasta vencer.
// ============================================================

const te = new TextEncoder();
export const DIAS_SESION = 30;

function b64urlFromBytes(bytes) {
  let s = ""; for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const b64urlFromStr = (str) => b64urlFromBytes(te.encode(str));
function bytesFromB64url(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const strFromB64url = (s) => new TextDecoder().decode(bytesFromB64url(s));

async function claveHmac(env) {
  const secreto = env.SESSION_SECRET || "dev-inseguro-cambia-esto";
  return crypto.subtle.importKey("raw", te.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function firmarSesion(payload, env, segundos = DIAS_SESION * 86400) {
  const cuerpo = { ...payload, exp: Math.floor(Date.now() / 1000) + segundos };
  const head = b64urlFromStr(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64urlFromStr(JSON.stringify(cuerpo));
  const key = await claveHmac(env);
  const sig = await crypto.subtle.sign("HMAC", key, te.encode(head + "." + body));
  return `${head}.${body}.${b64urlFromBytes(new Uint8Array(sig))}`;
}

export async function verificarSesion(token, env) {
  if (!token || !env.SESSION_SECRET) return null; // sin secreto: ninguna sesión es válida
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  const [head, body, sig] = partes;
  const key = await claveHmac(env);
  let ok = false;
  try { ok = await crypto.subtle.verify("HMAC", key, bytesFromB64url(sig), te.encode(head + "." + body)); } catch { return null; }
  if (!ok) return null;
  let payload;
  try { payload = JSON.parse(strFromB64url(body)); } catch { return null; }
  if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export const cookieSesion = (token) => `sesion=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${DIAS_SESION * 86400}`;
export const cookieBorrar = () => "sesion=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";

export function leerCookie(request, nombre) {
  const cookie = request.headers.get("Cookie") || "";
  const m = cookie.match(new RegExp("(?:^|;\\s*)" + nombre + "=([^;]+)"));
  return m ? m[1] : null;
}

// El usuario de la petición, o null. Si la cookie trae `sid` y su fila ya no existe (o venció), no vale.
// Si D1 falla al revisar, NO se le cierra la sesión a nadie por eso.
export async function usuarioDe(request, env) {
  const p = await verificarSesion(leerCookie(request, "sesion"), env);
  if (!p || !p.uid) return null;
  if (p.sid) {
    let fila;
    try {
      fila = await env.cascarita.prepare("SELECT usuario_id, expira, ultimo FROM sesiones WHERE id = ?").bind(p.sid).first();
    } catch { return p; }
    if (!fila || fila.usuario_id !== p.uid || fila.expira < Date.now()) return null;
    if (Date.now() - (fila.ultimo || 0) > 3600e3) {   // «última vez» de la lista de sesiones, 1 vez por hora
      try { await env.cascarita.prepare("UPDATE sesiones SET ultimo = ? WHERE id = ?").bind(Date.now(), p.sid).run(); } catch {}
    }
  }
  return p;
}
