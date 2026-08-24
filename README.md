# PSP LAB — Sitio Web

Sitio cinematográfico de scroll para **PSP LAB** (impresión 3D — Tarija, Bolivia), con un objeto 3D real (WebGL/Three.js) que gira en vivo con el scroll, y un panel de administración para publicar los trabajos realizados.

## Cómo correrlo

```bash
npm install
npm start
```

Luego abre:

- Sitio: http://localhost:4300
- Panel admin: http://localhost:4300/admin.html — **sin contraseña**, abierto a quien tenga esa URL

⚠️ Por defecto el panel admin no tiene contraseña — cualquiera que entre a `/admin.html` puede publicar, editar o borrar contenido. Para publicar el sitio en internet, protégelo con las variables de entorno `ADMIN_USER` / `ADMIN_PASSWORD` (ver `.env.example` y `DEPLOY.md`).

## Publicar el sitio en internet

Este proyecto **no es estático** (tiene un servidor Express con su propia API), así que no se puede subir tal cual a Netlify. Ver [`DEPLOY.md`](./DEPLOY.md) para el paso a paso completo en un hosting que sí corre Node (Render).

## Publicar trabajos

1. Entra a `/admin.html`.
2. Completa título, descripción, material, precio (opcional) y sube una foto.
3. El trabajo aparece automáticamente en la sección "Trabajos realizados" del sitio.
4. Puedes ocultar, editar o eliminar cualquier trabajo desde el mismo panel.

Los datos se guardan en `server/data/jobs.json` y las imágenes en `server/uploads/`.

## Pendientes para ti

- **Logo real**: el sitio usa por ahora una reconstrucción en texto/CSS del logo "PSP LAB". Cuando tengas el archivo PNG, dímelo y lo integro tal cual en la navegación y el footer.
- **Instagram**: el enlace del footer (`#instagram-link` en `public/index.html`) está listo pero apuntando a `#` — pásame el link de tu perfil y lo actualizo.
- **WhatsApp**: configurado con `+591 75449119` (`https://wa.me/59175449119`).
- **Email**: `velardep44@gmail.com`.

## Estructura

```
server/         backend Express (API admin + estáticos)
  index.js
  data/jobs.json     base de datos simple de trabajos
  uploads/            imágenes subidas
public/         frontend
  index.html          sitio principal
  admin.html          panel de administración
  css/, js/
```
