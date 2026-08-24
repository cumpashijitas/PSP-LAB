# Cómo publicar PSP LAB en internet

Este proyecto tiene un servidor (no es un sitio 100% estático): sirve la
página, pero también una API que guarda trabajos, modelos, materiales e
imágenes en archivos dentro del propio servidor. **Por eso no funciona
subiéndolo tal cual a Netlify** (Netlify, en su modo normal, solo sirve
archivos — no ejecuta el servidor). Necesitas un hosting que sí corra Node.
Estos pasos usan **Render** (tiene plan gratuito, es simple y no requiere
tarjeta para el plan free).

## 1. Subir el proyecto a GitHub

Render despliega leyendo un repositorio de GitHub (no se sube el .zip a
mano). Si no tienes cuenta, créala gratis en https://github.com/signup.

Desde la carpeta del proyecto:

```bash
git init
git add .
git commit -m "PSP LAB listo para deploy"
```

Luego crea un repositorio vacío en https://github.com/new (por ejemplo,
`psp-lab`), sin marcar "Add a README", y copia los dos comandos que GitHub
te muestra ahí, algo como:

```bash
git remote add origin https://github.com/TU_USUARIO/psp-lab.git
git branch -M main
git push -u origin main
```

## 2. Crear el servicio en Render

1. Entra a https://render.com y crea una cuenta (puedes usar tu cuenta de
   GitHub para entrar directo).
2. Clic en **New +** → **Web Service**.
3. Conecta tu cuenta de GitHub y selecciona el repositorio `psp-lab`.
4. Render debería detectar automáticamente el archivo `render.yaml` de este
   proyecto y proponer la configuración ya lista (nombre, build command
   `npm install`, start command `npm start`, disco persistente en `/data`).
   Si no lo detecta solo, configúralo a mano:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Starter (de pago, ~7 USD/mes) — es el más barato que permite
     disco persistente. Ver la sección "Plan gratis" más abajo si prefieres
     no pagar por ahora.
   - **Disks** → agregar uno: *Mount Path* `/data`, tamaño 1 GB.
   - **Environment** → agrega las variables:
     - `DATA_DIR` = `/data`
     - `UPLOADS_DIR` = `/data/uploads`
5. Clic en **Create Web Service**. El primer deploy tarda 1-3 minutos.

Cuando termine, Render te da una URL pública, algo como
`https://psp-lab.onrender.com` — ese es tu sitio en vivo, y
`https://psp-lab.onrender.com/admin.html` tu panel de administración.

## 3. (Recomendado) Proteger el panel admin con contraseña

Ahora mismo `/admin.html` está abierto a cualquiera que tenga la URL —
bien para uso local, riesgoso en internet (cualquiera podría borrar tus
trabajos publicados). Para ponerle contraseña, en Render ve a
**Environment** y agrega:

- `ADMIN_USER` = el usuario que quieras (ej. `psplab`)
- `ADMIN_PASSWORD` = una contraseña segura

Guarda y Render reinicia el servicio solo. Desde ese momento, el navegador
pedirá usuario y contraseña antes de dejar entrar a `/admin.html` o a
cualquier acción del panel. Si dejas esas dos variables vacías, el panel
sigue abierto como hasta ahora.

## Plan gratis de Render (alternativa)

Si por ahora no quieres pagar, puedes crear el Web Service en el **plan
Free** y sin disco. Funciona igual, con dos límites a tener en cuenta:

- El servicio "duerme" tras ~15 minutos sin visitas, y la primera visita
  después tarda unos segundos en despertar.
- **Sin disco persistente, cualquier trabajo/modelo/material que publiques
  desde `/admin.html` después del deploy se puede perder** cuando el
  servicio se reinicia o se vuelve a desplegar — porque ese plan no
  garantiza que los archivos locales sobrevivan. Los textos/imágenes que ya
  están en el repo (los que tienes ahora) sí se recargan solos en cada
  arranque, pero lo nuevo que agregues después no queda garantizado.

En ese caso, simplemente no agregues las variables `DATA_DIR`/`UPLOADS_DIR`
ni el disco al crear el servicio.

## Actualizar el sitio más adelante

Cada vez que quieras publicar un cambio de código (no de contenido — el
contenido se edita desde `/admin.html` y ya queda en vivo al instante):

```bash
git add .
git commit -m "describe el cambio"
git push
```

Render vuelve a desplegar solo en cuanto detecta el push.
