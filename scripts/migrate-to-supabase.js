// Migración única: copia el contenido/trabajos/modelos actuales (archivos
// locales en server/data) y todas las imágenes de server/uploads hacia
// Supabase (tabla site_data + bucket de Storage). Se corre UNA vez, a mano:
//
//   node scripts/migrate-to-supabase.js
//
// Requiere SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env (o en el
// entorno). No borra nada de lo local — solo sube una copia a Supabase.

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SUPABASE_TABLE = process.env.SUPABASE_TABLE || "site_data";
const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "uploads";

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY en .env — no se puede migrar.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const DATA_DIR = path.join(__dirname, "..", "server", "data");
const UPLOADS_DIR = path.join(__dirname, "..", "server", "uploads");

function readJSON(file, fallback) {
  const p = path.join(DATA_DIR, file);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, "utf-8"));
}

// sube una imagen local (si aún no existe en el bucket) y devuelve su URL pública
async function migrateImage(localRelPath) {
  if (!localRelPath || !localRelPath.startsWith("/uploads/")) return localRelPath; // ya no es local, o vacío
  const filename = path.basename(localRelPath);
  const localPath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(localPath)) {
    console.warn(`  ! imagen no encontrada en disco, se omite: ${filename}`);
    return localRelPath;
  }

  const { error: upErr } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .upload(filename, fs.readFileSync(localPath), { upsert: true });
  if (upErr) {
    console.error(`  ! error subiendo ${filename}:`, upErr.message);
    return localRelPath;
  }
  const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(filename);
  console.log(`  ✓ imagen subida: ${filename}`);
  return data.publicUrl;
}

async function migrateCollection(key) {
  const items = readJSON(`${key}.json`, []);
  console.log(`\n${key}: ${items.length} elemento(s)`);
  for (const item of items) {
    if (item.image) item.image = await migrateImage(item.image);
  }
  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .upsert({ key, value: items, updated_at: new Date().toISOString() });
  if (error) throw error;
  console.log(`  ✓ guardado en la tabla "${SUPABASE_TABLE}" (clave "${key}")`);
}

async function migrateContent() {
  const content = readJSON("content.json", {});
  console.log(`\ncontent: ${Object.keys(content).length} bloque(s)`);

  // las imágenes de materiales también viven dentro de content.json
  if (content.materiales?.items?.length) {
    for (const it of content.materiales.items) {
      if (it.image) it.image = await migrateImage(it.image);
    }
  }

  const { error } = await supabase
    .from(SUPABASE_TABLE)
    .upsert({ key: "content", value: content, updated_at: new Date().toISOString() });
  if (error) throw error;
  console.log(`  ✓ guardado en la tabla "${SUPABASE_TABLE}" (clave "content")`);
}

(async () => {
  console.log(`Migrando a Supabase (${SUPABASE_URL})…`);
  await migrateContent();
  await migrateCollection("jobs");
  await migrateCollection("models");
  console.log("\nListo. Verifica en Supabase → Table Editor → site_data, y en Storage → uploads.");
})().catch((err) => {
  console.error("\nMigración fallida:", err);
  process.exit(1);
});
