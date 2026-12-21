/* Cascarita — marco del sitio (rediseño, Fase 5): menú de arriba, racha y menú de abajo del teléfono. Va después de hub.js en todas
   las páginas. En los juegos de lienzo sin rediseñar lleva data-sinabajo: ahí el menú de abajo taparía el juego. */
(function () {
  const yo = document.currentScript.dataset, aqui = location.pathname.split("/").filter(Boolean)[0] || "";
  const CUENTA = ["cuenta", "jugador"], SITIO = ["acerca", "aprende", "contacto", "cookies", "privacidad", "terminos", "admin"];
  const parte = CUENTA.includes(aqui) ? "perfil" : SITIO.includes(aqui) ? "" : "juegos";
  const mete = (padre, html) => { padre.insertAdjacentHTML("beforeend", html); };
  const barra = document.querySelector(".barra");
  if (barra) {
    mete(barra, '<nav class="menu" aria-label="Principal"><a href="/#hoy">Reto de hoy</a><a href="/#juegos">Juegos</a><a href="/quiniela/">Quiniela</a><a href="/cuenta/#logros">Logros</a></nav>');
    // El fueguito se vuelve a pintar al llegar la cuenta: ahí se suman los días jugados en otros aparatos
    const fuego = () => {
      const r = Cascarita.racha(), viejo = barra.querySelector(".fuego");
      if (viejo) viejo.remove();
      if (r.dias >= 1) barra.querySelector(".menu").insertAdjacentHTML("afterend", `<a class="fuego" href="/#dia" aria-label="Racha de ${r.dias} día${r.dias === 1 ? "" : "s"}"><svg viewBox="0 0 22 26" aria-hidden="true"><path d="M11 1c1 5 8 7 8 15a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 4 2-3 0-7 2-11z" fill="#ff7a1f"/><path d="M11 13c1 3 4 3 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z" fill="#ffd23a"/></svg><span>${r.dias}</span></a>`);
    };
    fuego(); Cascarita.alCambiarSesion(fuego);
  }
  if ("sinabajo" in yo) document.body.classList.add("sin-abajo");
  else mete(document.body, `<nav class="abajo" aria-label="Accesos">
    <a href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"/></svg>Inicio</a>
    <a href="/#hoy"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>Reto</a>
    <a${parte === "juegos" ? ' class="on"' : ""} href="/#juegos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8h10a5 5 0 0 1 5 5v2a3 3 0 0 1-6 1H8a3 3 0 0 1-6-1v-2a5 5 0 0 1 5-5zM8 11v3M6.5 12.5h3"/></svg>Juegos</a>
    <a${parte === "perfil" ? ' class="on"' : ""} href="/cuenta/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.5"/><path d="M4 21c0-5 4-7 8-7s8 2 8 7"/></svg>Perfil</a></nav>`);
})();
