import { Router } from "express";
import { z } from "zod";

import { getSessionUserId } from "@/middlewares/session.js";
import { ApplicationModel } from "@/models/applications.js";

export const applicationsRouter = Router();

const jobIdBodySchema = z.object({
  jobId: z.string().uuid("ID de empleo inválido"),
});

const jobIdParamsSchema = z.object({
  jobId: z.string().uuid("ID de empleo inválido"),
});

// GET /api/applications — ids de postulaciones del usuario en sesión
applicationsRouter.get("/", async (req, res) => {
  const userId = await getSessionUserId(req);
  if (!userId) {
    return res.status(401).json({ message: "Sesión requerida" });
  }

  const applications = await ApplicationModel.listByUser(userId);
  return res.json({ data: applications });
});

// POST /api/applications — registra { jobId } (idempotente: doble click = una)
applicationsRouter.post("/", async (req, res) => {
  const userId = await getSessionUserId(req);
  if (!userId) {
    return res.status(401).json({ message: "Sesión requerida" });
  }

  const parsed = jobIdBodySchema.safeParse(req.body);
  if (!parsed.success) {
    // Zod v4: los errores viven solo en .issues
    const issue = parsed.error.issues[0];
    return res
      .status(400)
      .json({ message: issue?.message ?? "Datos inválidos" });
  }

  const created = await ApplicationModel.add(userId, parsed.data.jobId);
  if (!created) {
    return res.status(404).json({ message: "Empleo no encontrado" });
  }

  return res.status(201).json({ data: { jobId: parsed.data.jobId } });
});

// DELETE /api/applications/:jobId — quita la postulación (idempotente)
applicationsRouter.delete("/:jobId", async (req, res) => {
  const userId = await getSessionUserId(req);
  if (!userId) {
    return res.status(401).json({ message: "Sesión requerida" });
  }

  const parsed = jobIdParamsSchema.safeParse(req.params);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return res
      .status(400)
      .json({ message: issue?.message ?? "Datos inválidos" });
  }

  await ApplicationModel.remove(userId, parsed.data.jobId);
  return res.json({ data: { jobId: parsed.data.jobId } });
});
