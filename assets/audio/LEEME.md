# Audio de Cascarita

Todos los sonidos y la música de esta carpeta son **originales de Cascarita**: los creó RRoux en 2026
con herramientas de OpenAI, por síntesis procedural (generados por programa, no grabados).
**No incluyen grabaciones de terceros.** Según los términos de OpenAI vigentes desde enero de 2026, el
contenido generado pertenece a quien lo genera y puede usarse con fines comerciales, sin regalías. No hay
garantía de exclusividad: otra persona podría obtener sonidos parecidos.

Las fuentes completas (WAV 48 kHz, MP3 y Ogg Opus, con sus manifiestos) viven en la biblioteca del
proyecto, fuera de este repositorio: `CASCARITA_COMPLETE_MASTER_v09/14_Historicos_adicionales/`
(paquete `Cascarita_Audio_Engine_Pack_v01/audio/`). Aquí solo van los MP3, que suenan en todos los
navegadores (los Ogg Opus fallan en algunos iPhone). Copiados sin modificar.

| Carpeta del sitio | Colección original | Archivos | Para qué |
|---|---|---|---|
| `ui/` | UI / Navigation | 12 | toques, confirmar, error, desbloquear |
| `premio/` | Victory / Defeat / Rewards | 12 | ganar, perder, récord, combos, logros |
| `futbol/` | Football Sound Collection | 16 | patada, gol, atajada, poste, silbatazos |
| `marca/` | Sonic Logo | 4 | firma sonora de Cascarita |
| `deportes/` | Sports Universe (3 de 10 juegos) | 18 | básquet, béisbol y boliche |
| `musica/` | OST Vol. 01 | 10 | música de fondo (solo si la prendes) |
| `ambiente/` | Ambientes (6 de 14) | 6 | estadio, cascarita de barrio, cancha de básquet, parque de béisbol, boliche, tenis |

No están en el sitio (siguen en la biblioteca): los otros 8 ambientes y los otros 7 juegos de Sports Universe.

Cómo suenan en el sitio: `Cascarita.sonar("futbol.goal")`, `Cascarita.musica("focus_mode")`,
`Cascarita.ambiente("football_stadium")` (assets/hub.js). Munchies no carga hub.js: trae su propio
reproductor mínimo que lee el mismo ajuste (`cascarita:sonido`).
