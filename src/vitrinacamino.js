// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🗄️ El Camino de La Vitrina (21-dic-2026): niveles infinitos que suben de dificultad.
//   El juego vive en el navegador (assets/vitrina-motor.js); aquí sólo se guarda el avance de
//   quien tiene cuenta, para que no se pierda al cambiar de teléfono o borrar el navegador.
//   GET  /api/vitrina/camino   → { ok, camino: { nivel, estrellas } | null }
//   POST /api/vitrina/camino   { nivel, estrellas } → se FUSIONA con lo guardado (nunca baja)
//   estrellas = texto de dígitos 0–3: el carácter k es lo mejor del nivel k+1 ("0" = sin pasar).
//   No cuenta para la tabla ni para los logros del sitio: el reto diario sigue siendo eso.
// ══════════════════════════════════════════════════════════════════════════════════════════════
import { usuarioDe } from "./sesion.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

export const MAX_NIVEL = 20000;

// Limpia lo que llega del navegador. Devuelve null si no sirve.
export function limpiar(d) {
  if (!d || typeof d !== "object") return null;
  const nivel = Math.floor(Number(d.nivel));
  if (!Number.isFinite(nivel) || nivel < 1 || nivel > MAX_NIVEL) return null;
  const estrellas = typeof d.estrellas === "string" ? d.estrellas : "";
  if (estrellas.length > MAX_NIVEL || !/^[0-3]*$/.test(estrellas)) return null;
  return { nivel, estrellas };
}

// Lo mejor de los dos: el nivel más alto y, nivel por nivel, más estrellas.
export function fusionar(a, b) {
  if (!a) return b ? { nivel: b.nivel, estrellas: b.estrellas } : null;
  if (!b) return { nivel: a.nivel, estrellas: a.estrellas };
  const largo = Math.max(a.estrellas.length, b.estrellas.length);
  let est = "";
  for (let k = 0; k < largo; k++) est += String(Math.max(Number(a.estrellas[k] || 0), Number(b.estrellas[k] || 0)));
  return { nivel: Math.max(a.nivel, b.nivel), estrellas: est.replace(/0+$/, "") };
}

async function leer(db, uid) {
  const f = await db.prepare("SELECT nivel, estrellas FROM vitrina_camino WHERE usuario_id = ?").bind(uid).first();
  return f ? { nivel: f.nivel, estrellas: f.estrellas || "" } : null;
}

export async function rutasCamino(request, env, url) {
  if (url.pathname !== "/api/vitrina/camino") return null;
  const u = await usuarioDe(request, env);
  if (!u) return json({ ok: true, camino: null, sinCuenta: true });
  const db = env.cascarita;
  try {
    if (request.method === "GET") return json({ ok: true, camino: await leer(db, u.uid) });
    if (request.method !== "POST") return json({ error: "método" }, 405);
    const nuevo = limpiar(await request.json().catch(() => null));
    if (!nuevo) return json({ error: "datos" }, 400);
    const junto = fusionar(await leer(db, u.uid), nuevo);
    await db.prepare(
      "INSERT INTO vitrina_camino (usuario_id, nivel, estrellas, actualizado) VALUES (?, ?, ?, CURRENT_TIMESTAMP) " +
      "ON CONFLICT(usuario_id) DO UPDATE SET nivel = excluded.nivel, estrellas = excluded.estrellas, actualizado = CURRENT_TIMESTAMP"
    ).bind(u.uid, junto.nivel, junto.estrellas).run();
    return json({ ok: true, camino: junto });
  } catch (e) {
    // sin la tabla (migración pendiente) el juego sigue: el avance queda en el navegador
    return json({ ok: false, camino: null, error: "sin guardar" }, 503);
  }
}
