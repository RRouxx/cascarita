-- Cascarita 2.0 — cuentas propias (2026-12-20). Ver src/cuentas.js.
--
-- 🔑 EL PUENTE: todo Cascarita (resultados, quiniela, manager, toques, comentarios, push) identifica
-- al jugador por `usuarios.id`. Una cuenta de correo + contraseña es UNA FILA MÁS de `usuarios`,
-- con id "c:<aleatorio>". Las de Google conservan su "g:<sub>". Así ninguna tabla existente cambia.
--
-- `nombre` y `avatar` siguen siendo lo que se PINTA en rankings y comentarios (no se tocan las
-- consultas): al elegir usuario y avatar, nombre = usuario y avatar = /assets/avatares/<id>.webp.
-- Solo es ADITIVA (ADD COLUMN + tablas nuevas): el código viejo que corre sigue funcionando con ella.

ALTER TABLE usuarios ADD COLUMN usuario TEXT;          -- como lo escribió (Roge_10)
ALTER TABLE usuarios ADD COLUMN usuario_llave TEXT;    -- en minúsculas: la unicidad no distingue mayúsculas
ALTER TABLE usuarios ADD COLUMN avatar_id TEXT;        -- id del catálogo (src/avatares.js)
ALTER TABLE usuarios ADD COLUMN club TEXT;             -- id ESPN del club favorito de Liga MX
ALTER TABLE usuarios ADD COLUMN pass_hash TEXT;        -- PBKDF2-SHA256; NULL = entra solo con Google
ALTER TABLE usuarios ADD COLUMN pass_sal TEXT;
ALTER TABLE usuarios ADD COLUMN pass_iter INTEGER;
ALTER TABLE usuarios ADD COLUMN verificado INTEGER DEFAULT 0;  -- correo confirmado (Google = sí)
ALTER TABLE usuarios ADD COLUMN google_sub TEXT;       -- liga Google a la fila (también a una "c:")
ALTER TABLE usuarios ADD COLUMN usuario_cambio TEXT;   -- último cambio de usuario (1 cada 30 días)

-- Las de Google ya existentes: su sub es su id, y Google ya confirmó su correo.
UPDATE usuarios SET google_sub = substr(id, 3), verificado = 1 WHERE id LIKE 'g:%';

CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_llave ON usuarios(usuario_llave) WHERE usuario_llave IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_correo ON usuarios(email) WHERE email IS NOT NULL AND email <> '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_gsub ON usuarios(google_sub) WHERE google_sub IS NOT NULL;

-- Una fila por dispositivo con sesión abierta. La cookie lleva `sid`; borrar la fila la cierra.
CREATE TABLE IF NOT EXISTS sesiones (
  id          TEXT PRIMARY KEY,            -- aleatorio, 128 bits
  usuario_id  TEXT NOT NULL,
  creado      INTEGER NOT NULL,            -- epoch ms
  ultimo      INTEGER NOT NULL,
  expira      INTEGER NOT NULL,
  dispositivo TEXT,                        -- «iPhone», «Chrome en Windows»
  lugar       TEXT                         -- ciudad de Cloudflare (cf.city), si viene
);
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);

-- Enlaces de un solo uso que viajan por correo. Se guarda el SHA-256 del token, nunca el token.
CREATE TABLE IF NOT EXISTS tokens_cuenta (
  hash       TEXT PRIMARY KEY,
  usuario_id TEXT NOT NULL,
  tipo       TEXT NOT NULL,                -- 'verificar' | 'reset'
  expira     INTEGER NOT NULL,
  usado      INTEGER NOT NULL DEFAULT 0
);

-- Límite de intentos (registro, entrar, olvidé). `clave` = acción + IP o cuenta.
CREATE TABLE IF NOT EXISTS intentos_cuenta (
  clave TEXT NOT NULL,
  ms    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intentos_clave ON intentos_cuenta(clave, ms);
