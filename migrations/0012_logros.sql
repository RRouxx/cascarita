-- Cascarita 2.0, fase 3 (2026-12-20): logros desbloqueados.
-- Las reglas viven en src/logros.js; aquí solo queda CUÁNDO desbloqueó cada quien cada logro.
-- Si una regla cambia, lo ya desbloqueado se conserva. Solo agrega: el código viejo no la usa.
CREATE TABLE IF NOT EXISTS logros (
  usuario_id   TEXT NOT NULL,
  logro        TEXT NOT NULL,               -- id de src/logros.js
  desbloqueado TEXT DEFAULT CURRENT_TIMESTAMP,
  visto        INTEGER DEFAULT 0,           -- 0 = aún no lo ve en su vitrina (sale como «nuevo»)
  PRIMARY KEY (usuario_id, logro),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_logros_logro ON logros(logro);
