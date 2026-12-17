import type { Row } from "@libsql/client";
import { db } from "@/db/index.js";
import type {
  JobContentInput,
  JobDataInput,
  JobInput,
  JobUpdateInput,
} from "@/schemas/jobs.js";
import type {
  FilterOptions,
  GetAllParams,
  Job,
  PaginatedJobsResponse,
  PostedWithin,
} from "@/types/index.js";

/** Milisegundos de cada ventana del filtro de fecha (GET /jobs?postedWithin=). */
const POSTED_WITHIN_MS: Record<PostedWithin, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "3d": 3 * 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "14d": 14 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

// Helpers de normalización en el límite con la DB: todo verificado, sin `as`.
function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function parseJsonArray(v: unknown): string[] {
  if (typeof v !== "string" || v === "") return [];
  try {
    const parsed: unknown = JSON.parse(v);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string");
    }
    // JSON-string (filas viejas del seed: JSON.stringify(string)) → un elemento
    return typeof parsed === "string" ? [parsed] : [];
  } catch {
    return [];
  }
}

// "" o NULL de la DB → null en la API (campos opcionales nuevos).
function nullableString(v: unknown): string | null {
  return typeof v === "string" && v !== "" ? v : null;
}

function mapRow(row: Row): Job {
  return {
    id: asString(row.id),
    title: asString(row.title),
    company: asString(row.company),
    location: asString(row.location),
    createdAt: typeof row.created_at === "string" ? row.created_at : null,
    // Dueño (Etapa B): null = empleo del seed (solo lectura).
    userId: typeof row.user_id === "string" ? row.user_id : null,
    // Origen externo (importador): null = publicada en laburoDev.
    source: nullableString(row.source),
    sourceUrl: nullableString(row.source_url),
    apply: {
      url: nullableString(row.apply_url),
      whatsapp: nullableString(row.apply_whatsapp),
      email: nullableString(row.apply_email),
    },
    salary:
      typeof row.salary_currency === "string" && row.salary_currency !== ""
        ? {
            currency: row.salary_currency,
            from: Number(row.salary_from ?? 0),
            to:
              row.salary_to === null || row.salary_to === undefined
                ? null
                : Number(row.salary_to),
          }
        : null,
    companyUrl: nullableString(row.company_url),
    data: {
      level: asString(row.level),
      modality: asString(row.modality),
      technology: parseJsonArray(row.technology),
      employmentType: nullableString(row.employment_type),
    },
    content: {
      description: asString(row.description),
      responsibilities: parseJsonArray(row.responsibilities),
      requirements: parseJsonArray(row.requirements),
      about: asString(row.about),
    },
  };
}

export class JobModel {
  static async getAll({
    limit = 10,
    offset = 0,
    search,
    level,
    technology,
    modality,
    location,
    employmentType,
    postedWithin,
    salaryCurrency,
    salaryMin,
    userId,
    ids,
  }: GetAllParams = {}): Promise<PaginatedJobsResponse> {
    // T-006: ?ids= (lista vacía) → página vacía SIN consultar la DB:
    // nunca error y nunca "cae hacia atrás" devolviendo todos los empleos.
    if (ids !== undefined && ids.length === 0) {
      return {
        data: [],
        total: 0,
        limit: Number(limit ?? 10),
        offset: Number(offset ?? 0),
      };
    }

    let sql = "SELECT * FROM jobs WHERE 1=1";
    const params: (string | number)[] = [];

    // T-006 mine: solo los empleos del dueño (user_id NULL del seed no matchea).
    if (userId !== undefined) {
      sql += " AND user_id = ?";
      params.push(userId);
    }

    // T-006 ids: placeholders dinámicos parametrizados (nunca interpolar valores).
    if (ids !== undefined) {
      sql += ` AND id IN (${ids.map(() => "?").join(", ")})`;
      params.push(...ids);
    }

    if (search) {
      // El placeholder del buscador promete empresas: company entra al LIKE
      // (titulo o descripcion ya estaban cubiertos).
      sql += " AND (title LIKE ? OR description LIKE ? OR company LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (level) {
      sql += " AND level = ?";
      params.push(level);
    }

    if (technology) {
      // Match EXACTO del elemento dentro del array JSON: "java" no coincide
      // con "javascript". json_each recorre el array guardado en la columna.
      sql +=
        " AND EXISTS (SELECT 1 FROM json_each(jobs.technology) WHERE json_each.value = ?)";
      params.push(technology);
    }

    if (modality) {
      sql += " AND modality = ?";
      params.push(modality);
    }

    if (location) {
      sql += " AND location = ?";
      params.push(location);
    }

    if (employmentType) {
      sql += " AND employment_type = ?";
      params.push(employmentType);
    }

    // Salario: columnas dedicadas (currency + from). salaryMin=0 = "tiene salario".
    if (salaryCurrency) {
      sql += " AND salary_currency = ?";
      params.push(salaryCurrency);
    }

    if (salaryMin !== undefined) {
      sql += " AND salary_from >= ?";
      params.push(salaryMin);
    }

    // Ventana de publicacion (filtro de fecha): created_at lo pone SQLite
    // como "YYYY-MM-DD HH:MM:SS" (CURRENT_TIMESTAMP, UTC) — el cutoff se
    // formatea igual para que comparar strings alcance. Con el ISO (T/Z) el
    // corte quedaba "menor" que los valores del mismo día (el espacio va
    // antes que la T) y excluía todo lo publicado hoy.
    if (postedWithin) {
      sql += " AND created_at >= ?";
      params.push(
        new Date(Date.now() - POSTED_WITHIN_MS[postedWithin])
          .toISOString()
          .replace("T", " ")
          .replace(/\.\d{3}Z$/, ""),
      );
    }

    const countSql = sql.replace("SELECT *", "SELECT COUNT(*) as count");
    // El COUNT se calcula ANTES de agregar LIMIT/OFFSET: params contiene solo
    // los filtros y hay que pasarlos TODOS (el slice(0, -2) anterior borraba
    // los filtros y devolvía total=0 con cualquier consulta filtrada).
    const countResult = await db.execute({ sql: countSql, args: params });
    const total = Number(countResult.rows[0].count);

    // Orden por defecto de la API: mA?s recientes primero. El rowid desempata
    // porque los empleos del seed comparten created_at. Va despuAcs del COUNT
    // para no ensuciar el countSql (que se deriva de este sql).
    sql += " ORDER BY created_at DESC, rowid DESC";

    sql += " LIMIT ? OFFSET ?";
    params.push(Number(limit ?? 10), Number(offset ?? 0));

    const result = await db.execute({ sql, args: params });

    const rows = result.rows;
    return {
      data: rows.map((row) => mapRow(row)),
      total: total,
      limit: Number(limit ?? 10),
      offset: Number(offset ?? 0),
    };
  }

  // Opciones para los selects de filtros: valores distintos reales de la DB.
  static async options(): Promise<FilterOptions> {
    const [techRows, locationRows, levelRows] = await Promise.all([
      db.execute("SELECT DISTINCT technology FROM jobs"),
      db.execute("SELECT DISTINCT location FROM jobs"),
      db.execute("SELECT DISTINCT level FROM jobs"),
    ]);

    const technologies = new Set<string>();
    for (const row of techRows.rows) {
      for (const tech of parseJsonArray(row.technology)) technologies.add(tech);
    }

    const compare = (a: string, b: string) => a.localeCompare(b, "es");

    return {
      technologies: [...technologies].sort(compare),
      locations: locationRows.rows
        .map((row) => asString(row.location))
        .filter((location) => location !== "")
        .sort(compare),
      levels: levelRows.rows.map((row) => asString(row.level)).sort(compare),
    };
  }

  // T-007: países en español para el selector de ubicación del form.
  // localeCompare("es") en JS: SQLite ordenaría mal las tildes.
  static async countries(): Promise<string[]> {
    const result = await db.execute("SELECT name FROM countries");
    return result.rows
      .map((row) => asString(row.name))
      .filter((name) => name !== "")
      .sort((a, b) => a.localeCompare(b, "es"));
  }

  static async getById(id: string): Promise<Job | null> {
    const result = await db.execute({
      sql: "SELECT * FROM jobs WHERE id = ?",
      args: [String(id)],
    });

    const row = result.rows[0];
    if (!row) return null;

    return mapRow(row);
  }

  static async create(
    inputData: JobInput,
    userId: string,
  ): Promise<Job | null> {
    const id = crypto.randomUUID();

    const {
      title,
      company,
      location,
      data,
      content,
      apply,
      salary,
      companyUrl,
    } = inputData;
    const { technology, mode, level, employmentType } = data;
    const contentData: Partial<JobContentInput> = content ?? {};
    const { description, responsibilities, requirements, about } = contentData;

    // Normalización: asegurar que los campos sean strings para la DB
    const techStr = JSON.stringify(
      Array.isArray(technology) ? technology : [technology],
    );
    const respStr = JSON.stringify(
      Array.isArray(responsibilities) ? responsibilities : [responsibilities],
    );
    const reqStr = JSON.stringify(
      Array.isArray(requirements) ? requirements : [requirements],
    );

    await db.execute({
      sql: `
            INSERT INTO jobs (id, title, company, location, level, modality, technology, description, responsibilities, requirements, about, apply_url, apply_whatsapp, apply_email, salary_currency, salary_from, salary_to, company_url, employment_type, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         `,
      args: [
        id,
        title,
        company,
        location ?? "",
        level ?? null,
        mode ?? "remoto",
        techStr,
        description ?? "",
        respStr,
        reqStr,
        about ?? "",
        // Vacío → null: la API distingue "sin completar" de un valor real.
        (apply?.url ?? "").trim() || null,
        (apply?.whatsapp ?? "").trim() || null,
        (apply?.email ?? "").trim() || null,
        salary?.currency ?? null,
        salary ? salary.from : null,
        salary ? (salary.to ?? null) : null,
        (companyUrl ?? "").trim() || null,
        (employmentType ?? "").trim() || null,
        userId,
      ],
    });

    return JobModel.getById(id);
  }

  static async update(
    id: string,
    inputData: JobInput | JobUpdateInput,
  ): Promise<Job | null> {
    const existing = await JobModel.getById(id);
    if (!existing) return null;

    const {
      title,
      company,
      location,
      data,
      content,
      apply,
      salary,
      companyUrl,
    } = inputData;
    const dataInput: Partial<JobDataInput> = data ?? {};
    const { technology, mode, level, employmentType } = dataInput;
    const contentData: Partial<JobContentInput> = content ?? {};
    const { description, responsibilities, requirements, about } = contentData;

    const techStr = technology
      ? JSON.stringify(Array.isArray(technology) ? technology : [technology])
      : null;
    const respStr = responsibilities
      ? JSON.stringify(
          Array.isArray(responsibilities)
            ? responsibilities
            : [responsibilities],
        )
      : null;
    const reqStr = requirements
      ? JSON.stringify(
          Array.isArray(requirements) ? requirements : [requirements],
        )
      : null;

    let sql = `
            UPDATE jobs
            SET title = COALESCE(?, title), 
                company = COALESCE(?, company), 
                location = COALESCE(?, location), 
                level = COALESCE(?, level), 
                modality = COALESCE(?, modality), 
                technology = COALESCE(?, technology),
                description = COALESCE(?, description), 
                responsibilities = COALESCE(?, responsibilities),
                requirements = COALESCE(?, requirements), 
                about = COALESCE(?, about)
    `;
    const args: (string | number | null)[] = [
      title ?? null,
      company ?? null,
      location ?? null,
      level ?? null,
      mode ?? null,
      techStr,
      description ?? null,
      respStr,
      reqStr,
      about ?? null,
    ];

    // Campos nuevos con SET directo (no COALESCE): permiten vaciarlos.
    // Solo se agregan si vienen en el input — un PATCH sin la clave los
    // conserva, y un PUT completo (frontend) siempre los envía.
    if (apply !== undefined) {
      sql += `,
                apply_url = ?, apply_whatsapp = ?, apply_email = ?`;
      args.push(
        apply.url.trim() || null,
        apply.whatsapp.trim() || null,
        apply.email.trim() || null,
      );
    }
    if (salary !== undefined) {
      sql += `,
                salary_currency = ?, salary_from = ?, salary_to = ?`;
      args.push(
        salary?.currency ?? null,
        salary ? salary.from : null,
        salary ? (salary.to ?? null) : null,
      );
    }
    if (companyUrl !== undefined) {
      sql += `,
                company_url = ?`;
      args.push(companyUrl.trim() || null);
    }
    if (employmentType !== undefined) {
      sql += `,
                employment_type = ?`;
      args.push(employmentType.trim() || null);
    }

    sql += `
            WHERE id = ?
         `;
    args.push(String(id));

    await db.execute({ sql, args });

    return JobModel.getById(id);
  }

  static async partialUpdate(
    id: string,
    inputData: JobUpdateInput,
  ): Promise<Job | null> {
    return JobModel.update(id, inputData);
  }

  static async delete(id: string): Promise<boolean> {
    const existing = await JobModel.getById(id);
    if (!existing) return false;

    await db.execute({
      sql: "DELETE FROM jobs WHERE id = ?",
      args: [String(id)],
    });

    return true;
  }
}
