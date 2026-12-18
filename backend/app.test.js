import { test, describe, before, after } from "node:test";
import assert from "node:assert";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import app from "./app.js";
import { db } from "./db/index.js";

// Directorio backend/ (para restaurar db/countries.json en el test T-007
// de la tabla vacía, sin pasar por un seed completo que borre empleos).
const BACKEND_DIR = path.dirname(fileURLToPath(import.meta.url));

let server;
const PORT = 3001;
const BASE_URL = `http://localhost:${PORT}`;

let createdId;
let validationId;

// Etapas B y C: sesión + ownership + rol (x-api-key fue reemplazado).
// Tres usuarios de test: el dueño escribe, el otro verifica los 403 de
// ownership y el candidate verifica los 403 de rol.
const OWNER_EMAIL = "jobs-owner-test@laburodev.dev";
const OTHER_EMAIL = "jobs-other-test@laburodev.dev";
const CANDIDATE_EMAIL = "jobs-candidate-test@laburodev.dev";
const TEST_PASSWORD = "password123";
let ownerHeaders; // { "Content-Type", Cookie } — escrituras del dueño (recruiter)
let otherHeaders; // { "Content-Type", Cookie } — recruiter no dueño
let candidateHeaders; // { "Content-Type", Cookie } — candidate sin permiso de escritura

// Limpia los usuarios de test y sus empleos. Idempotente (corridas cortadas).
async function cleanTestUsers() {
   for (const email of [OWNER_EMAIL, OTHER_EMAIL, CANDIDATE_EMAIL]) {
      const byEmail = 'SELECT id FROM "user" WHERE email = ?';
      await db.execute({
         sql: "DELETE FROM jobs WHERE user_id IN (" + byEmail + ")",
         args: [email],
      });
      await db.execute({
         sql: "DELETE FROM favorites WHERE user_id IN (" + byEmail + ")",
         args: [email],
      });
      await db.execute({
         sql: "DELETE FROM session WHERE userId IN (" + byEmail + ")",
         args: [email],
      });
      await db.execute({
         sql: "DELETE FROM account WHERE userId IN (" + byEmail + ")",
         args: [email],
      });
      await db.execute({
         sql: 'DELETE FROM "user" WHERE email = ?',
         args: [email],
      });
   }
}

async function signUp(email, role = "recruiter") {
   const response = await fetch(`${BASE_URL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
         name: "Test Jobs",
         email,
         password: TEST_PASSWORD,
         role,
      }),
   });
   assert.strictEqual(response.status, 200);
   const cookie = response.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
   assert.ok(cookie, "Debe devolver la cookie de sesión");
   return { "Content-Type": "application/json", Cookie: cookie };
}

// antes de cada test se inicia el servidor
before(async () => {
   await cleanTestUsers();

   return new Promise((resolve, reject) => {
      server = app.listen(PORT, () => resolve());
      server.on("error", reject);
   }).then(async () => {
      ownerHeaders = await signUp(OWNER_EMAIL);
      otherHeaders = await signUp(OTHER_EMAIL);
      candidateHeaders = await signUp(CANDIDATE_EMAIL, "candidate");
   });
});

// despues de cada test se cierra el servidor
after(async () => {
   await cleanTestUsers();
   if (server) {
      return new Promise((resolve, reject) => {
         server.close((err) => {
            if (err) reject(err);
            else resolve();
         });
      });
   }
});

describe("GET /jobs", () => {
   test("debe responder con 200 y un array de trabajos", async () => {
      const response = await fetch(`${BASE_URL}/jobs`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(Array.isArray(json.data), "El resultado debe ser un array");
   });

   test("debe filtrar trabajos por tecnología", async () => {
      const tech = "react";
      const response = await fetch(`${BASE_URL}/jobs?technology=${tech}`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(
         json.data.every((job) => job.data.technology.some(t => t.toLowerCase().includes(tech))),
         `Todos los trabajos deben incluir la tecnología ${tech}`,
      );
   });
});

describe("GET /jobs/:id", () => {
   test("debe devolver un trabajo existente con sus campos", async () => {
      const list = await (await fetch(`${BASE_URL}/jobs?limit=1`)).json();
      const id = list.data[0].id;

      const response = await fetch(`${BASE_URL}/jobs/${id}`);
      assert.strictEqual(response.status, 200);

      const job = await response.json();
      assert.strictEqual(job.id, id);
      assert.ok(job.title && job.company, "Debe tener título y empresa");
   });

   test("debe responder 404 con un id inexistente", async () => {
      const response = await fetch(`${BASE_URL}/jobs/no-existe`);
      assert.strictEqual(response.status, 404);

      const json = await response.json();
      assert.strictEqual(json.message, "Empleo no encontrado");
   });
});

describe("GET /jobs filtros y paginación", () => {
   test("debe buscar por texto en título o descripción", async () => {
      const text = "react";
      const response = await fetch(`${BASE_URL}/jobs?text=${text}`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(
         json.data.every(
            (job) =>
               job.title.toLowerCase().includes(text) ||
               job.content.description.toLowerCase().includes(text),
         ),
         "Todos deben coincidir con el texto buscado",
      );
   });

   test("debe filtrar por nivel", async () => {
      const level = "senior";
      const response = await fetch(`${BASE_URL}/jobs?level=${level}`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(json.data.length > 0, "Debe haber trabajos senior");
      assert.ok(
         json.data.every((job) => job.data.level.toLowerCase() === level),
         "Todos deben ser del nivel pedido",
      );
   });

   test("debe devolver total correcto con filtro", async () => {
      // Regresión del bug: el COUNT se llevaba puesto el slice(0, -2) y
      // devolvía total=0 con cualquier filtro.
      const json = await (
         await fetch(`${BASE_URL}/jobs?technology=react&limit=50`)
      ).json();
      assert.ok(json.total > 0, "El total con filtro debe ser mayor a 0");
      assert.ok(
         json.total >= json.data.length,
         "El total debe ser mayor o igual a los resultados traídos",
      );
   });

   test("debe paginar con limit y offset sin repetir", async () => {
      const page1 = await (
         await fetch(`${BASE_URL}/jobs?limit=2&offset=0`)
      ).json();
      const page2 = await (
         await fetch(`${BASE_URL}/jobs?limit=2&offset=2`)
      ).json();

      assert.strictEqual(page1.data.length, 2);
      assert.strictEqual(page1.limit, 2);
      assert.strictEqual(page2.data.length, 2);
      assert.notDeepStrictEqual(
         page1.data.map((job) => job.id),
         page2.data.map((job) => job.id),
         "Las páginas deben traer trabajos distintos",
      );
   });

   test("debe topear el limit en 50", async () => {
      const json = await (
         await fetch(`${BASE_URL}/jobs?limit=999`)
      ).json();
      assert.strictEqual(json.limit, 50);
   });

   test("debe responder 400 con limit inválido", async () => {
      const response = await fetch(`${BASE_URL}/jobs?limit=abc`);
      assert.strictEqual(response.status, 400);
   });

   test("debe responder 404 en rutas desconocidas", async () => {
      const response = await fetch(`${BASE_URL}/no-existe`);
      assert.strictEqual(response.status, 404);
   });
});

describe("GET /jobs/options", () => {
   test("debe devolver tecnologías, ubicaciones y niveles distintos", async () => {
      const response = await fetch(`${BASE_URL}/jobs/options`);
      assert.strictEqual(response.status, 200);

      const options = await response.json();
      assert.ok(Array.isArray(options.technologies) && options.technologies.length > 0, "tecnologías");
      assert.ok(Array.isArray(options.locations) && options.locations.length > 0, "ubicaciones");
      assert.ok(!options.locations.includes("Remoto"), "Remoto ya no es ubicación");
      assert.ok(Array.isArray(options.levels) && options.levels.includes("senior"), "niveles");
      assert.strictEqual(new Set(options.locations).size, options.locations.length, "sin duplicados");
   });
});

describe("Filtros exactos", () => {
   test("technology=java no debe devolver javascript", async () => {
      const java = await (await fetch(`${BASE_URL}/jobs?technology=java&limit=50`)).json();
      assert.ok(java.data.every((job) => job.data.technology.includes("java")), "solo tecnología exacta");

      const js = await (await fetch(`${BASE_URL}/jobs?technology=javascript&limit=50`)).json();
      assert.ok(js.data.length > 0, "javascript sí debe devolver resultados");
   });

   test("location=Argentina solo debe devolver Argentina", async () => {
      const json = await (await fetch(`${BASE_URL}/jobs?location=Argentina&limit=50`)).json();
      assert.ok(json.data.length > 0, "Argentina debe devolver resultados");
      assert.ok(json.data.every((job) => job.location === "Argentina"));
   });
});

describe("POST /jobs", () => {
   test("debe crear con 201 y devolver el trabajo", async () => {
      const body = {
         title: "QA Manual Tester",
         company: "ACME Corp",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         location: "Argentina",
         data: { technology: ["qa"], mode: "remoto", level: "junior" },
         content: { description: "Testing web apps", responsibilities: ["Test"], requirements: ["JS"], about: "Good company" }
      };
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(body),
      });
      assert.strictEqual(response.status, 201);

      const job = await response.json();
      assert.ok(job.id, "Debe tener id generado");
      assert.strictEqual(job.title, body.title);
      assert.strictEqual(job.company, body.company);
      createdId = job.id;
   });

   test("debe responder 400 sin campos obligatorios", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({}),
      });
      assert.strictEqual(response.status, 400);
   });
});

describe("PUT /jobs/:id", () => {
   let putId;
   before(async () => {
      const body = {
         title: "Test Job for PUT",
         company: "Test Corp",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         location: "Argentina",
         data: { technology: ["qa"], mode: "remoto", level: "junior" },
         content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
      };
      const res = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(body),
      });
      const job = await res.json();
      putId = job.id;
   });

   after(async () => {
      // Limpieza: no dejar filas de test en la DB local
      await fetch(`${BASE_URL}/jobs/${putId}`, {
         method: "DELETE",
         headers: { ...ownerHeaders },
      });
   });

   test("debe reemplazar con 200", async () => {
      const body = {
         title: "QA Automatizador Senior",
         company: "ACME Corp",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         location: "Argentina",
         data: { technology: ["qa", "selenium"], mode: "remoto", level: "senior" },
         content: { description: "Automated testing", responsibilities: ["Write tests"], requirements: ["Python"], about: "Great place" }
      };
      const response = await fetch(`${BASE_URL}/jobs/${putId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(body),
      });
      assert.strictEqual(response.status, 200);

      const job = await response.json();
      assert.strictEqual(job.id, putId);
      assert.strictEqual(job.title, body.title);
      assert.strictEqual(job.data.level, "senior");
   });

   test("debe responder 400 si faltan campos", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ title: "Incompleto" }),
      });
      assert.strictEqual(response.status, 400);
   });

   test("debe responder 404 con un id inexistente", async () => {
      const response = await fetch(`${BASE_URL}/jobs/no-existe`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Xyz Developer",
            company: "X Corp",
            location: "Argentina",
            data: { technology: ["x"], mode: "remoto", level: "junior" },
            content: { description: "Dev", responsibilities: ["Code"], requirements: ["JS"], about: "About" }
         }),
      });
      assert.strictEqual(response.status, 404);
   });
});

describe("PATCH /jobs/:id", () => {
   let patchId;
   before(async () => {
      const body = {
         title: "Test Job for PATCH",
         company: "Test Corp",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         location: "Argentina",
         data: { technology: ["react"], mode: "remoto", level: "junior" },
         content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
      };
      const res = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(body),
      });
      const job = await res.json();
      patchId = job.id;
   });

   after(async () => {
      // Limpieza: no dejar filas de test en la DB local
      await fetch(`${BASE_URL}/jobs/${patchId}`, {
         method: "DELETE",
         headers: { ...ownerHeaders },
      });
   });

   test("debe actualizar solo lo enviado", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${patchId}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ title: "QA Solo Título Actualizado" }),
      });
      assert.strictEqual(response.status, 200);

      const job = await response.json();
      assert.strictEqual(job.title, "QA Solo Título Actualizado");
      assert.strictEqual(job.company, "Test Corp", "Lo no enviado se conserva");
   });

   test("debe responder 400 sin nada para actualizar", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({}),
      });
      assert.strictEqual(response.status, 400);
   });

   test("debe responder 404 con un id inexistente", async () => {
      const response = await fetch(`${BASE_URL}/jobs/no-existe`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ title: "Xyz" }),
      });
      assert.strictEqual(response.status, 404);
   });
});

describe("validaciones zod", () => {
   test("POST debe responder 400 si el título es muy corto", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "QA",
            company: "ACME",
            location: "Argentina",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
         }),
      });
      assert.strictEqual(response.status, 400);

      const json = await response.json();
      assert.strictEqual(
         json.message,
         "El título debe tener al menos 3 caracteres",
      );
   });

   test("POST debe responder 400 sin tecnologías", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "QA Manual",
            company: "ACME",
            location: "Argentina",
            data: { technology: [], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
         }),
      });
      assert.strictEqual(response.status, 400);
   });

   test("POST debe responder 400 con un nivel inválido", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "QA Manual",
            company: "ACME",
            location: "Argentina",
            data: { technology: ["qa"], mode: "remoto", level: "mid" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
         }),
      });
      assert.strictEqual(response.status, 400);
   });

   test("POST debe ignorar campos desconocidos", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "QA Manual Tester",
            company: "ACME",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            location: "Argentina",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
            hack: "campo extra",
         }),
      });
      assert.strictEqual(response.status, 201);

      const job = await response.json();
      assert.ok(!("hack" in job), "Los campos extra no se guardan");
      validationId = job.id;
   });

   test("PUT valida location obligatoria: 400 sin ella, 200 con ella", async () => {
      const base = {
         title: "QA Manual Updated",
         company: "ACME",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         data: { technology: ["qa"], mode: "remoto", level: "junior" },
         content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" }
      };
      const sinLocation = await fetch(`${BASE_URL}/jobs/${validationId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(base),
      });
      assert.strictEqual(sinLocation.status, 400);

      const conLocation = await fetch(`${BASE_URL}/jobs/${validationId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ ...base, location: "Argentina" }),
      });
      assert.strictEqual(conLocation.status, 200);
   });

   test("PATCH debe aceptar data parcial anidada", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${validationId}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ data: { level: "senior" } }),
      });
      assert.strictEqual(response.status, 200);

      const job = await response.json();
      assert.strictEqual(job.data.level, "senior");
      assert.strictEqual(job.title, "QA Manual Updated", "Lo no enviado se conserva");
   });

   test("PATCH debe responder 400 con un título inválido", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${validationId}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ title: "x" }),
      });
      assert.strictEqual(response.status, 400);
   });

   test("DELETE debe limpiar el trabajo de validación", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${validationId}`, {
         method: "DELETE",
         headers: { ...ownerHeaders },
      });
      assert.strictEqual(response.status, 204);
   });
});

describe("Campos nuevos: apply, salary, logo y tipo de contrato", () => {
   let jobId;

   after(async () => {
      if (!jobId) return;
      await fetch(`${BASE_URL}/jobs/${jobId}`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
   });

   test("POST responde 400 sin ninguna vía de postulación", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Sin vías",
            company: "ACME",
            location: "Argentina",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      assert.strictEqual(response.status, 400);
      const json = await response.json();
      assert.strictEqual(
         json.message,
         "Completá al menos una vía de postulación: link, WhatsApp o email",
      );
   });

   test("POST responde 400 con un link inválido", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Link raro",
            company: "ACME",
            location: "Argentina",
            apply: { url: "no-es-url", whatsapp: "", email: "" },
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      assert.strictEqual(response.status, 400);
      const json = await response.json();
      assert.strictEqual(
         json.message,
         "El link de postulación debe ser una URL válida (http/https)",
      );
   });

   test("POST crea con WhatsApp como única vía y responde los campos nuevos", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Empleo con WhatsApp",
            company: "ACME",
            location: "Argentina",
            apply: { url: "", whatsapp: "+54 9 11 5555-5555", email: "" },
            companyUrl: "https://example.com",
            salary: { currency: "USD", from: 2500, to: 3500 },
            data: {
               technology: ["qa"],
               mode: "remoto",
               level: "senior",
               employmentType: "full-time",
            },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      const text = await response.text();
      assert.strictEqual(response.status, 201, text);
      const job = JSON.parse(text);
      jobId = job.id;

      assert.strictEqual(job.apply.whatsapp, "+54 9 11 5555-5555");
      assert.strictEqual(job.apply.url, null);
      assert.strictEqual(job.companyUrl, "https://example.com");
      assert.deepStrictEqual(job.salary, {
         currency: "USD",
         from: 2500,
         to: 3500,
      });
      assert.strictEqual(job.data.employmentType, "full-time");
   });

   test("GET devuelve los campos nuevos y PUT permite vaciarlos", async () => {
      const get = await (await fetch(`${BASE_URL}/jobs/${jobId}`)).json();
      assert.strictEqual(get.apply.whatsapp, "+54 9 11 5555-5555");

      const put = await fetch(`${BASE_URL}/jobs/${jobId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Empleo con email",
            company: "ACME",
            location: "Argentina",
            apply: { url: "", whatsapp: "", email: "rrhh@example.com" },
            salary: null,
            companyUrl: "",
            data: {
               technology: ["qa"],
               mode: "remoto",
               level: "senior",
               employmentType: "",
            },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      const putText = await put.text();
      assert.strictEqual(put.status, 200, putText);
      const job = JSON.parse(putText);

      assert.strictEqual(job.apply.email, "rrhh@example.com", "nueva vía");
      assert.strictEqual(job.apply.whatsapp, null, "vía anterior vaciada");
      assert.strictEqual(job.salary, null, "salario vaciado");
      assert.strictEqual(job.companyUrl, null, "sitio web vaciado");
      assert.strictEqual(job.data.employmentType, null, "tipo vaciado");
   });

   test("POST responde 400 con un rango salarial invertido", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title: "Rango raro",
            company: "ACME",
            location: "Argentina",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            salary: { currency: "USD", from: 3000, to: 2000 },
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      assert.strictEqual(response.status, 400);
      const json = await response.json();
      assert.strictEqual(
         json.message,
         "El salario máximo debe ser mayor o igual al mínimo",
      );
   });
});

describe("DELETE /jobs/:id", () => {
   test("debe borrar con 204 y el trabajo deja de existir", async () => {
      const deleted = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "DELETE",
         headers: { ...ownerHeaders },
      });
      assert.strictEqual(deleted.status, 204);

      const response = await fetch(`${BASE_URL}/jobs/${createdId}`);
      assert.strictEqual(response.status, 404);
   });

   test("debe responder 404 con un id inexistente", async () => {
      const response = await fetch(`${BASE_URL}/jobs/no-existe`, {
         method: "DELETE",
         headers: { ...ownerHeaders },
      });
      assert.strictEqual(response.status, 404);
   });
});

describe("GET /ai/summary/:id - [AI]", () => {
   let validJobId;

   before(async () => {
      const list = await (await fetch(`${BASE_URL}/jobs?limit=1`)).json();
      validJobId = list.data[0].id;
   });

   test("debe responder 200 y stream de texto con resumen", async () => {
      const response = await fetch(`${BASE_URL}/ai/summary/${validJobId}`);
      assert.strictEqual(response.status, 200);
      assert.strictEqual(
         response.headers.get("content-type"),
         "text/plain; charset=utf-8",
      );

      const text = await response.text();
      assert.ok(text.length > 0, "Debe devolver contenido");
      assert.ok(
         /tech|senior|developer|software|javascript|react/i.test(text),
         "Resumen debe contener palabras clave del trabajo",
      );
   });

   test("debe responder 404 con id inexistente", async () => {
      const response = await fetch(`${BASE_URL}/ai/summary/no-existe`);
      assert.strictEqual(response.status, 400); // Zod validation UUID
      const json = await response.json();
      assert.ok(json.message);
   });

   test("debe responder 404 con UUID válido pero trabajo no existe", async () => {
      const fakeUuid = "00000000-0000-0000-0000-000000000000";
      const response = await fetch(`${BASE_URL}/ai/summary/${fakeUuid}`);
      assert.strictEqual(response.status, 404);
      const json = await response.json();
      assert.strictEqual(json.message, "Empleo no encontrado");
   });

   test("debe incluir headers de rate limit", async () => {
      const response = await fetch(`${BASE_URL}/ai/summary/${validJobId}`);
      assert.ok(response.headers.get("ratelimit"), "Header RateLimit presente");
      assert.ok(
         response.headers.get("ratelimit-policy"),
         "Header RateLimit-Policy presente",
      );
   });
});

describe("Autorización por sesión (Etapa B)", () => {
   test("POST, PUT, PATCH y DELETE responden 401 sin sesión", async () => {
      const post = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
            title: "Sin sesión",
            company: "ACME",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(post.status, 401);

      const put = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "PUT",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
            title: "Sin sesión",
            company: "ACME",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(put.status, 401);

      const patch = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({ title: "Sin sesión" }),
      });
      assert.strictEqual(patch.status, 401);

      const del = await fetch(`${BASE_URL}/jobs/${createdId}`, {
         method: "DELETE",
      });
      assert.strictEqual(del.status, 401);
   });

   test("debe dejar GET abierto sin sesión", async () => {
      const response = await fetch(`${BASE_URL}/jobs`);
      assert.strictEqual(response.status, 200);
   });

   test("POST con sesión asigna user_id del dueño en la respuesta", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: ownerHeaders,
         body: JSON.stringify({
            title: "Job con dueño",
            company: "ACME",
            location: "Argentina",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      assert.strictEqual(response.status, 201);

      const job = await response.json();
      assert.ok(job.userId, "Debe devolver userId asignado por el servidor");
      createdId = job.id;
   });
});

describe("Ownership: solo el dueño edita/borra (Etapa B)", () => {
   let seedJobId; // empleo del seed (user_id NULL) — solo lectura
   let ownerJobId;

   before(async () => {
      // Empleo del seed: cualquiera de la DB que no tenga dueño.
      const list = await (await fetch(`${BASE_URL}/jobs?limit=50`)).json();
      const seedJob = list.data.find((job) => !job.userId);
      assert.ok(seedJob, "Debe existir al menos un empleo del seed sin user_id");
      seedJobId = seedJob.id;

      // Empleo del dueño: creado con la sesión del owner.
      const res = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: ownerHeaders,
         body: JSON.stringify({
            title: "Empleo del dueño",
            company: "Owner Corp",
            location: "Argentina",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            data: { technology: ["react"], mode: "remoto", level: "senior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      const job = await res.json();
      ownerJobId = job.id;
   });

   after(async () => {
      // Limpieza: el dueño borra su empleo (si el fix ya está aplicado)
      await fetch(`${BASE_URL}/jobs/${ownerJobId}`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
   });

   test("GET /jobs/:id devuelve userId (string | null)", async () => {
      const seed = await (await fetch(`${BASE_URL}/jobs/${seedJobId}`)).json();
      assert.strictEqual(seed.userId, null, "El seed no tiene dueño");

      const owned = await (await fetch(`${BASE_URL}/jobs/${ownerJobId}`)).json();
      assert.ok(typeof owned.userId === "string", "El empleo creado tiene dueño");
   });

   test("PUT de empleo ajeno responde 403", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${ownerJobId}`, {
         method: "PUT",
         headers: otherHeaders,
         body: JSON.stringify({
            title: "Intento ajeno",
            company: "Hack Corp",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(response.status, 403);
   });

   test("PUT de empleo del seed (sin dueño) responde 403", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${seedJobId}`, {
         method: "PUT",
         headers: ownerHeaders,
         body: JSON.stringify({
            title: "Intento sobre seed",
            company: "Hack Corp",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(response.status, 403);
   });

   test("DELETE de empleo ajeno responde 403", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${ownerJobId}`, {
         method: "DELETE",
         headers: otherHeaders,
      });
      assert.strictEqual(response.status, 403);
   });

   test("DELETE de empleo del seed responde 403", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${seedJobId}`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
      assert.strictEqual(response.status, 403);
   });

   test("PATCH de empleo ajeno responde 403", async () => {
      const response = await fetch(`${BASE_URL}/jobs/${ownerJobId}`, {
         method: "PATCH",
         headers: otherHeaders,
         body: JSON.stringify({ title: "Intento patch ajeno" }),
      });
      assert.strictEqual(response.status, 403);
   });

   test("PUT y DELETE con id inexistente responden 404 (con sesión)", async () => {
      const put = await fetch(`${BASE_URL}/jobs/no-existe`, {
         method: "PUT",
         headers: ownerHeaders,
         body: JSON.stringify({
            title: "Xyz",
            company: "X",
            data: { technology: ["x"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(put.status, 404);

      const del = await fetch(`${BASE_URL}/jobs/no-existe`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
      assert.strictEqual(del.status, 404);
   });
});


describe("Roles: solo recruiter publica y administra (Etapa C)", () => {
   const ROLE_MESSAGE = "Se necesita rol recruiter para publicar empleos";
   const OWNERSHIP_MESSAGE = "No autorizado para modificar este empleo";
   const CANDIDATE_TITLE = "T005 intento de publicación de candidate";

   async function countWithTitle(title) {
      const result = await db.execute({
         sql: "SELECT count(*) AS total FROM jobs WHERE title = ?",
         args: [title],
      });
      return Number(result.rows[0].total);
   }

   async function createAsRecruiter(title) {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({
            title,
            company: "Owner Corp",
            location: "Argentina",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            data: { technology: ["react"], mode: "remoto", level: "senior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      const text = await response.text();
      assert.strictEqual(response.status, 201, text);
      return JSON.parse(text);
   }

   test("candidate con sesión no puede publicar y no inserta fila", async () => {
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({
            title: CANDIDATE_TITLE,
            company: "Candidate Corp",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(response.status, 403);
      const json = await response.json();
      assert.strictEqual(json.message, ROLE_MESSAGE);
      assert.strictEqual(
         await countWithTitle(CANDIDATE_TITLE),
         0,
         "Un candidate no debe insertar empleos",
      );
   });

   test("candidate no puede editar ni borrar un empleo ajeno", async () => {
      const job = await createAsRecruiter("T005 empleo para intentos de candidate");
      try {
         const put = await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...candidateHeaders },
            body: JSON.stringify({
               title: "T005 overwrite",
               company: "Candidate Corp",
               data: { technology: ["qa"], mode: "remoto", level: "junior" },
            }),
         });
         assert.strictEqual(put.status, 403);
         assert.strictEqual((await put.json()).message, ROLE_MESSAGE);

         const patch = await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...candidateHeaders },
            body: JSON.stringify({ title: "T005 patch" }),
         });
         assert.strictEqual(patch.status, 403);
         assert.strictEqual((await patch.json()).message, ROLE_MESSAGE);

         const del = await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "DELETE",
            headers: candidateHeaders,
         });
         assert.strictEqual(del.status, 403);
         assert.strictEqual((await del.json()).message, ROLE_MESSAGE);

         const stillThere = await fetch(`${BASE_URL}/jobs/${job.id}`);
         assert.strictEqual(stillThere.status, 200, "El empleo no debe borrarse");
      } finally {
         await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "DELETE",
            headers: ownerHeaders,
         });
      }
   });

   test("recruiter publica, edita y borra sus propios empleos", async () => {
      const job = await createAsRecruiter("T005 recruiter publica y administra");
      const owner = await db.execute({
         sql: 'SELECT id FROM "user" WHERE email = ?',
         args: [OWNER_EMAIL],
      });
      assert.strictEqual(job.userId, owner.rows[0].id);

      const patch = await fetch(`${BASE_URL}/jobs/${job.id}`, {
         method: "PATCH",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify({ title: "T005 recruiter editó" }),
      });
      assert.strictEqual(patch.status, 200);
      assert.strictEqual((await patch.json()).title, "T005 recruiter editó");

      const del = await fetch(`${BASE_URL}/jobs/${job.id}`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
      assert.strictEqual(del.status, 204);
   });

   test("recruiter no dueño recibe 403 de ownership, no de rol", async () => {
      const job = await createAsRecruiter("T005 empleo ajeno para recruiter");
      try {
         const response = await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...otherHeaders },
            body: JSON.stringify({ title: "T005 intento ajeno" }),
         });
         assert.strictEqual(response.status, 403);
         assert.strictEqual((await response.json()).message, OWNERSHIP_MESSAGE);
      } finally {
         await fetch(`${BASE_URL}/jobs/${job.id}`, {
            method: "DELETE",
            headers: ownerHeaders,
         });
      }
   });

   test("la lectura sigue abierta para candidate y para anónimos", async () => {
      const anonymous = await fetch(`${BASE_URL}/jobs?limit=1`);
      assert.strictEqual(anonymous.status, 200);

      const loggedIn = await fetch(`${BASE_URL}/jobs?limit=1`, {
         headers: candidateHeaders,
      });
      assert.strictEqual(loggedIn.status, 200);
   });
});

describe("Perfil: candidate puede pasar a recruiter (Etapa C)", () => {
   test("update-user con role persiste y habilita la publicación", async () => {
      const updated = await fetch(`${BASE_URL}/api/auth/update-user`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({ name: "Test Jobs", role: "recruiter" }),
      });
      assert.strictEqual(updated.status, 200, await updated.text());

      const session = await (await fetch(`${BASE_URL}/api/auth/get-session`, {
         headers: candidateHeaders,
      })).json();
      assert.strictEqual(session.user.role, "recruiter");

      const published = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({
            title: "T005 candidate ascendido",
            company: "New Recruiter Corp",
            location: "Argentina",
            apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
            content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
         }),
      });
      assert.strictEqual(published.status, 201);
      const job = await published.json();
      assert.strictEqual(job.userId, session.user.id);

      await fetch(`${BASE_URL}/jobs/${job.id}`, {
         method: "DELETE",
         headers: candidateHeaders,
      });
   });

   test("update-user puede volver a candidate (rol simétrico) y bloquea publicar", async () => {
      // Estado inicial idempotente: recruiter (el test anterior lo deja así).
      const up = await fetch(`${BASE_URL}/api/auth/update-user`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({ name: "Test Jobs", role: "recruiter" }),
      });
      assert.strictEqual(up.status, 200, await up.text());

      const down = await fetch(`${BASE_URL}/api/auth/update-user`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({ name: "Test Jobs", role: "candidate" }),
      });
      assert.strictEqual(down.status, 200, await down.text());

      const session = await (await fetch(`${BASE_URL}/api/auth/get-session`, {
         headers: candidateHeaders,
      })).json();
      assert.strictEqual(session.user.role, "candidate");

      // Bajado a candidate ya no publica: el server responde 403 de rol.
      const published = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...candidateHeaders },
         body: JSON.stringify({
            title: "T005 candidate bajado no publica",
            company: "Downgrade Corp",
            data: { technology: ["qa"], mode: "remoto", level: "junior" },
         }),
      });
      assert.strictEqual(published.status, 403);
      assert.match((await published.json()).message, /recruiter/);
   });
});

// ---------------------------------------------------------------------------
// T-006 — Vistas propias: Publicaciones (mine) y Favoritos (ids)
// Escenarios Gherkin de la Sección 2 de memory/T-006-vistas-publicaciones-
// y-favoritos.md (contrato aprobado por Santiago).
// Nota: el setup de empleos se hace por DB (no por POST) para no gastar
// requests del rate limit general (100 req/15 min) que comparte toda la
// suite en un mismo proceso. La creación por API ya está cubierta arriba.
// ---------------------------------------------------------------------------

async function userIdByEmail(email) {
   const result = await db.execute({
      sql: 'SELECT id FROM "user" WHERE email = ?',
      args: [email],
   });
   return result.rows[0].id;
}

// Empleo con dueño listo para los escenarios de mine/ids (mismas columnas
// que inserta db/seed.ts).
async function insertJobAs(userId, title, technology) {
   const id = crypto.randomUUID();
   await db.execute({
      sql: `INSERT INTO jobs (id, title, company, location, level, modality, technology, description, responsibilities, requirements, about, user_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
         id,
         title,
         "T006 Corp",
         "Argentina",
         "senior",
         "remoto",
         JSON.stringify(technology),
         "Empleo de test T-006",
         "[]",
         "[]",
         "",
         userId,
      ],
   });
   return id;
}

// Borra todos los empleos de un usuario de test (conteos deterministas).
async function deleteJobsOf(email) {
   const byEmail = 'SELECT id FROM "user" WHERE email = ?';
   await db.execute({
      sql: "DELETE FROM jobs WHERE user_id IN (" + byEmail + ")",
      args: [email],
   });
}

describe("GET /jobs?mine=true (T-006 Publicaciones)", () => {
   let ownerId;
   let mineReactId;
   let mineQaId;
   let ajenoId;

   before(async () => {
      // Estado determinístico: los empleos que hayan quedado de los
      // describes anteriores de esta corrida no deben entrar en los conteos.
      for (const email of [OWNER_EMAIL, OTHER_EMAIL, CANDIDATE_EMAIL]) {
         await deleteJobsOf(email);
      }

      ownerId = await userIdByEmail(OWNER_EMAIL);
      const otherId = await userIdByEmail(OTHER_EMAIL);

      // Dado: publiqué 2 empleos (1 react, 1 qa) + 1 ajeno de otro recruiter.
      mineReactId = await insertJobAs(ownerId, "T006 mine react", ["react"]);
      mineQaId = await insertJobAs(ownerId, "T006 mine qa", ["qa"]);
      ajenoId = await insertJobAs(otherId, "T006 ajeno react", ["react"]);
   });

   after(async () => {
      // Limpieza: no dejar filas de test en la DB local
      for (const id of [mineReactId, mineQaId, ajenoId]) {
         if (typeof id === "string") {
            await db.execute({
               sql: "DELETE FROM jobs WHERE id = ?",
               args: [id],
            });
         }
      }
   });

   test("recruiter con sesión ve solo sus 2 empleos (sin ajenos ni del seed)", async () => {
      const response = await fetch(`${BASE_URL}/jobs?mine=true`, {
         headers: ownerHeaders,
      });
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.strictEqual(json.total, 2, "Solo sus 2 empleos, ni seed ni ajenos");
      assert.deepStrictEqual(
         json.data.map((job) => job.id).sort(),
         [mineReactId, mineQaId].sort(),
      );
      assert.ok(
         json.data.every((job) => job.userId === ownerId),
         "Todos los resultados deben ser suyos",
      );
      assert.ok(
         !json.data.some((job) => job.id === ajenoId),
         "El empleo del otro recruiter no debe aparecer",
      );
   });

   test("mine=true sin sesión responde 401 con Sesión requerida", async () => {
      const response = await fetch(`${BASE_URL}/jobs?mine=true`);
      assert.strictEqual(response.status, 401);

      const json = await response.json();
      assert.strictEqual(json.message, "Sesión requerida");
   });

   test("GET /jobs sin mine ni ids sigue devolviendo todos los empleos (incluye seed)", async () => {
      // Invariante del contrato: sin mine ni ids el endpoint es idéntico al
      // actual (público, todos los empleos).
      const response = await fetch(`${BASE_URL}/jobs?limit=50`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(json.total > 2, "No debe estar filtrado a los míos");
      assert.ok(
         json.data.some((job) => job.userId === null),
         "Debe incluir los empleos del seed",
      );
   });

   test("mine=true aplica limit, offset y filtro sobre sus propios empleos", async () => {
      const response = await fetch(
         `${BASE_URL}/jobs?mine=true&technology=react&limit=1&offset=0`,
         { headers: ownerHeaders },
      );
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.strictEqual(
         json.total,
         1,
         "El total es solo de sus empleos react (el seed tiene 9)",
      );
      assert.strictEqual(json.data.length, 1);
      assert.strictEqual(json.data[0].id, mineReactId);
      assert.strictEqual(json.limit, 1);
      assert.strictEqual(json.offset, 0);

      const page2 = await fetch(
         `${BASE_URL}/jobs?mine=true&technology=react&limit=1&offset=1`,
         { headers: ownerHeaders },
      );
      assert.strictEqual(page2.status, 200);

      const json2 = await page2.json();
      assert.strictEqual(json2.total, 1, "El total se mantiene en la página 2");
      assert.deepStrictEqual(json2.data, []);
   });

   test("mine=true combinado con ids responde 400", async () => {
      const response = await fetch(
         `${BASE_URL}/jobs?mine=true&ids=${mineReactId},${mineQaId}`,
         { headers: ownerHeaders },
      );
      assert.strictEqual(response.status, 400);

      const json = await response.json();
      assert.strictEqual(json.message, "No se pueden combinar mine e ids");
   });

   test("candidate con mine=true solo ve los suyos (hoy: ninguno)", async () => {
      // El rol no se exige en el backend: el candidate solo vería los suyos
      // y hoy no publicó ninguno.
      const response = await fetch(`${BASE_URL}/jobs?mine=true`, {
         headers: candidateHeaders,
      });
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.strictEqual(json.total, 0, "El candidate no publicó empleos");
      assert.deepStrictEqual(json.data, []);
   });

   test("mine con valor distinto de true se ignora (comportamiento intacto)", async () => {
      const response = await fetch(`${BASE_URL}/jobs?mine=false`, {
         headers: ownerHeaders,
      });
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.ok(json.total > 2, "Sin mine=true no se filtra por dueño");
      assert.ok(
         json.data.some((job) => job.userId === null),
         "Debe incluir los empleos del seed",
      );
   });
});

describe("GET /jobs?ids= (T-006 Favoritos)", () => {
   let favIds; // [reactA, reactB, qa] — los 3 empleos marcados como favoritos

   before(async () => {
      const ownerId = await userIdByEmail(OWNER_EMAIL);

      // Dado: 3 empleos (2 react, 1 qa) para marcar como favoritos.
      const reactA = await insertJobAs(ownerId, "T006 fav react a", ["react"]);
      const reactB = await insertJobAs(ownerId, "T006 fav react b", ["react"]);
      const qa = await insertJobAs(ownerId, "T006 fav qa", ["qa"]);
      favIds = [reactA, reactB, qa];

      // Dado: marqué los 3 como favoritos con la sesión del usuario.
      for (const jobId of favIds) {
         const response = await fetch(`${BASE_URL}/api/favorites`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...ownerHeaders },
            body: JSON.stringify({ jobId }),
         });
         const text = await response.text();
         assert.strictEqual(response.status, 201, text);
      }
   });

   after(async () => {
      // Limpieza: empleos de test (los favoritos los limpia cleanTestUsers)
      for (const jobId of favIds ?? []) {
         if (typeof jobId === "string") {
            await db.execute({
               sql: "DELETE FROM jobs WHERE id = ?",
               args: [jobId],
            });
         }
      }
   });

   // Las consultas de ids van SIN cookie a propósito: el endpoint no
   // requiere sesión (los empleos son públicos; el filtrado lo hace el
   // cliente con sus ids).

   test("ids de 3 favoritos con filtro que descarta 1 → 200, total 2 y solo esos 2", async () => {
      const response = await fetch(
         `${BASE_URL}/jobs?ids=${favIds.join(",")}&technology=react`,
      );
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.strictEqual(json.total, 2);
      assert.deepStrictEqual(
         json.data.map((job) => job.id).sort(),
         [favIds[0], favIds[1]].sort(),
      );
   });

   test("ids vacío → 200 con página vacía (data [] y total 0)", async () => {
      const response = await fetch(`${BASE_URL}/jobs?ids=`);
      assert.strictEqual(response.status, 200);

      const json = await response.json();
      assert.deepStrictEqual(json.data, []);
      assert.strictEqual(json.total, 0);
      assert.strictEqual(typeof json.limit, "number");
      assert.strictEqual(typeof json.offset, "number");
   });

   test("id que no es UUID → 400 con el mensaje de Zod", async () => {
      const response = await fetch(`${BASE_URL}/jobs?ids=no-es-uuid`);
      assert.strictEqual(response.status, 400);

      const json = await response.json();
      assert.strictEqual(json.message, "ID de empleo inválido");
   });

   test("más de 100 ids → 400 con el mensaje de Zod", async () => {
      const manyIds = Array.from(
         { length: 101 },
         () => crypto.randomUUID(),
      ).join(",");
      const response = await fetch(`${BASE_URL}/jobs?ids=${manyIds}`);
      assert.strictEqual(response.status, 400);

      const json = await response.json();
      assert.strictEqual(json.message, "Máximo 100 ids");
   });
});

// ---------------------------------------------------------------------------
// T-007 — GET /jobs/countries: países en español para el form de publicación.
// Escenarios Gherkin de la Sección 2 de memory/T-007-publicar-empleo-
// seleccionables-chips-items.md (contrato aprobado por Santiago).
// Nota de rate limit: la suite ya gasta ~93/100 requests por corrida, así que
// hay UNA sola petición en el before() compartida por la mayoría de los tests
// (más 2 puntuales) → ~96/100. El estado de la tabla se restaura al final
// desde db/countries.json (sin tocar jobs) para no romper el resto de la suite.
// ---------------------------------------------------------------------------

describe("GET /jobs/countries (T-007)", () => {
   // Los 6 países que ya usan los empleos de jobs.json (siguen seleccionables).
   const PAISES_DEL_SEED = [
      "Argentina",
      "Chile",
      "Colombia",
      "España",
      "México",
      "Perú",
   ];

   let response;
   let rawBody;
   let body;

   before(async () => {
      // Sin cookie de sesión a propósito: el endpoint debe ser público
      // (lectura abierta, igual que GET /jobs/options).
      response = await fetch(`${BASE_URL}/jobs/countries`);
      rawBody = await response.text();
      try {
         body = JSON.parse(rawBody);
      } catch {
         body = undefined;
      }
   });

   test("responde 200 con un array bare de strings (sin sesión)", async () => {
      assert.strictEqual(
         response.status,
         200,
         `Status ${response.status}: ${rawBody}`,
      );
      assert.ok(
         Array.isArray(body),
         `Debe ser un array bare, no un objeto Job ni { data: … } (recibido: ${rawBody})`,
      );
      assert.ok(
         body.every((nombre) => typeof nombre === "string"),
         "Todos los elementos deben ser strings",
      );
      assert.ok(!("data" in body), "No debe envolver la respuesta en { data: … }");
      assert.ok(!("id" in body), "No debe parecer un objeto Job");
   });

   test("está ordenado alfabéticamente (localeCompare es), sin duplicados y con al menos 190 países", async () => {
      assert.ok(Array.isArray(body), `Recibido: ${rawBody}`);
      // Si ordenara por codepoint, "Túnez" iría después de "Turquía" y
      // "México" después de "Micronesia": el sort con localeCompare("es")
      // es el que el contrato exige.
      assert.deepStrictEqual(
         body,
         [...body].sort((a, b) => a.localeCompare(b, "es")),
         "Debe estar ordenado con localeCompare(b, \"es\")",
      );
      assert.strictEqual(
         new Set(body).size,
         body.length,
         "Sin duplicados",
      );
      assert.ok(
         body.length >= 190,
         `Debe traer al menos 190 países (trajo ${body.length})`,
      );
   });

   test("incluye los 6 países que ya usan los empleos existentes", async () => {
      assert.ok(Array.isArray(body), `Recibido: ${rawBody}`);
      for (const pais of PAISES_DEL_SEED) {
         assert.ok(body.includes(pais), `Falta "${pais}" en la lista`);
      }
   });

   test("tiene Cache-Control: public, max-age=3600", async () => {
      assert.strictEqual(
         response.headers.get("cache-control"),
         "public, max-age=3600",
      );
   });

   test("alias same-origin /api/jobs/countries responde igual", async () => {
      const alias = await fetch(`${BASE_URL}/api/jobs/countries`);
      assert.strictEqual(alias.status, 200);
      assert.strictEqual(
         alias.headers.get("cache-control"),
         "public, max-age=3600",
      );
      const json = await alias.json();
      assert.deepStrictEqual(
         json,
         body,
         "El alias /api/jobs/countries debe devolver exactamente el mismo array",
      );
   });

   test("regresión: la ruta /countries no cae en GET /jobs/:id (404 'Empleo no encontrado')", async () => {
      // Sin la ruta registrada ANTES de /:id, "countries" se toma como id.
      const es404DeId =
         response.status === 404 &&
         body?.message === "Empleo no encontrado";
      assert.ok(
         !es404DeId,
         "GET /jobs/countries debe estar registrada antes de /:id (hoy responde 404 'Empleo no encontrado')",
      );
   });

   test("200 con [] si la tabla countries está vacía (migrate sin seed)", async () => {
      const datasetPath = path.join(BACKEND_DIR, "db", "countries.json");
      try {
         // Dado: la tabla existe pero sin filas (solo esquema, sin seed).
         await db.execute("DELETE FROM countries");

         const vacia = await fetch(`${BASE_URL}/jobs/countries`);
         const texto = await vacia.text();
         assert.strictEqual(vacia.status, 200, texto);
         assert.deepStrictEqual(
            JSON.parse(texto),
            [],
            "Con la tabla vacía debe responder 200 con []",
         );
      } finally {
         // Restaura el dataset completo sin tocar jobs. Solo existe en GREEN:
         // si falta countries.json se conserva el error original del test
         // (sin return dentro del finally, que lo tragaria).
         if (fs.existsSync(datasetPath)) {
            const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf-8"));
            for (const pais of dataset) {
               await db.execute({
                  sql: "INSERT OR REPLACE INTO countries (code, name) VALUES (?, ?)",
                  args: [pais.code, pais.name],
               });
            }
         }
      }
   });
});

describe("GET /jobs?sort=recent (Home últimos)", () => {
   let recentId;

   before(async () => {
      const body = {
         title: "Sort Recent Probe",
         company: "Sort Corp",
         location: "Argentina",
         apply: { url: "https://example.com/oferta", whatsapp: "", email: "" },
         data: { technology: ["sort"], mode: "remoto", level: "junior" },
         content: { description: "Desc", responsibilities: ["A"], requirements: ["B"], about: "C" },
      };
      const response = await fetch(`${BASE_URL}/jobs`, {
         method: "POST",
         headers: { "Content-Type": "application/json", ...ownerHeaders },
         body: JSON.stringify(body),
      });
      assert.strictEqual(response.status, 201);
      recentId = (await response.json()).id;
   });

   after(async () => {
      if (!recentId) return;
      await fetch(`${BASE_URL}/jobs/${recentId}`, {
         method: "DELETE",
         headers: ownerHeaders,
      });
   });

   test("?limit=1&sort=recent devuelve el empleo recién creado primero", async () => {
      const list = await (
         await fetch(`${BASE_URL}/jobs?limit=1&sort=recent`)
      ).json();
      // El creado ahora tiene created_at mayor que el del seed: con el orden
      // nuevo tiene que ser el primero de la página.
      assert.strictEqual(
         list.data[0]?.id,
         recentId,
         "El empleo recién creado debe ser el primero con sort=recent",
      );
   });

   test("sort desconocido se ignora (200, sin error)", async () => {
      const response = await fetch(`${BASE_URL}/jobs?limit=1&sort=bogus`);
      assert.strictEqual(response.status, 200);
   });
});

