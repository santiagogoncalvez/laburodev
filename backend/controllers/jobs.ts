import type { Request, Response } from "express";
import { DEFAULTS } from "@/config.js";
import { getSessionIdentity } from "@/middlewares/session.js";
import { idsArraySchema } from "@/schemas/jobs.js";
import { JobService, type ServiceError } from "@/services/jobsService.js";
import { isPostedWithin, type UserRole } from "@/types/index.js";

// Query params de Express llegan como string | string[] | ParsedQs: en el
// borde solo aceptamos string real. Se verifica con typeof (narrowing), no
// con `as` — un ?text=a&text=b hoy se ignora en vez de reventar en libSQL.
const single = (v: unknown): string | undefined =>
  typeof v === "string" ? v : undefined;

// El servicio devuelve códigos de dominio; acá se traducen a HTTP.
function sendServiceError(res: Response, error: ServiceError): Response {
  if (error.code === "not_found") {
    return res.status(404).json({ message: "Empleo no encontrado" });
  }
  if (error.code === "forbidden") {
    return res.status(403).json({ message: error.message });
  }
  return res.status(400).json({ message: error.message });
}

// Sesión requerida para toda escritura (Etapa B) + rol (Etapa C): sin sesión → 401.
async function requireWriter(
  req: Request,
  res: Response,
): Promise<{ userId: string; role: UserRole } | null> {
  const identity = await getSessionIdentity(req);
  if (!identity) {
    res.status(401).json({ message: "Sesión requerida" });
    return null;
  }
  return identity;
}

// T-006: params propios de la lista (mine / ids). Devuelve null cuando ya
// se respondió el error (401/400); si no, los params a fusionar en getAll.
async function resolveListFilters(
  req: Request,
  res: Response,
): Promise<{ userId?: string; ids?: string[] } | null> {
  // mine solo se activa con el valor exacto "true"; el resto se ignora.
  const mineActive = single(req.query.mine) === "true";
  const idsRaw = single(req.query.ids);

  if (mineActive && idsRaw !== undefined) {
    res.status(400).json({ message: "No se pueden combinar mine e ids" });
    return null;
  }

  if (mineActive) {
    const identity = await getSessionIdentity(req);
    if (!identity) {
      res.status(401).json({ message: "Sesión requerida" });
      return null;
    }
    return { userId: identity.userId };
  }

  if (idsRaw !== undefined) {
    // ?ids= (vacío) → lista vacía válida → el model devuelve página vacía.
    const parsed = idsArraySchema.safeParse(
      idsRaw === "" ? [] : idsRaw.split(","),
    );
    if (!parsed.success) {
      res.status(400).json({ message: parsed.error.issues[0].message });
      return null;
    }
    return { ids: parsed.data };
  }

  return {};
}

// Controller delgado: parsea la petición HTTP, delega la lógica de negocio
// (Zod, reglas de paginación, DB) en JobService y traduce su resultado a HTTP.
export class JobController {
  static async getAll(req: Request, res: Response) {
    const {
      text,
      level,
      limit = DEFAULTS.LIMIT_PAGINATION,
      offset = DEFAULTS.LIMIT_OFFSET,
      technology,
      modality,
      location,
      employmentType,
      postedWithin,
      salaryCurrency,
      salaryMin,
    } = req.query;

    // Ventana cerrada (enum): un valor raro es 400, no "sin filtro" (si no
    // el usuario pide filtro y ve todo sin aviso).
    const postedWithinRaw = single(postedWithin);
    if (postedWithinRaw !== undefined && !isPostedWithin(postedWithinRaw)) {
      return res
        .status(400)
        .json({ message: "El parametro postedWithin no es valido" });
    }

    // Monto mAnimo del filtro de salario: nAmero no negativo o 400.
    const salaryMinRaw = single(salaryMin);
    const salaryMinNumber =
      salaryMinRaw === undefined ? undefined : Number(salaryMinRaw);
    if (
      salaryMinNumber !== undefined &&
      (!Number.isInteger(salaryMinNumber) || salaryMinNumber < 0)
    ) {
      return res
        .status(400)
        .json({ message: "El parA?metro salaryMin no es vA?lido" });
    }

    const listFilters = await resolveListFilters(req, res);
    if (!listFilters) return; // ya respondió 401/400

    const result = await JobService.getAll({
      ...listFilters,
      search: single(text),
      level: single(level),
      technology: single(technology),
      modality: single(modality),
      location: single(location),
      employmentType: single(employmentType),
      postedWithin: postedWithinRaw,
      salaryCurrency: single(salaryCurrency),
      salaryMin: salaryMinNumber,
      limit: Number(limit),
      offset: Number(offset),
    });

    if (!result.ok) return sendServiceError(res, result);

    return res.json(result.data);
  }

  static async getOptions(_req: Request, res: Response) {
    return res.json(await JobService.options());
  }

  // T-007: países para el form de publicación. Cache corto: los países
  // no cambian (helmet no pisa Cache-Control que seteamos acá).
  static async getCountries(_req: Request, res: Response) {
    res.set("Cache-Control", "public, max-age=3600");
    return res.json(await JobService.countries());
  }

  static async getId(req: Request<{ id: string }>, res: Response) {
    const result = await JobService.getById(req.params.id);

    if (!result.ok) return sendServiceError(res, result);

    return res.json(result.data);
  }

  static async create(req: Request, res: Response) {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const { userId, role } = writer;

    const result = await JobService.create(req.body, userId, role);

    if (!result.ok) return sendServiceError(res, result);

    return res.status(201).json(result.data);
  }

  static async update(req: Request<{ id: string }>, res: Response) {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const { userId, role } = writer;

    const result = await JobService.update(
      req.params.id,
      req.body,
      userId,
      role,
    );

    if (!result.ok) return sendServiceError(res, result);

    return res.json(result.data);
  }

  static async partialUpdate(req: Request<{ id: string }>, res: Response) {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const { userId, role } = writer;

    const result = await JobService.partialUpdate(
      req.params.id,
      req.body,
      userId,
      role,
    );

    if (!result.ok) return sendServiceError(res, result);

    return res.json(result.data);
  }

  static async delete(req: Request<{ id: string }>, res: Response) {
    const writer = await requireWriter(req, res);
    if (!writer) return;
    const { userId, role } = writer;

    const result = await JobService.delete(req.params.id, userId, role);

    if (!result.ok) return sendServiceError(res, result);

    return res.status(204).end();
  }
}
