// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🏅 LOGROS DE CASCARITA (Cascarita 2.0, fase 3 — 2026-12-20)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Lógica PURA (sin D1): el Worker junta los datos del usuario y aquí se decide qué logros tiene.
// Se calculan con lo que ya guarda el servidor (resultados, quiniela, fantasy, toques, perfil), así que
// valen lo mismo que los rankings: no se inflan editando el navegador, pero el puntaje lo manda el
// cliente (el servidor solo lo acota a 0–1000 y la fecha a hoy…3 días atrás). No es antitrampas total.
//
// Cada logro: valor(d) → número y meta → número. Desbloqueado si valor ≥ meta (y así sale el progreso gratis).
// «arte» = nombre de la insignia del paquete (assets/logros/<arte>.webp). El COLOR de la insignia es la
// rareza: gris común · verde poco común · azul raro · morado épico · rojo icónico · dorado legendario.
// Cambiar una regla de un logro ya publicado NO quita a nadie lo que ya desbloqueó (queda en la tabla logros).
// ══════════════════════════════════════════════════════════════════════════════════════════════

export const RAREZAS = {
  comun:      { nombre: "Común",       pts: 10,  color: "#9aa4ad" },
  poco:       { nombre: "Poco común",  pts: 20,  color: "#34d17f" },
  raro:       { nombre: "Raro",        pts: 35,  color: "#3b8cff" },
  epico:      { nombre: "Épico",       pts: 60,  color: "#a06bff" },
  iconico:    { nombre: "Icónico",     pts: 90,  color: "#ff4d6d" },
  legendario: { nombre: "Legendario",  pts: 130, color: "#f5c518" },
};

// Niveles por puntos de logro (las 6 insignias de nivel del paquete). El color es el del aro del avatar.
export const NIVELES = [
  { id: "novato",      nombre: "Novato",      desde: 0,    color: "#9aa4ad" },
  { id: "promesa",     nombre: "Promesa",     desde: 40,   color: "#34d17f" },
  { id: "profesional", nombre: "Profesional", desde: 150,  color: "#a06bff" },
  { id: "competidor",  nombre: "Competidor",  desde: 350,  color: "#3b8cff" },
  { id: "all_star",    nombre: "All-Star",    desde: 650,  color: "#f5c518" },
  { id: "leyenda",     nombre: "Leyenda",     desde: 1100, color: "#ff4d6d" },
];

export const GRUPOS = {
  inicio: "Primeros pasos", constancia: "Constancia", adivina: "Adivina",
  habilidad: "Habilidad", social: "Quiniela y Fantasy", secreto: "Secretos",
};

// ── Ayudas sobre los resultados ──
const mejor = (d, juego) => Math.max(0, ...(d.porJuego[juego] || []).map(r => r.puntaje || 0));
const gano = (d, juego) => (d.porJuego[juego] || []).some(r => r.gano);
const ganoCon = (d, juego, min) => (d.porJuego[juego] || []).some(r => r.gano && (r.puntaje || 0) >= min);
const si = (b) => (b ? 1 : 0);

export const LOGROS = [
  // ── Primeros pasos ──
  { id: "primer-partido", grupo: "inicio", nombre: "Primer partido", desc: "Termina tu primer juego con tu cuenta.", rareza: "comun", arte: "first_game", meta: 1, valor: d => d.total },
  { id: "con-camiseta", grupo: "inicio", nombre: "Con camiseta", desc: "Elige usuario, avatar y club.", rareza: "comun", arte: "mastery_common", meta: 1, valor: d => si(d.perfil.usuario && d.perfil.avatar && d.perfil.club) },
  { id: "multiusos", grupo: "inicio", nombre: "Multiusos", desc: "Juega 5 juegos distintos.", rareza: "poco", arte: "five_games", meta: 5, valor: d => d.juegos },
  { id: "explorador", grupo: "inicio", nombre: "Explorador", desc: "Juega 10 juegos distintos.", rareza: "raro", arte: "explorer_rare", meta: 10, valor: d => d.juegos },
  { id: "trotamundos", grupo: "inicio", nombre: "Trotamundos", desc: "Juega 15 juegos distintos.", rareza: "legendario", arte: "explorer_legendary", meta: 15, valor: d => d.juegos },

  // ── Constancia ──
  { id: "racha-3", grupo: "constancia", nombre: "Calentando", desc: "Juega 3 días seguidos.", rareza: "comun", arte: "streak_common", meta: 3, valor: d => d.mejorRacha },
  { id: "racha-7", grupo: "constancia", nombre: "Semana perfecta", desc: "Juega 7 días seguidos.", rareza: "raro", arte: "streak_rare", meta: 7, valor: d => d.mejorRacha },
  { id: "racha-14", grupo: "constancia", nombre: "Quincena de fuego", desc: "Juega 14 días seguidos.", rareza: "epico", arte: "streak_epic", meta: 14, valor: d => d.mejorRacha },
  { id: "racha-30", grupo: "constancia", nombre: "Mes imparable", desc: "Juega 30 días seguidos.", rareza: "legendario", arte: "streak_legendary", meta: 30, valor: d => d.mejorRacha },
  { id: "dias-7", grupo: "constancia", nombre: "Asiduo", desc: "Juega 7 días (no tienen que ser seguidos).", rareza: "comun", arte: "daily_debut", meta: 7, valor: d => d.dias },
  { id: "dias-30", grupo: "constancia", nombre: "De la casa", desc: "Juega 30 días.", rareza: "raro", arte: "daily_regular", meta: 30, valor: d => d.dias },
  { id: "dias-100", grupo: "constancia", nombre: "Leyenda del barrio", desc: "Juega 100 días.", rareza: "legendario", arte: "seasonal_legendary", meta: 100, valor: d => d.dias },
  { id: "dia-completo", grupo: "constancia", nombre: "Día completo", desc: "Juega 5 juegos distintos el mismo día.", rareza: "poco", arte: "seasonal_uncommon", meta: 5, valor: d => d.maxDia },
  { id: "maraton", grupo: "constancia", nombre: "Maratón", desc: "Juega 10 juegos distintos el mismo día.", rareza: "epico", arte: "seasonal_epic", meta: 10, valor: d => d.maxDia },

  // ── Adivina (¿Quién es? y Órbita: puntaje = 110 − 10 × intentos → ≥80 es ≤3 intentos, 100 es a la primera) ──
  { id: "ojo-de-scout", grupo: "adivina", nombre: "Ojo de scout", desc: "Adivina ¿Quién es? en 3 intentos o menos.", rareza: "raro", arte: "skill_rare", meta: 1, valor: d => si(ganoCon(d, "wordle", 80)) },
  { id: "gravedad-cero", grupo: "adivina", nombre: "Gravedad cero", desc: "Adivina en Órbita en 3 intentos o menos.", rareza: "poco", arte: "skill_uncommon", meta: 1, valor: d => si(ganoCon(d, "contexto", 80)) },
  { id: "a-la-primera", grupo: "adivina", nombre: "A la primera", desc: "Adivina ¿Quién es? u Órbita al primer intento.", rareza: "legendario", arte: "skill_legendary", meta: 1, valor: d => si(ganoCon(d, "wordle", 100) || ganoCon(d, "contexto", 100)) },
  { id: "sabelotodo", grupo: "adivina", nombre: "Sabelotodo", desc: "Contesta bien las 5 de la Trivia.", rareza: "raro", arte: "mastery_rare", meta: 5, valor: d => mejor(d, "trivia") },
  { id: "agente", grupo: "adivina", nombre: "Agente de cracks", desc: "5 de 5 en La Trayectoria.", rareza: "epico", arte: "mastery_epic", meta: 5, valor: d => mejor(d, "trayectoria") },
  { id: "geografo", grupo: "adivina", nombre: "Geógrafo", desc: "9 o más en Banderas.", rareza: "poco", arte: "explorer_uncommon", meta: 9, valor: d => mejor(d, "banderas") },
  { id: "enciclopedia", grupo: "adivina", nombre: "Enciclopedia", desc: "9 o más en Escudos.", rareza: "poco", arte: "mastery_uncommon", meta: 9, valor: d => mejor(d, "escudos") },
  { id: "conecta-perfecto", juego: "conecta", grupo: "adivina", nombre: "Sin errores", desc: "Resuelve Conecta sin equivocarte.", rareza: "epico", arte: "skill_epic", meta: 100, valor: d => mejor(d, "conecta") },
  { id: "olfato", grupo: "adivina", nombre: "Olfato goleador", desc: "15 aciertos seguidos en Mayor o menor.", rareza: "iconico", arte: "skill_iconic", meta: 15, valor: d => mejor(d, "mayoromenor") },

  // ── Habilidad ──
  { id: "tanda-perfecta", grupo: "habilidad", nombre: "Tanda perfecta", desc: "1000 puntos en Penales.", rareza: "raro", arte: "penalty_regular", meta: 1000, valor: d => mejor(d, "penales") },
  { id: "muro", grupo: "habilidad", nombre: "El muro", desc: "Gana una tanda en Atajadas.", rareza: "raro", arte: "atajadas_regular", meta: 1, valor: d => si(gano(d, "atajadas")) },
  { id: "francotirador", grupo: "habilidad", nombre: "Francotirador", desc: "1000 puntos en Tiro al Ángulo.", rareza: "raro", arte: "tiro_angulo_regular", meta: 1000, valor: d => mejor(d, "tiro") },
  { id: "contragolpe-letal", grupo: "habilidad", nombre: "Contragolpe letal", desc: "600 puntos en Contragolpe.", rareza: "raro", arte: "contragolpe_regular", meta: 600, valor: d => mejor(d, "contragolpe") },
  { id: "zapatos-rentados", grupo: "habilidad", nombre: "Zapatos rentados", desc: "Termina una partida de Boliche.", rareza: "comun", arte: "strike_night_debut", meta: 1, valor: d => (d.porJuego.boliche || []).length },
  { id: "noche-de-chuzas", grupo: "habilidad", nombre: "Noche de chuzas", desc: "600 puntos en Boliche.", rareza: "raro", arte: "strike_night_regular", meta: 600, valor: d => mejor(d, "boliche") },
  { id: "el-strike", grupo: "habilidad", nombre: "El Strike", desc: "850 puntos en Boliche.", rareza: "epico", arte: "strike_night_target", meta: 850, valor: d => mejor(d, "boliche") },
  { id: "balon-al-aire", grupo: "habilidad", nombre: "Balón al aire", desc: "Termina una partida de Básquet.", rareza: "comun", arte: "buzzer_beater_debut", meta: 1, valor: d => (d.porJuego.basquet || []).length },
  { id: "mano-caliente", grupo: "habilidad", nombre: "Mano caliente", desc: "600 puntos en Básquet.", rareza: "raro", arte: "buzzer_beater_regular", meta: 600, valor: d => mejor(d, "basquet") },
  { id: "dueno-de-la-duela", grupo: "habilidad", nombre: "Dueño de la duela", desc: "850 puntos en Básquet.", rareza: "epico", arte: "buzzer_beater_target", meta: 850, valor: d => mejor(d, "basquet") },
  { id: "al-bat", grupo: "habilidad", nombre: "Al bat", desc: "Termina una partida de Béisbol.", rareza: "comun", arte: "home_run_rush_debut", meta: 1, valor: d => (d.porJuego.beisbol || []).length },
  { id: "vuelabardas", grupo: "habilidad", nombre: "Vuelabardas", desc: "600 puntos en Béisbol.", rareza: "raro", arte: "home_run_rush_regular", meta: 600, valor: d => mejor(d, "beisbol") },
  { id: "rey-del-jonron", grupo: "habilidad", nombre: "Rey del jonrón", desc: "850 puntos en Béisbol.", rareza: "epico", arte: "home_run_rush_target", meta: 850, valor: d => mejor(d, "beisbol") },
  { id: "ojo-de-dt", grupo: "habilidad", nombre: "Ojo de DT", desc: "Gana con tu 11 en el Draft.", rareza: "raro", arte: "draft_regular", meta: 1, valor: d => si(gano(d, "draft")) },
  { id: "memoria", grupo: "habilidad", nombre: "Memoria de elefante", desc: "Gana el Memorama (20 intentos o menos).", rareza: "poco", arte: "arcade_uncommon", meta: 1, valor: d => si(gano(d, "memorama")) },
  { id: "debut-profesional", grupo: "habilidad", nombre: "Debut profesional", desc: "Termina una Carrera.", rareza: "comun", arte: "carrera_debut", meta: 1, valor: d => (d.porJuego.carrera || []).length },
  { id: "toques-1m", grupo: "habilidad", nombre: "Dominguero", desc: "Un millón de toques.", rareza: "comun", arte: "arcade_common", meta: 1e6, valor: d => d.toques },
  { id: "toques-1b", grupo: "habilidad", nombre: "Malabarista", desc: "Mil millones de toques.", rareza: "raro", arte: "arcade_rare", meta: 1e9, valor: d => d.toques },
  { id: "toques-1t", grupo: "habilidad", nombre: "Pie de seda", desc: "Un billón de toques.", rareza: "epico", arte: "arcade_epic", meta: 1e12, valor: d => d.toques },

  // ── Quiniela y Fantasy ──
  { id: "quinielero", grupo: "social", nombre: "Quinielero", desc: "Pronostica 10 partidos.", rareza: "comun", arte: "championship_common", meta: 10, valor: d => d.predicciones },
  { id: "pronosticador", grupo: "social", nombre: "Pronosticador", desc: "Pronostica 50 partidos.", rareza: "raro", arte: "championship_rare", meta: 50, valor: d => d.predicciones },
  { id: "capitan", grupo: "social", nombre: "Capitán", desc: "Crea un grupo de quiniela.", rareza: "poco", arte: "championship_uncommon", meta: 1, valor: d => d.gruposCreados },
  { id: "fantasy-5", grupo: "social", nombre: "Técnico de temporada", desc: "Arma tu equipo de Fantasy en 5 jornadas.", rareza: "epico", arte: "championship_epic", meta: 5, valor: d => d.jornadas },

  // ── Secretos (se ven como «???» hasta desbloquearlos) ──
  { id: "buho", grupo: "secreto", secreto: true, nombre: "Búho", desc: "Juega entre la medianoche y las 5 de la mañana.", rareza: "epico", arte: "secret_epic", meta: 1, valor: d => si(d.horas.some(h => h < 5)) },
  { id: "madrugador", grupo: "secreto", secreto: true, nombre: "Madrugador", desc: "Juega entre las 5 y las 7 de la mañana.", rareza: "raro", arte: "secret_rare", meta: 1, valor: d => si(d.horas.some(h => h >= 5 && h < 7)) },
  { id: "fin-de-semana", grupo: "secreto", secreto: true, nombre: "Fin de semana futbolero", desc: "Juega sábado y domingo del mismo fin de semana.", rareza: "poco", arte: "secret_uncommon", meta: 1, valor: d => si(d.finDeSemana) },
];

export const ARTES = [...new Set(LOGROS.map(l => l.arte).concat(NIVELES.map(n => n.id)))];

// ── Resumen de los datos crudos ──
// filas: [{ juego, fecha "YYYY-MM-DD", puntaje, gano, creado "YYYY-MM-DD HH:MM:SS" (UTC) }]
// extra: { predicciones, gruposCreados, jornadas, toques, perfil: { usuario, avatar, club } }
const DIA = 86400000;
export function resumir(filas, extra = {}) {
  const porJuego = {}, porFecha = {}, horas = [];
  for (const r of filas || []) {
    (porJuego[r.juego] = porJuego[r.juego] || []).push(r);
    (porFecha[r.fecha] = porFecha[r.fecha] || new Set()).add(r.juego);
    const m = /^\d{4}-\d{2}-\d{2}[ T](\d{2}):/.exec(r.creado || "");
    if (m) horas.push((+m[1] - 6 + 24) % 24);   // CDMX = UTC−6 todo el año (sin horario de verano desde 2022)
  }
  const fechas = Object.keys(porFecha).map(f => Date.parse(f + "T00:00:00Z")).filter(Number.isFinite).sort((a, b) => a - b);
  let mejorRacha = 0, corrida = 0;
  fechas.forEach((t, i) => { corrida = i > 0 && t - fechas[i - 1] === DIA ? corrida + 1 : 1; if (corrida > mejorRacha) mejorRacha = corrida; });
  const conjunto = new Set(fechas);
  const finDeSemana = fechas.some(t => new Date(t).getUTCDay() === 6 && conjunto.has(t + DIA));
  return {
    total: (filas || []).length,
    juegos: Object.keys(porJuego).length,
    dias: fechas.length,
    mejorRacha,
    maxDia: Math.max(0, ...Object.values(porFecha).map(s => s.size)),
    porJuego, horas, finDeSemana,
    predicciones: +extra.predicciones || 0,
    gruposCreados: +extra.gruposCreados || 0,
    jornadas: +extra.jornadas || 0,
    toques: +extra.toques || 0,
    perfil: extra.perfil || {},
  };
}

// ¿Qué logros cumple? → [{ id, valor, meta, ok }]
export function evaluar(d) {
  return LOGROS.map(l => {
    let v = 0;
    try { v = +l.valor(d) || 0; } catch (e) { v = 0; }
    return { id: l.id, valor: v, meta: l.meta, ok: v >= l.meta };
  });
}

export const puntosDe = (ids) => ids.reduce((s, id) => {
  const l = LOGROS.find(x => x.id === id);
  return s + (l ? RAREZAS[l.rareza].pts : 0);
}, 0);

export function nivelDe(puntos) {
  let i = 0;
  NIVELES.forEach((n, k) => { if (puntos >= n.desde) i = k; });
  const n = NIVELES[i], sig = NIVELES[i + 1] || null;
  return { ...n, puntos, siguiente: sig ? { nombre: sig.nombre, desde: sig.desde } : null };
}

// Ficha pública de un logro (lo que viaja al navegador). Los secretos no desbloqueados no revelan nada.
export function fichaLogro(l, tiene, prog) {
  const oculto = l.secreto && !tiene;
  return {
    id: l.id, grupo: l.grupo, rareza: l.rareza,
    nombre: oculto ? "???" : l.nombre,
    desc: oculto ? "Logro secreto. Sigue jugando para descubrirlo." : l.desc,
    arte: oculto ? null : "/assets/logros/" + l.arte + ".webp",
    secreto: !!l.secreto,
    ...(prog ? { valor: Math.min(prog.valor, prog.meta), meta: prog.meta } : {}),
  };
}
