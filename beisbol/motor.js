// ══════════════════════════════════════════════════════════════════════════════════════════════
// ⚾ Motor del Béisbol (Cascarita 2.0, fase 4 — 2026-12-21)
// ══════════════════════════════════════════════════════════════════════════════════════════════
// Un derbi de jonrones visto desde atrás del plato: lanzamientos, batazo según el momento del toque y puntos.
// SIN canvas ni DOM: la página lo carga con <script>, el build del arte usa su proyección para pintar el campo y
// test/beisbol.test.js lo importa. Nada de Math.random: pegarle en el mismo momento da siempre el mismo batazo.
// Unidades: segundos, metros en el campo y pixeles de la pantalla lógica (360 × 512, y hacia abajo).
// ══════════════════════════════════════════════════════════════════════════════════════════════
(function (raiz) {
  const TURNOS = 12;                                     // lanzamientos buenos de la tanda (las malas van aparte)
  const PLATO = { x: 212, y: 345, r: 15 };               // donde el bate encuentra la bola
  const MANO = { x: 184, y: 232, r: 4.5 };                 // de dónde la suelta El Curvas

  // Ventanas del toque, en segundos antes (−) o después (+) del momento justo
  const CENTRO = 0.015, FOUL = 0.1, AIRE = 0.15;

  // Lanzamientos: cuánto tardan en llegar y cómo se mueven en el camino (siempre terminan en el mismo punto)
  const TIPOS = {
    recta: { nom: "Recta", dur: 0.8, lado: 0, arco: 0 },
    curva: { nom: "Curva", dur: 1.02, lado: 30, arco: 0 },
    cambio: { nom: "Cambio", dur: 1.26, lado: 0, arco: -20 }
  };
  // Bolas malas: cuánto se separan del plato al llegar. Se nota desde medio camino.
  const MALAS = [[98, 8], [84, 62], [-34, -64]];

  // Condiciones del día: cada estadio cambia UNA cosa.
  const CONDICIONES = [
    { id: "clasico", ic: "🏟️", nom: "El estadio clásico", desc: "Tarde perfecta, sin sorpresas: puro buen ojo.", malas: 3 },
    { id: "noche", ic: "🌙", nom: "Juego nocturno", desc: "El Curvas viene encendido: todo llega más rápido.", malas: 3, vel: 1.22 },
    { id: "costa", ic: "🌴", nom: "El estadio de la costa", desc: "Con la brisa del mar, la bola baila en el camino.", malas: 3, baile: 13 },
    { id: "barrio", ic: "🏙️", nom: "El diamante de la ciudad", desc: "El Curvas tira el doble de bolas malas: déjalas pasar.", malas: 6 }
  ];

  // Todo lo que decide el día (igual para todos): qué lanza, hacia dónde rompe, cuáles son malas y las doradas.
  function guion(rng, cond) {
    const l = [], tipos = ["recta", "curva", "cambio"];
    const nuevo = () => {
      let t; do { const d = rng(); t = d < 0.42 ? "recta" : d < 0.74 ? "curva" : "cambio"; }
      while (l.length > 1 && l[l.length - 1].tipo === t && l[l.length - 2].tipo === t);
      return { tipo: tipos.includes(t) ? t : "recta", lado: rng() < 0.5 ? -1 : 1, espera: 0.25 + rng() * 0.5, mala: -1, oro: false };
    };
    for (let i = 0; i < TURNOS; i++) { const g = nuevo(); g.oro = i % 4 === 3; l.push(g); }
    // las malas se meten entre las buenas: nunca de primera, nunca de última y nunca dos seguidas
    const lugares = Array.from({ length: TURNOS - 1 }, (_, i) => i + 1), n = (cond && cond.malas) || 0, elegidos = [];
    for (let k = 0; k < n && lugares.length; k++) elegidos.push(lugares.splice(Math.floor(rng() * lugares.length), 1)[0]);
    elegidos.sort((a, b) => b - a).forEach(p => { const g = nuevo(); g.mala = Math.floor(rng() * MALAS.length); l.splice(p, 0, g); });
    return l;
  }

  const duracion = (g, cond) => TIPOS[g.tipo].dur / ((cond && cond.vel) || 1);
  // Dónde va la bola: u = 0 al soltarla, 1 al llegar al plato (sigue un poco más si nadie le pega)
  function bola(g, u, cond) {
    const T = TIPOS[g.tipo], m = g.mala >= 0 ? MALAS[g.mala] : [0, 0];
    const p = u / Math.max(0.2, u + (1 - u) * 2.4);     // perspectiva: de lejos casi no se mueve, de cerca vuela
    const s = u < 1 ? Math.sin(Math.PI * u) : 0, b = u < 1 ? Math.sin(u * 3 * Math.PI) * ((cond && cond.baile) || 0) * Math.min(1, (1 - u) * 2.5) : 0;
    return {
      x: MANO.x + (PLATO.x + m[0] - MANO.x) * p + T.lado * g.lado * s + b,
      y: MANO.y + (PLATO.y + m[1] - MANO.y) * p + T.arco * s,
      r: MANO.r + (PLATO.r - MANO.r) * Math.min(1.5, p)
    };
  }

  // ── El campo ── barda a 100 m en las líneas y 122 m al centro; ang en grados (− izquierda, + derecha)
  const barda = ang => 100 + 22 * (1 - Math.min(1, Math.abs(ang) / 45) ** 2);
  const CAM = { x: 213, horizonte: 200, alto: 2360, atras: 8.9, f: 160 };
  function proy(lat, prof, alto) { const d = Math.max(1, prof + CAM.atras), e = CAM.f / d; return { x: CAM.x + lat * e, y: CAM.horizonte + CAM.alto / d - (alto || 0) * e, e }; }

  // ── El batazo ──  e = segundos entre el toque y el momento justo (null = no le tiró)
  function batazo(e, g) {
    const mala = g.mala >= 0;
    if (e === null) return { tipo: mala ? "ojo" : "cantado" };
    const a = Math.abs(e);
    if (mala || a > AIRE) return { tipo: "aire", pronto: e < 0, mala };
    const ang = e / FOUL * 45;                             // pronto la jala a la izquierda, tarde se va a la derecha
    if (a > FOUL) return { tipo: "foul", pronto: e < 0, ang: Math.sign(e) * (52 + (a - FOUL) * 500), metros: Math.round(70 - (a - FOUL) * 600) };
    const m = a <= CENTRO ? 140 + (1 - a / CENTRO) * 12 : 140 - 540 * a, lejos = m / barda(ang);
    return { tipo: a <= CENTRO ? "fuera" : lejos >= 1 ? "jonron" : lejos >= 0.9 ? "barda" : "hit", pronto: e < 0, ang, metros: Math.round(m) };
  }
  const esJonron = r => r.tipo === "jonron" || r.tipo === "fuera";

  // El vuelo del batazo: dónde está la bola a los t segundos del golpe
  const ALTURA = { jonron: 40, barda: 27, hit: 9, foul: 30 }, VUELO = { fuera: 2.1, jonron: 2, barda: 1.7, hit: 1.1, foul: 1.3 };
  function vuelo(r, t) {
    const k = Math.min(1, t / VUELO[r.tipo]), rad = r.ang * Math.PI / 180, tope = barda(r.ang) - 1;
    let d = r.metros * k, alto = r.tipo === "fuera" ? 5.6 + 155 * k : 5.6 * (1 - k) + 4 * ALTURA[r.tipo] * k * (1 - k), fin = k >= 1;
    if (r.tipo === "jonron" && k > 0.5 && d > tope && alto < 3 + (d - tope) * 0.9) fin = true;   // cae en las gradas
    if (r.tipo === "barda" && d >= tope) { d = tope; }
    if (r.tipo === "hit" && k >= 1) { const q = Math.min(1, (t - VUELO.hit) / 0.8); d += 14 * q * (2 - q); alto = Math.abs(Math.sin(q * 9)) * 2 * (1 - q); fin = q >= 1; }
    const p = proy(Math.sin(rad) * d, Math.cos(rad) * d, alto), s = proy(Math.sin(rad) * d, Math.cos(rad) * d, 0);
    if (r.tipo === "fuera" && p.y < 66) fin = true;                                           // se pierde de vista por arriba
    return { x: p.x, y: p.y, sombra: s.y, r: Math.max(4.6, PLATO.r * Math.pow(CAM.atras / (d * Math.cos(rad) + CAM.atras), 0.6)), d, alto, fin };
  }

  // ── Puntos ──  racha = jonrones seguidos contando este
  const VALOR = { fuera: 55, jonron: 40, barda: 15, hit: 8, ojo: 10 };
  function puntosDe(r, o) {
    const base = VALOR[r.tipo] || 0; if (!base) return 0;
    return (base + (esJonron(r) && o.racha >= 3 ? 15 : 0)) * (o.oro ? 2 : 1);
  }
  const puntaje = pts => Math.min(1000, pts);

  raiz.Beisbol = { TURNOS, PLATO, MANO, CENTRO, FOUL, AIRE, TIPOS, MALAS, CONDICIONES, CAM, VALOR, guion, duracion, bola, barda, proy, batazo, esJonron, vuelo, puntosDe, puntaje };
})(typeof globalThis !== "undefined" ? globalThis : this);
