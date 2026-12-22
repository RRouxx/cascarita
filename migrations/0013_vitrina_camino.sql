-- Cascarita 2.0 (2026-12-21): el Camino de La Vitrina, niveles infinitos.
-- Sólo el avance de quien tiene cuenta (el juego vive en el navegador): nivel abierto más alto y
-- las mejores estrellas por nivel como texto de dígitos 0–3 (carácter k = nivel k+1).
-- Solo agrega: el código viejo no la usa.
CREATE TABLE IF NOT EXISTS vitrina_camino (
  usuario_id  TEXT PRIMARY KEY,
  nivel       INTEGER NOT NULL DEFAULT 1,
  estrellas   TEXT NOT NULL DEFAULT '',
  actualizado TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
