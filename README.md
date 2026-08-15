# ⚽ Cascarita — hub de juegos de fútbol mexicano

Juegos diarios y gratis de la Liga MX. Un reto nuevo cada día. Sitio estático (costo
cero) pensado para **Cloudflare Pages**; corre también con doble clic en `file://` para
desarrollo.

> **Cascarita** es un nombre de trabajo (la reta callejera). Para cambiar la marca:
> edita el texto del logo en cada `.html` y la constante `SITIO` en `wordle/index.html`.

## Estructura

```
cascarita/
  index.html            → portada del hub (/)
  wordle/index.html      → juego "¿Quién es?" (/wordle)
  trivia/index.html      → Trivia diaria (/trivia)
  mayoromenor/index.html → Mayor o menor (/mayoromenor)
  costomas/index.html    → ¿Quién costó más? mayor o menor de fichajes (/costomas)
  orbita/index.html      → Órbita: adivina al jugador por cercanía, estilo Contexto (/orbita)
  comparador/index.html  → Comparador de jugadores (/comparador)
  banderas/index.html    → Banderas del día (/banderas)
  cancha/index.html      → Cancha: alineaciones de la jornada (/cancha)
  toques/index.html      → Toques: clicker futbolero (/toques)
  draft/index.html       → El Draft: arma tu 11 con cartas (/draft)
  escudos/index.html     → Escudos: adivina el club (/escudos)
  contragolpe/index.html → Contragolpe: runner de fútbol (/contragolpe)
  trayectoria/index.html → La Trayectoria: adivina por la ruta de clubes (/trayectoria)
  tiroalangulo/index.html → Tiro al Ángulo: galería de tiro (/tiroalangulo)
  memorama/index.html    → Memorama de escudos (/memorama)
  vitrina/index.html     → La Vitrina: tríos en estantes, estilo goods sorting (/vitrina)
  penales/index.html     → Penales del día: tanda de 5 por timing (/penales)
  atajadas/index.html    → Atajadas: tú eres el portero (/atajadas)
  manager/index.html     → Mini-manager semanal: fantasy por jornada (/manager)
  admin/index.html       → Panel de creador: moderar rankings (ocultar/borrar usuarios) (/admin)
  privacidad/index.html  → Aviso de privacidad integral (LFPDPPP-MX) (/privacidad)
  terminos/index.html    → Términos y condiciones (/terminos)
  cookies/index.html     → Política de cookies + control de preferencias (/cookies)
  assets/
    hub.css              → diseño compartido (tema claro/oscuro)
    hub.js               → utilidades: reto del día, rachas, normalización, países
    flags/*.png          → banderas (PNG, dominio público) para el juego Banderas
  data/
    jugadores.json       → dataset canónico de Liga MX
    jugadores.js         → mismo dataset como window.CASCARITA_DATA (para file://)
    paises.js            → países + ISO para Banderas (window.CASCARITA_PAISES)
    traspasos.js         → fichajes más caros de la historia para ¿Quién costó más? (window.CASCARITA_TRASPASOS)
    manager-pool.js      → pool con precio para el Mini-manager (window.CASCARITA_MANAGER)
  scripts/
    build-jugadores.ps1  → pipeline que baja las plantillas + stats de ESPN
    build-banderas.ps1   → descarga las banderas PNG y arma data/paises.js
    build-escudos.ps1    → baja equipos de 11 ligas de ESPN + escudos PNG y arma data/clubes.js
    build-jugadores-global.ps1 → plantillas + stats de las 5 grandes ligas (data/jugadores_global.js)
    build-manager.mjs    → genera el pool del Mini-manager (data/manager-pool.js + src/manager-pool.js) con precio derivado
```

## Cómo probar (local)

Doble clic en `index.html` (o `wordle/index.html`). No necesita servidor: los datos se
cargan como `.js`. El estado y la racha se guardan en `localStorage`.

## Refrescar datos (altas/bajas, edades)

```powershell
.\scripts\build-jugadores.ps1
```

Baja las 18 plantillas de Liga MX desde la API pública de ESPN y regenera
`data/jugadores.json` + `data/jugadores.js`. Además baja **goles y partidos** por jugador
(temporada `$STATS_SEASON`/`$STATS_TYPE`, hoy 2025/1 = Clausura 2025), así que tarda ~1-2 min
(una llamada por jugador). Reejecutar cada cierto tiempo (p. ej. al inicio de cada torneo);
actualizar `$STATS_SEASON`/`$STATS_TYPE` cuando ESPN publique una campaña más reciente.

Después de refrescar jugadores, regenera el pool del Mini-manager (precios):

```powershell
node scripts/build-manager.mjs
```

## Desplegar (Cloudflare Pages, gratis)

```powershell
npx wrangler pages deploy . --project-name cascarita
```

## Juegos actuales

- **"¿Quién es?"** (`/wordle`): adivina al jugador misterioso de la Liga MX (mismo para
  todos cada día, **sin límite de intentos** — estilo Contexto). Cada intento colorea las
  pistas: 🟩 coincide · 🟨 cerca (edad ±2, dorsal ±3) · ⬛ no. El marcador **premia la
  eficiencia**: entre menos intentos, más puntos para el ranking (`puntaje = max(10, 110 −
  intentos·10)`; el juego "wordle" ya alimenta `/api/ranking/`). Stats por intentos
  (Mejor/Promedio), y al terminar compartes el resultado en emojis ("lo saqué en N intentos").
- **Trivia diaria** (`/trivia`): 5 preguntas autogeneradas de la Liga MX (equipo, país,
  posición, "cuál juega en", "quién NO juega en"), mismas para todos cada día. Racha y
  tarjeta para compartir.
- **Mayor o menor** (`/mayoromenor`): "¿quién metió más goles?" — secuencia diaria de
  goleadores (Clausura 2025); adivina si el siguiente marcó más o menos y encadena aciertos.
  Un intento por día, récord y tarjeta para compartir.
- **¿Quién costó más?** (`/costomas`): misma mecánica de mayor o menor pero con **fichajes**:
  arranca con un traspaso y su cifra, y adivinas si el siguiente costó **más o menos**, en
  cadena. Secuencia diaria seeded (misma para todos), conteo animado al revelar la cifra,
  récord/días y tarjeta para compartir; al fallar, modo libre. Los ~45 traspasos más caros de
  la historia (Neymar €222M abajo) viven en `data/traspasos.js`, curados a mano de Wikipedia
  (hechos públicos, cifra en €M). No es de Liga MX ni tiene filtro Global: es mercado mundial.
- **Órbita** (`/orbita`): el "Contexto de futbolistas" — adivinas al jugador del día y cada
  intento te dice **qué tan cerca** estás de él. La cercanía se calcula con una **métrica de
  proximidad por atributos** (misma posición pesa 18/línea, mismo equipo 20, misma nación 10,
  y edad/goles/partidos continuos; en Global, mismo país-liga acerca) sobre todo el pozo de
  jugadores; el rango de tu intento (1 = es él) se muestra con **barra y color** (rojo=frío →
  verde=caliente 🔥) ordenada por cercanía, estilo Contexto. **Sin límite de intentos**,
  calificado por eficiencia (`puntaje = max(10, 110−intentos·10)`, juego `contexto` en el
  ranking). Filtro Liga MX | Global (`orbita:`/`orbitag:`, `contexto`/`contextog`). Caveat
  honesto: la proximidad es por atributos del dataset de Cascarita, no la similitud fina de
  estilo del Scouting Lab. Pesos calibrados con eye-test (goleador→goleadores, portero→
  porteros+compañeros, creador→creadores).
- **Comparador** (`/comparador`): dos jugadores cara a cara (goles, partidos, goles/partido,
  edad, país) con veredicto. NO es juego diario: es herramienta de referencia, con **URL
  compartible** `?a=<id>&b=<id>` (base para SEO de "X vs Y").
- **Banderas del día** (`/banderas`): el único NO deportivo — 10 banderas, opción múltiple,
  mismas para todos cada día. Público amplio (no requiere saber de fútbol). Usa imágenes PNG,
  no emoji (los emoji de bandera no se ven en Windows).
- **La Trayectoria** (`/trayectoria`): la carrera de un jugador club por club (escudos en
  fila con años, animación escalonada) y adivinas quién es — opción múltiple con señuelos
  de la misma posición y pista de posición/país. 5 diarias, filtro Liga MX | Global.
  Dataset `data/trayectorias.js` vía `scripts/build-trayectorias.ps1`: baja bio/teamHistory
  de ESPN para jugadores relevantes (>=12 PJ mx, >=15 PJ global), filtra selecciones y
  juveniles (nombre = país o U\d\d), exige >=3 clubes, y **descarga los escudos faltantes**
  de clubes por los que pasaron (Salzburg, Ajax de otras épocas, etc.) a assets/escudos/.
- **Escudos del día** (`/escudos`): adivina el club por su escudo — **229 clubes de 11
  ligas** (Liga MX, Premier, LaLiga, Serie A, Bundesliga, Ligue 1, Portugal, Eredivisie,
  Argentina, Brasil, MLS). 10 diarios, opción múltiple con **distractores de la misma
  liga** (la pista de liga/país no regala nada). El escudo se muestra **borroso**
  (blur CSS) porque muchos traen el nombre impreso; se revela nítido al responder.
  Escudos PNG 180px locales bajados de ESPN con `scripts/build-escudos.ps1`; clon
  estructural de Banderas (racha, compartir, modo libre).
- **Toques** (`/toques`): clicker/idle futbolero — haz dominadas tocando el balón, compra
  mejoras (×2 por toque) y "carrera" que genera toques por segundo (del balón parchado al
  Mundial). Rangos, logros, balón dorado sorpresa y **ganancia offline** (al volver recoges
  el 50% de lo producido, tope 8 h). Todo en `localStorage`; no es reto diario, es de retención.
  **Toques 2.0:** (1) **Prestigio** — "Cuelga los botines" reinicia la carrera a cambio de
  ⭐ estrellas permanentes (`⭐ = ⌊√(toques de por vida / 1M)⌋`); cada estrella da **+10% a
  TODA la producción** (`multPrestigio = 1 + 0.10·⭐`); conserva logros/estilos/estrellas.
  (2) **Estilos de balón** (skins cosméticos) que se desbloquean por hitos (⚽🟠🔴🔥🌟⭐🌍🐐).
  (3) **Animaciones** (juice): pop del balón, onda al tocar, bob idle y ráfagas de partículas
  al subir de rango / atrapar dorado / hacer prestigio (todas respetan `prefers-reduced-motion`).
  Migración suave: los guardados viejos adoptan su total como "de por vida" sin perder nada.
  **Ranking (con login) + anti-trampas:** el cliente sincroniza su total de por vida a
  `/api/toques`; como el idle es 100% cliente, el servidor **valida** con `aceptarToques()`
  (tabla `toques_ranking`, `migrations/0006_toques.sql`): topa la 1ª sync a 1e9, limita el
  salto entre syncs por el tiempo real (≈×8/min + piso), es monótono, y el ranking
  (`/api/toques/ranking`) se lee del valor validado (filtra `oculto`, y el creador quita
  tramposos desde /admin). **Modo pruebas** (toca el título 👟 5 veces o `#dev`): panel para
  testear rápido (+toques, estrellas, rango, dorado, estilos) que **tiñe** la partida
  (`st.dev`) para que NO cuente en el ranking; "Reiniciar desde cero" limpia el taint.
- **El Draft** (`/draft`): arma tu 11 (4-3-3) en **dos modos con reto diario propio**:
  **Liga MX** y **Global 🌍** (las 5 grandes ligas europeas, ~2,000 jugadores de la campaña
  2025-26 vía `scripts/build-jugadores-global.ps1`, con colores de club reales de la API y
  ratings recalibrados a 38 jornadas — Haaland/Mbappé rondan 93-94). En global la química
  suma también por misma liga (+1). Estados, récords y semillas separados por modo
  (`draft:` vs `draftg:`). Al entrar, una **ruleta gira
  sola** y suelta 4 cartas de posiciones mezcladas (cola diaria única: misma secuencia
  para todos). Eliges una, tocas su posición iluminada en la cancha, y la siguiente tirada
  gira automáticamente. La tirada completa se consume elijas la que elijas, y solo hay
  **1 reroll**. La tirada siempre trae cartas que caben en algún hueco (sin bloqueos).
  Ratings 64-94 **derivados de la campaña real** (partidos, goles, titularidad, edad;
  porteros con bono de regularidad). **Avatares SVG deterministas** por jugador (piel/
  peinado por id, camiseta con colores del club) — ESPN no tiene headshots para ~96% de
  la Liga MX, y las fotos reales traen líos de derechos. **Química** estilo FIFA: 16
  conexiones entre posiciones vecinas (mismo club +3, misma nacionalidad +1) dibujadas
  sobre la cancha. Al completar el 11: **partido animado** contra el rival del día — tus
  fichas con avatar (el rival de gris) se mueven, se pasan la bola, empujan según quién
  ataca y el anotador festeja; narración y marcador. Goles con RNG determinista;
  coreografía Math.random (solo visual). Modo libre, récords y compartir.
- **Penales del día** (`/penales`): tanda de 5 por **timing** — la barra de puntería va y
  viene (y se acelera penal a penal); tocas para fijar el tiro. El **portero del día es el
  mismo para todos** (semilla diaria decide a dónde vuela en cada penal): a sus manos =
  atajado (alcance 0.28), muy abierto (>0.96) = poste/fuera. Marca de emojis 🟩⬛ por
  penal, una tanda oficial diaria + libres, récord/perfectos/racha.
- **Atajadas** (`/atajadas`): el espejo — ahora eres el portero. El tirador hace su
  carrera y **suelta una seña** 🟡 (flecha hacia donde va a tirar) cada vez más tarde
  (0.62 s → 0.38 s de reacción); tú **deslizas a una de 4 esquinas** (o te quedas al
  centro sin deslizar; teclado Q/A/E/D/S). Solo cuenta tu primera decisión. Los mismos
  5 tiros para todos (semilla diaria); comparte "Atajé 4/5 🧤".
- **Tiro al Ángulo** (`/tiroalangulo`): galería de tiro en canvas — 45 s de puntería sobre
  la portería: dianas por anillos (5/10/25 al centro), balones voladores (15), combo ×2
  con 5 seguidos... y el **árbitro** que NO debes tocar (−25). 6 balas por cargador,
  recarga automática (1.1 s), mira que sigue el mouse. Primera ronda del día = **oficial**
  (mismos blancos para todos, semilla diaria); las demás libres. Para Don Rogelio. 🎯
- **Memorama de escudos** (`/memorama`): 8 pares escondidos entre 16 cartas con flip 3D —
  el **mismo tablero para todos cada día** (clubes de `data/clubes.js`), cronómetro que
  arranca al primer volteo, intentos contados, nombre del club al hacer par (educativo),
  estado que sobrevive recargas, y ronda libre infinita. Para la Jefa Mirna. 🃏
- **La Vitrina** (`/vitrina`): estilo *goods sorting* — 7 estantes de madera con artículos
  de la tienda del club (emoji); toca uno y luego el estante destino: **3 iguales al
  frente = puf** (con cascadas y combo), y lo de atrás (oscurecido) pasa al frente. 10
  tríos por vitrina, 5 columnas libres garantizadas al arrancar (sin eso el tablero nace
  sin huecos = atascado de fábrica), detector de atasco con "reacomodar" (los movimientos
  siguen contando), tablero diario seeded + ronda libre. Para la Jefa Mirna. 🗄️
- **Contragolpe** (`/contragolpe`): runner de fútbol en canvas (360×560, sin sprites
  externos — todo dibujado). 3 carriles: desliza/flechas para cambiar, toca/espacio para
  saltar. Obstáculos: **defensas** y **conos** (se esquivan) y **barridas** (se saltan);
  balones dorados = +10 pts. La velocidad sube con el tiempo (320→640 px/s). La **primera
  corrida del día es la oficial** (cancha idéntica para todos vía semilla diaria, cuenta
  para el ranking); las demás son libres. Récord local, pausa automática al cambiar de
  pestaña, compartir.
- **Cancha** (`/cancha`): las alineaciones de la jornada en el campo, con la formación real,
  vía **fetch en vivo a ESPN** (scoreboard + summary; CORS `*`). Toca dos jugadores para
  compararlos con sus stats de temporada. Si no hay jornada en curso, cae a una jornada de
  2025 para demostrar. Las posiciones en la cancha son aproximadas (formación + posición).
  Trae **selector de fecha (calendario nativo)** además de las flechas ◀▶ para saltar a
  cualquier día. **Maneja y escucha** (`/maneja`) suma un **modo 🎧 Lo-Fi** (estaciones por
  tag `lofi` de radio-browser) junto a las radios por ciudad.
- **Mini-manager semanal** (`/manager`): el juego "grande" que une **draft + quiniela +
  login**. Armas un **quinteto** (1 portero + 4 de cancha) bajo un **presupuesto de 45**,
  con **máximo 2 jugadores por club** y un **capitán** (puntos ×2), y compites: cada jugador
  suma **puntos fantasy según lo que haga en la jornada REAL** de la Liga MX. El precio de
  cada jugador es un proxy de calidad de la última temporada (`data/manager-pool.js` +
  `src/manager-pool.js`, ambos generados por `scripts/build-manager.mjs`). La **jornada** =
  el primer cúmulo de partidos a la vista (se identifica por la fecha del primer partido); el
  equipo se puede cambiar hasta el **primer silbatazo** y luego se cierra. Los puntos se
  calculan **en vivo** en el Worker leyendo los *box scores* de ESPN (goles, asistencias,
  portería a cero desde el marcador, atajadas, tarjetas). Puntuación: jugar +2/+1, gol
  +4/+5/+6 (DEL/MED/DEF-POR), asistencia +3, portería a cero +4 (POR/DEF)/+1 (MED), atajadas
  +1 c/3, −1 por cada 2 goles en contra, autogol −2, amarilla −1, roja −3. **Tabla global**
  de la jornada + **tabla por grupo** (reutiliza los grupos de la Quiniela). Requiere login
  para guardar y competir; sin login se puede explorar el picker. Endpoints
  `/api/manager/{jornada,guardar,tabla,grupo/<codigo>}`; tabla `manager_equipos`
  (`migrations/0004_manager.sql`).

### Panel de creador — moderar rankings (`/admin`)

Herramienta de moderación solo para el creador. Lista a todos los usuarios (con su
actividad: juegos, manager, quiniela, comentarios) y permite **ocultar** a un usuario
(reversible: deja de aparecer en TODOS los rankings vía la columna `usuarios.oculto`,
`migrations/0005_admin.sql`) o **borrar** su cuenta y todo su rastro (permanente; borra
resultados, predicciones, equipos del manager, comentarios y los grupos que creó).

Acceso: la página `/admin` es pública, pero la API responde **403** salvo que inicies sesión
con un correo de la lista `ADMIN_EMAILS` (en `wrangler.jsonc`, hoy `yuko1gamer@gmail.com`). La
verificación usa el correo **guardado** del usuario (login de Google verificado), nunca algo
que mande el cliente, así que conocer el correo no da acceso. Endpoints
`/api/admin/{usuarios,ocultar,borrar}`. Los rankings (`/api/ranking/*`, manager global y por
grupo, quiniela por grupo) filtran `oculto = 0`.

**Filtro Liga MX | Global 🌍**: El Draft, ¿Quién es?, Trivia, Mayor o menor y el Comparador
traen selector de modo. Global = las 5 grandes ligas europeas (`data/jugadores_global.js`).
Cada modo tiene su reto diario, estado y récords propios (claves `quienesg:`, `triviag:`,
`mayoromenorg:`, `draftg:`); el modo elegido se recuerda por juego. Particularidades:
en ¿Quién es? Global la pista de equipo se pone amarilla si es la misma liga y el pozo
de respuestas pide >=10 PJ; la Trivia Global suma la pregunta "¿en qué liga juega?" y
solo usa equipos con pozo suficiente; el Comparador agrega fila de Liga y `&m=g` a la
URL compartible. `assets/hub.js` trae ~100 países ES↔EN (PAISES_INFO) para las opciones.

Los juegos diarios usan `assets/hub.js` (reto del día determinista, rachas, compartir); el
Comparador usa el dataset local; la Cancha llama a ESPN en vivo. Todo puro cliente, sin backend.

### Ranking unificado (🏆)

El 🏆 de la barra abre **un solo modal con todos los juegos que tienen tabla**: ¿Quién es?,
Trivia, Mayor o menor, ¿Quién costó más?, Banderas, Escudos, Trayectoria, Memorama, Penales,
Atajadas, Tiro al Ángulo, Contragolpe, Vitrina, Draft y **Toques** (👟, pestaña especial). Los
juegos diarios suman su `puntaje` por día (`/api/ranking/<juego>`, con `JUEGOS` en `src/index.js`);
el `puntaje` se topa a **0-1000** por día como anti-trampa básica, así que draft y vitrina se
rescalan a ≤1000 en el cliente. Toques usa su propio endpoint validado (`/api/toques/ranking`).
Todos los rankings filtran usuarios `oculto` (el creador modera desde `/admin`). Cada endpoint
devuelve además `miRank` (tu posición y puntos aunque estés **fuera del top 20**); el modal la
pinta al final con un separador cuando `miRank.pos > tabla.length`.

### Legal, cookies y borrado de cuenta

Tres páginas estáticas enlazadas en el pie de TODAS las páginas (`agregarCopyright` en `hub.js`):
**`/privacidad`** (aviso integral LFPDPPP-MX: responsable Rogelio Uribe, CDMX, contacto
`help@cascaritas.com.mx`, derechos ARCO), **`/terminos`** (gratis, **no es casa de apuestas**, sin
dinero real ni premios, no afiliación con Liga MX/clubes/ESPN, ley mexicana + CDMX) y **`/cookies`**
(tablas de lo que se guarda + botones para cambiar la decisión).

**Tres capas de privacidad (`hub.js`)**, de menos a más invasivo:
1. **Esencial** (cookie `sesion`, progreso en `cascarita:*`): siempre, sin preguntar.
2. **Medición propia** (`cid` → `/api/hit`): **activa por defecto**, declarada en el aviso, con
   opt-out de un clic en `/cookies` (`medicionActiva()`; apagarla **borra** el cid). Es de primera
   parte y agregada: sin ella el proyecto queda ciego de audiencia, que es justo su cuello de botella.
3. **Publicidad**: solo con consentimiento expreso (`consentimiento() === "todo"`, banner `.consent`).

**`const ADS_ACTIVOS = false`** (en `hub.js`) apaga la capa 3 completa —script *y* banner— porque la
cuenta de AdSense sigue **rechazada** ("contenido de bajo valor", 2026-08): no puede servir anuncios,
así que no se interrumpe a nadie para pedir permiso. **Cuando AdSense apruebe: poner `true`** y el
banner + el script se encienden solos.

**AdSense ya NO va en el `<head>`.** Las páginas solo llevan la meta `google-adsense-account` (sirve
para re-verificar la propiedad sin cookies); el script lo inyecta `_cargarAds()`. Al crear una página
nueva, copiar la meta, **nunca** el `<script>` de `adsbygoogle.js`.

**Borrar mi cuenta** (derecho de cancelación en autoservicio): botón 🗑️ en el perfil →
`POST /api/cuenta/borrar` → `borrarUsuarioTodo(db, id)`, que es la **fuente única** del borrado en
cascada (también la usa `/api/admin/borrar`). Cubre `resultados`, `predicciones`, `manager_equipos`,
`comentarios`, `toques_ranking`, `push_subs`, `grupo_miembros`, los `grupos` que creó y `usuarios`.
**Al agregar una tabla con datos de usuario, agregarla ahí.**

## Pendientes de calidad (datos)

- **Curar a jugadores conocidos**: el pozo de respuestas usa a todo squad con dorsal;
  para más justicia, limitar el misterioso diario a jugadores reconocidos (falta una
  señal de "fama" — p. ej. minutos jugados o una lista curada).
- **Cruz Azul y Tigres van con plantilla 2025**: ESPN aún no publica su roster 2026 en el
  endpoint normal (devuelve vacío), así que el pipeline los rellena con el core API
  (temporada 2025). Puede faltar algún fichaje nuevo. Refrescar cuando ESPN los popule.

> Los 18 equipos de ESPN son correctos: Mazatlán FC desapareció y Atlante ocupó su lugar.
> No falta ningún equipo.

## Roadmap del hub

Listos: **¿Quién es?** · **Trivia diaria** · **Mayor o menor** · **Comparador** · **Banderas** · **Cancha**.
Siguen: Quiniela (pick'em) + bracket · "Maneja y escucha" (radio + recorrido por ciudad).
