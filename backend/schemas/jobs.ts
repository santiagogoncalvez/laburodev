import { z } from "zod";

/*
{
    "id": "7a4d1d8b-1e45-4d8c-9f1a-8c2f9a9121a4",
    "title": "Desarrollador de Software Senior",
    "company": "Tech Solutions Inc.",
    "location": "Argentina",
    "description": "Buscamos un ingeniero de software con experiencia en desarrollo web y conocimientos en JavaScript, React y Node.js. El candidato ideal debe ser capaz de trabajar en equipo y tener buenas habilidades de comunicación.",
    "data": {
      "technology": [
        "react",
        "node",
        "javascript"
      ],
      "mode": "remoto",
      "level": "senior"
    },
    "content": {
      "description": "Tech Solutions Inc. está buscando un Ingeniero de Software Senior altamente motivado y experimentado para unirse a nuestro equipo remoto. El candidato ideal tendrá una sólida formación en desarrollo de software, con experiencia en el diseño, desarrollo e implementación de soluciones de software escalables y de alto rendimiento. Como Ingeniero de Software Senior, usted será responsable de liderar proyectos de desarrollo, mentorizar a ingenieros junior y colaborar con equipos multifuncionales para entregar productos de software de alta calidad.",
      "responsibilities": "- Diseñar, desarrollar y mantener aplicaciones web utilizando tecnologías modernas.\n- Colaborar con equipos de producto y diseño para definir y entregar nuevas características.\n- Escribir código limpio, eficiente y bien documentado.\n- Realizar revisiones de código y proporcionar retroalimentación constructiva a los miembros del equipo.\n- Mentorizar ingenieros junior y guiar su desarrollo profesional.\n- Participar en reuniones de planificación y retrospectivas del equipo.\n- Mantenerse actualizado con las últimas tendencias y mejores prácticas en desarrollo de software.",
      "requirements": "- Licenciatura en Informática o campo relacionado.\n- Mínimo de 5 años de experiencia en desarrollo de software.\n- Experiencia con frameworks de JavaScript (por ejemplo, React, Angular, Vue.js).\n- Familiaridad con metodologías ágiles y herramientas de control de versiones (por ejemplo, Git).\n- Excelentes habilidades de comunicación y capacidad para trabajar en equipo.\n- Capacidad demostrada para resolver problemas complejos y pensar de manera crítica.",
      "about": "Tech Solutions Inc. es una empresa de tecnología innovadora que se centra en la creación de soluciones de software de vanguardia para diversas industrias. Estamos comprometidos con el fomento de un entorno de trabajo colaborativo e inclusivo donde cada empleado pueda prosperar y crecer profesionalmente. Ofrecemos salarios competitivos, beneficios integrales y oportunidades de desarrollo profesional continuo."
    }
  },
*/

const LEVELS = ["junior", "mid-level", "senior", "lead"] as const;
const CURRENCIES = ["USD", "ARS", "EUR"] as const;
const EMPLOYMENT_TYPES = [
  "full-time",
  "part-time",
  "freelance",
  "contract",
] as const;

// Vías de postulación: string vacío = sin completar. El formato se valida
// cuando viene algo; el superRefine del schema exige al menos una no vacía.
const isHttpUrl = (v: string) =>
  v.trim() === "" || /^https?:\/\/\S+$/.test(v.trim());
const isPhone = (v: string) =>
  v.trim() === "" || /^\+?[\d\s()-]{6,20}$/.test(v.trim());
const isEmail = (v: string) =>
  v.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

const applySchema = z.object({
  url: z.string().refine(isHttpUrl, {
    error: "El link de postulación debe ser una URL válida (http/https)",
  }),
  whatsapp: z.string().refine(isPhone, {
    error:
      "El WhatsApp debe ser un número con código de país (ej. +54 9 11 5555 5555)",
  }),
  email: z
    .string()
    .refine(isEmail, { error: "El email de postulación no es válido" }),
});

const salarySchema = z.object({
  currency: z.enum(CURRENCIES, { error: "La moneda del salario no es válida" }),
  from: z
    .number({ error: "El salario mínimo debe ser un número" })
    .nonnegative("El salario no puede ser negativo"),
  to: z
    .number({ error: "El salario máximo debe ser un número" })
    .nonnegative("El salario no puede ser negativo")
    .nullable()
    .optional(),
});

const companyUrlSchema = z.string().refine(isHttpUrl, {
  error: "El sitio web de la empresa debe ser una URL válida (http/https)",
});

const employmentTypeSchema = z
  .string()
  .refine(
    (v) => v === "" || (EMPLOYMENT_TYPES as readonly string[]).includes(v),
    { error: "El tipo de contrato no es válido" },
  );

// "Al menos una vía" + coherencia del rango salarial: chequeos compartidos
// por el schema completo (POST/PUT) y el parcial (PATCH, solo si viene algo).
// "Al menos una vía" + coherencia del rango salarial: chequeos compartidos
// por el schema completo (POST/PUT, requireApply=true) y el parcial (PATCH:
// solo exige la vía si viene apply — sin la clave se conserva lo guardado).
function refineApplyAndSalary(
  job: {
    apply?: { url: string; whatsapp: string; email: string };
    salary?: { currency: string; from: number; to?: number | null } | null;
  },
  ctx: z.RefinementCtx,
  requireApply: boolean,
) {
  if (requireApply || job.apply !== undefined) {
    // Sin clave o con las tres vacías = sin vía de postulación.
    const channels = job.apply ?? { url: "", whatsapp: "", email: "" };
    const hasChannel = [channels.url, channels.whatsapp, channels.email].some(
      (v) => v.trim() !== "",
    );
    if (!hasChannel) {
      ctx.addIssue({
        code: "custom",
        path: ["apply"],
        message:
          "Completá al menos una vía de postulación: link, WhatsApp o email",
      });
    }
  }
  if (job.salary?.to != null && job.salary.to < job.salary.from) {
    ctx.addIssue({
      code: "custom",
      path: ["salary", "to"],
      message: "El salario máximo debe ser mayor o igual al mínimo",
    });
  }
}

const dataSchema = z.object({
  technology: z
    .array(
      z
        .string()
        .min(1, "Las tecnologías no pueden estar vacías")
        .max(100, "Una tecnología no puede tener más de 100 caracteres"),
    )
    .min(1, "Debe haber al menos una tecnología")
    .max(50, "Máximo 50 tecnologías"),
  mode: z.enum(["remoto", "presencial", "hibrido"], {
    error: "La modalidad no es válida",
  }),
  level: z.enum(LEVELS, { error: "El nivel no es válido" }),
  // El form siempre manda la preselección; la clave sigue siendo opcional
  // para PATCH. Cuando viene, el formato se valida (y "" permite vaciarlo).
  employmentType: employmentTypeSchema.optional(),
});

const contentSchema = z.object({
  description: z
    .string()
    .min(1, "La descripción es obligatoria")
    .max(8000, "La descripción no puede tener más de 8000 caracteres"),
  responsibilities: z
    .array(
      z
        .string()
        .min(1, "Las responsabilidades no pueden estar vacías")
        .max(500, "Una responsabilidad no puede tener más de 500 caracteres"),
    )
    .min(1, "Debe haber al menos una responsabilidad")
    .max(50, "Máximo 50 responsabilidades"),
  requirements: z
    .array(
      z
        .string()
        .min(1, "Los requisitos no pueden estar vacíos")
        .max(500, "Un requisito no puede tener más de 500 caracteres"),
    )
    .min(1, "Debe haber al menos un requisito")
    .max(50, "Máximo 50 requisitos"),
  about: z
    .string()
    .min(1, "La sección acerca de la empresa es obligatoria")
    .max(5000, "Acerca de la empresa no puede tener más de 5000 caracteres"),
});

const jobBase = z.object({
  title: z
    .string({
      error: "El título es obligatorio",
    })
    .min(3, "El título debe tener al menos 3 caracteres")
    .max(100, "El título no puede tener más de 100 caracteres"),
  company: z
    .string({
      error: "La empresa es obligatoria",
    })
    .min(1, "La empresa es obligatoria")
    .max(200, "La empresa no puede tener más de 200 caracteres"),
  location: z
    .string()
    .min(1, "La ubicación es obligatoria")
    .max(100, "La ubicación no puede tener más de 100 caracteres"),
  description: z
    .string()
    .max(1000, "La descripción no puede superar 1000 caracteres")
    .optional(),
  // Opcional en la forma: si falta o viene vacío, el superRefine de abajo
  // responde con el mensaje amigable (no el default de Zod).
  apply: applySchema.optional(),
  salary: salarySchema.nullish(),
  companyUrl: companyUrlSchema.optional(),
  data: dataSchema,
  content: contentSchema,
});

const jobSchema = jobBase.superRefine((job, ctx) =>
  refineApplyAndSalary(job, ctx, true),
);

const partialJobSchema = z
  .object({
    title: jobBase.shape.title.optional(),
    company: jobBase.shape.company.optional(),
    location: jobBase.shape.location.optional(),
    description: jobBase.shape.description,
    apply: applySchema.optional(),
    salary: salarySchema.nullish(),
    companyUrl: companyUrlSchema.optional(),
    data: dataSchema.partial().optional(),
    content: contentSchema.partial().optional(),
  })
  .superRefine((job, ctx) => refineApplyAndSalary(job, ctx, false));

// Lista de ids para GET /jobs?ids=... (T-006): UUIDs reales, tope 100 y
// la lista vacía es VÁLIDA (?ids= → página vacía, nunca error).
export const idsArraySchema = z
  .array(z.string().uuid("ID de empleo inválido"))
  .max(100, "Máximo 100 ids");

// Tipos de entrada derivados del esquema (una sola fuente de verdad).
export type JobInput = z.infer<typeof jobSchema>;
export type JobUpdateInput = z.infer<typeof partialJobSchema>;
export type JobDataInput = z.infer<typeof dataSchema>;
export type JobContentInput = z.infer<typeof contentSchema>;
export type JobApplyInput = z.infer<typeof applySchema>;
export type JobSalaryInput = z.infer<typeof salarySchema>;

export function validateJob(job: unknown) {
  return jobSchema.safeParse(job);
}

export function validatePartialJob(job: unknown) {
  return partialJobSchema.safeParse(job);
}
