// ══════════════════════════════════════════════════════════════════════════════════════════════
// 🎳 Motor del Boliche (Cascarita 2.0, fase 4 — 2026-12-21)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Física vista desde arriba (discos que chocan) + puntaje de boliche. SIN canvas ni DOM: la página lo
// carga con <script> y test/boliche.test.js lo importa. Paso FIJO de 1/240 s y nada de Math.random:
// el mismo tiro da siempre el mismo resultado, en cualquier celular (el reto es igual para todos).
// Unidades: metros, kilos, segundos. x = 0 al centro de la pista, y = 0 en la línea de falta.
// ══════════════════════════════════════════════════════════════════════════════════════════════
(function (raiz) {
  const PASO = 1 / 240;
  const PISTA = { ancho: 1.05, largo: 18.29, fin: 19.75, pared: 0.78 };
  const BOLA = { r: 0.109, m: 6.6, vmin: 5.2, vmax: 9.6 };
  const PINO = { r: 0.058, rCaido: 0.1, m: 1.5, sep: 0.305, umbral: 0.55 };
  const X_MAX = PISTA.ancho / 2 - BOLA.r;     // hasta dónde puedes pararte

  // Condiciones del día: cada escenario cambia UNA cosa. gancho = cuánto dobla · aceite = metros en que casi
  // no dobla · brisa = empuje lateral (m/s²) · masa = peso de los pinos ·
  // barrido = cuánto espacio barre un pino al caer (más = tira a más vecinos).
  const CONDICIONES = [
    { id: "neon", ic: "🌃", nom: "Noche neón", letrero: "NOCHE NEÓN", desc: "Pista normal, sin sorpresas: puro pulso.", gancho: 1, aceite: 12, masa: 1 },
    { id: "retro", ic: "📻", nom: "Pista retro", letrero: "PISTA RETRO", desc: "Poco aceite: con efecto, la bola dobla el doble.", gancho: 1.25, aceite: 10, masa: 1 },
    { id: "cosmica", ic: "🪐", nom: "Pista cósmica", letrero: "PISTA CÓSMICA", desc: "Los pinos flotan y se llevan a los demás: noche de chuzas.", gancho: 1, aceite: 12, masa: 0.72, barrido: 1.16 },
    { id: "playa", ic: "🌴", nom: "Boliche de playa", letrero: "BOLICHE DE PLAYA", desc: "Hay brisa: la bola se va de lado, compénsala.", gancho: 1, aceite: 12, masa: 1, brisa: 0.055 },
    { id: "torneo", ic: "🏆", nom: "Pista de torneo", letrero: "PISTA DE TORNEO", desc: "Mucho aceite: la bola casi no dobla. Y los pinos pesan más.", gancho: 0.55, aceite: 14, masa: 1.18, barrido: 0.92 }
  ];

  // Los 10 pinos: 1 al frente, 7-8-9-10 atrás.
  function acomodar() {
    const l = [];
    for (let f = 0; f < 4; f++) for (let i = 0; i <= f; i++) {
      l.push({ id: 1 + f * (f + 1) / 2 + i, x: (i - f / 2) * PINO.sep, y: PISTA.largo + f * PINO.sep * 0.866 });
    }
    return l;
  }

  // Un tiro nuevo sobre los pinos que quedan parados. cond = condición del día; signoBrisa = −1 o 1.
  function crear(pinos, cond, signoBrisa) {
    return {
      cond: cond || CONDICIONES[0], brisa: ((cond && cond.brisa) || 0) * (signoBrisa || 1),
      pinos: pinos.map(p => ({ id: p.id, x: p.x, y: p.y, x0: p.x, y0: p.y, vx: 0, vy: 0, r: PINO.r, caido: false, t: 0, fuera: false })),
      bola: null, t: 0, canal: false, fin: false, golpes: 0
    };
  }

  const acota = (v, a, b) => Math.max(a, Math.min(b, v));

  // Cuánto mueve el efecto a la bola en una pista NORMAL. Se descuenta al lanzar: la bola abre y regresa a donde
  // apuntaste. En una pista que dobla más (o menos) se pasa (o se queda corta), y ahí está el chiste.
  function curva(efecto, v) { const seco = (PISTA.largo - 12) / v; return 0.5 * 1.45 * efecto * seco * seco; }

  // o = { x: dónde te paras, destino: x a la que apuntas al llegar a los pinos, fuerza: 0–1, efecto: −1…1 }
  function lanzar(s, o) {
    if (s.bola || s.fin) return false;
    const v = BOLA.vmin + (BOLA.vmax - BOLA.vmin) * acota(o.fuerza, 0, 1);
    const x = acota(o.x, -X_MAX, X_MAX);
    const efecto = acota(o.efecto || 0, -1, 1);
    s.bola = { x, y: 0, vx: (o.destino - curva(efecto, v) - x) / (PISTA.largo / v), vy: v, efecto, viva: true, giro: 0 };
    return true;
  }

  function choque(a, ma, ra, b, mb, rb, rebote) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = ra + rb;
    if (d >= min || d < 1e-9) return 0;
    const nx = dx / d, ny = dy / d, ia = 1 / ma, ib = 1 / mb, k = (min - d) / (ia + ib);
    a.x -= nx * k * ia; a.y -= ny * k * ia; b.x += nx * k * ib; b.y += ny * k * ib;
    const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (rel >= 0) return 0;
    const j = -(1 + rebote) * rel / (ia + ib);
    a.vx -= j * nx * ia; a.vy -= j * ny * ia; b.vx += j * nx * ib; b.vy += j * ny * ib;
    return -rel;
  }

  function tirarPino(p, s) { if (!p.caido) { p.caido = true; p.t = s.t; p.r = PINO.rCaido * (s.cond.barrido || 1); s.golpes++; } }

  function paso(s) {
    if (!s.bola || s.fin) return;
    const dt = PASO, b = s.bola, c = s.cond, mp = PINO.m * c.masa;
    s.t += dt;
    if (b.viva) {
      if (!s.canal) {
        const seco = b.y > c.aceite;
        // el efecto muerde al salir del aceite; más lento = dobla más, porque pasa más tiempo en lo seco
        b.vx += (b.efecto * (seco ? 1.45 : 0.05) * c.gancho + s.brisa * 1.9) * dt;
        const roce = Math.exp(-(seco ? 0.07 : 0.02) * dt);
        b.vx *= roce; b.vy *= roce;
      }
      b.x += b.vx * dt; b.y += b.vy * dt; b.giro += b.vy * dt / BOLA.r;
      if (!s.canal && b.y < PISTA.largo - 0.15 && Math.abs(b.x) > PISTA.ancho / 2) {   // al canal: ya no toca nada
        s.canal = true; b.vx = 0; b.x = Math.sign(b.x) * (PISTA.ancho / 2 + 0.1); b.vy *= 0.85;
      }
      if (b.y > PISTA.fin || b.vy < 0.15) b.viva = false;
    }
    const freno = Math.exp(-2.1 * dt);
    let movidos = false;
    for (const p of s.pinos) {
      if (p.fuera || (!p.vx && !p.vy)) continue;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= freno; p.vy *= freno;
      if (Math.abs(p.x) > PISTA.pared) { p.x = Math.sign(p.x) * PISTA.pared; p.vx *= -0.45; }   // paredes del fondo
      if (p.y > PISTA.fin) p.fuera = true;
      const v = Math.hypot(p.vx, p.vy);
      if (v < 0.05) p.vx = p.vy = 0;
      else if (v > PINO.umbral / 2) movidos = true;   // más lento que esto ya no puede tirar a nadie: se acabó el tiro
    }
    if (!s.canal && b.viva && b.y > PISTA.largo - 0.4) {
      for (const p of s.pinos) {
        if (p.fuera) continue;
        if (choque(b, BOLA.m, BOLA.r, p, mp, p.r, 0.55) > 0.05) { tirarPino(p, s); movidos = true; }
      }
    }
    if (movidos) {
      const n = s.pinos.length;
      for (let i = 0; i < n; i++) {
        const p = s.pinos[i]; if (p.fuera) continue;
        for (let k = i + 1; k < n; k++) {
          const q = s.pinos[k]; if (q.fuera || (!p.vx && !p.vy && !q.vx && !q.vy)) continue;
          const f = choque(p, mp, p.r, q, mp, q.r, 0.6);
          if (f > PINO.umbral) { tirarPino(p, s); tirarPino(q, s); }
        }
      }
    }
    if ((!b.viva && !movidos) || s.t > 9) s.fin = true;
  }

  // Simula hasta el final (para pruebas y calibración).
  function simular(pinos, cond, signo, o) { const s = crear(pinos, cond, signo); lanzar(s, o); while (!s.fin) paso(s); return resultado(s); }

  function resultado(s) {
    const caidos = s.pinos.filter(p => p.caido).map(p => p.id);
    return { tirados: caidos.length, caidos, quedan: s.pinos.filter(p => !p.caido).map(p => ({ id: p.id, x: p.x0, y: p.y0 })), canal: s.canal };
  }

  // ── Puntaje de boliche con N cuadros (el último da tiros extra, como el 10.º de verdad) ──
  function partida(n) { return { n, cuadros: [[]], fin: false }; }
  function parados(g) {                       // cuántos pinos hay parados para el siguiente tiro
    const f = g.cuadros[g.cuadros.length - 1];
    if (g.fin) return 0;
    if (!f.length) return 10;
    if (g.cuadros.length < g.n) return 10 - f[0];
    if (f.length === 1) return f[0] === 10 ? 10 : 10 - f[0];
    if (f[0] !== 10) return 10;               // spare en el último: pinos nuevos
    return f[1] === 10 ? 10 : 10 - f[1];
  }
  function anotar(g, k) {
    if (g.fin || !Number.isInteger(k) || k < 0 || k > parados(g)) throw new Error("Tiro inválido: " + k);
    const f = g.cuadros[g.cuadros.length - 1]; f.push(k);
    if (g.cuadros.length < g.n) { if (f[0] === 10 || f.length === 2) g.cuadros.push([]); }
    else if (f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)) g.fin = true;
    return g;
  }
  // → [{ tiros, acumulado (null si falta saber los siguientes) }]
  function tabla(g) {
    let suma = 0, pend = false;
    return g.cuadros.map((f, i) => {
      let v = null;
      if (i === g.n - 1) { if (g.fin) v = f.reduce((a, b) => a + b, 0); }
      else {
        const sig = g.cuadros.slice(i + 1).reduce((a, b) => a.concat(b), []);
        if (f[0] === 10) { if (sig.length >= 2) v = 10 + sig[0] + sig[1]; }
        else if (f.length === 2) { if (f[0] + f[1] < 10) v = f[0] + f[1]; else if (sig.length) v = 10 + sig[0]; }
      }
      if (v === null) pend = true; else suma += v;
      return { tiros: f.slice(), acumulado: pend || v === null ? null : suma };
    });
  }
  function total(g) { const t = tabla(g).filter(c => c.acumulado !== null); return t.length ? t[t.length - 1].acumulado : 0; }
  // Símbolos de la hoja: X chuza · / spare · – cero
  function simbolos(f, ultimo) {
    return f.map((k, j) => {
      const limpio = j === 0 || (ultimo && ((j === 1 && f[0] === 10) || (j === 2 && (f[0] !== 10 || f[1] === 10))));
      if (limpio) return k === 10 ? "X" : k === 0 ? "–" : String(k);
      return f[j - 1] + k === 10 ? "/" : k === 0 ? "–" : String(k);
    });
  }
  const maximo = (n) => 30 * n;
  // Puntaje del ranking 0–1000: 900 por la partida + 100 repartidos en los pinos dorados (uno por cuadro).
  function puntaje(tot, n, dorados) { return Math.min(1000, Math.round(tot / maximo(n) * 900 + dorados / n * 100)); }

  raiz.Boliche = { PASO, PISTA, BOLA, PINO, X_MAX, CONDICIONES, acomodar, crear, lanzar, paso, simular, resultado, partida, parados, anotar, tabla, total, simbolos, maximo, puntaje };
})(typeof globalThis !== "undefined" ? globalThis : this);
