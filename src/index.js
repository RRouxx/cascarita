// ============================================================
// Cascarita — Worker: sirve el sitio estático + API (auth, resultados, rankings).
// Los juegos son 100% jugables sin login; la cuenta (correo y contraseña, o Google) solo agrega
// ranking real, perfil, grupos y comentarios. Facebook se retiró el 2026-12-20.
// ============================================================

import { PRESUPUESTO, TAM_EQUIPO, MAX_POR_EQUIPO } from "./manager-pool.js";
import { enviarPush, mensajeDelDia } from "./push.js";
import { usuarioDe, cookieBorrar } from "./sesion.js";
import { rutasCuenta, authGoogle, perfilPublico } from "./cuentasrutas.js";
import { filaPublica } from "./cuentas.js";
import { rutasLogros, actualizarLogros, fichasNuevas, nivelGuardado } from "./logrosrutas.js";
import { rutasCamino } from "./vitrinacamino.js";
import { rutaApagada, sitemapSinApagados, selectoresApagados, avisoApagados } from "./apagados.js";
import { rutaDatos, poolDel, esSemanal } from "./datossemanales.js";

// Juegos con ranking (suman puntaje por día; el puntaje se topa a 0-1000 como anti-trampa).
// Toques va aparte (/api/toques) por ser idle con número enorme y validación propia.
const JUEGOS = [
  "wordle", "trivia", "mayoromenor", "costomas", "contexto", "banderas", "escudos", "trayectoria",
  "memorama", "penales", "atajadas", "tiro", "contragolpe", "vitrina", "draft", "conecta", "carrera", "dt",
  "boliche", "basquet", "beisbol"
];
// Tope por juego. Casi todos caben en 1000 por diseño; Contragolpe es una carrera sin fin (metros +
// 10 por balón dorado) y una corrida buena pasa de 1000: antes se recortaba en silencio.
const TOPES = { contragolpe: 5000 };
const topeDe = juego => TOPES[juego] || 1000;

// ---------------- Cabeceras de seguridad ----------------
// CSP "compatible": NO restringe script/style/img por fuente (para no romper AdSense, login de
// Google, Turnstile, YouTube, fonts, etc.), pero SÍ bloquea object/base/clickjacking y fuerza https
// (mixed-content). El anti-XSS primario es el escape de salida; esto es defensa en profundidad.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:",   // unsafe-eval: AdSense lo requiere
  "style-src 'self' 'unsafe-inline' https:",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "connect-src 'self' https:",
  "media-src 'self' https:",
  "frame-src 'self' https:",                                   // YouTube, AdSense, widgets
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'self'",                                    // clickjacking: solo mismo origen
].join("; ");
function conSeguridad(resp, request) {
  // new Response(body, resp) copia status/statusText/headers Y preserva múltiples Set-Cookie (patrón de
  // Workers; new Headers(resp.headers) los colapsaría y rompería el login). Las headers quedan mutables.
  const r = new Response(resp.body, resp);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  r.headers.set("X-Frame-Options", "SAMEORIGIN");
  r.headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=(), usb=()");
  if (new URL(request.url).protocol === "https:") r.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  if ((resp.headers.get("Content-Type") || "").includes("text/html")) r.headers.set("Content-Security-Policy", CSP);
  return r;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    let resp;
    if (url.pathname.startsWith("/api/")) {
      try { resp = await manejarApi(request, env, url, ctx); }
      catch (e) { resp = json({ error: String(e && e.message || e) }, 500); }
    } else if (url.pathname === "/google2c85710b7a4ac886.html") {
      // Verificación de Google Search Console: servida DIRECTA (200 sin redirect).
      resp = new Response("google-site-verification: google2c85710b7a4ac886.html", {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    } else if (rutaApagada(url.pathname)) {
      // Juego apagado (src/apagados.js): a la portada, sin borrar nada.
      resp = new Response(null, { status: 302, headers: { Location: "/#juegos", "Cache-Control": "no-store" } });
    } else {
      // Todo lo demás: el sitio estático (index.html de cada juego, assets, etc.)
      const otra = rutaDatos(url.pathname, diaCDMX(Date.now()));   // datos semanales: ¿ya entró el «próximo»?
      resp = await env.ASSETS.fetch(otra ? new Request(new URL(otra, url), request) : request);
      if (esSemanal(url.pathname) && resp.ok) {
        resp = new Response(resp.body, resp);
        resp.headers.set("Cache-Control", "no-cache");   // siempre revalidar: el contenido cambia a medianoche
      }
      resp = await sinApagados(resp, url);
    }
    return conSeguridad(resp, request);
  },
  // Crons: 15:00Z = aviso del día · resto = recordatorio de quiniela antes del 1er partido.
  async scheduled(event, env, ctx) {
    if (event && event.cron === "0 15 * * *") ctx.waitUntil(enviarAvisoDelDia(env));
    else ctx.waitUntil(avisoQuiniela(env));
  }
};

// Quita del sitio lo de los juegos apagados: tarjetas y bloques marcados en el HTML, y sus <url> del sitemap.
function sinApagados(resp, url) {
  const tipo = resp.headers.get("Content-Type") || "";
  if (resp.status === 200 && url.pathname === "/sitemap.xml") {
    return resp.text().then(xml => new Response(sitemapSinApagados(xml), resp));
  }
  if (!tipo.includes("text/html")) return resp;
  const quita = { element(el) { el.remove(); } };
  let rw = new HTMLRewriter().on("head", { element(el) { el.append(avisoApagados(), { html: true }); } });
  for (const sel of selectoresApagados()) rw = rw.on(sel, quita);
  return rw.transform(resp);
}

// ---------------- Router de API ----------------
async function manejarApi(request, env, url, ctx) {
  const p = url.pathname;
  const m = request.method;

  // Cuentas: registro, entrar, perfil, contraseña, sesiones, recuperar, borrar (cuentasrutas.js).
  const rc = await rutasCuenta(request, env, url, ctx, { verificarTurnstile, borrarUsuarioTodo });
  if (rc) return rc;
  const rl = await rutasLogros(request, env, url);   // logros: vitrina y perfil público (logrosrutas.js)
  if (rl) return rl;
  const rv = await rutasCamino(request, env, url);   // el Camino de La Vitrina (vitrinacamino.js)
  if (rv) return rv;

  if (p === "/api/config") return json({ googleClientId: env.GOOGLE_CLIENT_ID || "", vapidPublic: env.VAPID_PUBLIC || "", turnstileSiteKey: env.TURNSTILE_SITEKEY || "", cuentas: !!env.SESSION_SECRET });
  if (p === "/api/push/subscribe" && m === "POST") return pushSubscribe(request, env);
  if (p === "/api/push/unsubscribe" && m === "POST") return pushUnsubscribe(request, env);
  if (p === "/api/admin/push" && m === "POST") return adminPush(request, env);
  if (p === "/api/me") return me(request, env);
  if (p === "/api/auth/google" && m === "POST") return authGoogle(request, env);
  if (p === "/api/logout" && m === "POST") return logout(request, env);
  if (p === "/api/resultado" && m === "POST") return guardarResultado(request, env);
  if (p === "/api/hit" && m === "POST") return registrarHit(request, env);
  if (p.startsWith("/api/ranking/")) return ranking(request, env, decodeURIComponent(p.slice("/api/ranking/".length)));

  // Quiniela de grupos
  if (p === "/api/quiniela/partidos") return quinielaPartidos(request, env);
  if (p === "/api/quiniela/predecir" && m === "POST") return quinielaPredecir(request, env);
  if (p === "/api/grupo/crear" && m === "POST") return grupoCrear(request, env);
  if (p === "/api/grupo/unir" && m === "POST") return grupoUnir(request, env);
  if (p === "/api/grupo/salir" && m === "POST") return grupoSalir(request, env);
  if (p === "/api/grupo/borrar" && m === "POST") return grupoBorrar(request, env);
  if (p === "/api/grupo/mios") return grupoMios(request, env);
  if (p.startsWith("/api/grupo/")) return grupoTabla(request, env, decodeURIComponent(p.slice("/api/grupo/".length)));

  // Comentarios
  if (p === "/api/comentario" && m === "POST") return comentarioPublicar(request, env);
  if (p.startsWith("/api/comentarios/")) return comentariosListar(env, decodeURIComponent(p.slice("/api/comentarios/".length)));

  // Panel de creador (moderación)
  if (p === "/api/admin/usuarios") return adminUsuarios(request, env);
  if (p === "/api/admin/ocultar" && m === "POST") return adminOcultar(request, env);
  if (p === "/api/admin/borrar" && m === "POST") return adminBorrar(request, env);
  if (p === "/api/admin/metrics") return adminMetrics(request, env);

  // Ranking de Toques (idle, con anti-trampas)
  if (p === "/api/toques" && m === "POST") return toquesGuardar(request, env);
  if (p === "/api/toques/estado") return toquesEstado(request, env);
  if (p === "/api/toques/ranking") return toquesRanking(request, env);

  // Mini-manager semanal
  if (p === "/api/manager/jornada") return managerJornada(request, env);
  if (p === "/api/manager/guardar" && m === "POST") return managerGuardar(request, env);
  if (p === "/api/manager/tabla") return managerTabla(request, env, url.searchParams.get("jornada"));
  if (p.startsWith("/api/manager/grupo/")) return managerGrupo(request, env, decodeURIComponent(p.slice("/api/manager/grupo/".length)), url.searchParams.get("jornada"));

  return json({ error: "no encontrado" }, 404);
}

// ---------------- Utilidades HTTP ----------------
function json(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders }
  });
}

// ---------------- Sesión ----------------
// La cookie firmada vive en sesion.js; las cuentas (correo+contraseña, Google, perfil) en cuentasrutas.js.
// /api/me lee de la BASE (no de la cookie) para que el usuario y el avatar recién cambiados se vean ya.
async function me(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ usuario: null });
  const f = await env.cascarita.prepare(
    "SELECT id, nombre, avatar, usuario, avatar_id, club FROM usuarios WHERE id = ?"
  ).bind(u.uid).first().catch(() => null);
  if (!f) return json({ usuario: null }, 200, { "Set-Cookie": cookieBorrar() });   // cuenta borrada
  const perfil = perfilPublico(f);
  try { perfil.nivel = await nivelGuardado(env.cascarita, u.uid); } catch (e) {}
  // Los días que jugó la cuenta (en cualquier aparato): la racha del navegador los suma a los suyos
  let dias = [];
  try {
    const { results } = await env.cascarita.prepare("SELECT DISTINCT fecha FROM resultados WHERE usuario_id = ? AND fecha >= ? ORDER BY fecha")
      .bind(u.uid, diaCDMX(Date.now() - 400 * 86400000)).all();
    dias = (results || []).map(x => x.fecha);
  } catch (e) {}
  return json({ usuario: perfil, dias });
}

async function logout(request, env) {
  const u = await usuarioDe(request, env);
  if (u && u.sid) await env.cascarita.prepare("DELETE FROM sesiones WHERE id = ?").bind(u.sid).run().catch(() => {});
  return json({ ok: true }, 200, { "Set-Cookie": cookieBorrar() });
}

// ---------------- Resultados y rankings ----------------
async function guardarResultado(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);

  let d;
  try { d = await request.json(); } catch { return json({ error: "cuerpo inválido" }, 400); }
  if (!JUEGOS.includes(d.juego)) return json({ error: "juego inválido" }, 400);

  const fecha = String(d.fecha || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return json({ error: "fecha inválida" }, 400);
  // Integridad del ranking: el ranking suma TODAS las fechas del usuario → si la fecha fuera libre, un
  // script podría mandar 365 días falsos e inflar el total. Se acota a hoy…3 días atrás (server, CDMX):
  // rechaza fechas futuras y backfill viejo, pero deja el juego de hoy + catch-up reciente / desfase de zona.
  const _hoy = diaCDMX(Date.now());
  const _diffDias = (Date.parse(_hoy + "T00:00:00Z") - Date.parse(fecha + "T00:00:00Z")) / 86400000;
  if (!Number.isFinite(_diffDias) || _diffDias < 0 || _diffDias > 3) return json({ error: "fecha fuera de rango" }, 400);
  const dia = parseInt(d.dia) || 0;
  const puntaje = Math.max(0, Math.min(topeDe(d.juego), parseInt(d.puntaje) || 0));
  const gano = d.gano ? 1 : 0;

  await env.cascarita.prepare(
    `INSERT INTO resultados (usuario_id, juego, fecha, dia, puntaje, gano) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(usuario_id, juego, fecha) DO UPDATE SET puntaje=excluded.puntaje, gano=excluded.gano, dia=excluded.dia`
  ).bind(u.uid, d.juego, fecha, dia, puntaje, gano).run();

  // 🏅 Logros: se evalúan con lo recién guardado; si falla, el resultado ya quedó (no se rompe el juego).
  let logros = [];
  try { logros = fichasNuevas((await actualizarLogros(env.cascarita, u.uid)).nuevos); } catch (e) {}
  return json({ ok: true, logros });
}

async function ranking(request, env, juego) {
  if (!JUEGOS.includes(juego)) return json({ error: "juego inválido" }, 400);
  const { results } = await env.cascarita.prepare(
    `SELECT u.nombre AS nombre, u.avatar AS avatar, u.club AS club, u.usuario AS _usr,
            SUM(r.puntaje) AS puntos, COUNT(*) AS jugados
       FROM resultados r JOIN usuarios u ON u.id = r.usuario_id
      WHERE r.juego = ? AND COALESCE(u.oculto, 0) = 0
      GROUP BY r.usuario_id
      ORDER BY puntos DESC, jugados DESC
      LIMIT 20`
  ).bind(juego).all();

  // Posición del que consulta (aunque esté fuera del top 20).
  let miRank = null;
  const u = await usuarioDe(request, env);
  if (u) {
    const mio = await env.cascarita.prepare(
      "SELECT SUM(puntaje) AS puntos, COUNT(*) AS jugados FROM resultados WHERE usuario_id = ? AND juego = ?"
    ).bind(u.uid, juego).first();
    if (mio && mio.puntos != null) {
      const adelante = await env.cascarita.prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT SUM(r.puntaje) AS p, COUNT(*) AS j
             FROM resultados r JOIN usuarios u2 ON u2.id = r.usuario_id
            WHERE r.juego = ? AND COALESCE(u2.oculto, 0) = 0
            GROUP BY r.usuario_id
         ) WHERE p > ? OR (p = ? AND j > ?)`
      ).bind(juego, mio.puntos, mio.puntos, mio.jugados).first();
      miRank = { pos: (adelante ? adelante.n : 0) + 1, puntos: mio.puntos, nombre: u.nombre, avatar: u.avatar };
    }
  }
  return json({ juego, tabla: (results || []).map(filaPublica), miRank });
}

// ---------------- Quiniela de grupos ----------------
const RESULTADOS = ["L", "E", "V"];

function codigoGrupo() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sin I,O,L,0,1 (ambiguos)
  let s = ""; for (let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
}
function fmtFecha(d) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function mapEvento(ev) {
  if (!ev.competitions || !ev.competitions[0]) return null;
  const c = ev.competitions[0].competitors || [];
  if (c.length < 2) return null;
  const h = c.find(x => x.homeAway === "home") || c[0];
  const a = c.find(x => x.homeAway === "away") || c[1];
  const estado = ev.status && ev.status.type ? ev.status.type.state : "pre";
  let resultado = null, marcador = null;
  if (estado === "post") {
    const hs = parseInt(h.score), as = parseInt(a.score);
    if (!isNaN(hs) && !isNaN(as)) { marcador = `${hs}-${as}`; resultado = hs > as ? "L" : (hs < as ? "V" : "E"); }
  }
  return {
    evento: String(ev.id), inicio: ev.date, fecha: ev.date.slice(0, 10), estado, marcador, resultado,
    local: h.team.shortDisplayName || h.team.displayName, localAbbr: h.team.abbreviation,
    visitante: a.team.shortDisplayName || a.team.displayName, visitanteAbbr: a.team.abbreviation
  };
}

// ESPN site.api rechaza (403) el User-Agent por defecto de los Workers: nos presentamos como navegador.
const ESPN_H = { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" } };

// Meses (YYYYMM) que cubren [f1, f2] (YYYYMMDD), en orden. Tope de 24 por seguridad.
function mesesEntre(f1, f2) {
  const out = []; let y = +f1.slice(0, 4), m = +f1.slice(4, 6);
  const y2 = +f2.slice(0, 4), m2 = +f2.slice(4, 6);
  while ((y < y2 || (y === y2 && m <= m2)) && out.length < 24) {
    out.push(`${y}${String(m).padStart(2, "0")}`);
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
async function espnRango(f1, f2) {
  // ESPN agrupa su scoreboard por fecha del ESTE de EE.UU.: un partido de las
  // 01:00Z del día X vive en el scoreboard del día X−1 (nos comió los juegos
  // del jueves de la J1 del Apertura 2026). Pedimos un día extra por lado y
  // filtramos por la fecha UTC del evento → el rango pedido es exacto SIEMPRE.
  // Desde 2026 ESPN responde 400 a los RANGOS (dates=AAAAMMDD-AAAAMMDD) en todas las
  // ligas; el mes entero (dates=AAAAMM) sí funciona y viene completo → pedimos los
  // meses que cubren el rango y filtramos igual que antes.
  const meses = mesesEntre(ymdMasDias(f1, -1), ymdMasDias(f2, 1));
  const listas = await Promise.all(meses.map(async ym => {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/mex.1/scoreboard?dates=${ym}&limit=500`, ESPN_H);
      if (!r.ok) return [];
      return (await r.json()).events || [];
    } catch (e) { return []; }
  }));
  const vistos = new Set(), evs = [];
  for (const e of listas.flat()) if (e && e.id && !vistos.has(e.id)) { vistos.add(e.id); evs.push(e); }
  const a = `${f1.slice(0, 4)}-${f1.slice(4, 6)}-${f1.slice(6, 8)}`;
  const b = `${f2.slice(0, 4)}-${f2.slice(4, 6)}-${f2.slice(6, 8)}`;
  return evs.map(mapEvento).filter(Boolean).filter(e => e.fecha >= a && e.fecha <= b);
}
async function traerPartidos() {
  const hoy = new Date();
  const a = new Date(hoy); a.setDate(a.getDate() - 3);
  const b = new Date(hoy); b.setDate(b.getDate() + 12);
  const evs = await espnRango(fmtFecha(a), fmtFecha(b));
  return evs.sort((x, y) => new Date(x.inicio) - new Date(y.inicio));
}
async function traerResultados(f1, f2) {
  const evs = await espnRango(f1, f2);
  const mapa = {};
  evs.forEach(e => { if (e.resultado) mapa[e.evento] = e.resultado; });
  return mapa;
}

async function quinielaPartidos(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const partidos = await traerPartidos();
  const ids = partidos.map(p => p.evento);
  const mis = {};
  if (ids.length) {
    const ph = ids.map(() => "?").join(",");
    const { results } = await env.cascarita.prepare(
      `SELECT evento, pred FROM predicciones WHERE usuario_id = ? AND evento IN (${ph})`
    ).bind(u.uid, ...ids).all();
    (results || []).forEach(r => { mis[r.evento] = r.pred; });
  }
  partidos.forEach(p => { p.miPred = mis[p.evento] || null; });
  return json({ partidos });
}

async function quinielaPredecir(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => null);
  if (!d || !d.evento || !RESULTADOS.includes(d.pred)) return json({ error: "datos inválidos" }, 400);
  const partidos = await traerPartidos();
  const p = partidos.find(x => x.evento === String(d.evento));
  if (!p) return json({ error: "partido no disponible" }, 400);
  if (p.estado !== "pre") return json({ error: "el partido ya empezó" }, 400);
  await env.cascarita.prepare(
    `INSERT INTO predicciones (usuario_id, evento, fecha, pred) VALUES (?, ?, ?, ?)
     ON CONFLICT(usuario_id, evento) DO UPDATE SET pred = excluded.pred`
  ).bind(u.uid, String(d.evento), p.fecha, d.pred).run();
  return json({ ok: true });
}

async function grupoCrear(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => ({}));
  // strip <> (defensa en profundidad anti-XSS: el nombre de grupo se pinta en rankings compartidos).
  const nombre = (String(d.nombre || "").replace(/[<>]/g, "").trim() || "Mi grupo").slice(0, 40);
  let codigo = null;
  for (let i = 0; i < 6; i++) {
    const c = codigoGrupo();
    const ex = await env.cascarita.prepare("SELECT codigo FROM grupos WHERE codigo = ?").bind(c).first();
    if (!ex) { codigo = c; break; }
  }
  if (!codigo) return json({ error: "intenta de nuevo" }, 500);
  await env.cascarita.prepare("INSERT INTO grupos (codigo, nombre, creador_id) VALUES (?, ?, ?)").bind(codigo, nombre, u.uid).run();
  await env.cascarita.prepare("INSERT OR IGNORE INTO grupo_miembros (codigo, usuario_id) VALUES (?, ?)").bind(codigo, u.uid).run();
  return json({ ok: true, codigo, nombre });
}

async function grupoUnir(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => ({}));
  const codigo = String(d.codigo || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const g = await env.cascarita.prepare("SELECT codigo, nombre FROM grupos WHERE codigo = ?").bind(codigo).first();
  if (!g) return json({ error: "grupo no encontrado" }, 404);
  await env.cascarita.prepare("INSERT OR IGNORE INTO grupo_miembros (codigo, usuario_id) VALUES (?, ?)").bind(codigo, u.uid).run();
  return json({ ok: true, codigo: g.codigo, nombre: g.nombre });
}

async function grupoMios(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const { results } = await env.cascarita.prepare(
    `SELECT g.codigo AS codigo, g.nombre AS nombre,
            (SELECT COUNT(*) FROM grupo_miembros m2 WHERE m2.codigo = g.codigo) AS miembros
       FROM grupo_miembros m JOIN grupos g ON g.codigo = m.codigo
      WHERE m.usuario_id = ? ORDER BY g.creado DESC`
  ).bind(u.uid).all();
  return json({ grupos: results || [] });
}

async function grupoSalir(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => ({}));
  const codigo = String(d.codigo || "").toUpperCase();
  await env.cascarita.prepare("DELETE FROM grupo_miembros WHERE codigo = ? AND usuario_id = ?").bind(codigo, u.uid).run();
  return json({ ok: true });
}

async function grupoBorrar(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => ({}));
  const codigo = String(d.codigo || "").toUpperCase();
  const g = await env.cascarita.prepare("SELECT creador_id FROM grupos WHERE codigo = ?").bind(codigo).first();
  if (!g) return json({ error: "grupo no encontrado" }, 404);
  if (g.creador_id !== u.uid) return json({ error: "solo el creador puede borrar el grupo" }, 403);
  await env.cascarita.prepare("DELETE FROM grupo_miembros WHERE codigo = ?").bind(codigo).run();
  await env.cascarita.prepare("DELETE FROM grupos WHERE codigo = ?").bind(codigo).run();
  return json({ ok: true });
}

async function grupoTabla(request, env, codigo) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  codigo = String(codigo || "").toUpperCase();
  const g = await env.cascarita.prepare("SELECT codigo, nombre, creador_id FROM grupos WHERE codigo = ?").bind(codigo).first();
  if (!g) return json({ error: "grupo no encontrado" }, 404);

  const miembros = ((await env.cascarita.prepare(
    `SELECT u.id AS id, u.nombre AS nombre, u.avatar AS avatar, u.club AS club, u.usuario AS _usr
       FROM grupo_miembros m JOIN usuarios u ON u.id = m.usuario_id WHERE m.codigo = ? AND COALESCE(u.oculto, 0) = 0`
  ).bind(codigo).all()).results || []).map(filaPublica);

  const ids = miembros.map(m => m.id);
  let preds = [];
  if (ids.length) {
    const ph = ids.map(() => "?").join(",");
    preds = (await env.cascarita.prepare(
      `SELECT usuario_id, evento, pred, fecha FROM predicciones WHERE usuario_id IN (${ph})`
    ).bind(...ids).all()).results || [];
  }

  let mapa = {};
  if (preds.length) {
    const fechas = preds.map(p => p.fecha).sort();
    mapa = await traerResultados(fechas[0].replace(/-/g, ""), fechas[fechas.length - 1].replace(/-/g, ""));
  }

  const pts = {}, jug = {};
  miembros.forEach(m => { pts[m.id] = 0; jug[m.id] = 0; });
  preds.forEach(pr => {
    const r = mapa[pr.evento];
    if (r) { jug[pr.usuario_id] = (jug[pr.usuario_id] || 0) + 1; if (pr.pred === r) pts[pr.usuario_id] = (pts[pr.usuario_id] || 0) + 1; }
  });

  const tabla = miembros.map(m => ({ nombre: m.nombre, avatar: m.avatar, club: m.club, puntos: pts[m.id] || 0, jugados: jug[m.id] || 0 }))
    .sort((a, b) => b.puntos - a.puntos || b.jugados - a.jugados);
  return json({ codigo: g.codigo, nombre: g.nombre, esCreador: g.creador_id === u.uid, tabla });
}

// ---------------- Comentarios ----------------
const RX_SECCION = /^[a-z0-9:_-]{1,40}$/i;

async function comentariosListar(env, seccion) {
  if (!RX_SECCION.test(seccion)) return json({ error: "sección inválida" }, 400);
  const { results } = await env.cascarita.prepare(
    `SELECT u.nombre AS nombre, u.avatar AS avatar, u.club AS club, u.usuario AS _usr, c.texto AS texto, c.creado AS creado
       FROM comentarios c JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.seccion = ? ORDER BY c.id DESC LIMIT 50`
  ).bind(seccion).all();
  return json({ seccion, comentarios: (results || []).map(filaPublica) });
}

// Verifica el token de Cloudflare Turnstile (anti-bot). DORMIDO hasta configurar TURNSTILE_SECRET:
// sin la llave devuelve true (no bloquea nada). Con la llave, exige un token válido. Gratis.
async function verificarTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;                 // no configurado → no-op
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token) });
    if (ip) body.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const j = await r.json();
    return !!(j && j.success);
  } catch { return false; }
}

async function comentarioPublicar(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => ({}));
  if (!(await verificarTurnstile(env, d.turnstileToken, request.headers.get("CF-Connecting-IP")))) {
    return json({ error: "verificación anti-bot fallida, recarga e intenta de nuevo" }, 403);
  }
  const seccion = String(d.seccion || "");
  const texto = String(d.texto || "").trim().slice(0, 500);
  if (!RX_SECCION.test(seccion)) return json({ error: "sección inválida" }, 400);
  if (!texto) return json({ error: "comentario vacío" }, 400);
  await env.cascarita.prepare("INSERT INTO comentarios (seccion, usuario_id, texto) VALUES (?, ?, ?)").bind(seccion, u.uid, texto).run();
  return json({ ok: true });
}

// ============================================================
// Panel de creador — moderar los rankings (ocultar / borrar usuarios).
// Solo entra quien inicia sesión con un correo de env.ADMIN_EMAILS. La
// verificación se hace con el correo GUARDADO del usuario (login de Google
// verificado), no con nada que mande el cliente.
// ============================================================
// ---------------- Web Push (avisos del día) ----------------
async function pushSubscribe(request, env) {
  if (!env.VAPID_PUBLIC) return json({ error: "push no configurado" }, 503);
  let sub; try { sub = await request.json(); } catch { return json({ error: "cuerpo inválido" }, 400); }
  if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json({ error: "suscripción incompleta" }, 400);
  const u = await usuarioDe(request, env).catch(() => null);
  await env.cascarita.prepare(
    `INSERT INTO push_subs (endpoint, p256dh, auth, usuario, creado_ms, fallos) VALUES (?1,?2,?3,?4,?5,0)
     ON CONFLICT(endpoint) DO UPDATE SET p256dh=?2, auth=?3, usuario=COALESCE(?4, usuario), fallos=0`
  ).bind(sub.endpoint, sub.keys.p256dh, sub.keys.auth, (u && u.uid) || null, Date.now()).run();
  return json({ ok: true });
}
async function pushUnsubscribe(request, env) {
  let b; try { b = await request.json(); } catch { return json({ error: "cuerpo inválido" }, 400); }
  if (!b || !b.endpoint) return json({ error: "falta endpoint" }, 400);
  await env.cascarita.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(b.endpoint).run();
  return json({ ok: true });
}
// Envía un payload a TODAS las suscripciones; borra las muertas (404/410). Devuelve conteo.
async function enviarATodos(env, payload) {
  const { results } = await env.cascarita.prepare("SELECT endpoint, p256dh, auth FROM push_subs").all();
  let enviados = 0, muertos = 0;
  for (const row of (results || [])) {
    const sub = { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } };
    let status = 0;
    try { status = await enviarPush(env, sub, payload); } catch { status = 0; }
    if (status === 201 || status === 200) enviados++;
    else if (status === 404 || status === 410) { muertos++; await env.cascarita.prepare("DELETE FROM push_subs WHERE endpoint = ?").bind(row.endpoint).run(); }
    else await env.cascarita.prepare("UPDATE push_subs SET fallos = fallos + 1 WHERE endpoint = ?").bind(row.endpoint).run();
  }
  return { enviados, muertos, total: (results || []).length };
}
async function enviarAvisoDelDia(env) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return;
  const dia = Math.floor(Date.now() / 86400000);
  return enviarATodos(env, mensajeDelDia(dia));
}
// Día CDMX (UTC-6) en formato YYYY-MM-DD, para agrupar por jornada del aficionado.
function diaCDMX(ms) {
  const d = new Date(ms - 6 * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
// Pura y testeable: ¿toca avisar? Sí si el primer partido "pre" arranca en 20–150 min.
function decidirAvisoQuiniela(ahoraMs, eventos) {
  const prox = (eventos || [])
    .filter(e => e && e.estado === "pre" && new Date(e.inicio).getTime() > ahoraMs)
    .sort((a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime());
  if (!prox.length) return false;
  const mins = (new Date(prox[0].inicio).getTime() - ahoraMs) / 60000;
  return mins >= 20 && mins <= 150;
}
// Recordatorio "asegúrate de tener tus predicciones" antes del primer partido del día.
// Corre cada hora en la ventana de partidos; se dispara UNA vez por día CDMX (dedup en push_avisos).
async function avisoQuiniela(env) {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return;
  try {
    const ahoraMs = Date.now(), dia = diaCDMX(ahoraMs);
    const ya = await env.cascarita.prepare("SELECT 1 FROM push_avisos WHERE fecha = ? AND tipo = 'quiniela'").bind(dia).first();
    if (ya) return;
    const evs = await espnRango(fmtFecha(new Date(ahoraMs)), fmtFecha(new Date(ahoraMs + 86400000)));
    if (!decidirAvisoQuiniela(ahoraMs, evs)) return;
    // marca ANTES de enviar → si algo reintenta, no duplica el aviso
    await env.cascarita.prepare("INSERT OR IGNORE INTO push_avisos (fecha, tipo, enviado_ms) VALUES (?, ?, ?)").bind(dia, "quiniela", Date.now()).run();
    await enviarATodos(env, {
      title: "⚽ ¡Hoy hay futbol!",
      body: "Asegúrate de tener listas tus predicciones antes del primer partido 📝",
      url: "/quiniela/", icon: "/assets/icon-192.png",
    });
  } catch (_e) { /* falta la migración o falló ESPN → no-op silencioso */ }
}
// Admin: dispara un aviso manual (prueba o anuncio). body opcional {title, body, url}.
async function adminPush(request, env) {
  const admin = await esAdmin(request, env);
  if (!admin) return json({ error: "no autorizado" }, 403);
  let b = {}; try { b = await request.json(); } catch {}
  const payload = (b && b.title) ? { title: b.title, body: b.body || "", url: b.url || "/", icon: "/assets/icon-192.png" } : mensajeDelDia(Math.floor(Date.now() / 86400000));
  const r = await enviarATodos(env, payload);
  return json({ ok: true, ...r });
}

// ---------------- Analítica anónima (tablero de crecimiento) ----------------
// Beacon público y barato: 1 fila por (día, visitante anónimo, juego). Sin PII.
async function registrarHit(request, env) {
  if (!env.cascarita) return new Response(null, { status: 204 });
  let b = {}; try { b = await request.json(); } catch {}
  const cid = String(b.cid || "").replace(/[^\w-]/g, "").slice(0, 40);
  if (cid.length < 8) return new Response(null, { status: 204 });
  const juego = (String(b.juego || "portada").replace(/[^\w-]/g, "").slice(0, 32)) || "portada";
  const jugo = b.jugo ? 1 : 0;
  const dia = diaCDMX(Date.now());
  try {
    await env.cascarita.prepare(
      `INSERT INTO hits (dia, cid, juego, jugo, visto_ms) VALUES (?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (dia, cid, juego) DO UPDATE SET jugo = MAX(hits.jugo, excluded.jugo), visto_ms = excluded.visto_ms`
    ).bind(dia, cid, juego, jugo, Date.now()).run();
  } catch (e) { /* silencio: nunca romper la carga por una métrica */ }
  return new Response(null, { status: 204 });
}

// Panel: visitantes/jugadores de hoy, retención ayer→hoy, serie de 14 días y top juegos.
async function adminMetrics(request, env) {
  if (!(await esAdmin(request, env))) return json({ error: "no autorizado" }, 403);
  const db = env.cascarita;
  const hoy = diaCDMX(Date.now()), ayer = diaCDMX(Date.now() - 86400000), desde = diaCDMX(Date.now() - 13 * 86400000);
  const uno = async (sql, ...args) => { try { const r = await db.prepare(sql).bind(...args).first(); return r ? (r.n || 0) : 0; } catch (e) { return 0; } };

  const visitantesHoy = await uno("SELECT COUNT(DISTINCT cid) n FROM hits WHERE dia = ?1", hoy);
  const jugadoresHoy = await uno("SELECT COUNT(DISTINCT cid) n FROM hits WHERE dia = ?1 AND jugo = 1", hoy);
  const partidasHoy = await uno("SELECT COUNT(*) n FROM hits WHERE dia = ?1 AND jugo = 1", hoy);
  const suscriptores = await uno("SELECT COUNT(*) n FROM push_subs");
  const visitantesAyer = await uno("SELECT COUNT(DISTINCT cid) n FROM hits WHERE dia = ?1", ayer);
  const volvieron = await uno(
    "SELECT COUNT(*) n FROM (SELECT DISTINCT cid FROM hits WHERE dia = ?1) a WHERE a.cid IN (SELECT cid FROM hits WHERE dia = ?2)", ayer, hoy);

  let serie = [], topJuegos = [];
  try {
    const r = await db.prepare(
      `SELECT dia, COUNT(DISTINCT cid) v, COUNT(DISTINCT CASE WHEN jugo = 1 THEN cid END) j
       FROM hits WHERE dia >= ?1 GROUP BY dia ORDER BY dia`).bind(desde).all();
    serie = (r.results || []).map(x => ({ dia: x.dia, v: x.v || 0, j: x.j || 0 }));
  } catch (e) {}
  try {
    const r = await db.prepare(
      `SELECT juego, COUNT(DISTINCT cid) n FROM hits WHERE dia = ?1 AND juego != 'portada'
       GROUP BY juego ORDER BY n DESC LIMIT 8`).bind(hoy).all();
    topJuegos = (r.results || []).map(x => ({ juego: x.juego, n: x.n || 0 }));
  } catch (e) {}

  return json({
    hoy, visitantesHoy, jugadoresHoy, partidasHoy, suscriptores, visitantesAyer, volvieron,
    retencion: visitantesAyer ? Math.round(volvieron / visitantesAyer * 100) : 0, serie, topJuegos,
  });
}

async function esAdmin(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return null;
  const admins = String(env.ADMIN_EMAILS || "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
  if (!admins.length) return null;
  // Solo cuenta un correo CONFIRMADO (Google, o el enlace del correo): desde el 20-dic cualquiera puede
  // registrarse escribiendo un correo, y escribir el del admin no debe abrir el panel.
  const row = await env.cascarita.prepare("SELECT email, COALESCE(verificado,0) AS verificado FROM usuarios WHERE id = ?").bind(u.uid).first();
  const email = String((row && row.email) || "").toLowerCase();
  return (email && row.verificado && admins.includes(email)) ? u : null;
}

async function adminUsuarios(request, env) {
  const admin = await esAdmin(request, env);
  if (!admin) return json({ error: "no autorizado" }, 403);
  const { results } = await env.cascarita.prepare(
    `SELECT u.id AS id, u.nombre AS nombre, u.email AS email, u.avatar AS avatar,
            COALESCE(u.oculto, 0) AS oculto, u.creado AS creado,
            (SELECT COUNT(*) FROM resultados r WHERE r.usuario_id = u.id) AS resultados,
            (SELECT COUNT(*) FROM manager_equipos e WHERE e.usuario_id = u.id) AS manager,
            (SELECT COUNT(*) FROM predicciones pr WHERE pr.usuario_id = u.id) AS predicciones,
            (SELECT COUNT(*) FROM comentarios c WHERE c.usuario_id = u.id) AS comentarios
       FROM usuarios u ORDER BY u.creado DESC LIMIT 500`
  ).all();
  return json({ usuarios: results || [], yo: admin.uid });
}

async function adminOcultar(request, env) {
  const admin = await esAdmin(request, env);
  if (!admin) return json({ error: "no autorizado" }, 403);
  const d = await request.json().catch(() => ({}));
  const id = String(d.id || "");
  if (!id) return json({ error: "falta id" }, 400);
  const oculto = d.oculto ? 1 : 0;
  await env.cascarita.prepare("UPDATE usuarios SET oculto = ? WHERE id = ?").bind(oculto, id).run();
  return json({ ok: true, id, oculto });
}

// Borra a un usuario y TODO su rastro. Lo usan el panel /admin y el autoservicio
// "Borrar mi cuenta" (derecho de cancelación del aviso de privacidad), así que
// esta lista es la fuente ÚNICA: al agregar una tabla con datos de usuario, va aquí.
function borrarUsuarioTodo(db, id) {
  return db.batch([
    db.prepare("DELETE FROM resultados WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM predicciones WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM manager_equipos WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM comentarios WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM toques_ranking WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM push_subs WHERE usuario = ?").bind(id),
    db.prepare("DELETE FROM sesiones WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM tokens_cuenta WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM logros WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM vitrina_camino WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM grupo_miembros WHERE usuario_id = ?").bind(id),
    db.prepare("DELETE FROM grupo_miembros WHERE codigo IN (SELECT codigo FROM grupos WHERE creador_id = ?)").bind(id),
    db.prepare("DELETE FROM grupos WHERE creador_id = ?").bind(id),
    db.prepare("DELETE FROM usuarios WHERE id = ?").bind(id)
  ]);
}

async function adminBorrar(request, env) {
  const admin = await esAdmin(request, env);
  if (!admin) return json({ error: "no autorizado" }, 403);
  const d = await request.json().catch(() => ({}));
  const id = String(d.id || "");
  if (!id) return json({ error: "falta id" }, 400);
  await borrarUsuarioTodo(env.cascarita, id);
  return json({ ok: true, id });
}

// El autoservicio «Borrar mi cuenta» vive en cuentasrutas.js (/api/cuenta/borrar) y usa borrarUsuarioTodo.

// ============================================================
// Ranking de Toques (idle) con anti-trampas.
// Un idle 100% cliente no se puede blindar del todo, pero el servidor:
//   1) topa la PRIMERA sincronización (evita "nazco con 10^30"),
//   2) limita el SALTO entre sincronizaciones por el TIEMPO real transcurrido
//      (a lo mucho ×8 por minuto + un piso lineal), y es monótono (nunca baja).
// El ranking se lee del valor VALIDADO por el servidor, no del cliente, y el
// creador puede ocultar/borrar tramposos desde /admin.
// ============================================================
const TOQUES_CAP_INICIAL = 1e9;    // tope de la 1ª sincronización
const TOQUES_PISO = 1e7;           // piso lineal de crecimiento por segundo

// Valor aceptable dado el previo, el reportado y los segundos desde la última sync.
function aceptarToques(prev, total, elapsedSeg) {
  if (!(prev > 0)) return Math.min(total, TOQUES_CAP_INICIAL);
  const s = Math.max(1, elapsedSeg);
  const maxGain = prev * (Math.pow(8, s / 60) - 1) + TOQUES_PISO * s; // hasta ×8/min + piso
  return Math.max(prev, Math.min(total, prev + maxGain));             // monótono y con techo
}

async function toquesGuardar(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => null);
  const total = Number(d && d.total);
  let estrellas = Math.max(0, Math.floor(Number(d && d.estrellas) || 0));
  if (!isFinite(total) || total < 0) return json({ error: "dato inválido" }, 400);

  const ahora = Date.now();
  const row = await env.cascarita.prepare(
    "SELECT mejor, primer_ms, actualizado_ms FROM toques_ranking WHERE usuario_id = ?"
  ).bind(u.uid).first();

  const prev = row ? (row.mejor || 0) : 0;
  const elapsed = row ? (ahora - (row.actualizado_ms || ahora)) / 1000 : 0;
  const aceptado = aceptarToques(prev, total, elapsed);
  const primer = row ? row.primer_ms : ahora;
  // estrellas plausibles según el total aceptado
  estrellas = Math.min(estrellas, Math.floor(Math.sqrt(aceptado / 1e6)) + 1);

  // Estado COMPLETO del juego (continuidad entre dispositivos). Es un blob de
  // cortesía: el ranking sigue mandando `mejor` (validado arriba). Si no viene
  // (modo pruebas / cliente viejo), se conserva el anterior (COALESCE).
  let estadoRaw = null;
  if (d && d.estado && typeof d.estado === "object") {
    const s = JSON.stringify(d.estado);
    if (s.length <= 24000) estadoRaw = s;
  }

  await env.cascarita.prepare(
    `INSERT INTO toques_ranking (usuario_id, mejor, estrellas, primer_ms, actualizado_ms, estado)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(usuario_id) DO UPDATE SET mejor=excluded.mejor, estrellas=excluded.estrellas,
       actualizado_ms=excluded.actualizado_ms, estado=COALESCE(excluded.estado, toques_ranking.estado)`
  ).bind(u.uid, aceptado, estrellas, primer, ahora, estadoRaw).run();

  return json({ ok: true, aceptado });
}

// La carrera guardada en la cuenta (para retomarla desde cualquier dispositivo).
async function toquesEstado(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const row = await env.cascarita.prepare(
    "SELECT estado, mejor FROM toques_ranking WHERE usuario_id = ?"
  ).bind(u.uid).first();
  let estado = null;
  if (row && row.estado) { try { estado = JSON.parse(row.estado); } catch (e) { } }
  return json({ estado, mejor: row ? row.mejor || 0 : 0 });
}

async function toquesRanking(request, env) {
  const { results } = await env.cascarita.prepare(
    `SELECT u.nombre AS nombre, u.avatar AS avatar, u.club AS club, u.usuario AS _usr, t.mejor AS mejor, t.estrellas AS estrellas
       FROM toques_ranking t JOIN usuarios u ON u.id = t.usuario_id
      WHERE COALESCE(u.oculto, 0) = 0
      ORDER BY t.mejor DESC LIMIT 20`
  ).all();

  let miRank = null;
  const u = await usuarioDe(request, env);
  if (u) {
    const mio = await env.cascarita.prepare("SELECT mejor, estrellas FROM toques_ranking WHERE usuario_id = ?").bind(u.uid).first();
    if (mio) {
      const adelante = await env.cascarita.prepare(
        `SELECT COUNT(*) AS n FROM toques_ranking t JOIN usuarios u2 ON u2.id = t.usuario_id
          WHERE COALESCE(u2.oculto, 0) = 0 AND t.mejor > ?`
      ).bind(mio.mejor).first();
      miRank = { pos: (adelante ? adelante.n : 0) + 1, mejor: mio.mejor, estrellas: mio.estrellas, nombre: u.nombre, avatar: u.avatar };
    }
  }
  return json({ tabla: (results || []).map(filaPublica), miRank });
}

// ============================================================
// Mini-manager semanal — armas un quinteto y sumas puntos según lo que
// hagan tus jugadores en la jornada REAL (fantasy). Los puntos se calculan
// en vivo desde los box scores de ESPN. Une draft (armar equipo) + quiniela
// (la jornada real) + login (leaderboard global y por grupo).
// ============================================================
const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/soccer/mex.1/summary?event=";
const MESES_ES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const n2 = v => { const x = typeof v === "number" ? v : parseFloat(v); return isFinite(x) ? x : 0; };

function ymdMasDias(ymd, dias) {
  const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8)));
  d.setUTCDate(d.getUTCDate() + dias);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}
function fmtUTC(d) {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}
function etiquetaFechas(partidos) {
  if (!partidos.length) return "Jornada";
  const fs = partidos.map(p => p.fecha).sort();
  const d1 = fs[0].split("-"), d2 = fs[fs.length - 1].split("-");
  const a = `${+d1[2]} ${MESES_ES[+d1[1] - 1]}`;
  const b = `${+d2[2]} ${MESES_ES[+d2[1] - 1]}`;
  return d1[2] === d2[2] && d1[1] === d2[1] ? a : `${+d1[2]}–${b}`;
}

// La "jornada de la semana": el primer cúmulo de partidos a la vista.
async function jornadaActual() {
  const hoy = new Date();
  const a = new Date(hoy); a.setUTCDate(a.getUTCDate() - 3);
  const b = new Date(hoy); b.setUTCDate(b.getUTCDate() + 13);
  const evs = (await espnRango(fmtUTC(a), fmtUTC(b))).sort((x, y) => new Date(x.inicio) - new Date(y.inicio));
  if (!evs.length) return { id: null, nombre: "Sin jornada", inicio: null, deadline: null, abierta: false, partidos: [] };
  const primero = evs[0];
  const jFecha = primero.fecha;                 // YYYY-MM-DD (fecha del primer partido)
  const jId = jFecha.replace(/-/g, "");
  const finYMD = ymdMasDias(jId, 4);
  const finFecha = `${finYMD.slice(0, 4)}-${finYMD.slice(4, 6)}-${finYMD.slice(6, 8)}`;
  const partidos = evs.filter(e => e.fecha >= jFecha && e.fecha <= finFecha);
  const abierta = Date.now() < Date.parse(primero.inicio);
  return { id: jId, nombre: etiquetaFechas(partidos), inicio: primero.inicio, deadline: primero.inicio, abierta, partidos };
}

async function eventosDeJornada(jId) {
  if (!/^\d{8}$/.test(jId || "")) return [];
  const jFecha = `${jId.slice(0, 4)}-${jId.slice(4, 6)}-${jId.slice(6, 8)}`;
  const finYMD = ymdMasDias(jId, 4);
  const finFecha = `${finYMD.slice(0, 4)}-${finYMD.slice(4, 6)}-${finYMD.slice(6, 8)}`;
  const evs = await espnRango(jId, finYMD);
  return evs.filter(e => e.fecha >= jFecha && e.fecha <= finFecha);
}

// Box score por jugador de toda la jornada: id de jugador (ESPN) -> stats del partido.
async function statsJornada(jId) {
  return statsDeEventos(await eventosDeJornada(jId));
}
async function statsDeEventos(eventos) {
  const mapa = {};
  await Promise.all(eventos.map(async ev => {
    let d;
    try { const r = await fetch(SUMMARY + ev.evento, ESPN_H); if (!r.ok) return; d = await r.json(); }
    catch (e) { return; }
    const rosters = d.rosters || [];
    const comp = (d.header && d.header.competitions && d.header.competitions[0] && d.header.competitions[0].competitors) || [];
    const score = {}; let golesTotales = 0;
    comp.forEach(c => { const v = n2(c.score); score[c.team && c.team.id] = v; golesTotales += v; });
    rosters.forEach(tb => {
      const teamId = tb.team && tb.team.id;
      const concedidos = golesTotales - (score[teamId] || 0);  // 2 equipos: lo del rival
      (tb.roster || []).forEach(pl => {
        const aid = String((pl.athlete && pl.athlete.id) || "");
        if (!aid) return;
        const st = {}; (pl.stats || []).forEach(x => { st[x.name] = n2(x.value); });
        const uno = {
          evento: String(ev.evento),
          jugo: st.appearances > 0 || pl.starter === true,
          titular: pl.starter === true,
          goles: st.totalGoals || 0, asis: st.goalAssists || 0, ownGoals: st.ownGoals || 0,
          amarillas: st.yellowCards || 0, rojas: st.redCards || 0, saves: st.saves || 0,
          concedidosEquipo: concedidos
        };
        // Ida y vuelta en la misma jornada (liguilla): se guardan los DOS partidos y se suman.
        // Antes el segundo pisaba al primero y cuál quedaba dependía de qué respuesta llegaba última.
        const prev = mapa[aid];
        mapa[aid] = prev ? { multi: (prev.multi || [prev]).concat([uno]).sort((a, b) => a.evento.localeCompare(b.evento)) } : uno;
      });
    });
  }));
  return mapa;
}

// Puntos fantasy de un jugador según su posición fija (del pool) y sus stats del partido.
function puntosJugador(pos, s) {
  if (s && Array.isArray(s.multi)) {   // dos partidos en la jornada: se suma cada uno con su propia regla
    let pts = 0; const detalle = [];
    s.multi.forEach((x, i) => { const r = puntosJugador(pos, x); pts += r.pts; r.detalle.forEach(([t, v]) => detalle.push([`Partido ${i + 1}: ${t}`, v])); });
    return { pts, detalle };
  }
  if (!s || !s.jugo) return { pts: 0, detalle: [] };
  const det = [];
  let pts = s.titular ? 2 : 1; det.push([s.titular ? "Jugó de titular" : "Ingresó de cambio", pts]);
  const golVal = (pos === "POR" || pos === "DEF") ? 6 : (pos === "MED" ? 5 : 4);
  if (s.goles > 0) { const g = s.goles * golVal; pts += g; det.push([`${s.goles} gol${s.goles > 1 ? "es" : ""}`, g]); }
  if (s.asis > 0) { const a = s.asis * 3; pts += a; det.push([`${s.asis} asistencia${s.asis > 1 ? "s" : ""}`, a]); }
  if (s.titular && s.concedidosEquipo === 0) {
    if (pos === "POR" || pos === "DEF") { pts += 4; det.push(["Portería a cero", 4]); }
    else if (pos === "MED") { pts += 1; det.push(["Equipo sin goles en contra", 1]); }
  }
  if (pos === "POR" && s.saves >= 3) { const v = Math.floor(s.saves / 3); pts += v; det.push([`${s.saves} atajadas`, v]); }
  if ((pos === "POR" || pos === "DEF") && s.concedidosEquipo >= 2) { const c = -Math.floor(s.concedidosEquipo / 2); pts += c; det.push([`${s.concedidosEquipo} goles en contra`, c]); }
  if (s.ownGoals > 0) { const o = -2 * s.ownGoals; pts += o; det.push([`${s.ownGoals} autogol${s.ownGoals > 1 ? "es" : ""}`, o]); }
  if (s.amarillas > 0) { pts -= s.amarillas; det.push([`${s.amarillas} amarilla${s.amarillas > 1 ? "s" : ""}`, -s.amarillas]); }
  if (s.rojas > 0) { pts -= 3 * s.rojas; det.push(["Tarjeta roja", -3 * s.rojas]); }
  return { pts, detalle: det };
}

// Calendario de la temporada (días con partido, YYYY-MM-DD) que ESPN manda en su scoreboard.
async function calendarioLiga() {
  try {
    const r = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/mex.1/scoreboard", ESPN_H);
    if (!r.ok) return [];
    const j = await r.json();
    const cal = (j.leagues && j.leagues[0] && j.leagues[0].calendar) || [];
    return cal.map(x => String(typeof x === "string" ? x : (x && x.startDate) || "").slice(0, 10)).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort();
  } catch (e) { return []; }
}
// Pura: próximo día con partido y último ya jugado, respecto a «hoy» (CDMX).
function proximaYUltima(cal, hoy) {
  const proxima = cal.find(d => d > hoy) || null;
  const ultima = [...cal].reverse().find(d => d < hoy) || null;
  return { proxima, ultima, abre: proxima ? ymdGuion(ymdMasDias(proxima.replace(/-/g, ""), -12)) : null };
}
const ymdGuion = y => `${y.slice(0, 4)}-${y.slice(4, 6)}-${y.slice(6, 8)}`;
// Pura: los mejores del mapa de stats según la MISMA fórmula del juego (puntosJugador) y el pool vigente.
function mejoresDe(mapa, pool, n = 5) {
  return Object.entries(mapa)
    .filter(([id]) => pool[id])
    .map(([id, st]) => ({ id, pos: pool[id].pos, abbr: pool[id].abbr, precio: pool[id].precio, pts: puntosJugador(pool[id].pos, st).pts }))
    .filter(x => x.pts > 0)
    .sort((a, b) => b.pts - a.pts || a.precio - b.precio)
    .slice(0, n);
}
// Pantalla «entre jornadas» del Mini-manager: cuándo vuelve y quiénes brillaron en los últimos partidos.
// Cuesta 1 scoreboard + 1–2 meses + hasta ~9 summaries → se guarda 3 h en el caché del borde.
async function entreJornadas() {
  const hoy = diaCDMX(Date.now());
  const clave = new Request(`https://cache.cascarita.local/manager/entre?d=${hoy}`);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  if (cache) { const c = await cache.match(clave); if (c) return c.json(); }
  const { proxima, ultima, abre } = proximaYUltima(await calendarioLiga(), hoy);
  let ult = null;
  if (ultima) {
    // El calendario va en días del este de EE.UU.: un partido nocturno cae al día siguiente en UTC → +1.
    const fin = ultima.replace(/-/g, "");
    const partidos = (await espnRango(ymdMasDias(fin, -4), ymdMasDias(fin, 1))).filter(e => e.estado === "post").sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
    if (partidos.length) {
      const mejores = mejoresDe(await statsDeEventos(partidos), poolDel(hoy));
      ult = { nombre: etiquetaFechas(partidos), partidos, mejores };
    }
  }
  const out = { proxima, abre, ultima: ult };
  if (cache) await cache.put(clave, new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "Cache-Control": "max-age=10800" } }));
  return out;
}

async function managerJornada(request, env) {
  const u = await usuarioDe(request, env);
  const ja = await jornadaActual();
  let miEquipo = null;
  if (u && ja.id) {
    const row = await env.cascarita.prepare(
      "SELECT jugadores, capitan FROM manager_equipos WHERE usuario_id = ? AND jornada = ?"
    ).bind(u.uid, ja.id).first();
    if (row) miEquipo = { jugadores: JSON.parse(row.jugadores || "[]"), capitan: row.capitan };
  }
  let entre = null;
  if (!ja.id) { try { entre = await entreJornadas(); } catch (e) { entre = null; } }
  return json({ jornada: ja, miEquipo, entre, presupuesto: PRESUPUESTO, tam: TAM_EQUIPO, maxPorEquipo: MAX_POR_EQUIPO });
}

async function managerGuardar(request, env) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  const d = await request.json().catch(() => null);
  if (!d || !Array.isArray(d.jugadores)) return json({ error: "datos inválidos" }, 400);
  const ja = await jornadaActual();
  if (!ja.id) return json({ error: "no hay jornada disponible" }, 400);
  if (!ja.abierta) return json({ error: "la jornada ya cerró, ya no puedes cambiar tu equipo" }, 400);

  const ids = [...new Set(d.jugadores.map(String))];
  if (ids.length !== TAM_EQUIPO) return json({ error: `elige exactamente ${TAM_EQUIPO} jugadores` }, 400);
  let costo = 0, porteros = 0; const porEquipo = {};
  const POOL = poolDel(diaCDMX(Date.now()));
  for (const id of ids) {
    const meta = POOL[id];
    if (!meta || meta.fuera) return json({ error: "hay un jugador inválido en tu equipo" }, 400);
    costo += meta.precio;
    porEquipo[meta.abbr] = (porEquipo[meta.abbr] || 0) + 1;
    if (meta.pos === "POR") porteros++;
  }
  if (costo > PRESUPUESTO + 1e-9) return json({ error: "te pasaste del presupuesto" }, 400);
  if (porteros !== 1) return json({ error: "tu equipo necesita exactamente 1 portero" }, 400);
  if (Object.values(porEquipo).some(x => x > MAX_POR_EQUIPO)) return json({ error: `máximo ${MAX_POR_EQUIPO} jugadores por equipo` }, 400);
  const capitan = String(d.capitan || "");
  if (!ids.includes(capitan)) return json({ error: "el capitán debe estar en tu equipo" }, 400);

  await env.cascarita.prepare(
    `INSERT INTO manager_equipos (usuario_id, jornada, jugadores, capitan, actualizado)
     VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(usuario_id, jornada) DO UPDATE SET jugadores = excluded.jugadores, capitan = excluded.capitan, actualizado = CURRENT_TIMESTAMP`
  ).bind(u.uid, ja.id, JSON.stringify(ids), capitan).run();
  return json({ ok: true, jornada: ja.id });
}

// Puntúa un equipo (array de ids + capitán) contra el mapa de stats de la jornada.
function puntuarEquipo(ids, capitan, mapa) {
  let total = 0; const detalle = [];
  const POOL = poolDel(diaCDMX(Date.now()));
  ids.forEach(id => {
    const meta = POOL[id];
    if (!meta) return;
    const r = puntosJugador(meta.pos, mapa[id]);
    const esCap = id === capitan;
    const pts = esCap ? r.pts * 2 : r.pts;
    total += pts;
    detalle.push({ id, pts, capitan: esCap });
  });
  return { total, detalle };
}

async function managerTabla(request, env, jornadaId) {
  const u = await usuarioDe(request, env);
  const ja = await jornadaActual();
  jornadaId = /^\d{8}$/.test(jornadaId || "") ? jornadaId : ja.id;
  if (!jornadaId) return json({ jornada: null, top: [], miRank: null, miDetalle: null, jugadores: 0 });

  const mapa = await statsJornada(jornadaId);
  const rows = ((await env.cascarita.prepare(
    `SELECT e.usuario_id AS id, e.jugadores AS jugadores, e.capitan AS capitan, us.nombre AS nombre, us.avatar AS avatar, us.club AS club, us.usuario AS _usr
       FROM manager_equipos e JOIN usuarios us ON us.id = e.usuario_id
      WHERE e.jornada = ? AND COALESCE(us.oculto, 0) = 0`
  ).bind(jornadaId).all()).results || []).map(filaPublica);

  const tabla = rows.map(r => {
    const ids = JSON.parse(r.jugadores || "[]");
    const { total } = puntuarEquipo(ids, r.capitan, mapa);
    return { id: r.id, nombre: r.nombre, avatar: r.avatar, club: r.club, puntos: total };
  }).sort((x, y) => y.puntos - x.puntos);

  let miRank = null, miDetalle = null;
  if (u) {
    const idx = tabla.findIndex(t => t.id === u.uid);
    if (idx >= 0) miRank = { pos: idx + 1, puntos: tabla[idx].puntos, de: tabla.length };
    const yo = rows.find(r => r.id === u.uid);
    if (yo) miDetalle = puntuarEquipo(JSON.parse(yo.jugadores || "[]"), yo.capitan, mapa).detalle;
  }
  const top = tabla.slice(0, 20).map((t, i) => ({ pos: i + 1, nombre: t.nombre, avatar: t.avatar, club: t.club, puntos: t.puntos }));
  return json({ jornada: jornadaId, nombre: ja.id === jornadaId ? ja.nombre : jornadaId, top, miRank, miDetalle, jugadores: tabla.length });
}

async function managerGrupo(request, env, codigo, jornadaId) {
  const u = await usuarioDe(request, env);
  if (!u) return json({ error: "no autenticado" }, 401);
  codigo = String(codigo || "").toUpperCase();
  const g = await env.cascarita.prepare("SELECT codigo, nombre FROM grupos WHERE codigo = ?").bind(codigo).first();
  if (!g) return json({ error: "grupo no encontrado" }, 404);
  const ja = await jornadaActual();
  jornadaId = /^\d{8}$/.test(jornadaId || "") ? jornadaId : ja.id;
  if (!jornadaId) return json({ codigo: g.codigo, nombre: g.nombre, tabla: [] });

  const miembros = ((await env.cascarita.prepare(
    `SELECT u.id AS id, u.nombre AS nombre, u.avatar AS avatar, u.club AS club, u.usuario AS _usr
       FROM grupo_miembros m JOIN usuarios u ON u.id = m.usuario_id WHERE m.codigo = ? AND COALESCE(u.oculto, 0) = 0`
  ).bind(codigo).all()).results || []).map(filaPublica);
  const ids = miembros.map(m => m.id);
  let equipos = [];
  if (ids.length) {
    const ph = ids.map(() => "?").join(",");
    equipos = (await env.cascarita.prepare(
      `SELECT usuario_id AS id, jugadores, capitan FROM manager_equipos WHERE jornada = ? AND usuario_id IN (${ph})`
    ).bind(jornadaId, ...ids).all()).results || [];
  }
  const mapa = equipos.length ? await statsJornada(jornadaId) : {};
  const puntosDe = {};
  equipos.forEach(e => { puntosDe[e.id] = puntuarEquipo(JSON.parse(e.jugadores || "[]"), e.capitan, mapa).total; });
  const tabla = miembros.map(m => ({ nombre: m.nombre, avatar: m.avatar, club: m.club, puntos: puntosDe[m.id] != null ? puntosDe[m.id] : null }))
    .sort((a, b) => (b.puntos || -1) - (a.puntos || -1));
  return json({ codigo: g.codigo, nombre: g.nombre, jornada: jornadaId, tabla });
}

// Solo para pruebas (wrangler ignora exports extra del Worker).
export const __test = { mesesEntre, espnRango, proximaYUltima, mejoresDe, entreJornadas, puntosJugador, puntuarEquipo, statsJornada, jornadaActual, eventosDeJornada, aceptarToques, decidirAvisoQuiniela, diaCDMX, borrarUsuarioTodo, topeDe };
