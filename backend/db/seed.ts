import "@/env.js"; // PRIMERO: .env antes de que db/index lea process.env
import fs from "node:fs";
import path from "node:path";
import { db } from "./index.js";

// jobs.json guarda responsibilities/requirements como string markdown;
// parseJsonArray (models/jobs) espera JSON-array → se envuelve al sembrar.
// Las filas viejas con JSON-string las tolera el fix de parseJsonArray.
const toArray = (value: unknown): unknown[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

// Forma esperada de cada fila de db/countries.json (T-007).
function isCountryRow(value: unknown): value is { code: string; name: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "code" in value &&
    typeof value.code === "string" &&
    "name" in value &&
    typeof value.name === "string"
  );
}

// T-007: countries se siembra con delete + insert (patrón jobs): idempotente
// y autossanitante (si cambia el JSON, la DB queda idéntica al dataset).
// NO corre en --schema-only: migrate sigue siendo "solo esquema".
async function seedCountries() {
  console.log("⏳ Importando países desde db/countries.json...");
  const countriesPath = path.resolve("db/countries.json");

  // Dataset commiteado: su ausencia es error de repo, no un seed "a medias".
  if (!fs.existsSync(countriesPath)) {
    console.error(
      "❌ No se encontró db/countries.json (dataset commiteado obligatorio).",
    );
    process.exit(1);
  }

  const dataset: unknown = JSON.parse(fs.readFileSync(countriesPath, "utf-8"));
  if (!Array.isArray(dataset) || !dataset.every(isCountryRow)) {
    console.error("❌ db/countries.json debe ser un array de { code, name }.");
    process.exit(1);
  }

  await db.execute("DELETE FROM countries");

  let countryCount = 0;
  for (const country of dataset) {
    await db.execute({
      sql: "INSERT INTO countries (code, name) VALUES (?, ?)",
      args: [country.code, country.name],
    });
    countryCount++;
  }

  console.log(`✅ Seed de countries: ${countryCount} países importados.`);
}

async function seed() {
  try {
    const schemaOnly = process.argv.includes("--schema-only");
    const reset = process.argv.includes("--reset");

    if (schemaOnly && reset) {
      console.error(
        "No se pueden combinar --schema-only y --reset: el migrate nunca borra datos.",
      );
      process.exit(1);
    }

    // Reset: solo para aprendizaje/curso — recrea todo desde cero
    if (reset) {
      console.log("⚠️  Modo reset: eliminando tabla jobs...");
      await db.execute("DROP TABLE IF EXISTS jobs");
      console.log("🗑️  Tabla eliminada.");
    }

    console.log("⏳ Inicializando esquema de base de datos...");
    const schemaPath = path.resolve("db/schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf-8");
    await db.executeMultiple(schemaSql);
    console.log("✅ Esquema creado correctamente.");

    // Migración: agregar columnas faltantes si la tabla ya existía sin ellas
    console.log("⏳ Verificando migraciones de columnas...");
    const tableInfo = await db.execute("PRAGMA table_info(jobs)");
    const columns = tableInfo.rows.map((r) => r.name);

    if (!columns.includes("modality")) {
      await db.execute(
        "ALTER TABLE jobs ADD COLUMN modality TEXT NOT NULL DEFAULT 'remoto'",
      );
      console.log("  ➕ Columna 'modality' agregada.");
    }
    if (!columns.includes("technology")) {
      await db.execute(
        "ALTER TABLE jobs ADD COLUMN technology TEXT NOT NULL DEFAULT '[]'",
      );
      console.log("  ➕ Columna 'technology' agregada.");
    }
    if (!columns.includes("user_id")) {
      await db.execute("ALTER TABLE jobs ADD COLUMN user_id TEXT NULL");
      console.log("  ➕ Columna 'user_id' agregada.");
    }
    // Vías de postulación + salario + logo + tipo de contrato (opcionales
    // en lectura; la API exige al menos una vía al escribir).
    const newJobColumns: Array<[string, string]> = [
      ["apply_url", "ALTER TABLE jobs ADD COLUMN apply_url TEXT NULL"],
      [
        "apply_whatsapp",
        "ALTER TABLE jobs ADD COLUMN apply_whatsapp TEXT NULL",
      ],
      ["apply_email", "ALTER TABLE jobs ADD COLUMN apply_email TEXT NULL"],
      [
        "salary_currency",
        "ALTER TABLE jobs ADD COLUMN salary_currency TEXT NULL",
      ],
      ["salary_from", "ALTER TABLE jobs ADD COLUMN salary_from REAL NULL"],
      ["salary_to", "ALTER TABLE jobs ADD COLUMN salary_to REAL NULL"],
      ["company_url", "ALTER TABLE jobs ADD COLUMN company_url TEXT NULL"],
      [
        "employment_type",
        "ALTER TABLE jobs ADD COLUMN employment_type TEXT NULL",
      ],
      // Origen externo del importador (NULL = publicada en laburoDev).
      ["source", "ALTER TABLE jobs ADD COLUMN source TEXT NULL"],
      ["source_url", "ALTER TABLE jobs ADD COLUMN source_url TEXT NULL"],
    ];
    for (const [column, alter] of newJobColumns) {
      if (!columns.includes(column)) {
        await db.execute(alter);
        console.log(`  ➕ Columna '${column}' agregada.`);
      }
    }
    // Etapa C: los usuarios ya existentes reciben 'candidate' por defecto.
    const userTableInfo = await db.execute('PRAGMA table_info("user")');
    const userColumns = userTableInfo.rows.map((r) => r.name);

    if (!userColumns.includes("role")) {
      await db.execute(
        'ALTER TABLE "user" ADD COLUMN "role" TEXT NOT NULL DEFAULT \'candidate\'',
      );
      console.log("  ➕ Columna 'role' agregada a user.");
    }
    console.log("✅ Migración verificada.");

    // Crear índices después de asegurar que las columnas existan
    await db.execute(
      "CREATE INDEX IF NOT EXISTS idx_jobs_level ON jobs(level)",
    );
    await db.execute(
      "CREATE INDEX IF NOT EXISTS idx_jobs_title ON jobs(title)",
    );
    await db.execute(
      "CREATE INDEX IF NOT EXISTS idx_jobs_modality ON jobs(modality)",
    );
    // Dedupe del importador: una fila por URL original (NULL se permite
    // repetido, los empleos publicados en laburoDev no la usan).
    await db.execute(
      "CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_source_url ON jobs(source_url)",
    );
    console.log("✅ Índices creados/verificados.");

    if (schemaOnly) {
      console.log(
        "✅ Esquema verificado (modo --schema-only, sin tocar datos).",
      );
      return;
    }

    await seedCountries();

    console.log("⏳ Importando datos desde jobs.json...");
    const jsonPath = path.resolve("jobs.json");
    if (!fs.existsSync(jsonPath)) {
      console.log("⚠️ No se encontró jobs.json para hacer seed.");
      return;
    }

    const rawData = fs.readFileSync(jsonPath, "utf-8");
    const jobs = JSON.parse(rawData);

    await db.execute("DELETE FROM jobs");

    let remoteCount = 0;

    for (const job of jobs) {
      const techArray = Array.isArray(job.data?.technology)
        ? job.data.technology
        : job.data?.technology
          ? [job.data.technology]
          : [];

      // jobs.json está normalizado: la ubicación SIEMPRE es un país. La
      // modalidad sale de data.mode ("remoto" → remoto, resto → presencial).
      const location = job.location || "";
      const modality = job.data.mode === "remoto" ? "remoto" : "presencial";

      if (modality === "remoto") remoteCount++;

      await db.execute({
        sql: `
          INSERT INTO jobs (id, title, company, location, level, modality, technology, description, responsibilities, requirements, about, apply_url, apply_whatsapp, apply_email, salary_currency, salary_from, salary_to, company_url, employment_type)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        args: [
          job.id,
          job.title,
          job.company,
          location,
          job.data.level,
          modality,
          JSON.stringify(techArray),
          job.content.description,
          JSON.stringify(toArray(job.content.responsibilities)),
          JSON.stringify(toArray(job.content.requirements)),
          job.content.about,
          job.apply?.url || null,
          job.apply?.whatsapp || null,
          job.apply?.email || null,
          job.salary?.currency || null,
          job.salary?.from ?? null,
          job.salary?.to ?? null,
          job.companyUrl || null,
          job.data.employmentType || null,
        ],
      });
    }

    console.log(`✅ Seed completado: ${jobs.length} empleos insertados.`);
    console.log(
      `   📊 ${remoteCount} remotos, ${jobs.length - remoteCount} presenciales.`,
    );
  } catch (err) {
    console.error("❌ Error durante el seed de la base de datos:", err);
    process.exit(1);
  }
}

seed();
