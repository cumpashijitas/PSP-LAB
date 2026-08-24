// PSP LAB — lógica compartida de las páginas "VER MÁS" (listado completo de
// trabajos o de modelos). Son páginas independientes y livianas: solo pintan
// el nav, el footer y la galería completa (sin límite), con contenido
// editable desde /admin.html — sin loader, sin scroll animado ni GSAP.

import { loadGallery } from "./gallery.js";

function setText(id, value) {
  const el = document.getElementById(id);
  if (el && value !== undefined && value !== null && value !== "") el.textContent = value;
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function waLink(number, message) {
  const digits = (number || "").replace(/[^\d]/g, "");
  const text = message ? "?text=" + encodeURIComponent(message) : "";
  return digits ? `https://wa.me/${digits}${text}` : "#";
}

/**
 * @param {object} opts
 * @param {string} opts.endpoint - ej. "/api/jobs"
 * @param {string} opts.responseKey - ej. "jobs"
 * @param {string} opts.contentKey - clave en content.json para eyebrow/título, ej. "trabajos"
 * @param {string} opts.fallbackTitle1 - línea 1 de título si no hay contenido guardado
 * @param {string} opts.fallbackTitle2 - línea 2 de título si no hay contenido guardado
 * @param {string[]} opts.metaFields
 * @param {string} opts.emptyMessage
 */
export async function initSubpage(opts) {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  let content = {};
  try {
    const res = await fetch("/api/content");
    const data = await res.json();
    content = data.content || {};
  } catch (err) {
    console.error("No se pudo cargar el contenido del sitio:", err);
  }

  const hero = content.hero || {};
  const section = content[opts.contentKey] || {};
  const contact = content.contact || {};
  const seo = content.seo || {};

  // --- marca (nav + footer) ---
  if (hero.line1 && hero.line2) {
    const l1 = escapeHtml(hero.line1);
    const l2 = escapeHtml(hero.line2);
    document.querySelectorAll(".brand-mark").forEach((el) => {
      el.innerHTML = `${l1}<em>${l2}</em>`;
    });
  }

  // --- título de la sección (el eyebrow se reutiliza del contenido editable;
  // el título queda fijo como "Todos los..." para distinguir esta vista del
  // resumen de la página principal) ---
  setText("page-eyebrow", section.eyebrow);

  // --- pestaña del navegador ---
  if (seo.title) document.title = `${opts.pageLabel} — ${seo.title}`;

  // --- whatsapp (nav) ---
  const wa = waLink(contact.whatsapp, contact.whatsappMessage);
  const navWa = document.getElementById("nav-whatsapp");
  if (navWa) navWa.href = wa;

  // --- footer / contacto ---
  setText("footer-tagline", contact.footerTagline);
  const footerWa = document.getElementById("footer-whatsapp");
  if (footerWa) footerWa.href = waLink(contact.whatsapp, "");
  const footerEmail = document.getElementById("footer-email");
  if (footerEmail && contact.email) {
    footerEmail.href = "mailto:" + contact.email;
    footerEmail.textContent = contact.email;
  }
  const footerIg = document.getElementById("footer-instagram");
  if (footerIg) {
    if (contact.instagram) {
      footerIg.href = contact.instagram;
      footerIg.style.display = "";
    } else {
      footerIg.style.display = "none";
    }
  }
  setText("footer-location", contact.location);

  const extraWrap = document.getElementById("footer-extra-contacts");
  if (extraWrap && Array.isArray(contact.extra)) {
    extraWrap.innerHTML = contact.extra
      .filter((c) => c && (c.label || c.value))
      .map((c) => {
        const label = escapeHtml(c.label || c.value || "");
        const value = (c.value || "").trim();
        let href = "";
        if (/^https?:\/\//i.test(value) || /^www\./i.test(value)) {
          href = /^www\./i.test(value) ? "https://" + value : value;
        } else if (value.includes("@")) {
          href = "mailto:" + value;
        }
        return href
          ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${label}</a>`
          : `<span class="footer-plain">${label}${value && value !== label ? ": " + escapeHtml(value) : ""}</span>`;
      })
      .join("");
  }

  // --- galería completa (sin límite) ---
  await loadGallery({
    endpoint: opts.endpoint,
    responseKey: opts.responseKey,
    containerId: "gallery",
    emptyId: "gallery-empty",
    metaFields: opts.metaFields,
    emptyMessage: opts.emptyMessage,
  });

  // --- nav: se intensifica al hacer scroll (igual que en la página principal) ---
  const navEl = document.getElementById("nav");
  if (navEl) {
    const updateNavState = () => navEl.classList.toggle("is-scrolled", window.scrollY > 40);
    window.addEventListener("scroll", updateNavState, { passive: true });
    updateNavState();
  }
}
