// PSP LAB — servidor (Express)
// Sirve el sitio estatico + API del panel de administracion para publicar
// trabajos, modelos 3D y el contenido editable del sitio.
//
// Persistencia (dos modos, automáticos según variables de entorno):
//   - Local / sin configurar nada: todo se guarda en archivos dentro del
//     propio proyecto (server/data, server/uploads). Perfecto para
//     desarrollar en tu máquina, cero dependencias externas.
//   - Con SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY definidas: los datos
//     (content/jobs/models) se guardan en una tabla de Supabase y las
//     imágenes en un bucket de Supabase Storage — sobreviven a reinicios
//     y redeploys aunque el hosting tenga disco efímero (ej. Render Free).
//     Ver DEPLOY.md para el paso a paso de creación del proyecto.
//
// Admin: por defecto /admin.html y /api/admin/* quedan abiertos a quien
// tenga la URL. Si defines ADMIN_USER y ADMIN_PASSWORD, se protegen con
// autenticación HTTP básica (el navegador pedirá usuario/contraseña).

require("dotenv").config();

const path = require("path");
const fs = require("fs");
const express = require("express");
const multer = require("multer");
const { nanoid } = require("nanoid");
const { createClient } = require("@supabase/supabase-js");

const ROOT = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(__dirname, "data");
const UPLOADS_DIR = path.join(__dirname, "uploads");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");

const PORT = process.env.PORT || 4300;

// --- asegurar carpetas base (solo hacen falta en modo local) ---
for (const dir of [DATA_DIR, UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// --- Supabase (opcional): si están las dos variables, se usa como backend
// de datos + imágenes; si no, todo sigue funcionando con archivos locales ---
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SUPABASE_TABLE = process.env.SUPABASE_TABLE || "site_data";
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "uploads";
const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    : null;
const USE_SUPABASE = !!supabase;
const SUPABASE_TIMEOUT_MS = 6000;

// evita que una caída de red de Supabase deje una petición colgada
// indefinidamente (sin esto, un timeout de socket puede tardar minutos) —
// a los SUPABASE_TIMEOUT_MS se da por perdida esa llamada puntual y se
// sigue con el respaldo local, sin bloquear al visitante ni al admin.
function withTimeout(promise, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Supabase no respondió a tiempo (${label})`)), SUPABASE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// --- lectura/escritura de "colecciones" (content / jobs / models), como
// pares clave-valor. En Supabase viven como filas de una sola tabla; en
// local, cada clave es su propio archivo .json dentro de server/data. ---
function readLocalCache(key, fallback) {
  const file = path.join(DATA_DIR, `${key}.json`);
  try {
    if (!fs.existsSync(file)) return fallback;
    return JSON.parse(fs.readFileSync(file, "utf-8"));
  } catch (err) {
    console.error(`Error leyendo ${file}:`, err);
    return fallback;
  }
}

function writeLocalCache(key, value) {
  try {
    fs.writeFileSync(path.join(DATA_DIR, `${key}.json`), JSON.stringify(value, null, 2), "utf-8");
  } catch (err) {
    // best-effort: si el disco es de solo lectura o falla, no es crítico —
    // solo se pierde el respaldo, no el dato real (que vive en Supabase)
    console.error(`No se pudo actualizar la copia local de "${key}":`, err.message || err);
  }
}

async function readKV(key, fallback) {
  if (!USE_SUPABASE) return readLocalCache(key, fallback);

  try {
    const { data, error } = await withTimeout(
      supabase.from(SUPABASE_TABLE).select("value").eq("key", key).maybeSingle(),
      `leer "${key}"`
    );
    if (error) throw error;
    const value = data ? data.value : fallback;
    // se guarda una copia local de "última buena conocida" — si Supabase
    // tiene una caída momentánea, el sitio sigue mostrando esto en vez de
    // quedar en blanco (ver más abajo, catch)
    writeLocalCache(key, value);
    return value;
  } catch (err) {
    console.error(`Supabase no respondió al leer "${key}", usando la última copia guardada:`, err.message || err);
    return readLocalCache(key, fallback);
  }
}

async function writeKV(key, value) {
  if (USE_SUPABASE) {
    const { error } = await withTimeout(
      supabase.from(SUPABASE_TABLE).upsert({ key, value, updated_at: new Date().toISOString() }),
      `guardar "${key}"`
    );
    if (error) throw error;
    return;
  }
  const file = path.join(DATA_DIR, `${key}.json`);
  fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf-8");
}

// --- imágenes: multer guarda en memoria (no en disco) para poder mandarlas
// tal cual a Supabase Storage; en modo local se vuelcan a server/uploads. ---
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|png|webp|gif)$/i.test(file.mimetype);
    cb(ok ? null : new Error("Formato de imagen no soportado"), ok);
  },
});

function extOf(file) {
  return path.extname(file.originalname || "").toLowerCase() || ".jpg";
}

// sube un archivo recibido por multer y devuelve la URL/ruta pública a guardar
async function saveUploadedFile(file) {
  if (!file) return null;
  const filename = `${nanoid(10)}${extOf(file)}`;

  if (USE_SUPABASE) {
    const { error } = await withTimeout(
      supabase.storage.from(SUPABASE_BUCKET).upload(filename, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      }),
      "subir imagen"
    );
    if (error) throw error;
    const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(filename);
    return data.publicUrl;
  }

  fs.writeFileSync(path.join(UPLOADS_DIR, filename), file.buffer);
  return `/uploads/${filename}`;
}

// borra una imagen previamente guardada (al reemplazarla o al eliminar el ítem)
async function deleteUploadedFile(imageRef) {
  if (!imageRef) return;
  if (USE_SUPABASE) {
    const filename = imageRef.split("/").pop();
    try {
      const { error } = await withTimeout(supabase.storage.from(SUPABASE_BUCKET).remove([filename]), "borrar imagen");
      if (error) throw error;
    } catch (err) {
      console.error("Error borrando imagen de Supabase:", err.message || err);
    }
    return;
  }
  const imgPath = path.join(UPLOADS_DIR, path.basename(imageRef));
  fs.unlink(imgPath, () => {});
}

const app = express();
app.use(express.json());

// --- protección opcional del panel admin (autenticación HTTP básica) ---
// Se activa solo si defines ADMIN_USER y ADMIN_PASSWORD como variables de
// entorno. Sin ellas, el comportamiento es igual que antes (sin contraseña).
const ADMIN_USER = process.env.ADMIN_USER || "";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";
if (ADMIN_PASSWORD) {
  const requireAdminAuth = (req, res, next) => {
    const header = req.headers.authorization || "";
    const [scheme, encoded] = header.split(" ");
    if (scheme === "Basic" && encoded) {
      const [user, pass] = Buffer.from(encoded, "base64").toString("utf-8").split(":");
      if (user === ADMIN_USER && pass === ADMIN_PASSWORD) return next();
    }
    res.set("WWW-Authenticate", 'Basic realm="PSP LAB Admin"');
    res.status(401).send("Autenticación requerida");
  };
  app.use("/admin.html", requireAdminAuth);
  app.use("/api/admin", requireAdminAuth);
}

// --- estaticos ---
app.use(express.static(PUBLIC_DIR));
app.use("/uploads", express.static(UPLOADS_DIR));

// --- API publica: contenido editable del sitio ---
app.get("/api/content", async (req, res) => {
  res.json({ ok: true, content: await readKV("content", {}) });
});

// --- API admin: guardar contenido del sitio (reemplaza el documento completo) ---
app.put("/api/admin/content", async (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ ok: false, error: "Contenido inválido" });
  }
  try {
    await writeKV("content", incoming);
    res.json({ ok: true, content: incoming });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Error guardando el contenido" });
  }
});

// --- API admin: subida suelta de una imagen (usada por bloques de "contenido
// del sitio" que no son una colección propia, ej. la imagen de un material) ---
app.post("/api/admin/upload", upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ ok: false, error: "No se recibió ninguna imagen" });
  }
  try {
    const url = await saveUploadedFile(req.file);
    res.json({ ok: true, url });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: "Error subiendo la imagen" });
  }
});

/**
 * Crea un set de rutas CRUD reutilizable para una "colección" con imagen
 * (trabajos, modelos 3D...). Cada colección vive en su propia clave/archivo.
 *
 * fields: campos de texto propios de esa colección (además de title/tag).
 */
function registerCollectionRoutes({ name, fields }) {
  const readAll = () => readKV(name, []);
  const writeAll = (items) => writeKV(name, items);

  // pública: solo publicados
  app.get(`/api/${name}`, async (req, res) => {
    const items = (await readAll())
      .filter((it) => it.published !== false)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ ok: true, [name]: items });
  });

  // admin: todos (incl. ocultos)
  app.get(`/api/admin/${name}`, async (req, res) => {
    const items = (await readAll()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ ok: true, [name]: items });
  });

  // admin: crear
  app.post(`/api/admin/${name}`, upload.single("image"), async (req, res) => {
    try {
      const body = req.body || {};
      if (!body.title || !body.title.trim()) {
        return res.status(400).json({ ok: false, error: "El título es obligatorio" });
      }
      const item = {
        id: nanoid(12),
        title: body.title.trim(),
        tag: (body.tag || "").trim(),
        image: await saveUploadedFile(req.file),
        published: true,
        createdAt: Date.now(),
      };
      fields.forEach((f) => {
        item[f] = (body[f] || "").trim();
      });
      const items = await readAll();
      items.push(item);
      await writeAll(items);
      res.json({ ok: true, item });
    } catch (err) {
      console.error(err);
      res.status(500).json({ ok: false, error: "Error guardando" });
    }
  });

  // admin: actualizar
  app.put(`/api/admin/${name}/:id`, upload.single("image"), async (req, res) => {
    try {
      const items = await readAll();
      const idx = items.findIndex((it) => it.id === req.params.id);
      if (idx === -1) return res.status(404).json({ ok: false, error: "No encontrado" });

      const body = req.body || {};
      const item = items[idx];
      if (body.title !== undefined) item.title = body.title.trim();
      if (body.tag !== undefined) item.tag = body.tag.trim();
      if (body.published !== undefined) item.published = body.published === "true" || body.published === true;
      fields.forEach((f) => {
        if (body[f] !== undefined) item[f] = body[f].trim();
      });
      if (req.file) item.image = await saveUploadedFile(req.file);

      items[idx] = item;
      await writeAll(items);
      res.json({ ok: true, item });
    } catch (err) {
      console.error(err);
      res.status(500).json({ ok: false, error: "Error guardando" });
    }
  });

  // admin: eliminar
  app.delete(`/api/admin/${name}/:id`, async (req, res) => {
    try {
      const items = await readAll();
      const idx = items.findIndex((it) => it.id === req.params.id);
      if (idx === -1) return res.status(404).json({ ok: false, error: "No encontrado" });
      const [removed] = items.splice(idx, 1);
      await writeAll(items);
      if (removed.image) await deleteUploadedFile(removed.image);
      res.json({ ok: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ ok: false, error: "Error eliminando" });
    }
  });
}

// --- trabajos realizados ---
registerCollectionRoutes({
  name: "jobs",
  fields: ["description", "material", "price"],
});

// --- modelos 3D (capturas del laminador/slicer) ---
registerCollectionRoutes({
  name: "models",
  fields: ["description", "software"],
});

app.listen(PORT, () => {
  console.log(`\nPSP LAB corriendo en http://localhost:${PORT}`);
  console.log(
    `Datos: ${USE_SUPABASE ? `Supabase (tabla "${SUPABASE_TABLE}", bucket "${SUPABASE_BUCKET}")` : "archivos locales (server/data, server/uploads)"}`
  );
  console.log(
    `Panel admin (${ADMIN_PASSWORD ? "protegido con contraseña" : "SIN contraseña"}) en http://localhost:${PORT}/admin.html\n`
  );
});
