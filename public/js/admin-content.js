// PSP LAB — panel de administración: pestañas + editor de contenido del sitio

/* ---------------- pestañas ---------------- */
const tabButtons = document.querySelectorAll(".admin-tab");
const tabPanels = {
  trabajos: document.getElementById("tab-trabajos"),
  modelos: document.getElementById("tab-modelos"),
  contenido: document.getElementById("tab-contenido"),
};
tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
    Object.entries(tabPanels).forEach(([key, panel]) => {
      panel.hidden = key !== btn.dataset.tab;
    });
    if (btn.dataset.tab === "contenido" && !window.__contentLoaded) {
      loadContentForm();
    }
    if (btn.dataset.tab === "modelos" && !window.__modelsLoaded) {
      window.__modelsLoaded = true;
      if (window.loadModels) window.loadModels();
    }
  });
});

/* ---------------- helpers ---------------- */
function val(id) {
  const el = document.getElementById(id);
  return el ? el.value : "";
}
function setVal(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value ?? "";
}

const statsEditor = document.getElementById("c-stats-editor");
const pillarsEditor = document.getElementById("c-pillars-editor");
const materialesEditor = document.getElementById("c-materiales-editor");
const extraContactsEditor = document.getElementById("c-extra-contacts-editor");
const contentForm = document.getElementById("content-form");
const contentMsg = document.getElementById("content-msg");

function showContentMsg(text, ok) {
  contentMsg.textContent = text;
  contentMsg.className = "admin-msg " + (ok ? "ok" : "err");
  contentMsg.hidden = false;
  setTimeout(() => (contentMsg.hidden = true), 4000);
}

function renderStatsEditor(stats) {
  statsEditor.innerHTML = (stats || [])
    .map(
      (s, i) => `
      <div class="admin-mini-card" data-stat="${i}">
        <span class="mini-label">Estadística ${i + 1}</span>
        <div class="admin-mini-row">
          <input type="text" class="stat-value" placeholder="Valor" value="${s.value ?? ""}" />
          <input type="text" class="stat-suffix" placeholder="Sufijo (+, %, mm)" value="${s.suffix ?? ""}" />
        </div>
        <input type="text" class="stat-label" placeholder="Etiqueta" value="${s.label ?? ""}" />
      </div>`
    )
    .join("");
}

/* editor genérico de "listas de título + descripción" (pilares),
   con botón de eliminar por tarjeta. */
function renderItemEditor(container, items, labelPrefix, removable) {
  container.innerHTML = (items || [])
    .map(
      (p, i) => `
      <div class="admin-mini-card" data-item="${i}">
        <div class="admin-mini-card-head">
          <span class="mini-label">${labelPrefix} 0${i + 1}</span>
          ${removable ? `<button type="button" class="mini-remove-btn" data-remove="${i}" title="Eliminar">×</button>` : ""}
        </div>
        <input type="text" class="item-title" placeholder="Nombre / título" value="${p.title ?? p.name ?? ""}" />
        <textarea class="item-desc" rows="3" placeholder="Descripción">${p.description ?? ""}</textarea>
      </div>`
    )
    .join("");
}

function collectItems(container, keyName) {
  return Array.from(container.querySelectorAll(".admin-mini-card")).map((card) => ({
    [keyName]: card.querySelector(".item-title").value,
    description: card.querySelector(".item-desc").value,
  }));
}

/* editor de "materiales": igual que el genérico, pero con imagen opcional
   por tarjeta (se sube de inmediato a /api/admin/upload y se guarda su URL). */
function renderMaterialesEditor(items) {
  materialesEditor.innerHTML = (items || [])
    .map((p, i) => {
      const hasImage = !!p.image;
      return `
      <div class="admin-mini-card" data-item="${i}">
        <div class="admin-mini-card-head">
          <span class="mini-label">Material 0${i + 1}</span>
          <button type="button" class="mini-remove-btn" data-remove="${i}" title="Eliminar">×</button>
        </div>
        <input type="text" class="item-title" placeholder="Nombre / título" value="${p.name ?? ""}" />
        <textarea class="item-desc" rows="3" placeholder="Descripción">${p.description ?? ""}</textarea>
        <label class="admin-file-label">
          Imagen (opcional)
          <div class="admin-file-drop material-image-drop">
            <input type="file" class="material-image-input" accept="image/png, image/jpeg, image/webp, image/gif" />
            <span class="material-image-hint">${hasImage ? "Cambiar imagen" : "Haz clic o arrastra una imagen aquí"}</span>
          </div>
        </label>
        <div class="admin-image-preview material-image-preview" ${hasImage ? "" : "hidden"}>
          <img class="material-image-preview-img" src="${p.image || ""}" alt="Vista previa" />
        </div>
        <input type="hidden" class="item-image" value="${p.image || ""}" />
        <button type="button" class="mini-remove-btn material-image-remove-btn" title="Quitar imagen" ${hasImage ? "" : "hidden"}>Quitar imagen</button>
      </div>`;
    })
    .join("");
}

function collectMateriales() {
  return Array.from(materialesEditor.querySelectorAll(".admin-mini-card")).map((card) => ({
    name: card.querySelector(".item-title").value,
    description: card.querySelector(".item-desc").value,
    image: card.querySelector(".item-image").value || "",
  }));
}

// materiales: se puede agregar/quitar libremente (no solo 3)
document.getElementById("add-material-btn").addEventListener("click", () => {
  const current = collectMateriales();
  current.push({ name: "", description: "", image: "" });
  renderMaterialesEditor(current);
});

// eliminar una tarjeta de material completa
materialesEditor.addEventListener("click", (e) => {
  const removeImgBtn = e.target.closest(".material-image-remove-btn");
  if (removeImgBtn) {
    const card = removeImgBtn.closest(".admin-mini-card");
    card.querySelector(".item-image").value = "";
    card.querySelector(".material-image-preview").hidden = true;
    card.querySelector(".material-image-hint").textContent = "Haz clic o arrastra una imagen aquí";
    removeImgBtn.hidden = true;
    return;
  }
  const btn = e.target.closest(".mini-remove-btn");
  if (!btn) return;
  const current = collectMateriales();
  current.splice(Number(btn.dataset.remove), 1);
  renderMaterialesEditor(current);
});

// subir la imagen de un material apenas se selecciona (queda guardada como
// URL en el campo oculto; se envía junto con el resto del contenido al
// guardar el formulario completo)
materialesEditor.addEventListener("change", async (e) => {
  const input = e.target.closest(".material-image-input");
  if (!input || !input.files || !input.files[0]) return;

  const card = input.closest(".admin-mini-card");
  const hint = card.querySelector(".material-image-hint");
  const preview = card.querySelector(".material-image-preview");
  const previewImg = card.querySelector(".material-image-preview-img");
  const hiddenField = card.querySelector(".item-image");
  const removeBtn = card.querySelector(".material-image-remove-btn");

  const prevHint = hint.textContent;
  hint.textContent = "Subiendo…";

  const fd = new FormData();
  fd.append("image", input.files[0]);

  try {
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (data.ok) {
      hiddenField.value = data.url;
      previewImg.src = data.url;
      preview.hidden = false;
      hint.textContent = "Cambiar imagen";
      if (removeBtn) removeBtn.hidden = false;
    } else {
      hint.textContent = prevHint;
      showContentMsg(data.error || "Error al subir la imagen", false);
    }
  } catch (err) {
    hint.textContent = prevHint;
    showContentMsg("Error de conexión al subir la imagen", false);
  }
});

/* ---------------- contactos adicionales (label + link/valor) ---------------- */
function renderContactsEditor(items) {
  extraContactsEditor.innerHTML = (items || [])
    .map(
      (c, i) => `
      <div class="admin-mini-card" data-contact="${i}">
        <div class="admin-mini-card-head">
          <span class="mini-label">Contacto ${i + 1}</span>
          <button type="button" class="mini-remove-btn" data-remove-contact="${i}" title="Eliminar">×</button>
        </div>
        <div class="admin-mini-row">
          <input type="text" class="contact-label" placeholder="Ej. Facebook, TikTok, Oficina" value="${c.label ?? ""}" />
          <input type="text" class="contact-value" placeholder="Link o número/texto" value="${c.value ?? ""}" />
        </div>
      </div>`
    )
    .join("");
}
function collectContacts() {
  return Array.from(extraContactsEditor.querySelectorAll(".admin-mini-card")).map((card) => ({
    label: card.querySelector(".contact-label").value,
    value: card.querySelector(".contact-value").value,
  }));
}
document.getElementById("add-contact-btn").addEventListener("click", () => {
  const current = collectContacts();
  current.push({ label: "", value: "" });
  renderContactsEditor(current);
});
extraContactsEditor.addEventListener("click", (e) => {
  const btn = e.target.closest(".mini-remove-btn");
  if (!btn) return;
  const current = collectContacts();
  current.splice(Number(btn.dataset.removeContact), 1);
  renderContactsEditor(current);
});

function collectStats() {
  return Array.from(statsEditor.querySelectorAll(".admin-mini-card")).map((card) => {
    const rawValue = card.querySelector(".stat-value").value.trim();
    const numeric = parseFloat(rawValue);
    const decimals = rawValue.includes(".") ? rawValue.split(".")[1].length : 0;
    return {
      value: isNaN(numeric) ? rawValue : numeric,
      decimals,
      suffix: card.querySelector(".stat-suffix").value,
      label: card.querySelector(".stat-label").value,
    };
  });
}

/* ---------------- cargar contenido actual ---------------- */
async function loadContentForm() {
  try {
    const res = await fetch("/api/content");
    const data = await res.json();
    const c = data.content || {};
    window.__lastContent = c;
    window.__contentLoaded = true;

    const hero = c.hero || {};
    setVal("c-hero-line1", hero.line1);
    setVal("c-hero-line2", hero.line2);
    setVal("c-hero-subtitle", hero.subtitle);
    setVal("c-hero-tag", hero.tag);

    setVal("c-marquee", (c.marquee || []).join("\n"));

    renderStatsEditor(c.stats);
    renderItemEditor(pillarsEditor, c.pillars, "Pilar", false);

    const servicios = c.servicios || {};
    setVal("c-servicios-eyebrow", servicios.eyebrow);
    setVal("c-servicios-title1", servicios.titleLine1);
    setVal("c-servicios-title2", servicios.titleLine2);

    const materiales = c.materiales || {};
    setVal("c-materiales-eyebrow", materiales.eyebrow);
    setVal("c-materiales-title1", materiales.titleLine1);
    setVal("c-materiales-title2", materiales.titleLine2);
    renderMaterialesEditor(materiales.items);

    const modelados = c.modelados || {};
    setVal("c-modelados-eyebrow", modelados.eyebrow);
    setVal("c-modelados-title1", modelados.titleLine1);
    setVal("c-modelados-title2", modelados.titleLine2);

    const trabajos = c.trabajos || {};
    setVal("c-trabajos-eyebrow", trabajos.eyebrow);
    setVal("c-trabajos-title1", trabajos.titleLine1);
    setVal("c-trabajos-title2", trabajos.titleLine2);

    const mision = c.mision || {};
    const vision = c.vision || {};
    setVal("c-mision-title", mision.title);
    setVal("c-mision-text", mision.text);
    setVal("c-vision-title", vision.title);
    setVal("c-vision-text", vision.text);

    const cta = c.cta || {};
    setVal("c-cta-line1", cta.line1);
    setVal("c-cta-line2", cta.line2);
    setVal("c-cta-highlight", cta.highlight);
    setVal("c-cta-primary-label", cta.primaryLabel);
    setVal("c-cta-secondary-label", cta.secondaryLabel);
    setVal("c-cta-secondary-link", cta.secondaryLink);

    const contact = c.contact || {};
    setVal("c-whatsapp", contact.whatsapp);
    setVal("c-whatsapp-message", contact.whatsappMessage);
    setVal("c-email", contact.email);
    setVal("c-instagram", contact.instagram);
    setVal("c-location", contact.location);
    setVal("c-footer-tagline", contact.footerTagline);
    renderContactsEditor(contact.extra);

    const seo = c.seo || {};
    setVal("c-seo-title", seo.title);
    setVal("c-seo-description", seo.description);
  } catch (err) {
    showContentMsg("No se pudo cargar el contenido actual.", false);
  }
}

/* ---------------- guardar ---------------- */
contentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const payload = {
    hero: {
      line1: val("c-hero-line1"),
      line2: val("c-hero-line2"),
      subtitle: val("c-hero-subtitle"),
      tag: val("c-hero-tag"),
    },
    marquee: val("c-marquee").split("\n").map((s) => s.trim()).filter(Boolean),
    stats: collectStats(),
    servicios: {
      eyebrow: val("c-servicios-eyebrow"),
      titleLine1: val("c-servicios-title1"),
      titleLine2: val("c-servicios-title2"),
    },
    pillars: collectItems(pillarsEditor, "title"),
    materiales: {
      eyebrow: val("c-materiales-eyebrow"),
      titleLine1: val("c-materiales-title1"),
      titleLine2: val("c-materiales-title2"),
      items: collectMateriales(),
    },
    modelados: {
      eyebrow: val("c-modelados-eyebrow"),
      titleLine1: val("c-modelados-title1"),
      titleLine2: val("c-modelados-title2"),
    },
    trabajos: {
      eyebrow: val("c-trabajos-eyebrow"),
      titleLine1: val("c-trabajos-title1"),
      titleLine2: val("c-trabajos-title2"),
    },
    mision: {
      title: val("c-mision-title"),
      text: val("c-mision-text"),
    },
    vision: {
      title: val("c-vision-title"),
      text: val("c-vision-text"),
    },
    cta: {
      line1: val("c-cta-line1"),
      line2: val("c-cta-line2"),
      highlight: val("c-cta-highlight"),
      primaryLabel: val("c-cta-primary-label"),
      secondaryLabel: val("c-cta-secondary-label"),
      secondaryLink: val("c-cta-secondary-link") || "#trabajos",
    },
    contact: {
      whatsapp: val("c-whatsapp"),
      whatsappMessage: val("c-whatsapp-message"),
      email: val("c-email"),
      instagram: val("c-instagram"),
      location: val("c-location"),
      footerTagline: val("c-footer-tagline"),
      extra: collectContacts(),
    },
    seo: {
      title: val("c-seo-title"),
      description: val("c-seo-description"),
    },
  };

  try {
    const res = await fetch("/api/admin/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.ok) {
      showContentMsg("Contenido guardado. Los cambios ya están en vivo en el sitio.", true);
      window.__lastContent = payload;
    } else {
      showContentMsg(data.error || "Error al guardar", false);
    }
  } catch (err) {
    showContentMsg("Error de conexión al guardar", false);
  }
});
