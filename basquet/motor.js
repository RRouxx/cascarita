// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🏀 Motor del Básquet (Cascarita 2.0, fase 4 — 2026-12-21)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Física de un tiro visto de lado + reglas de puntos. SIN canvas ni DOM: la página lo carga con <script> y
// test/basquet.test.js lo importa. Paso FIJO de 1/240 s y nada de Math.random: soltar en el mismo momento da
// siempre el mismo tiro. Unidades: pixeles de la pantalla lógica (360 × 512), y hacia abajo; segundos.
// ══════════════════════════════════════════════════════════════════════════════════════════════
(function (raiz) {
  const PASO = 1 / 240, G = 1000;
  const DUR = 45, CARGA = 0.95;                         // segundos de juego · segundos en llenar la barra
  const ARCO = 58, SENSIBLE = 0.62;                      // cuánto sube el tiro ideal por encima del aro · cuánto cambia la fuerza con la barra
  const ARO = { x: 258, y: 190, r: 21, grosor: 2.4 };   // centro del aro visto de lado
  const TABLERO = { x: 291, y1: 112, y2: 206 };
  const BALON = { r: 11.5 };
  const SUELTA = { dx: 25, y: 296 };                    // de dónde sale el balón respecto al tirador
  const PISO = 432, LINEA3 = 98;                        // pies del tirador · la línea de tres
  const LUGARES = [28, 46, 64, 82, 112, 130, 148];      // x del tirador; antes de la línea vale 3

  // Condiciones del día: cada cancha cambia UNA cosa.
  const CONDICIONES = [
    { id: "duela", ic: "🏟️", nom: "La duela", desc: "Cancha techada, sin sorpresas: puro pulso.", rebote: 0.64 },
    { id: "azotea", ic: "🌬️", nom: "La azotea", desc: "Sopla viento y cambia en cada tiro. La zona verde es sin viento: compénsala.", rebote: 0.64, viento: 46 },
    { id: "barrio", ic: "🧱", nom: "La cancha del barrio", desc: "Aro duro: casi todo rebota. Pero la que entra limpia suma 2 extra.", rebote: 0.78, limpia: 2 },
    { id: "final", ic: "🌃", nom: "Noche de final", desc: "Con la presión, la barra va más rápida.", rebote: 0.64, vel: 1.28 }
  ];

  const valor = x => (x < LINEA3 ? 3 : 2);
  // El tiro ideal desde x (velocidad que cae al centro del aro) y en qué punto de la barra está: más lejos, más carga.
  const optimo = x => 0.5 + 0.34 * (LUGARES[LUGARES.length - 1] - x) / (LUGARES[LUGARES.length - 1] - LUGARES[0]);
  function ideal(x) {
    const vy = Math.sqrt(2 * G * (SUELTA.y - ARO.y + ARCO)), t = (vy + Math.sqrt(2 * G * ARCO)) / G;
    return { vx: (ARO.x - x - SUELTA.dx) / t, vy };
  }
  // La barra sube y baja mientras no sueltes: t = segundos cargando → 0…1
  function barra(t, cond) { const c = (t * ((cond && cond.vel) || 1) / CARGA) % 2; return c <= 1 ? c : 2 - c; }

  // Todo lo que decide el día (igual para todos): lugar de cada tiro, viento y balones dorados.
  function guion(rng, n) {
    const l = []; let ant = -1;
    for (let i = 0; i < (n || 60); i++) {
      let k; do { k = Math.floor(rng() * LUGARES.length); } while (k === ant);
      ant = k;
      const s = rng() < 0.5 ? -1 : 1;
      l.push({ x: LUGARES[k], viento: s * (0.35 + rng() * 0.65), oro: i % 5 === 4 });
    }
    return l;
  }

  function crear(x, p, cond, viento) {
    const v = ideal(x), k = 1 + SENSIBLE * (p - optimo(x));
    return { x: x + SUELTA.dx, y: SUELTA.y, vx: v.vx * k, vy: -v.vy * k, ax: ((cond && cond.viento) || 0) * (viento || 0),
      e: (cond && cond.rebote) || 0.5, t: 0, toco: false, tablero: false, dentro: false, decidido: false, botes: 0, fin: false, giro: 0 };
  }
  function rebota(b, nx, ny, e) { const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } }

  function paso(b) {
    if (b.fin) return;
    const y0 = b.y;
    b.t += PASO; b.vx += b.ax * PASO; b.vy += G * PASO;
    b.x += b.vx * PASO; b.y += b.vy * PASO; b.giro += b.vx * PASO * 0.04;
    if (!b.dentro) {
      for (const s of [-1, 1]) {                                       // los dos filos del aro
        const dx = b.x - (ARO.x + s * ARO.r), dy = b.y - ARO.y, d = Math.hypot(dx, dy), min = BALON.r + ARO.grosor;
        if (d < min && d > 1e-6) { b.x += dx / d * (min - d); b.y += dy / d * (min - d); rebota(b, dx / d, dy / d, b.e); b.toco = true; }
      }
      if (b.y > TABLERO.y1 - BALON.r && b.y < TABLERO.y2 + BALON.r) {   // el tablero (una pared delgada)
        const cy = Math.max(TABLERO.y1, Math.min(TABLERO.y2, b.y)), dx = b.x - TABLERO.x, dy = b.y - cy, d = Math.hypot(dx, dy);
        if (d < BALON.r && d > 1e-6) { b.x += dx / d * (BALON.r - d); b.y += dy / d * (BALON.r - d); rebota(b, dx / d, dy / d, b.e * 1.1); b.tablero = true; }
      }
      if (y0 < ARO.y && b.y >= ARO.y && Math.abs(b.x - ARO.x) < ARO.r) {   // cruza el aro hacia abajo: ¡adentro!
        b.dentro = true; b.decidido = true; b.vx *= 0.18; b.vy = Math.min(b.vy * 0.45, 170); b.ax = 0;
      }
    } else if (b.y < ARO.y + 34) { b.x += (ARO.x - b.x) * 5 * PASO; b.vy = Math.min(b.vy, 190); }   // la red lo frena
    if (!b.dentro && !b.decidido && b.y > ARO.y + 26 && b.vy > 0) b.decidido = true;   // ya no puede entrar
    if (b.y > PISO - BALON.r) { b.y = PISO - BALON.r; b.vy *= -0.55; b.vx *= 0.8; b.botes++; }
    if (b.botes >= 3 || b.x < -30 || b.x > 420 || b.t > 6) { b.fin = true; b.decidido = true; }
  }

  function simular(x, p, cond, viento) {
    const b = crear(x, p, cond, viento); while (!b.decidido) paso(b);
    return { dentro: b.dentro, limpia: b.dentro && !b.toco && !b.tablero, tablero: b.tablero };
  }

  // La franja de la barra que entra (y la que entra limpia) desde un lugar, SIN viento. Sale de la misma física.
  function zona(x, cond) {
    const c = Object.assign({}, cond, { viento: 0 }), N = 400, r = [];
    for (let i = 0; i <= N; i++) r.push(simular(x, i / N, c, 0));
    let m = null, a = null;                                            // el tramo limpio más ancho
    for (let i = 0; i <= N + 1; i++) { const l = i <= N && r[i].limpia; if (l && a === null) a = i; if (!l && a !== null) { if (!m || i - 1 - a > m[1] - m[0]) m = [a, i - 1]; a = null; } }
    if (!m) return null;
    let e = [m[0], m[1]];
    while (e[0] > 0 && r[e[0] - 1].dentro) e[0]--;
    while (e[1] < N && r[e[1] + 1].dentro) e[1]++;
    return { limpia: [m[0] / N, m[1] / N], entra: [e[0] / N, e[1] / N] };
  }

  // ── Puntos ──  o = { x, oro, racha (canastas seguidas ANTES de este tiro), chicharra }
  function puntosDe(r, o, cond) {
    if (!r.dentro) return 0;
    const base = valor(o.x) + (r.limpia ? ((cond && cond.limpia) || 1) : 0);
    return base * (1 + (o.oro ? 1 : 0) + (o.racha >= 3 ? 1 : 0) + (o.chicharra ? 1 : 0));   // dorado, en llamas y chicharra suman una vez cada uno
  }
  const puntaje = pts => Math.min(1000, pts * 7);

  raiz.Basquet = { PASO, G, DUR, CARGA, ARO, TABLERO, BALON, SUELTA, PISO, LINEA3, LUGARES, CONDICIONES, optimo, valor, barra, guion, crear, paso, simular, zona, puntosDe, puntaje };
})(typeof globalThis !== "undefined" ? globalThis : this);
