/* Cascarita — el estadio nocturno que comparten los juegos de portería (Atajadas y Tiro al Ángulo). Solo dibuja: nada de aquí decide reglas.
     const E = Estadio($("lienzo"), { rival: "img/rival.webp" }, alCargar);
   El arte común vive en /penales/img/ (scripts/build-penales.mjs). Penales trae su propia copia de este dibujo. */
window.Estadio = function (cv, extra, alCargar, o) {      // o: { alto, comun: [arte de Penales que se usa] }
  o = o || {};
  const W = 360, H = o.alto || 480, PISO = 213;                         // PISO: línea de gol, donde pisa el portero
  const ctx = cv.getContext("2d"), dpr = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, Math.max(cv.clientWidth, Math.min(innerWidth, (innerHeight - 74) * W / H)) / W));
  cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr); ctx.imageSmoothingQuality = "high";
  const QUIETO = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const LETRA = '"Lilita One", "Arial Black", sans-serif', AMARILLO = "#ffd23a", CREMA = "#fffdf0", NOCHE = "#04150b", VERDE = "#2fdc7c", ROJO = "#e5322d";
  const comun = o.comun || ["fondo", "red", "postes", "portero", "balon", "balon-oro", "fx"], img = {};
  const urls = Object.assign({}, ...comun.map(n => ({ [n]: "/penales/img/" + n + ".webp" })), extra);
  let faltan = Object.keys(urls).length;
  for (const n in urls) {
    const i = new Image(); img[n] = i;
    i.onload = () => { faltan--; alCargar(); };
    i.onerror = () => { faltan--; };                          // sin un dibujo se juega igual
    i.src = urls[n];
  }
  if (document.fonts && document.fonts.load) document.fonts.load("20px " + LETRA).then(alCargar).catch(() => {});

  const lista = n => !!img[n] && img[n].complete && img[n].naturalWidth > 0;
  const capa = (n, dx) => { if (lista(n)) ctx.drawImage(img[n], dx || 0, 0, W, H); };
  const suave = p => 1 - (1 - p) * (1 - p), tramo = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const caja = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };

  function sombra(x, y, r, a) { ctx.fillStyle = "rgba(2,20,10," + (a || .38) + ")"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .26, 0, 0, Math.PI * 2); ctx.fill(); }
  function letrero(t, x, y, tam, color) {
    ctx.font = tam + "px " + LETRA; ctx.textAlign = "center"; ctx.lineJoin = "round";
    ctx.strokeStyle = NOCHE; ctx.lineWidth = tam * .26; ctx.strokeText(t, x, y); ctx.fillStyle = color || CREMA; ctx.fillText(t, x, y);
  }
  // Cuadro n de una hoja de celdas cuadradas, con los pies en (x, y); base = altura de los pies dentro de la celda (0 a 1)
  function cuadro(n, col, fila, celda, x, y, tam, base, espejo, giro) {
    if (!lista(n)) return;
    ctx.save(); ctx.translate(x, y); if (giro) ctx.rotate(giro); if (espejo) ctx.scale(-1, 1);
    ctx.drawImage(img[n], col * celda, fila * celda, celda, celda, -tam / 2, -tam * base, tam, tam); ctx.restore();
  }
  // Portero: [columna del primer cuadro, fila] de la hoja; cada pose trae 4 cuadros y mira a la derecha
  const POSES = { listo: [0, 0], prepara: [4, 0], alto: [0, 1], lado: [4, 1], atrapa: [0, 2], desvia: [4, 2], bajo: [0, 3], levanta: [4, 3] };
  const portero = (pose, n, x, y, lado, tam) => cuadro("portero", POSES[pose][0] + n, POSES[pose][1], 224, x, y, tam, 246 / 256, lado < 0);
  // Efecto de 8 cuadros: gol 0, golazo 1, atajada 2, falla 3 (o una hoja propia de una fila)
  function efecto(hoja, fila, t, x, y, tam) { const n = Math.floor(t / .06); if (n < 8 && lista(hoja)) ctx.drawImage(img[hoja], n * 200, fila * 200, 200, 200, x - tam / 2, y - tam / 2, tam, tam); }
  function balon(x, y, r, giro, oro) {
    const n = oro ? "balon-oro" : "balon";
    ctx.save(); ctx.translate(x, y); ctx.rotate(giro || 0);
    if (lista(n)) ctx.drawImage(img[n], -r, -r, r * 2, r * 2); else { ctx.fillStyle = CREMA; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function estela(pts, color) { pts.forEach(([x, y, r], i) => { ctx.fillStyle = "rgba(" + (color || "255,253,240") + "," + (i / pts.length * .34) + ")"; ctx.beginPath(); ctx.arc(x, y, r * (.35 + i / pts.length * .5), 0, Math.PI * 2); ctx.fill(); }); }

  const pastilla = (x, w) => { ctx.fillStyle = "rgba(4,21,11,.82)"; caja(x, 12, w, 34, 17); ctx.fill(); };
  // tipo: "estrella", "bien", "mal" o nada (pendiente)
  function marca(tipo, x, y, R, actual) {
    ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath();
    if (tipo === "estrella") {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * .52 : R * 1.2; ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q); }
      ctx.closePath(); ctx.fillStyle = AMARILLO; ctx.fill(); return;
    }
    ctx.arc(x, y, R, 0, Math.PI * 2);
    if (!tipo) { ctx.strokeStyle = actual ? CREMA : "rgba(255,253,240,.4)"; ctx.lineWidth = actual ? 3 : 2; ctx.stroke(); return; }
    const b = tipo === "bien"; ctx.fillStyle = b ? VERDE : ROJO; ctx.fill();
    ctx.strokeStyle = b ? NOCHE : "#fff"; ctx.lineWidth = 2.6; ctx.beginPath();
    if (b) { ctx.moveTo(x - 4, y + .5); ctx.lineTo(x - 1, y + 3.5); ctx.lineTo(x + 4.5, y - 3.5); }
    else { ctx.moveTo(x - 3.4, y - 3.4); ctx.lineTo(x + 3.4, y + 3.4); ctx.moveTo(x + 3.4, y - 3.4); ctx.lineTo(x - 3.4, y + 3.4); }
    ctx.stroke();
  }
  function neblina(t, fuerza) {
    for (let i = 0; i < 4; i++) {
      const x = 180 + Math.sin(t * .35 + i * 1.9) * 150, y = 150 + i * 88, g = ctx.createRadialGradient(x, y, 10, x, y, 190);
      g.addColorStop(0, "rgba(214,232,226," + (fuerza || .34) + ")"); g.addColorStop(1, "rgba(214,232,226,0)"); ctx.fillStyle = g; ctx.fillRect(0, y - 190, W, 380);
    }
  }
  function aura(x, y, color, t) {
    const g = ctx.createRadialGradient(x, y, 8, x, y, 78 + Math.sin(t * 4) * 5);
    g.addColorStop(0, "rgba(" + color + ",.5)"); g.addColorStop(1, "rgba(" + color + ",0)"); ctx.fillStyle = g; ctx.fillRect(x - 90, y - 90, 180, 180);
  }
  // Flashes de la tribuna
  function flashes(t) {
    if (QUIETO) return;
    for (let i = 0; i < 16; i++) {
      const v = Math.sin(t * 16 + i * 2.4), x = (i * 61.8) % 352 + 4, y = 108 + (i * 37) % 80; if (v < .35 || (x > 44 && x < 316)) continue;
      ctx.fillStyle = "rgba(255,255,255," + v * .9 + ")"; ctx.beginPath(); ctx.arc(x, y, 1.6 + v * 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }
  const limpia = () => { ctx.fillStyle = "#0f5a34"; ctx.fillRect(0, 0, W, H); };
  // El botón de jugar espera a que cargue el arte (6 s como mucho)
  function alJugar(boton, empezar) {
    boton.addEventListener("click", () => {
      Juego.encuadra();
      if (faltan <= 0) return empezar();
      const t0 = performance.now(); boton.textContent = "Cargando…"; boton.disabled = true;
      const ve = () => { if (faltan <= 0 || performance.now() - t0 > 6000) empezar(); else setTimeout(ve, 80); }; ve();
    });
  }
  return { W, H, PISO, ctx, img, QUIETO, AMARILLO, CREMA, NOCHE, VERDE, ROJO, lista, capa, suave, tramo, caja, sombra, letrero, cuadro, portero, efecto, balon, estela, pastilla, marca, neblina, aura, flashes, limpia, alJugar };
};
