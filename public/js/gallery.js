// PSP LAB — carga y renderiza galerías publicadas desde el panel admin
// (se reutiliza para "Trabajos realizados" y "Modelados / laminado")

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function itemCard(item, metaFields) {
  const img = item.image
    ? `<img src="${item.image}" alt="${escapeHtml(item.title)}" loading="lazy" />`
    : `<div class="job-placeholder" aria-hidden="true"></div>`;

  const meta = metaFields
    .map((f) => item[f])
    .filter(Boolean)
    .map(escapeHtml)
    .join(" · ");

  return `
    <article class="job-card">
      <div class="job-media">${img}</div>
      <div class="job-body">
        ${item.tag ? `<span class="job-tag">${escapeHtml(item.tag)}</span>` : ""}
        <h3 class="job-title">${escapeHtml(item.title)}</h3>
        ${item.description ? `<p class="job-desc">${escapeHtml(item.description)}</p>` : ""}
        ${meta ? `<div class="job-meta"><span>${meta}</span></div>` : ""}
      </div>
    </article>
  `;
}

/**
 * Carga una colección publicada (jobs o models) y la pinta en un contenedor.
 * @param {object} opts
 * @param {string} opts.endpoint  - ej. "/api/jobs"
 * @param {string} opts.responseKey - ej. "jobs"
 * @param {string} opts.containerId - id del <div> grid
 * @param {string} opts.emptyId - id del <p> de estado vacío
 * @param {string[]} opts.metaFields - campos de texto a mostrar como metadata
 * @param {string} opts.emptyMessage - texto cuando no hay nada publicado
 * @param {number} [opts.limit] - si se define, solo se pintan los primeros N
 *   (usado en la vista principal para no sobrecargarla; "VER MÁS" lleva a la
 *   página independiente donde se pintan todos, sin límite)
 * @returns {Promise<{ total: number }>} cantidad total de elementos publicados
 */
export async function loadGallery(opts) {
  const container = document.getElementById(opts.containerId);
  const emptyMsg = document.getElementById(opts.emptyId);
  if (!container) return { total: 0 };

  try {
    const res = await fetch(opts.endpoint);
    const data = await res.json();
    const items = (data && data[opts.responseKey]) || [];

    if (!items.length) {
      container.innerHTML = "";
      if (emptyMsg) {
        emptyMsg.hidden = false;
        emptyMsg.textContent = opts.emptyMessage;
      }
      return { total: 0 };
    }

    if (emptyMsg) emptyMsg.hidden = true;
    const toRender = opts.limit ? items.slice(0, opts.limit) : items;
    container.innerHTML = toRender.map((it) => itemCard(it, opts.metaFields)).join("");
    return { total: items.length };
  } catch (err) {
    console.error(`No se pudo cargar ${opts.endpoint}:`, err);
    if (emptyMsg) {
      emptyMsg.hidden = false;
      emptyMsg.textContent = "No se pudo cargar el contenido en este momento.";
    }
    return { total: 0 };
  }
}
