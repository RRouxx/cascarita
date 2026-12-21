// ══════════════════════════════════════════════════════════════════════════════════════════════
// 👤 CUENTAS PROPIAS DE CASCARITA (2026-12-20) — portado de Sports Monitor PRO (src/cuentas.js, 25-nov)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Pedido de RRoux: un inicio de sesión como el de SM PRO (correo, contraseña, nombre de usuario y avatar)
// y fuera Facebook, «para que el usuario sienta que se puede personalizar mejor». Google se queda como
// opción. En los rankings sale el NOMBRE DE USUARIO, no el nombre real.
//
// Aquí vive lo PURO (o solo WebCrypto): validaciones, hash de la contraseña, tokens, catálogo de
// avatares y clubes, y los correos. Las rutas viven en cuentasrutas.js.
// ══════════════════════════════════════════════════════════════════════════════════════════════

import { AVATARES, AVATAR_INICIAL } from "./avatares.js";
export { AVATARES, AVATAR_INICIAL };

const te = new TextEncoder();

// ── Avatares (sin foto subida, como SM PRO: no ocupan espacio y no hay nada que moderar) ─────
export const avatarValido = (id) => AVATARES.some(a => a.id === id);
export const urlAvatar = (id) => "/assets/avatares/" + (avatarValido(id) ? id : AVATAR_INICIAL) + ".webp";

// Cuentas de Google de antes de las cuentas propias (sin usuario elegido): en lo público NO sale su
// nombre real ni su foto de Google, sino «Daniel T.» + el avatar inicial, hasta que completen su perfil.
export function nombreCorto(nombre) {
  const p = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (!p.length) return "Jugador";
  const n = p[0].slice(0, 20);
  return p[1] ? n + " " + p[1].charAt(0).toLocaleUpperCase("es-MX") + "." : n;
}
// Fila de ranking/comentario/grupo → versión pública. Espera la columna `_usr` (u.usuario) y la quita.
export function filaPublica(r) {
  if (!r) return r;
  const { _usr, ...f } = r;
  if (_usr == null || _usr === "") { f.nombre = nombreCorto(f.nombre); f.avatar = urlAvatar(AVATAR_INICIAL); }
  else f.perfil = _usr;   // con usuario elegido: su nombre lleva a /jugador/?u=
  return f;
}

// ── Club favorito: los 18 de Liga MX (id de ESPN = nombre del escudo en assets/escudos) ───────
export const CLUBES = [
  ["227", "América"], ["226", "Atlante"], ["216", "Atlas"], ["15720", "Atlético de San Luis"],
  ["218", "Cruz Azul"], ["17851", "FC Juárez"], ["219", "Guadalajara"], ["228", "León"],
  ["220", "Monterrey"], ["229", "Necaxa"], ["234", "Pachuca"], ["231", "Puebla"],
  ["233", "Pumas UNAM"], ["222", "Querétaro"], ["225", "Santos"], ["232", "Tigres UANL"],
  ["10125", "Tijuana"], ["223", "Toluca"],
];
export const clubValido = (id) => CLUBES.some(c => c[0] === String(id));

// ── Nombre de usuario ─────────────────────────────────────────────────────────────────────────
// 3 a 20 caracteres: letras, números o guion bajo. Único SIN distinguir mayúsculas (`llave`).
// Se compara contra la llave SIN guiones bajos para que «a_d_m_i_n» no se cuele.
export const RESERVADOS = ["admin", "administrador", "root", "soporte", "support", "ayuda", "help",
  "cascarita", "cascaritas", "cascara", "elcascara", "oficial", "staff", "moderador", "sistema", "system",
  "null", "undefined", "anonimo", "jugador", "rroux"];
const GROSERIAS = ["puto", "puta", "pendejo", "verga", "chinga", "culero", "mamada", "joto", "marica",
  "nazi", "hitler", "pito", "panocha", "cogid", "mierda"];
// `dueno`: el admin con correo confirmado sí puede usar un nombre reservado (RRoux es de RRoux).
export function validarUsuario(u, dueno) {
  const s = String(u == null ? "" : u).trim();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(s)) return { ok: false, error: "De 3 a 20 caracteres: solo letras, números o guion bajo." };
  const llave = s.toLowerCase();
  const plano = llave.replace(/_/g, "");
  if (!dueno && RESERVADOS.some(r => plano === r || plano.startsWith(r))) return { ok: false, error: "Ese nombre está reservado. Elige otro." };
  if (GROSERIAS.some(g => plano.includes(g))) return { ok: false, error: "Ese nombre no está permitido. Elige otro." };
  return { ok: true, usuario: s, llave };
}
// Sugerencia a partir del nombre o el correo (para quien entra con Google por primera vez).
export function usuarioSugerido(nombre, correo) {
  const base = String(nombre || String(correo || "").split("@")[0] || "")
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "").slice(0, 16);
  return base.length >= 3 ? base : "jugador_" + Math.floor(100 + Math.random() * 900);
}

// ── Correo ────────────────────────────────────────────────────────────────────────────────────
export const normalizarCorreo = (c) => String(c == null ? "" : c).trim().toLowerCase();
export function validarCorreo(c) {
  const s = normalizarCorreo(c);
  if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: false, error: "Escribe un correo válido." };
  return { ok: true, correo: s };
}

// ── Contraseña ────────────────────────────────────────────────────────────────────────────────
// 8 a 128, con al menos una letra y un número, que no sea de las más usadas ni el usuario o el correo.
const COMUNES = ["12345678", "123456789", "1234567890", "password", "password1", "contraseña", "contrasena",
  "qwerty123", "abc12345", "iloveyou1", "america1", "chivas123", "mexico123", "futbol123", "11111111",
  "qwertyuiop", "asdf1234", "admin123", "pass1234", "hola1234", "teamo123", "aa123456", "1q2w3e4r",
  "cascarita1", "cascarita123", "pumas123", "cruzazul1", "tigres123", "rayados1"];
export function validarContrasena(p, { usuario = "", correo = "" } = {}) {
  const s = String(p == null ? "" : p);
  if (s.length < 8) return { ok: false, error: "Usa 8 caracteres o más." };
  if (s.length > 128) return { ok: false, error: "Usa 128 caracteres o menos." };
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(s) || !/[0-9]/.test(s)) return { ok: false, error: "Incluye al menos una letra y un número." };
  const l = s.toLowerCase();
  if (COMUNES.includes(l)) return { ok: false, error: "Es una de las contraseñas más usadas. Elige otra." };
  if ((usuario && l === String(usuario).toLowerCase()) || (correo && l === normalizarCorreo(correo))) {
    return { ok: false, error: "No uses tu usuario ni tu correo como contraseña." };
  }
  return { ok: true };
}

// ── Hash de la contraseña: PBKDF2-SHA256 ──────────────────────────────────────────────────────
// La contraseña NUNCA se guarda: se guarda el resultado de pasarla 100,000 veces por SHA-256 con una
// sal aleatoria propia de cada cuenta. 100,000 es el máximo que acepta WebCrypto en Workers.
export const PBKDF2_ITER = 100000;
export const b64u = (buf) => {
  let s = ""; const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const deB64u = (s) => {
  const t = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "===".slice((t.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
async function derivar(pass, sal, iter) {
  const k = await crypto.subtle.importKey("raw", te.encode(String(pass)), "PBKDF2", false, ["deriveBits"]);
  return b64u(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iter }, k, 256));
}
export async function hashContrasena(pass, iter = PBKDF2_ITER) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  return { hash: await derivar(pass, sal, iter), sal: b64u(sal), iter };
}
// Comparación de tiempo constante: no se corta en la primera letra distinta.
export function igualesSeguro(a, b) {
  const x = String(a), y = String(b);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) d |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return d === 0;
}
export async function verificarContrasena(pass, { pass_hash, pass_sal, pass_iter } = {}) {
  if (!pass_hash || !pass_sal || !pass_iter) return false;
  return igualesSeguro(await derivar(pass, deB64u(pass_sal), pass_iter), pass_hash);
}

// ── Tokens de un solo uso (enlaces del correo, id de sesión, id de cuenta) ────────────────────
export const tokenAleatorio = (bytes = 32) => b64u(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256(txt) { return b64u(await crypto.subtle.digest("SHA-256", te.encode(String(txt)))); }

// ── Dispositivo, para la lista de sesiones abiertas ───────────────────────────────────────────
export function dispositivoDe(ua) {
  const s = String(ua || "");
  if (/iPhone/.test(s)) return "iPhone";
  if (/iPad/.test(s)) return "iPad";
  if (/Android/.test(s)) return "Android";
  const nav = /Edg\//.test(s) ? "Edge" : /OPR\//.test(s) ? "Opera" : /Firefox\//.test(s) ? "Firefox"
    : /Chrome\//.test(s) ? "Chrome" : /Safari\//.test(s) ? "Safari" : "Navegador";
  const so = /Windows/.test(s) ? "Windows" : /Mac OS X|Macintosh/.test(s) ? "Mac" : /Linux/.test(s) ? "Linux" : "";
  return so ? nav + " en " + so : nav;
}

// ── Límites de intentos: [máximo, ventana en ms] ──────────────────────────────────────────────
// Entrar se limita por IP Y por cuenta: lo segundo frena a quien prueba contraseñas contra UNA cuenta
// desde muchas IPs. En México mucha gente comparte IP (datos móviles): por eso entrarIp es generoso.
export const LIMITES = {
  registro: [5, 3600e3],
  entrarIp: [20, 15 * 60e3],
  entrarCuenta: [8, 15 * 60e3],
  olvide: [3, 3600e3],
  reenviar: [3, 3600e3],
};

// ── Los correos ───────────────────────────────────────────────────────────────────────────────
// Texto y HTML siempre juntos (algunos clientes solo leen texto, y ayuda contra el spam). Sin imágenes.
export const REMITENTE = { email: "cuentas@cascaritas.com.mx", name: "Cascarita" };
export const RESPONDER_A = "help@cascaritas.com.mx";
const escH = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function marcoCorreo(titulo, parrafos, boton) {
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#17202a">'
    + '<p style="font-size:14px;letter-spacing:.06em;color:#12a552;margin:0 0 18px"><b>⚽ CASCARITA</b></p>'
    + '<h1 style="font-size:22px;margin:0 0 14px">' + escH(titulo) + "</h1>"
    + parrafos.map(p => '<p style="font-size:15px;line-height:1.5;margin:0 0 14px">' + escH(p) + "</p>").join("")
    + (boton ? '<p style="margin:22px 0"><a href="' + escH(boton.url) + '" style="background:#17c964;color:#04150b;padding:13px 22px;border-radius:10px;text-decoration:none;font-weight:bold;display:inline-block">' + escH(boton.texto) + "</a></p>"
      + '<p style="font-size:12px;color:#5b6875;margin:0 0 14px">Si el botón no abre, copia este enlace: ' + escH(boton.url) + "</p>" : "")
    + '<p style="font-size:12px;color:#5b6875;margin:24px 0 0">Si no fuiste tú, ignora este correo o escríbenos a help@cascaritas.com.mx.</p></div>';
  const text = titulo + "\n\n" + parrafos.join("\n\n") + (boton ? "\n\n" + boton.texto + ": " + boton.url : "")
    + "\n\nSi no fuiste tú, ignora este correo o escríbenos a help@cascaritas.com.mx.";
  return { html, text };
}
export function correoVerificar(usuario, url) {
  return { subject: "Confirma tu correo · Cascarita",
    ...marcoCorreo("Confirma tu correo", ["¡Hola, " + usuario + "! Para terminar de crear tu cuenta de Cascarita, confirma que este correo es tuyo.", "El enlace vence en 48 horas."], { texto: "Confirmar mi correo", url }) };
}
export function correoReset(usuario, url) {
  return { subject: "Crea una contraseña nueva · Cascarita",
    ...marcoCorreo("Crea una contraseña nueva", ["Hola, " + usuario + ". Pediste cambiar la contraseña de tu cuenta de Cascarita.", "El enlace vence en 1 hora y sirve una sola vez. Al cambiarla se cierran tus sesiones en los demás dispositivos."], { texto: "Crear contraseña nueva", url }) };
}
// ¿Hay con qué mandar correos? (binding send_email «EMAIL»; se activa al dar de alta el dominio).
export const correoActivo = (env) => !!(env && env.EMAIL && typeof env.EMAIL.send === "function");
// Manda un correo. Nunca truena: devuelve { ok, error } para que la ruta decida qué decir.
export async function enviarCorreo(env, to, msj) {
  if (!correoActivo(env)) return { ok: false, error: "sin-binding" };
  try {
    await env.EMAIL.send({ to, from: REMITENTE, replyTo: RESPONDER_A, subject: msj.subject, html: msj.html, text: msj.text });
    return { ok: true };
  } catch (e) { return { ok: false, error: (e && e.code) || (e && e.message) || "error" }; }
}
