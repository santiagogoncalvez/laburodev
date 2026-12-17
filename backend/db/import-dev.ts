// import-dev.ts — corre el importador contra Turso (DEV, rama laburodev-dev).
// TURSO_DATABASE_URL_DEV / TURSO_AUTH_TOKEN_DEV viven en .env con sufijo _DEV
// para que db/index.ts nunca las cargue solo; acá se inyectan con los nombres
// que el código lee (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN) antes de importar.
import { existsSync } from "node:fs";

if (existsSync(".env")) {
  process.loadEnvFile();
}

const url = process.env.TURSO_DATABASE_URL_DEV;
const token = process.env.TURSO_AUTH_TOKEN_DEV;

if (!url || !token) {
  console.error(
    "❌ Faltan TURSO_DATABASE_URL_DEV / TURSO_AUTH_TOKEN_DEV en .env",
  );
  process.exit(1);
}

// Se setean ANTES de importar el importador: db/index.ts los lee al importar.
process.env.TURSO_DATABASE_URL = url;
process.env.TURSO_AUTH_TOKEN = token;

console.log(`📥 Import contra DEV (${new URL(url).host})`);

// Import dinámico a propósito: un import estático se eleva y correría
// antes de setear las variables de arriba.
await import("./import.js");
