/* Cascarita — lo común de la página de un juego (rediseño, Fase 5). Va después de hub.js:
     <script src="../assets/juego.js" data-tabla="penales" data-sigue="atajadas,tiroalangulo,beisbol,wordle"></script>
   Pone la tabla del juego y «Sigue con estos»; el menú y la racha los pone marco.js, que va antes.
   Al guardar un resultado: Cascarita.guardarResultado(...).then(Juego.recargarTabla) */
window.Juego = (function () {
  const yo = document.currentScript.dataset, esc = Cascarita.escH;
  const NOMBRES = {
    dt: "DT", carrera: "Carrera", beisbol: "Béisbol del día", basquet: "Básquet del día", boliche: "Boliche del día", wordle: "¿Quién es?", conecta: "Conecta", trivia: "Trivia diaria",
    penales: "Penales del día", draft: "El Draft", quiniela: "Quiniela", toques: "Toques", contragolpe: "Contragolpe", atajadas: "Atajadas", tiroalangulo: "Tiro al Ángulo",
    mayoromenor: "Mayor o menor", orbita: "Órbita", costomas: "¿Quién costó más?", escudos: "Escudos", trayectoria: "La Trayectoria", banderas: "Banderas", memorama: "Memorama",
    manager: "Mini-manager semanal", pingpong: "Ping Pong", bingo: "Bingo del partido", perfil: "¿Qué aficionado eres?", munchies: "Munchies Rush", vitrina: "La Vitrina",
    comparador: "Comparador", cancha: "Cancha", maneja: "Maneja y escucha"
  };
  const MODO_JUEGO = "(max-width: 820px), (pointer: coarse) and (max-width: 1400px)";   // igual que en juego.css
  const aqui = location.pathname.split("/").filter(Boolean)[0] || "";

  // ---- Columna de al lado: tabla y siguientes juegos ----
  const lado = document.querySelector(".lado");
  // Los apagados (src/apagados.js) no salen; su lugar lo toma otro juego para que la fila no quede coja.
  const RESERVA = ["wordle", "trivia", "penales", "quiniela", "orbita", "escudos", "trayectoria", "draft"];
  const pedidos = (yo.sigue || "").split(",").filter(k => NOMBRES[k] && k !== aqui);
  const sigue = pedidos.filter(k => !Cascarita.apagado(k));
  for (const k of RESERVA) { if (sigue.length >= pedidos.length) break; if (k !== aqui && !sigue.includes(k) && !Cascarita.apagado(k)) sigue.push(k); }
  if (lado) {
    lado.innerHTML = (yo.tabla ? '<section id="jgTabla" hidden><div class="cab"><h2>Así va la tabla</h2><p>Puntos acumulados</p></div><ol class="tabla"></ol><p class="vacio" hidden>Todavía no hay nadie. ¡Sé el primero!</p><a class="entra" hidden>Entra para salir en la tabla</a></section>' : "")
      + (sigue.length ? "<section><h2>Sigue con estos</h2><div class=\"sigue\"></div></section>" : "");
    pintaSigue();
  }
  // Lo ya jugado hoy sale marcado; se repinta al terminar una partida.
  function pintaSigue() {
    const s = lado && lado.querySelector(".sigue"); if (!s) return;
    const hoy = Cascarita.jugadosHoy();
    s.innerHTML = sigue.map(k => `<a class="j${hoy.includes(k) ? " ya" : ""}" href="/${k}/"><span class="f"><img src="/assets/portadas/${k}.webp" alt="" width="640" height="360" loading="lazy"></span><h3>${NOMBRES[k]}</h3></a>`).join("");
  }
  const fila = (f, pos, tu) => {
    const av = Cascarita.urlSegura(f.avatar), nom = esc(f.nombre || "Jugador") + (tu ? " (tú)" : "");
    return `<li><span class="pos">${pos}</span>` + (av ? `<img src="${esc(av)}" alt="" width="44" height="44" referrerpolicy="no-referrer">` : `<span class="rk-ini">${esc((f.nombre || "?").charAt(0))}</span>`) +
      (f.perfil ? `<a class="nom" href="/jugador/?u=${encodeURIComponent(f.perfil)}">${nom}</a>` : `<span class="nom">${nom}</span>`) + `<em>${Number(f.puntos) || 0}</em></li>`;
  };
  async function recargarTabla() {
    pintaSigue();
    const s = document.getElementById("jgTabla"); if (!s) return;
    try {
      const d = await Cascarita.ranking(yo.tabla), filas = (d.tabla || []).slice(0, 5), mio = d.miRank;
      s.querySelector(".tabla").innerHTML = filas.map((f, i) => fila(f, i + 1, false)).join("") + (mio && mio.pos > filas.length ? fila(mio, mio.pos, true) : "");
      s.querySelector(".vacio").hidden = filas.length > 0;
      s.hidden = false;
    } catch (e) { /* sin red: la tabla no sale y el juego sigue */ }
  }
  Cascarita.alCambiarSesion(u => {
    const e = document.querySelector("#jgTabla .entra");
    if (e) { e.hidden = !!u; e.href = Cascarita.urlEntrar(); }
    recargarTabla();
  });
  // El siguiente juego sin jugar hoy (para el botón del final)
  const siguiente = () => { const hoy = Cascarita.jugadosHoy(), k = sigue.find(x => !hoy.includes(x)) || sigue[0]; return k ? { href: "/" + k + "/", nombre: NOMBRES[k] } : null; };

  // En pantallas cortas sube la página lo justo para que todo el lienzo quede entre los dos menús
  const encuadra = () => {
    const m = document.getElementById("marco").getBoundingClientRect(), bajo = document.querySelector(".abajo").getBoundingClientRect(), alto = document.querySelector(".barra").getBoundingClientRect().bottom;
    const sobra = m.bottom + 12 - (bajo.height ? bajo.top : innerHeight);
    if (sobra > 0) scrollBy({ top: Math.max(0, Math.min(sobra, m.top - alto - 6)), behavior: "instant" });
  };

  // Modo juego: sin pantalla de inicio o final encima del lienzo, la página se pone en body.jugando y, en celular y tableta,
  // el CSS (juego.css) esconde título, tabla y menú de abajo para que el juego use la pantalla. Al entrar, sube al inicio.
  const marco = document.getElementById("marco");
  if (marco) {
    const mira = () => {
      const j = !marco.querySelector(".pantalla");
      if (j === document.body.classList.contains("jugando")) return;
      const cv = marco.querySelector("canvas");
      if (j && cv && cv.width && cv.height) marco.style.setProperty("--forma-j", (cv.width / cv.height).toFixed(4));   // la forma real del lienzo
      document.body.classList.toggle("jugando", j);
      if (j && matchMedia(MODO_JUEGO).matches) scrollTo({ top: 0, behavior: "instant" });
    };
    new MutationObserver(mira).observe(marco, { childList: true }); mira();
  }

  return { recargarTabla, siguiente, encuadra };
})();
