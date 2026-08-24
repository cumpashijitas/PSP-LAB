// PSP LAB — servidor (Express)
// Sirve el sitio estatico + API del panel de administracion para publicar
// trabajos, modelos 3D y el contenido editable del sitio.
//
// Persistencia: por defecto todo se guarda dentro del propio proyecto
// (server/data, server/uploads) — perfecto para correrlo en tu máquina.
// En un hosting con disco efímero (la mayoría de planes gratuitos), esos
// archivos se BORRAN en cada redeploy/reinicio. Para evitarlo, define las
// variables de entorno DATA_DIR y UPLOADS_DIR apuntando a un disco
// persistente (ej. en Render: un "Disk" montado en /data) — la primera vez
// que arranque, se copia ahí el contenido inicial del repo automáticamente.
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

const ROOT = path.join(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");

const REPO_DATA_DIR = path.join(__dirname, "data");
const REPO_UPLOADS_DIR = path.join(__dirname, "uploads");
const DATA_DIR = process.env.DATA_DIR || REPO_DATA_DIR;
const UPLOADS_DIR = process.env.UPLOADS_DIR || REPO_UPLOADS_DIR;
const CONTENT_FILE = path.join(DATA_DIR, "content.json");

const PORT = process.env.PORT || 4300;

// --- asegurar carpetas base ---
for (const dir of [DATA_DIR, UPLOADS_DIR]) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// --- si DATA_DIR/UPLOADS_DIR apuntan a un disco externo (persistente) y
// todavía está vacío, se siembra una sola vez con el contenido del repo
// (para no arrancar con el sitio en blanco en el primer deploy) ---
if (DATA_DIR !== REPO_DATA_DIR && fs.existsSync(REPO_DATA_DIR)) {
  for (const file of fs.readdirSync(REPO_DATA_DIR)) {
    const dest = path.join(DATA_DIR, file);
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(REPO_DATA_DIR, file), dest);
  }
}
if (UPLOADS_DIR !== REPO_UPLOADS_DIR && fs.existsSync(REPO_UPLOADS_DIR)) {
  for (const file of fs.readdirSync(REPO_UPLOADS_DIR)) {
    if (file === ".gitkeep") continue;
    const dest = path.join(UPLOADS_DIR, file);
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(REPO_UPLOADS_DIR, file), dest);
  }
}

function readContent() {
  try {
    const raw = fs.readFileSync(CONTENT_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    console.error("Error leyendo content.json:", err);
    return {};
  }
}

function writeContent(content) {
  fs.writeFileSync(CONTENT_FILE, JSON.stringify(content, null, 2), "utf-8");
}

// --- multer: subida de imagenes ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
    cb(null, `${nanoid(10)}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (req, file, cb) => {
    const ok = /^image\/(jpeg|png|webp|gif)$/i.test(file.mimetype);
    cb(ok ? null : new Error("Formato de imagen no soportado"), ok);
  },
});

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
app.get("/api/content", (req, res) => {
  res.json({ ok: true, content: readContent() });
});

// --- API admin: guardar contenido del sitio (reemplaza el documento completo) ---
app.put("/api/admin/content", (req, res) => {
  const incoming = req.body;
  if (!incoming || typeof incoming !== "object") {
    return res.status(400).json({ ok: false, error: "Contenido inválido" });
  }
  writeContent(incoming);
  res.json({ ok: true, content: incoming });
});

// --- API admin: subida suelta de una imagen (usada por bloques de "contenido
// del sitio" que no son una colección propia, ej. la imagen de un material) ---
app.post("/api/admin/upload", upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ ok: false, error: "No se recibió ninguna imagen" });
  }
  res.json({ ok: true, url: `/uploads/${req.file.filename}` });
});

/**
 * Crea un set de rutas CRUD reutilizable para una "colección" con imagen
 * (trabajos, modelos 3D...). Cada colección vive en su propio archivo JSON.
 *
 * fields: campos de texto propios de esa colección (además de title/tag).
 */
function registerCollectionRoutes({ name, file, fields }) {
  const dataFile = path.join(DATA_DIR, file);
  if (!fs.existsSync(dataFile)) fs.writeFileSync(dataFile, "[]", "utf-8");

  function readAll() {
    try {
      return JSON.parse(fs.readFileSync(dataFile, "utf-8") || "[]");
    } catch (err) {
      console.error(`Error leyendo ${file}:`, err);
      return [];
    }
  }
  function writeAll(items) {
    fs.writeFileSync(dataFile, JSON.stringify(items, null, 2), "utf-8");
  }

  // pública: solo publicados
  app.get(`/api/${name}`, (req, res) => {
    const items = readAll()
      .filter((it) => it.published !== false)
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ ok: true, [name]: items });
  });

  // admin: todos (incl. ocultos)
  app.get(`/api/admin/${name}`, (req, res) => {
    const items = readAll().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    res.json({ ok: true, [name]: items });
  });

  // admin: crear
  app.post(`/api/admin/${name}`, upload.single("image"), (req, res) => {
    try {
      const body = req.body || {};
      if (!body.title || !body.title.trim()) {
        return res.status(400).json({ ok: false, error: "El título es obligatorio" });
      }
      const item = {
        id: nanoid(12),
        title: body.title.trim(),
        tag: (body.tag || "").trim(),
        image: req.file ? `/uploads/${req.file.filename}` : null,
        published: true,
        createdAt: Date.now(),
      };
      fields.forEach((f) => {
        item[f] = (body[f] || "").trim();
      });
      const items = readAll();
      items.push(item);
      writeAll(items);
      res.json({ ok: true, item });
    } catch (err) {
      console.error(err);
      res.status(500).json({ ok: false, error: "Error guardando" });
    }
  });

  // admin: actualizar
  app.put(`/api/admin/${name}/:id`, upload.single("image"), (req, res) => {
    const items = readAll();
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
    if (req.file) item.image = `/uploads/${req.file.filename}`;

    items[idx] = item;
    writeAll(items);
    res.json({ ok: true, item });
  });

  // admin: eliminar
  app.delete(`/api/admin/${name}/:id`, (req, res) => {
    const items = readAll();
    const idx = items.findIndex((it) => it.id === req.params.id);
    if (idx === -1) return res.status(404).json({ ok: false, error: "No encontrado" });
    const [removed] = items.splice(idx, 1);
    writeAll(items);
    if (removed.image) {
      const imgPath = path.join(UPLOADS_DIR, path.basename(removed.image));
      fs.unlink(imgPath, () => {});
    }
    res.json({ ok: true });
  });
}

// --- trabajos realizados ---
registerCollectionRoutes({
  name: "jobs",
  file: "jobs.json",
  fields: ["description", "material", "price"],
});

// --- modelos 3D (capturas del laminador/slicer) ---
registerCollectionRoutes({
  name: "models",
  file: "models.json",
  fields: ["description", "software"],
});

app.listen(PORT, () => {
  console.log(`\nPSP LAB corriendo en http://localhost:${PORT}`);
  console.log(
    `Panel admin (${ADMIN_PASSWORD ? "protegido con contraseña" : "SIN contraseña"}) en http://localhost:${PORT}/admin.html\n`
  );
});
