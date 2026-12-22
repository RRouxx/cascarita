/* ============================================================
   La Vitrina — motor del CAMINO (niveles infinitos y procedurales).
   Script clásico: en el navegador queda en window.VitrinaMotor; en Node se
   carga con vm (test/vitrina.test.js). No toca el reto diario.

   Un estante = { front:[3], back:[3], mas:[[3],…]?, candado?:k }
     front = fila de adelante (la única que se mueve), back = la de atrás,
     mas = filas aún más al fondo. Si un hueco del frente queda vacío, la
     columna avanza (lo de atrás pasa al frente). candado = el estante no se
     puede usar hasta llevar k tríos en el nivel.
   Cada nivel n sale de una semilla fija ("vitrina-camino|n|intento"): el nivel
   37 es el mismo para todos. Antes de entregarlo, el solucionador lo resuelve;
   si no puede, se prueba la siguiente semilla. Su número de movimientos es la
   meta de las estrellas.
   ============================================================ */
(function (raiz) {
  "use strict";

  // Artículos: los 16 del reto diario + 10 más para los niveles grandes.
  const TIPOS = ["⚽","🏆","👟","🧤","🎽","📣","🥤","🍿","🌭","🧣","🥇","🔔","🧦","🎟️","🏅","🖼️",
                 "🧢","📸","🎺","🥅","🏟️","🎒","⏱️","🪙","🏐","🚩"];

  // Capítulos del camino (10 niveles cada uno; el 10 es el nivel jefe).
  const CAPITULOS = [
    "La tienda del barrio", "El vestidor", "La tienda del club", "El museo del estadio",
    "La bodega de utilería", "La tienda oficial", "El salón de la fama", "La Selección",
    "La concentración", "El Mundial"
  ];

  /* ---------- azar con semilla ---------- */
  function xmur3(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  }
  function mulberry32(a) {
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const rngDe = s => mulberry32(xmur3(s)());
  function mezcla(a, rng) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- la curva de dificultad ---------- */
  // Todo depende del número de nivel; un poco de variación por semilla para que
  // dos niveles seguidos no se sientan iguales.
  // Medido (21-dic): con 4 filas de fondo o menos de 5 columnas libres, muchos tableros
  // no tienen salida; con 3 filas y 5+ libres casi todos sí. Y un nivel debe durar 2–4
  // minutos: la dificultad sube por lo apretado, lo tapado y los candados, no por el tamaño.
  function config(n) {
    n = Math.max(1, Math.floor(n));
    const cap = Math.floor((n - 1) / 10), jefe = n % 10 === 0;
    const r = rngDe("vitrina-cfg|" + n);
    let trios = Math.min(18, 7 + Math.floor(n / 6) + (r() < 0.35 ? 1 : 0));
    if (jefe) trios = Math.min(22, trios + 3);
    const filas = n < 10 ? 2 : 3;                                        // fondo de 3 desde el 10
    const fondo = n < 10 ? 1 : Math.min(0.7, 0.3 + (n - 10) * 0.01);     // cuánto se usa ese fondo
    const candados = n < 25 ? 0 : n < 50 ? 1 : 2;                         // estantes con candado
    const libres = (n < 10 ? 7 : Math.max(5, 7 - Math.floor((n - 10) / 20))) + (candados ? 1 : 0) - (r() < 0.25 && n > 15 ? 1 : 0);
    // atrás se ve «?» (tope 60%: con todo tapado sería suerte, no cabeza)
    const tapado = n < 15 ? 0 : Math.min(0.6, 0.3 + (n - 15) * 0.015);
    const variedad = Math.min(TIPOS.length, trios);                      // tipos distintos
    return { n, capitulo: cap, nombreCap: CAPITULOS[cap % CAPITULOS.length] + (cap >= CAPITULOS.length ? " " + (Math.floor(cap / CAPITULOS.length) + 1) : ""),
             jefe, trios, filas, fondo, libres, tapado, candados, variedad };
  }

  /* ---------- reglas (las mismas del reto diario, con filas de más) ---------- */
  function filasDe(e) { return [e.front, e.back].concat(e.mas || []); }
  // Cada columna avanza: lo de atrás llena los huecos del frente.
  function promover(e) {
    const F = filasDe(e);
    for (let c = 0; c < 3; c++) {
      const col = F.map(f => f[c]).filter(Boolean);
      for (let k = 0; k < F.length; k++) F[k][c] = col[k] || null;
    }
  }
  const cerrado = (e, trios) => !!(e.candado && trios < e.candado);
  const clonar = est => est.map(e => ({ front: e.front.slice(), back: e.back.slice(), mas: e.mas ? e.mas.map(f => f.slice()) : undefined, candado: e.candado || 0, tapado: e.tapado || 0 }));
  const vacio = est => est.every(e => filasDe(e).every(f => f.every(x => !x)));
  // Movidas legales: de un frente (abierto) a un hueco del frente de OTRO estante abierto.
  function movidas(est, trios) {
    const destinos = [], out = [];
    est.forEach((e, j) => { if (!cerrado(e, trios) && e.front.includes(null)) destinos.push(j); });
    if (!destinos.length) return out;
    est.forEach((e, i) => {
      if (cerrado(e, trios)) return;
      for (let c = 0; c < 3; c++) if (e.front[c]) for (const j of destinos) if (j !== i) out.push([i, c, j]);
    });
    return out;
  }
  // Aplica una movida y la cascada de tríos. Devuelve cuántos tríos salieron.
  function aplicar(est, [i, c, j], trios) {
    const t = est[i].front[c];
    est[i].front[c] = null; promover(est[i]);
    est[j].front[est[j].front.indexOf(null)] = t;
    let hechos = 0;
    for (;;) {
      const k = est.findIndex(e => !cerrado(e, trios + hechos) && e.front[0] && e.front[0] === e.front[1] && e.front[1] === e.front[2]);
      if (k < 0) break;
      est[k].front = [null, null, null]; promover(est[k]); hechos++;
    }
    return hechos;
  }
  const atascado = (est, trios) => !vacio(est) && movidas(est, trios).length === 0;

  /* ---------- el solucionador (búsqueda por haz) ---------- */
  // Por dentro trabaja con números: a[(estante*3 + columna)*R + fila], fila 0 = frente,
  // 0 = vacío. Mismas reglas que promover/movidas/aplicar.
  function compacto(est) {
    const R = Math.max(...est.map(e => 2 + (e.mas ? e.mas.length : 0)));
    const ids = {}; let sig = 1;
    const a = new Uint8Array(est.length * 3 * R);
    est.forEach((e, i) => filasDe(e).forEach((f, r) => f.forEach((x, c) => { if (x) { if (!ids[x]) ids[x] = sig++; a[(i * 3 + c) * R + r] = ids[x]; } })));
    return { a, R, E: est.length, cand: est.map(e => e.candado || 0) };
  }
  function resolver(estInicial, opts) {
    opts = opts || {};
    const ANCHO = opts.ancho || 48, TOPE = opts.tope || 400;
    const { a: a0, R, E, cand } = compacto(estInicial);
    const N = a0.length;
    let total = 0; for (let k = 0; k < N; k++) if (a0[k]) total++;
    const avanza = (a, base) => { for (let r = 0; r < R - 1; r++) a[base + r] = a[base + r + 1]; a[base + R - 1] = 0; };
    const frente = (a, i, c) => a[(i * 3 + c) * R];
    const esTrio = (a, i) => { const x = frente(a, i, 0); return x && x === frente(a, i, 1) && x === frente(a, i, 2); };
    const limpia = (a, i) => { for (let c = 0; c < 3; c++) avanza(a, (i * 3 + c) * R); };
    function score(a, trios) {
      let s = trios * 1000;
      for (let i = 0; i < E; i++) {
        if (cand[i] > trios) continue;
        const x = frente(a, i, 0), y = frente(a, i, 1), z = frente(a, i, 2);
        const huecos = (x ? 0 : 1) + (y ? 0 : 1) + (z ? 0 : 1);
        const par = (x && (x === y || x === z)) ? x : (y && y === z) ? y : 0;
        if (par) {
          s += huecos ? 40 : 6;
          if (huecos) for (let c = 0; c < 3; c++) for (let r = 1; r < R; r++) if (a[(i * 3 + c) * R + r] === par) s += 2;
        }
        s += huecos * 3 + (huecos === 3 ? 4 : 0);
      }
      return s;
    }
    const llave = a => { let h1 = 2166136261, h2 = 5381; for (let i = 0; i < N; i++) { h1 = Math.imul(h1 ^ a[i], 16777619); h2 = (Math.imul(h2, 33) + a[i]) | 0; } return (h1 >>> 0) * 2097152 + (h2 >>> 11); };   // 32 + 21 bits: cabe exacto en un número de JS
    // cada nodo recuerda de dónde vino: al llegar se reconstruye la ruta [estante, columna, estante destino]
    const ruta = (nodo, ult) => { const r = [ult]; for (let x = nodo; x && x.mov; x = x.padre) r.push(x.mov); return r.reverse(); };
    let haz = [{ a: a0, trios: 0, quedan: total, padre: null, mov: null }];
    const vistos = new Set([llave(a0)]);
    const destinos = [], origen = [];
    for (let paso = 0; paso < TOPE; paso++) {
      const hijos = [];
      for (const st of haz) {
        const A = st.a, T = st.trios;
        destinos.length = 0;
        let unVacio = false;
        for (let j = 0; j < E; j++) {
          if (cand[j] > T) continue;
          const lleno = (frente(A, j, 0) ? 1 : 0) + (frente(A, j, 1) ? 1 : 0) + (frente(A, j, 2) ? 1 : 0);
          if (lleno === 0) { if (unVacio) continue; unVacio = true; }   // estantes vacíos: basta uno
          for (let d = 0; d < 3; d++) if (!frente(A, j, d)) { destinos.push(j * 3 + d); break; }
        }
        if (!destinos.length) continue;
        for (let i = 0; i < E; i++) {
          if (cand[i] > T) continue;
          for (let c = 0; c < 3; c++) {
            const v = frente(A, i, c); if (!v) continue;
            for (const dj of destinos) {
              const j = (dj / 3) | 0; if (j === i) continue;
              const a = A.slice();
              avanza(a, (i * 3 + c) * R);
              a[dj * R] = v;
              let t = T, quedan = st.quedan, cambio = true;
              while (cambio) {
                cambio = false;
                for (const k of [j, i]) if (cand[k] <= t && esTrio(a, k)) { limpia(a, k); t++; quedan -= 3; cambio = true; }
              }
              const mov = [i, c, j];
              if (!quedan) return { ok: true, movs: paso + 1, ruta: ruta(st, mov) };
              const k = llave(a);
              if (vistos.has(k)) continue;
              vistos.add(k);
              hijos.push({ a, trios: t, quedan, p: score(a, t), padre: st, mov });
            }
          }
        }
      }
      if (!hijos.length) return { ok: false, movs: 0 };
      hijos.sort((x, y) => y.p - x.p);
      haz = hijos.slice(0, ANCHO);
    }
    return { ok: false, movs: 0 };
  }

  /* ---------- el generador ---------- */
  function armar(cfg, rng) {
    const tipos = mezcla(TIPOS, rng).slice(0, cfg.variedad);
    let items = [];
    for (let k = 0; k < cfg.trios; k++) { const t = tipos[k % tipos.length]; items.push(t, t, t); }
    items = mezcla(items, rng);
    // estantes: los que hagan falta para que quepan, con las columnas libres de holgura
    const prof = cfg.filas;
    const porColumna = 2 + (prof - 2) * cfg.fondo;   // profundidad media usada
    const colsLlenas = Math.ceil(items.length / porColumna);
    const estantes = Math.max(4, Math.ceil((colsLlenas + cfg.libres) / 3));
    const es = Array.from({ length: estantes }, () => ({ front: [null, null, null], back: [null, null, null], mas: prof > 2 ? Array.from({ length: prof - 2 }, () => [null, null, null]) : undefined, candado: 0 }));
    let cols = [];
    es.forEach((e, ei) => { for (let c = 0; c < 3; c++) cols.push([ei, c]); });
    cols = mezcla(cols, rng).slice(cfg.libres);
    // huecos: primero las 2 filas de siempre de cada columna, luego el fondo
    const cerca = [], lejos = [];
    cols.forEach(([ei, c]) => { cerca.push([ei, 0, c], [ei, 1, c]); for (let f = 2; f < prof; f++) lejos.push([ei, f, c]); });
    const huecos = mezcla(cerca, rng).concat(mezcla(lejos, rng));
    if (huecos.length < items.length) return null;
    // se llena en orden de cercanía mezclada: así el fondo sólo se usa cuando hace falta
    const usar = mezcla(huecos.slice(0, items.length), rng);
    usar.forEach(([ei, f, c], k) => { filasDe(es[ei])[f][c] = items[k]; });
    es.forEach(promover);
    // sin tríos regalados al arrancar
    for (let intento = 0; intento < 40; intento++) {
      const ei = es.findIndex(e => e.front[0] && e.front[0] === e.front[1] && e.front[1] === e.front[2]);
      if (ei < 0) break;
      const otro = es.find(e => e.front.some(t => t && t !== es[ei].front[0]));
      if (!otro) return null;
      const c = otro.front.findIndex(t => t && t !== es[ei].front[0]);
      const tmp = otro.front[c]; otro.front[c] = es[ei].front[0]; es[ei].front[0] = tmp;
    }
    // candados: en estantes con mercancía; se abren a los 2 y 5 tríos (o 1/3 y 2/3 del nivel)
    if (cfg.candados) {
      const conCosas = mezcla(es.map((e, i) => i).filter(i => es[i].front.some(Boolean)), rng);
      const metas = [Math.max(2, Math.round(cfg.trios / 4)), Math.max(4, Math.round(cfg.trios / 2))];
      for (let k = 0; k < cfg.candados && k < conCosas.length - 2; k++) es[conCosas[k]].candado = metas[k];
    }
    // qué estantes llevan el fondo tapado (sólo se ve «?»): la proporción exacta de la curva
    const kTap = Math.round(cfg.tapado * es.length);
    mezcla(es.map((e, i) => i), rng).forEach((i, k) => { es[i].tapado = k < kTap ? 1 : 0; });
    return es;
  }

  // Nivel n listo para jugar: { cfg, est, meta:{oro, plata}, movsSol }
  function nivel(n) {
    const cfg = config(n);
    // primero un haz angosto (rápido) en 12 semillas; si ninguna sale, uno ancho en 40
    for (const [ancho, hasta] of [[32, 12], [96, 40]]) {
      for (let intento = 0; intento < hasta; intento++) {
        const rng = rngDe("vitrina-camino|" + n + "|" + intento);
        const est = armar(cfg, rng);
        if (!est) continue;
        const sol = resolver(est, { ancho });
        if (!sol.ok) continue;
        if (sol.movs > cfg.trios * 3.2 + 6) continue;   // salida demasiado enredosa: otra semilla
        const holgura = cfg.tapado ? 1.15 : 1;   // con «?» no se puede planear todo: algo de margen
        const oro = Math.ceil(sol.movs * holgura) + 1;
        return { cfg, est, intento, movsSol: sol.movs, meta: { oro, plata: Math.ceil(oro * 1.4) + 2 } };
      }
    }
    return n > 1 ? Object.assign(nivel(n - 1), { cfg }) : null;
  }

  const api = { TIPOS, CAPITULOS, config, nivel, armar, resolver, promover, movidas, aplicar, atascado, vacio, cerrado, clonar, rngDe };
  raiz.VitrinaMotor = api;
})(typeof window !== "undefined" ? window : globalThis);
