// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🏅 Rutas de logros (Cascarita 2.0, fase 3). Las reglas están en logros.js (puras); aquí, D1.
//   GET /api/logros            tu vitrina completa (con progreso); marca los nuevos como vistos
//   GET /api/jugador?u=usuario perfil público de un jugador: nivel, logros y poco más
//   actualizarLogros(db, uid)  lo llama /api/resultado tras guardar: devuelve los recién desbloqueados
// ══════════════════════════════════════════════════════════════════════════════════════════════
import { APAGADOS } from "./apagados.js";
import { LOGROS, GRUPOS, RAREZAS, NIVELES, resumir, evaluar, puntosDe, nivelDe, fichaLogro } from "./logros.js";
import { usuarioDe } from "./sesion.js";
import { urlAvatar } from "./cuentas.js";

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const POR_ID = new Map(LOGROS.map(l => [l.id, l]));

async function datosDe(db, uid) {
  const [res, pred, grp, jor, toq, perf] = await db.batch([
    db.prepare("SELECT juego, fecha, puntaje, gano, creado FROM resultados WHERE usuario_id = ?").bind(uid),
    db.prepare("SELECT COUNT(*) AS n FROM predicciones WHERE usuario_id = ?").bind(uid),
    db.prepare("SELECT COUNT(*) AS n FROM grupos WHERE creador_id = ?").bind(uid),
    db.prepare("SELECT COUNT(DISTINCT jornada) AS n FROM manager_equipos WHERE usuario_id = ?").bind(uid),
    db.prepare("SELECT mejor FROM toques_ranking WHERE usuario_id = ?").bind(uid),
    db.prepare("SELECT usuario, avatar_id, club FROM usuarios WHERE id = ?").bind(uid),
  ]);
  const n = r => (r.results && r.results[0] && r.results[0].n) || 0;
  const p = (perf.results && perf.results[0]) || {};
  return resumir(res.results || [], {
    predicciones: n(pred), gruposCreados: n(grp), jornadas: n(jor),
    toques: (toq.results && toq.results[0] && toq.results[0].mejor) || 0,
    perfil: { usuario: p.usuario, avatar: p.avatar_id, club: p.club },
  });
}

// Evalúa las reglas y guarda lo nuevo. Lo ya desbloqueado se queda aunque la regla cambie.
export async function actualizarLogros(db, uid) {
  const d = await datosDe(db, uid);
  const ev = evaluar(d);
  const previos = (await db.prepare("SELECT logro, desbloqueado, visto FROM logros WHERE usuario_id = ?").bind(uid).all()).results || [];
  const ya = new Map(previos.map(r => [r.logro, r]));
  const nuevos = ev.filter(x => x.ok && !ya.has(x.id)).map(x => x.id);
  if (nuevos.length) {
    await db.batch(nuevos.map(id => db.prepare("INSERT OR IGNORE INTO logros (usuario_id, logro) VALUES (?, ?)").bind(uid, id)));
    const hoy = new Date().toISOString().replace("T", " ").slice(0, 19);
    nuevos.forEach(id => ya.set(id, { logro: id, desbloqueado: hoy, visto: 0 }));
  }
  return { d, ev, ya, nuevos };
}

// Nivel a partir de lo guardado (barato: para /api/me y el aro del avatar).
export async function nivelGuardado(db, uid) {
  const filas = (await db.prepare("SELECT logro FROM logros WHERE usuario_id = ?").bind(uid).all()).results || [];
  const n = nivelDe(puntosDe(filas.map(f => f.logro)));
  return { id: n.id, nombre: n.nombre, color: n.color, puntos: n.puntos };
}

export const fichasNuevas = (ids) => ids.map(id => POR_ID.get(id)).filter(Boolean).map(l => fichaLogro(l, true));

const resumen = (d) => ({ dias: d.dias, mejorRacha: d.mejorRacha, juegos: d.juegos });

export async function rutasLogros(request, env, url) {
  const p = url.pathname;
  if (request.method !== "GET") return null;
  const db = env.cascarita;

  if (p === "/api/logros") {
    const u = await usuarioDe(request, env);
    if (!u) return json({ error: "no autenticado" }, 401);
    const { d, ev, ya } = await actualizarLogros(db, u.uid);
    const ids = [...ya.keys()].filter(id => POR_ID.has(id));
    // Logros de un juego apagado (src/apagados.js): solo los ve quien ya los ganó.
    const visibles = LOGROS.filter(l => !(l.juego && APAGADOS.includes(l.juego)) || ya.has(l.id));
    const logros = visibles.map(l => {
      const g = ya.get(l.id), prog = ev.find(x => x.id === l.id);
      return { ...fichaLogro(l, !!g, prog), tiene: !!g, fecha: g ? g.desbloqueado : null, nuevo: !!(g && !g.visto) };
    });
    await db.prepare("UPDATE logros SET visto = 1 WHERE usuario_id = ? AND visto = 0").bind(u.uid).run().catch(() => {});
    return json({ nivel: nivelDe(puntosDe(ids)), niveles: NIVELES, grupos: GRUPOS, rarezas: RAREZAS,
      total: visibles.length, logros, resumen: resumen(d), usuario: d.perfil.usuario || null });
  }

  if (p === "/api/jugador") {
    const llave = String(url.searchParams.get("u") || "").trim().toLowerCase().slice(0, 24);
    if (!/^[a-z0-9_]{3,20}$/.test(llave)) return json({ error: "usuario inválido" }, 400);
    const f = await db.prepare(
      "SELECT id, usuario, avatar_id, club, creado, COALESCE(oculto, 0) AS oculto FROM usuarios WHERE usuario_llave = ?"
    ).bind(llave).first();
    if (!f || f.oculto) return json({ error: "no encontrado" }, 404);
    const { d, ya } = await actualizarLogros(db, f.id);
    const ids = [...ya.keys()].filter(id => POR_ID.has(id));
    // Solo lo desbloqueado, del más raro al más común (y los secretos ya descubiertos sí se ven).
    const orden = Object.keys(RAREZAS);
    const logros = ids.map(id => POR_ID.get(id))
      .sort((a, b) => orden.indexOf(b.rareza) - orden.indexOf(a.rareza))
      .map(l => ({ ...fichaLogro(l, true), fecha: ya.get(l.id).desbloqueado }));
    return json({
      usuario: f.usuario, avatar: urlAvatar(f.avatar_id), club: f.club || null,
      desde: String(f.creado || "").slice(0, 7) || null,
      nivel: nivelDe(puntosDe(ids)), total: LOGROS.filter(l => !(l.juego && APAGADOS.includes(l.juego)) || ya.has(l.id)).length, logros, resumen: resumen(d),
    });
  }
  return null;
}
