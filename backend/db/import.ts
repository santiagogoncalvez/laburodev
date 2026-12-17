// Importador de ofertas reales (Himalayas) con enriquecimiento por IA.
//
// Uso: npm run db:import            (1 página de 20, con IA si hay clave)
//      npm run db:import -- --pages=3
//      npm run db:import -- --no-ai
//      npm run db:import -- --replace-seed   (borra los empleos del seed)
//
// Escribe en la misma DB que el seed (local por defecto; prod solo si se
// corren las TURSO_* de producción). Deduplica por source_url: una oferta
// ya importada se salta sola (INSERT OR IGNORE + índice único).
import "@/env.js"; // PRIMERO: .env antes de que db/index lea process.env
import { randomUUID } from "node:crypto";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";
import { CONFIG } from "@/config.js";
import { db } from "./index.js";

const HIMALAYAS_SEARCH = "https://himalayas.app/jobs/api/search";
const SOURCE = "Himalayas";
const MAX_TECH = 10;
// Recorte de la descripción que se manda a la IA (el resto se guarda igual).
const AI_INPUT_CHARS = 6000;

const args = process.argv.slice(2);
const pagesArg = args.find((a) => a.startsWith("--pages="));
const pages = Math.max(1, Number(pagesArg?.split("=")[1] ?? 1));
const replaceSeed = args.includes("--replace-seed");
const useAi =
  !args.includes("--no-ai") &&
  Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

const google = createGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
});

// ---------- Validación de la respuesta de Himalayas ----------

const himalayasJobSchema = z.object({
  title: z.string().min(1),
  companyName: z.string().min(1),
  employmentType: z.string().nullish(),
  // La API manda arrays (ej. ["Senior"]) y salarios número/string/null.
  seniority: z.array(z.string()).nullish(),
  minSalary: z.union([z.number(), z.string(), z.null()]).optional(),
  maxSalary: z.union([z.number(), z.string(), z.null()]).optional(),
  currency: z.string().nullish(),
  locationRestrictions: z.array(z.string()).nullish(),
  description: z.string().min(1),
  applicationLink: z.string().url(),
  guid: z.string().url(),
});

const himalayasResponseSchema = z.object({
  jobs: z.array(z.unknown()),
});

// ---------- Mapeos API → modelo de laburoDev ----------

function mapLevel(seniority: string[] | null | undefined): string {
  const s = (seniority ?? []).join(" ").toLowerCase();
  if (s.includes("entry")) return "junior";
  if (s.includes("mid")) return "mid-level";
  if (s.includes("senior")) return "senior";
  if (
    s.includes("lead") ||
    s.includes("manager") ||
    s.includes("director") ||
    s.includes("executive")
  ) {
    return "lead";
  }
  // La API exige level: sin dato, el valor más neutro del mapa.
  return "mid-level";
}

function mapEmploymentType(type: string | null | undefined): string | null {
  const s = (type ?? "").toLowerCase();
  if (s.includes("full")) return "full-time";
  if (s.includes("part")) return "part-time";
  if (
    s.includes("contract") ||
    s.includes("temporary") ||
    s.includes("intern")
  ) {
    return "contract";
  }
  if (s.includes("volunteer")) return "freelance";
  return null;
}

function mapLocation(restrictions: string[] | null | undefined): string {
  const list = restrictions ?? [];
  if (list.length === 0) return "Remoto";
  if (list.length === 1) return list[0];
  if (list.length <= 3) return list.join(", ");
  return `${list.slice(0, 2).join(", ")} (+${list.length - 2})`;
}

function buildSalary(job: z.infer<typeof himalayasJobSchema>) {
  const num = (v: number | string | null | undefined) => {
    const n = Number(v);
    return v === null || v === undefined || v === "" || Number.isNaN(n)
      ? null
      : n;
  };
  const min = num(job.minSalary);
  const max = num(job.maxSalary);
  if (!job.currency || (min === null && max === null)) return null;
  return { currency: job.currency, from: min ?? (max as number), to: max };
}

// HTML de la fuente → texto plano (sin inyectar HTML externo en el DOM).
function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------- Enriquecimiento con IA (tecnologías del puesto) ----------

const enrichmentSchema = z.object({
  tecnologias: z
    .array(z.string())
    .max(MAX_TECH)
    .describe("Tecnologías del stack de este puesto"),
});

async function enrich(title: string, description: string) {
  const { object } = await generateObject({
    model: google(CONFIG.MODEL_AI),
    schema: enrichmentSchema,
    temperature: 0.1,
    prompt: [
      "Extraés tecnologías de ofertas de empleo para un tablero.",
      "A partir del título y la descripción (en inglés) devolvé SOLO las",
      "tecnologías que son parte del stack de ESTE puesto (lenguajes,",
      "frameworks, bases, infra). Máximo 10, sin duplicados. Ignorá",
      "tecnologías de otros puestos que la página liste, beneficios o",
      "texto legal.",
      "",
      `Título: ${title}`,
      `Descripción: ${description.slice(0, AI_INPUT_CHARS)}`,
    ].join("\n"),
  });
  return object;
}

// Tier gratis de Gemini: si responde "retry in Ns", se espera y se
// reintenta una sola vez. Otro error se propaga.
async function enrichWithRetry(title: string, description: string) {
  try {
    return await enrich(title, description);
  } catch (error) {
    const retryIn = /retry in (\d+)/i.exec((error as Error).message);
    if (!retryIn) throw error;
    const waitMs = (Number(retryIn[1]) + 2) * 1000;
    console.log(`  ⏳ Rate limit: reintento en ${Math.round(waitMs / 1000)}s`);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return enrich(title, description);
  }
}

// ---------- Importación ----------

async function importPages() {
  let imported = 0;
  let duplicated = 0;
  let failed = 0;
  let enriched = 0;
  const seen = new Set<string>();
  // Las URLs ya importadas: se saltean ANTES de llamar a la IA.
  const existing = new Set(
    (
      await db.execute(
        "SELECT source_url FROM jobs WHERE source_url IS NOT NULL",
      )
    ).rows.map((r) => String(r.source_url)),
  );

  for (let page = 1; page <= pages; page++) {
    const url = new URL(HIMALAYAS_SEARCH);
    url.searchParams.set("q", "developer");
    url.searchParams.set("limit", "20");
    url.searchParams.set("page", String(page));

    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Himalayas respondió ${res.status} en ${url}`);
    }
    const json = himalayasResponseSchema.parse(await res.json());
    console.log(`\n📄 Página ${page}: ${json.jobs.length} ofertas`);

    for (const raw of json.jobs) {
      const parsed = himalayasJobSchema.safeParse(raw);
      if (!parsed.success) {
        failed++;
        continue;
      }
      const job = parsed.data;
      if (seen.has(job.guid)) continue;
      seen.add(job.guid);
      if (existing.has(job.guid)) {
        duplicated++;
        console.log(`  = ${job.title} · ${job.companyName} (ya estaba)`);
        continue;
      }

      const description = htmlToText(job.description);
      let tecnologias: string[] = [];

      if (useAi) {
        try {
          const result = await enrichWithRetry(job.title, description);
          tecnologias = [...new Set(result.tecnologias)];
          enriched++;
        } catch (error) {
          console.warn(
            `  ⚠ IA falló para "${job.title}": ${(error as Error).message}`,
          );
        }
      }

      const salary = buildSalary(job);
      const result = await db.execute({
        sql: `INSERT OR IGNORE INTO jobs (
						id, title, company, location, level, modality, technology,
						description, responsibilities, requirements, about,
						apply_url, salary_currency, salary_from, salary_to,
						employment_type, source, source_url
					) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          randomUUID(),
          job.title,
          job.companyName,
          mapLocation(job.locationRestrictions),
          mapLevel(job.seniority),
          "remoto",
          JSON.stringify(tecnologias.slice(0, MAX_TECH)),
          description,
          "[]",
          "[]",
          "",
          job.applicationLink,
          salary?.currency ?? null,
          salary?.from ?? null,
          salary?.to ?? null,
          mapEmploymentType(job.employmentType),
          SOURCE,
          job.guid,
        ],
      });

      if (result.rowsAffected > 0) {
        imported++;
        console.log(`  ✔ ${job.title} · ${job.companyName}`);
      } else {
        duplicated++;
        console.log(`  = ${job.title} · ${job.companyName} (ya estaba)`);
      }
    }
  }

  if (replaceSeed) {
    const deleted = await db.execute(
      "DELETE FROM jobs WHERE source IS NULL AND user_id IS NULL",
    );
    console.log(
      `\n🧹 --replace-seed: ${deleted.rowsAffected} empleos del seed eliminados (los publicados por usuarios se conservan).`,
    );
  }

  console.log(
    `\n✅ Importación terminada: ${imported} nuevas, ${duplicated} duplicadas, ${failed} inválidas (${enriched} enriquecidas con IA).`,
  );
}

importPages().catch((error) => {
  console.error("❌ Error en la importación:", error);
  process.exitCode = 1;
});
