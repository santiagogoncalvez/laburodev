CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  company TEXT NOT NULL,
  location TEXT NOT NULL,
  level TEXT NOT NULL,
  modality TEXT NOT NULL DEFAULT 'remoto',
  technology TEXT NOT NULL DEFAULT '[]',
  description TEXT NOT NULL,
  responsibilities TEXT NOT NULL,
  requirements TEXT NOT NULL,
  about TEXT NOT NULL,
  -- Vías de postulación (la API exige al menos una no vacía).
  apply_url TEXT NULL,
  apply_whatsapp TEXT NULL,
  apply_email TEXT NULL,
  -- Salario opcional: sin currency = no se muestra.
  salary_currency TEXT NULL,
  salary_from REAL NULL,
  salary_to REAL NULL,
  -- Sitio web de la empresa (opcional: logo = favicon) y tipo de contrato.
  company_url TEXT NULL,
  employment_type TEXT NULL,
  -- Dueño (Etapa B): NULL = empleo del seed, solo lectura para todos.
  user_id TEXT NULL,
  -- Origen externo (importador): NULL = publicada en laburoDev.
  -- source_url es la URL original y se usa para deduplicar.
  source TEXT NULL,
  source_url TEXT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Países en español para el selector de ubicación (T-007).
-- Fuente: dataset commiteado db/countries.json (ISO3166-1 alfa-2, sin FK).
-- code PK = código ISO (evita duplicados) + name UNIQUE (evita nombres repetidos).
CREATE TABLE IF NOT EXISTS countries (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

-- Better Auth (Fase 1): schema compilado por better-auth (getMigrations).
-- Identificadores en camelCase y entre comillas tal cual los valida en runtime.
CREATE TABLE IF NOT EXISTS "user" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL UNIQUE,
  "emailVerified" INTEGER NOT NULL,
  "image" TEXT,
  "createdAt" DATE NOT NULL,
  "updatedAt" DATE NOT NULL,
  -- Etapa C: candidate por defecto; recruiter puede publicar empleos.
  "role" TEXT NOT NULL DEFAULT 'candidate'
);

CREATE TABLE IF NOT EXISTS "session" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "expiresAt" DATE NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "createdAt" DATE NOT NULL,
  "updatedAt" DATE NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "account" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" DATE,
  "refreshTokenExpiresAt" DATE,
  "scope" TEXT,
  "password" TEXT,
  "createdAt" DATE NOT NULL,
  "updatedAt" DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS "verification" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" DATE NOT NULL,
  "createdAt" DATE NOT NULL,
  "updatedAt" DATE NOT NULL
);

CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session" ("userId");
CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account" ("userId");
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier");

-- Favoritos (Fase 1): qué empleos guardó cada usuario.
-- UNIQUE(user_id, job_id) hace idempotente el POST (dos clicks = un favorito).
CREATE TABLE IF NOT EXISTS favorites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites (user_id);

-- Candados de metadata (nivel, modalidad, tipo de empleo y ubicación):
-- valen para la UI, scripts e importador por igual. Ningún valor fuera de
-- las opciones existentes puede entrar a la tabla, venga de donde venga.
-- (La ubicación compara sin distinguir mayúsculas contra countries.)
CREATE TRIGGER IF NOT EXISTS jobs_meta_insert
BEFORE INSERT ON jobs
FOR EACH ROW
WHEN (
  NEW.level NOT IN ('junior', 'mid-level', 'senior', 'lead')
  OR NEW.modality NOT IN ('remoto', 'presencial', 'hibrido')
  OR (
    NEW.employment_type IS NOT NULL
    AND NEW.employment_type NOT IN ('', 'full-time', 'part-time', 'freelance', 'contract')
  )
  OR NOT EXISTS (
    SELECT 1 FROM countries WHERE name = NEW.location COLLATE NOCASE
  )
)
BEGIN
  SELECT RAISE(ABORT, 'Metadata de empleo fuera de las opciones permitidas');
END;

CREATE TRIGGER IF NOT EXISTS jobs_meta_update
BEFORE UPDATE ON jobs
FOR EACH ROW
WHEN (
  NEW.level NOT IN ('junior', 'mid-level', 'senior', 'lead')
  OR NEW.modality NOT IN ('remoto', 'presencial', 'hibrido')
  OR (
    NEW.employment_type IS NOT NULL
    AND NEW.employment_type NOT IN ('', 'full-time', 'part-time', 'freelance', 'contract')
  )
  OR NOT EXISTS (
    SELECT 1 FROM countries WHERE name = NEW.location COLLATE NOCASE
  )
)
BEGIN
  SELECT RAISE(ABORT, 'Metadata de empleo fuera de las opciones permitidas');
END;

-- Postulaciones: qué empleos marcó como postulados cada usuario (clic en
-- Postular). UNIQUE(user_id, job_id) la hace idempotente.
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs (id) ON DELETE CASCADE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_user ON applications (user_id);
