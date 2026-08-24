// PSP LAB — panel de administración: CRUD de "Modelos 3D" (capturas del laminador)

const modelForm = document.getElementById("model-form");
const modelIdField = document.getElementById("model-id");
const mTitleField = document.getElementById("model-title");
const mDescField = document.getElementById("model-description");
const mSoftwareField = document.getElementById("model-software");
const mTagField = document.getElementById("model-tag");
const mImageField = document.getElementById("model-image");
const mImagePreview = document.getElementById("model-image-preview");
const mImagePreviewImg = document.getElementById("model-image-preview-img");
const mFormTitle = document.getElementById("model-form-title");
const mSubmitBtn = document.getElementById("model-submit-btn");
const mCancelEditBtn = document.getElementById("model-cancel-edit-btn");
const mFormMsg = document.getElementById("model-form-msg");
const modelList = document.getElementById("model-list");

function showModelMsg(text, ok) {
  mFormMsg.textContent = text;
  mFormMsg.className = "admin-msg " + (ok ? "ok" : "err");
  mFormMsg.hidden = false;
  setTimeout(() => (mFormMsg.hidden = true), 4000);
}

function resetModelForm() {
  modelForm.reset();
  modelIdField.value = "";
  mImagePreview.hidden = true;
  document.getElementById("model-image-hint").textContent = "Haz clic o arrastra una captura aquí";
  mFormTitle.textContent = "Nuevo modelo";
  mSubmitBtn.textContent = "Publicar modelo";
  mCancelEditBtn.hidden = true;
}

const mImageDrop = document.getElementById("model-image-drop");
const mImageHint = document.getElementById("model-image-hint");

mImageField.addEventListener("change", () => {
  const file = mImageField.files[0];
  if (!file) {
    mImagePreview.hidden = true;
    mImageHint.textContent = "Haz clic o arrastra una captura aquí";
    return;
  }
  mImagePreviewImg.src = URL.createObjectURL(file);
  mImagePreview.hidden = false;
  mImageHint.textContent = file.name;
});

["dragenter", "dragover"].forEach((evt) =>
  mImageDrop.addEventListener(evt, (e) => {
    e.preventDefault();
    mImageDrop.classList.add("is-dragover");
  })
);
["dragleave", "drop"].forEach((evt) =>
  mImageDrop.addEventListener(evt, (e) => {
    e.preventDefault();
    mImageDrop.classList.remove("is-dragover");
  })
);
mImageDrop.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (!file || !file.type.startsWith("image/")) return;
  const dt = new DataTransfer();
  dt.items.add(file);
  mImageField.files = dt.files;
  mImageField.dispatchEvent(new Event("change"));
});

mCancelEditBtn.addEventListener("click", resetModelForm);

modelForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = modelIdField.value;
  const fd = new FormData();
  fd.append("title", mTitleField.value);
  fd.append("description", mDescField.value);
  fd.append("software", mSoftwareField.value);
  fd.append("tag", mTagField.value);
  if (mImageField.files[0]) fd.append("image", mImageField.files[0]);

  const url = id ? `/api/admin/models/${id}` : "/api/admin/models";
  const method = id ? "PUT" : "POST";

  try {
    const res = await fetch(url, { method, body: fd });
    const data = await res.json();
    if (data.ok) {
      showModelMsg(id ? "Modelo actualizado." : "Modelo publicado.", true);
      resetModelForm();
      loadModels();
    } else {
      showModelMsg(data.error || "Error al guardar", false);
    }
  } catch (err) {
    showModelMsg("Error de conexión", false);
  }
});

async function loadModels() {
  modelList.innerHTML = `<p class="admin-empty">Cargando…</p>`;
  try {
    const res = await fetch("/api/admin/models");
    const data = await res.json();
    const models = data.models || [];

    if (!models.length) {
      modelList.innerHTML = `<p class="admin-empty">Aún no publicaste ningún modelo. Usa el formulario para agregar el primero.</p>`;
      return;
    }

    modelList.innerHTML = models.map(modelRow).join("");

    modelList.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => editModel(btn.dataset.edit, models));
    });
    modelList.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteModel(btn.dataset.delete));
    });
    modelList.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleModelPublish(btn.dataset.toggle, models));
    });
  } catch (err) {
    modelList.innerHTML = `<p class="admin-empty">Error cargando los modelos.</p>`;
  }
}

function modelRow(item) {
  const thumb = item.image ? `<img src="${item.image}" alt="" />` : "";
  const status = item.published === false
    ? `<span class="status-badge hidden-status">Oculto</span>`
    : `<span class="status-badge published">Publicado</span>`;
  const meta = item.software || "";
  return `
    <div class="admin-job-row">
      <div class="admin-job-thumb">${thumb}</div>
      <div class="admin-job-info">
        <h4>${item.title}</h4>
        <span>${meta}${meta ? " · " : ""}${status}</span>
      </div>
      <div class="admin-job-actions">
        <button data-toggle="${item.id}">${item.published === false ? "Publicar" : "Ocultar"}</button>
        <button data-edit="${item.id}">Editar</button>
        <button class="danger" data-delete="${item.id}">Eliminar</button>
      </div>
    </div>
  `;
}

function editModel(id, models) {
  const item = models.find((m) => m.id === id);
  if (!item) return;
  modelIdField.value = item.id;
  mTitleField.value = item.title || "";
  mDescField.value = item.description || "";
  mSoftwareField.value = item.software || "";
  mTagField.value = item.tag || "";
  if (item.image) {
    mImagePreviewImg.src = item.image;
    mImagePreview.hidden = false;
  } else {
    mImagePreview.hidden = true;
  }
  mFormTitle.textContent = "Editar modelo";
  mSubmitBtn.textContent = "Guardar cambios";
  mCancelEditBtn.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function toggleModelPublish(id, models) {
  const item = models.find((m) => m.id === id);
  if (!item) return;
  const fd = new FormData();
  fd.append("published", item.published === false ? "true" : "false");
  const res = await fetch(`/api/admin/models/${id}`, { method: "PUT", body: fd });
  const data = await res.json();
  if (data.ok) loadModels();
}

async function deleteModel(id) {
  if (!confirm("¿Eliminar este modelo? Esta acción no se puede deshacer.")) return;
  const res = await fetch(`/api/admin/models/${id}`, { method: "DELETE" });
  const data = await res.json();
  if (data.ok) loadModels();
}

window.loadModels = loadModels;
