# Cómo publicar PSP LAB en internet

Este proyecto tiene un servidor (no es un sitio 100% estático): sirve la
página, pero también una API que guarda trabajos, modelos, materiales e
imágenes. **Por eso no funciona subiéndolo tal cual a Netlify** (Netlify,
en su modo normal, solo sirve archivos — no ejecuta el servidor).

Usamos dos servicios gratis, sin tarjeta:

- **Render** — corre el servidor Node (gratis, aunque el plan Free "duerme"
  tras ~15 min sin visitas y tarda unos segundos en despertar).
- **Supabase** — guarda los datos (trabajos, modelos, materiales) y las
  imágenes, para que sobrevivan a los reinicios del plan Free de Render
  (que borra los archivos locales en cada reinicio).

## 1. Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com) → crea cuenta gratis →
   **New Project** (nómbralo `psp-lab`, elige una contraseña de base de
   datos — es solo interna, no la necesitas para nada del sitio — y la
   región más cercana).
2. **Storage** (menú izquierdo) → **New bucket** → nombre `uploads` →
   marca **Public bucket** ✅ → Create.
3. **SQL Editor** → **New query** → pega y ejecuta:
   ```sql
   create table site_data (
     key text primary key,
     value jsonb not null,
     updated_at timestamptz not null default now()
   );
   ```
4. **Project Settings** (engranaje) → **API** → copia:
   - **Project URL**
   - **service_role** key (la secreta — nunca la "anon public")

## 2. Migrar tu contenido actual a Supabase

En tu `.env` local (no se sube a GitHub) agrega las dos claves del paso
anterior:

```
SUPABASE_URL=https://tuproyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu-clave-secreta
```

Y corre una sola vez:

```bash
npm run migrate:supabase
```

Esto copia tus trabajos, modelos, materiales y todas las imágenes que ya
tienes a Supabase. Puedes borrar esas dos líneas del `.env` después si
quieres seguir desarrollando en modo local (archivos) — no son necesarias
para programar, solo para esta migración puntual y para producción.

## 3. Subir el proyecto a GitHub

```bash
git init
git add .
git commit -m "PSP LAB listo para deploy"
```

Crea un repositorio vacío en [github.com/new](https://github.com/new) (sin
README) y copia los comandos que te muestra, algo como:

```bash
git remote add origin https://github.com/TU_USUARIO/psp-lab.git
git branch -M main
git push -u origin main
```

## 4. Crear el servicio en Render

1. [render.com](https://render.com) → crear cuenta (o "Continuar con
   GitHub") → **New +** → **Web Service**.
2. Conecta GitHub y selecciona el repo. Si no aparece en la lista, entra a
   **Configure in GitHub** (link que aparece ahí mismo) y dale acceso al
   repo desde la configuración de la app "Render" en GitHub.
3. Render debería detectar `render.yaml` y proponer la configuración lista
   (plan Free, build `npm install`, start `npm start`). Si no lo detecta:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free
4. En **Environment**, agrega las mismas variables que usaste en el paso 2
   y las de admin:
   ```
   SUPABASE_URL=https://tuproyecto.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=tu-clave-secreta
   ADMIN_USER=psplab
   ADMIN_PASSWORD=tu-contraseña
   ```
5. **Create Web Service**. El primer deploy tarda 1-3 minutos. Te da una
   URL pública tipo `https://psp-lab.onrender.com`.

Con esto, todo lo que publiques desde `/admin.html` queda guardado en
Supabase — sobrevive a que Render reinicie el servicio, se duerma por
inactividad, o hagas un redeploy.

## Actualizar el sitio más adelante

Cada vez que quieras publicar un cambio de **código** (el contenido se
edita desde `/admin.html` y ya queda en vivo al instante, sin tocar esto):

```bash
git add .
git commit -m "describe el cambio"
git push
```

Render vuelve a desplegar solo en cuanto detecta el push.
