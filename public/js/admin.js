// PSP LAB — panel de administración: CRUD de trabajos (sin contraseña)

const jobForm = document.getElementById("job-form");
const jobIdField = document.getElementById("job-id");
const titleField = document.getElementById("job-title");
const descField = document.getElementById("job-description");
const materialField = document.getElementById("job-material");
const priceField = document.getElementById("job-price");
const tagField = document.getElementById("job-tag");
const imageField = document.getElementById("job-image");
const imagePreview = document.getElementById("image-preview");
const imagePreviewImg = document.getElementById("image-preview-img");
const formTitle = document.getElementById("form-title");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");
const formMsg = document.getElementById("form-msg");
const jobList = document.getElementById("job-list");

function showMsg(text, ok) {
  formMsg.textContent = text;
  formMsg.className = "admin-msg " + (ok ? "ok" : "err");
  formMsg.hidden = false;
  setTimeout(() => (formMsg.hidden = true), 4000);
}

function resetForm() {
  jobForm.reset();
  jobIdField.value = "";
  imagePreview.hidden = true;
  document.getElementById("job-image-hint").textContent = "Haz clic o arrastra una foto aquí";
  formTitle.textContent = "Nuevo trabajo";
  submitBtn.textContent = "Publicar trabajo";
  cancelEditBtn.hidden = true;
}

const imageDrop = document.getElementById("job-image-drop");
const imageHint = document.getElementById("job-image-hint");

imageField.addEventListener("change", () => {
  const file = imageField.files[0];
  if (!file) {
    imagePreview.hidden = true;
    imageHint.textContent = "Haz clic o arrastra una foto aquí";
    return;
  }
  imagePreviewImg.src = URL.createObjectURL(file);
  imagePreview.hidden = false;
  imageHint.textContent = file.name;
});

// arrastrar y soltar una imagen
["dragenter", "dragover"].forEach((evt) =>
  imageDrop.addEventListener(evt, (e) => {
    e.preventDefault();
    imageDrop.classList.add("is-dragover");
  })
);
["dragleave", "drop"].forEach((evt) =>
  imageDrop.addEventListener(evt, (e) => {
    e.preventDefault();
    imageDrop.classList.remove("is-dragover");
  })
);
imageDrop.addEventListener("drop", (e) => {
  const file = e.dataTransfer.files[0];
  if (!file || !file.type.startsWith("image/")) return;
  const dt = new DataTransfer();
  dt.items.add(file);
  imageField.files = dt.files;
  imageField.dispatchEvent(new Event("change"));
});

cancelEditBtn.addEventListener("click", resetForm);

/* ---------------- crear / editar ---------------- */
jobForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = jobIdField.value;
  const fd = new FormData();
  fd.append("title", titleField.value);
  fd.append("description", descField.value);
  fd.append("material", materialField.value);
  fd.append("price", priceField.value);
  fd.append("tag", tagField.value);
  if (imageField.files[0]) fd.append("image", imageField.files[0]);

  const url = id ? `/api/admin/jobs/${id}` : "/api/admin/jobs";
  const method = id ? "PUT" : "POST";

  try {
    const res = await fetch(url, { method, body: fd });
    const data = await res.json();
    if (data.ok) {
      showMsg(id ? "Trabajo actualizado." : "Trabajo publicado.", true);
      resetForm();
      loadJobs();
    } else {
      showMsg(data.error || "Error al guardar", false);
    }
  } catch (err) {
    showMsg("Error de conexión", false);
  }
});

/* ---------------- listar ---------------- */
async function loadJobs() {
  jobList.innerHTML = `<p class="admin-empty">Cargando…</p>`;
  try {
    const res = await fetch("/api/admin/jobs");
    const data = await res.json();
    const jobs = data.jobs || [];

    if (!jobs.length) {
      jobList.innerHTML = `<p class="admin-empty">Aún no publicaste ningún trabajo. Usa el formulario para agregar el primero.</p>`;
      return;
    }

    jobList.innerHTML = jobs.map(jobRow).join("");

    jobList.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => editJob(btn.dataset.edit, jobs));
    });
    jobList.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteJob(btn.dataset.delete));
    });
    jobList.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => togglePublish(btn.dataset.toggle, jobs));
    });
  } catch (err) {
    jobList.innerHTML = `<p class="admin-empty">Error cargando los trabajos.</p>`;
  }
}

function jobRow(job) {
  const thumb = job.image
    ? `<img src="${job.image}" alt="" />`
    : "";
  const status = job.published === false
    ? `<span class="status-badge hidden-status">Oculto</span>`
    : `<span class="status-badge published">Publicado</span>`;
  const meta = [job.material, job.price].filter(Boolean).join(" · ");
  return `
    <div class="admin-job-row">
      <div class="admin-job-thumb">${thumb}</div>
      <div class="admin-job-info">
        <h4>${job.title}</h4>
        <span>${meta}${meta ? " · " : ""}${status}</span>
      </div>
      <div class="admin-job-actions">
        <button data-toggle="${job.id}">${job.published === false ? "Publicar" : "Ocultar"}</button>
        <button data-edit="${job.id}">Editar</button>
        <button class="danger" data-delete="${job.id}">Eliminar</button>
      </div>
    </div>
  `;
}

function editJob(id, jobs) {
  const job = jobs.find((j) => j.id === id);
  if (!job) return;
  jobIdField.value = job.id;
  titleField.value = job.title || "";
  descField.value = job.description || "";
  materialField.value = job.material || "";
  priceField.value = job.price || "";
  tagField.value = job.tag || "";
  if (job.image) {
    imagePreviewImg.src = job.image;
    imagePreview.hidden = false;
  } else {
    imagePreview.hidden = true;
  }
  formTitle.textContent = "Editar trabajo";
  submitBtn.textContent = "Guardar cambios";
  cancelEditBtn.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function togglePublish(id, jobs) {
  const job = jobs.find((j) => j.id === id);
  if (!job) return;
  const fd = new FormData();
  fd.append("published", job.published === false ? "true" : "false");
  const res = await fetch(`/api/admin/jobs/${id}`, { method: "PUT", body: fd });
  const data = await res.json();
  if (data.ok) loadJobs();
}

async function deleteJob(id) {
  if (!confirm("¿Eliminar este trabajo? Esta acción no se puede deshacer.")) return;
  const res = await fetch(`/api/admin/jobs/${id}`, { method: "DELETE" });
  const data = await res.json();
  if (data.ok) loadJobs();
}

loadJobs();
