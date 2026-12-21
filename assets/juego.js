/* Cascarita — lo común de la página de un juego (rediseño, Fase 5). Va después de hub.js:
     <script src="../assets/juego.js" data-tabla="penales" data-sigue="atajadas,tiroalangulo,beisbol,wordle"></script>
   Pone el menú de arriba, la barra de abajo del teléfono, la racha, la tabla del juego y «Sigue con estos».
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
  const aqui = location.pathname.split("/").filter(Boolean)[0] || "";
  const mete = (padre, html) => { padre.insertAdjacentHTML("beforeend", html); };

  // ---- Barra de arriba y de abajo ----
  const barra = document.querySelector(".barra");
  if (barra) {
    mete(barra, '<nav class="menu" aria-label="Principal"><a href="/#hoy">Reto de hoy</a><a href="/#juegos">Juegos</a><a href="/quiniela/">Quiniela</a><a href="/cuenta/#logros">Logros</a></nav>');
    const r = Cascarita.racha();
    if (r.dias >= 1) mete(barra, `<a class="fuego" href="/#dia" aria-label="Racha de ${r.dias} día${r.dias === 1 ? "" : "s"}"><svg viewBox="0 0 22 26" aria-hidden="true"><path d="M11 1c1 5 8 7 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 2-3 0-7 2-11z" fill="#ff7a1f"/><path d="M11 13c1 3 4 3 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z" fill="#ffd23a"/></svg><span>${r.dias}</span></a>`);
  }
  mete(document.body, `<nav class="abajo" aria-label="Accesos">
    <a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></svg>Inicio</a>
    <a href="/#hoy"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>Reto</a>
    <a class="on" href="/#juegos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8h10a5 5 0 0 1 5 5v2a3 3 0 0 1-6 1H8a3 3 0 0 1-6-1v-2a5 5 0 0 1 5-5zM8 11v3M6.5 12.5h3"/></svg>Juegos</a>
    <a href="/cuenta/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/></svg>Perfil</a></nav>`);

  // ---- Columna de al lado: tabla y siguientes juegos ----
  const lado = document.querySelector(".lado");
  const sigue = (yo.sigue || "").split(",").filter(k => NOMBRES[k] && k !== aqui);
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

  return { recargarTabla, siguiente, encuadra };
})();
