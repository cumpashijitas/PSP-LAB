// PSP LAB — orquestación del sitio: contenido dinámico + Lenis + ScrollTrigger
// + orbe 3D de fondo en el hero (animación corta, sin scroll)

import { loadGallery } from "./gallery.js";
import { initHeroOrb } from "./three-orb.js";

document.getElementById("year").textContent = new Date().getFullYear();

/* ============================================================
   Contenido del sitio (editable desde /admin.html)
   ============================================================ */
function setText(id, value) {
  const el = document.getElementById(id);
  if (el && value !== undefined && value !== null) el.textContent = value;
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

function renderInfoGrid(containerId, items) {
  const el = document.getElementById(containerId);
  if (!el || !items) return;
  el.innerHTML = items
    .map(
      (it, i) => `
      <div class="info-card">
        ${it.image ? `<div class="info-card-media"><img src="${it.image}" alt="${escapeHtml(it.name || "")}" loading="lazy" /></div>` : ""}
        <span class="info-card-num">0${i + 1}</span>
        <h3>${escapeHtml(it.name || "")}</h3>
        <p>${escapeHtml(it.description || "")}</p>
      </div>`
    )
    .join("");
}

async function loadContent() {
  let content = {};
  try {
    const res = await fetch("/api/content");
    const data = await res.json();
    content = data.content || {};
  } catch (err) {
    console.error("No se pudo cargar el contenido del sitio:", err);
  }

  const hero = content.hero || {};
  const marquee = content.marquee || [];
  const stats = content.stats || [];
  const servicios = content.servicios || {};
  const pillars = content.pillars || [];
  const materiales = content.materiales || {};
  const modelados = content.modelados || {};
  const trabajos = content.trabajos || {};
  const mision = content.mision || {};
  const vision = content.vision || {};
  const cta = content.cta || {};
  const contact = content.contact || {};
  const seo = content.seo || {};

  // --- SEO ---
  if (seo.title) document.title = seo.title;
  if (seo.description) {
    const meta = document.getElementById("page-description");
    if (meta) meta.setAttribute("content", seo.description);
  }

  // --- hero ---
  setText("hero-line1", hero.line1);
  setText("hero-line2", hero.line2);
  setText("hero-subtitle", hero.subtitle);
  setText("hero-tag", hero.tag);

  // --- nombre de marca (nav + footer + loader) — el hero es la fuente de verdad ---
  if (hero.line1 && hero.line2) {
    const l1 = escapeHtml(hero.line1);
    const l2 = escapeHtml(hero.line2);
    document.querySelectorAll(".brand-mark").forEach((el) => {
      el.innerHTML = `${l1}<em>${l2}</em>`;
    });
    const loaderMark = document.querySelector(".loader-mark");
    if (loaderMark) loaderMark.innerHTML = `${l1}<span>${l2}</span>`;
  }

  // --- marquee (se duplica el contenido para el loop infinito) ---
  const marqueeTrack = document.getElementById("marquee-track");
  if (marqueeTrack && marquee.length) {
    const items = marquee
      .map((item) => `<span>${escapeHtml(item)}</span><span class="dot">·</span>`)
      .join("");
    marqueeTrack.innerHTML = items + items;
  }

  // --- stats ---
  const statsGrid = document.getElementById("stats-grid");
  if (statsGrid && stats.length) {
    statsGrid.innerHTML = stats
      .map(
        (s) => `
        <div class="stat">
          <span class="stat-num" data-count="${s.value}" data-decimals="${s.decimals || 0}" data-suffix="${escapeHtml(s.suffix || "")}">0</span>
          <span class="stat-label">${escapeHtml(s.label || "")}</span>
        </div>`
      )
      .join("");
  }

  // --- servicios / pilares ---
  setText("servicios-eyebrow", servicios.eyebrow);
  setText("servicios-title1", servicios.titleLine1);
  setText("servicios-title2", servicios.titleLine2);
  pillars.forEach((p, i) => {
    const card = document.querySelector(`.pillar[data-pillar="${i + 1}"]`);
    if (!card) return;
    const titleEl = card.querySelector(".pillar-title");
    const descEl = card.querySelector(".pillar-desc");
    if (titleEl && p.title) titleEl.textContent = p.title;
    if (descEl && p.description) descEl.textContent = p.description;
  });

  // --- materiales ---
  setText("materiales-eyebrow", materiales.eyebrow);
  setText("materiales-title1", materiales.titleLine1);
  setText("materiales-title2", materiales.titleLine2);
  renderInfoGrid("materiales-grid", materiales.items);

  // --- modelados (encabezado; la galería se carga aparte) ---
  setText("modelados-eyebrow", modelados.eyebrow);
  setText("modelados-title1", modelados.titleLine1);
  setText("modelados-title2", modelados.titleLine2);

  // --- trabajos ---
  setText("trabajos-eyebrow", trabajos.eyebrow);
  setText("trabajos-title1", trabajos.titleLine1);
  setText("trabajos-title2", trabajos.titleLine2);

  // --- misión / visión ---
  setText("mision-title", mision.title);
  setText("mision-text", mision.text);
  setText("vision-title", vision.title);
  setText("vision-text", vision.text);

  // --- cta ---
  setText("cta-line1", cta.line1);
  setText("cta-line2", cta.line2);
  setText("cta-highlight", cta.highlight);
  setText("cta-primary", cta.primaryLabel);
  setText("cta-secondary", cta.secondaryLabel);
  const ctaSecondary = document.getElementById("cta-secondary");
  if (ctaSecondary && cta.secondaryLink) ctaSecondary.href = cta.secondaryLink;

  // --- whatsapp (nav + cta) ---
  const wa = waLink(contact.whatsapp, contact.whatsappMessage);
  const navWa = document.getElementById("nav-whatsapp");
  if (navWa) navWa.href = wa;
  const ctaPrimary = document.getElementById("cta-primary");
  if (ctaPrimary) ctaPrimary.href = wa;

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

  // --- contactos adicionales (agregados libremente desde admin) ---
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

  return content;
}

const CONTENT = await loadContent();

/* ============================================================
   Preferencias de accesibilidad
   ============================================================ */
const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const HAS_FINE_POINTER = window.matchMedia("(pointer: fine)").matches;

/* ============================================================
   Lenis (smooth scroll) + GSAP ScrollTrigger
   ============================================================ */
gsap.registerPlugin(ScrollTrigger, SplitText, ScrambleTextPlugin);

let lenis = null;
if (!REDUCED_MOTION) {
  lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  lenis.on("scroll", ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
}

/* ---- scroll suave en enlaces internos ---- */
document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (e) => {
    const id = link.getAttribute("href");
    if (!id || id === "#") return;
    const target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (lenis) {
      lenis.scrollTo(target, { offset: -70, duration: 1.4 });
    } else {
      target.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" });
    }
  });
});

/* ---- nav: se intensifica al hacer scroll ---- */
const navEl = document.getElementById("nav");
function updateNavState() {
  navEl.classList.toggle("is-scrolled", window.scrollY > 40);
}
window.addEventListener("scroll", updateNavState, { passive: true });
if (lenis) lenis.on("scroll", updateNavState);
updateNavState();

/* ============================================================
   Hero: orbe 3D de fondo (animación corta, continua, sin scroll)
   — el texto va siempre por encima (z-index en CSS), estático.
   ============================================================ */
const heroCanvas = document.getElementById("hero-canvas");
if (heroCanvas) {
  initHeroOrb(heroCanvas, { reducedMotion: REDUCED_MOTION });
}

/* ============================================================
   Kinetic title — letras entrando una por una
   ============================================================ */
function splitIntoChars(el) {
  const text = el.textContent;
  el.textContent = "";
  const chars = [...text].map((ch) => {
    const span = document.createElement("span");
    span.className = "char";
    span.textContent = ch === " " ? " " : ch;
    el.appendChild(span);
    return span;
  });
  return chars;
}

const titleLines = document.querySelectorAll(".kinetic-title .line");
const allChars = [];
titleLines.forEach((line) => allChars.push(...splitIntoChars(line)));
gsap.set(allChars, { yPercent: 120, opacity: 0 });

function playIntro() {
  const tl = gsap.timeline({ defaults: { ease: "power4.out" } });
  tl.to(allChars, {
    yPercent: 0,
    opacity: 1,
    duration: 1.1,
    stagger: 0.045,
  })
    .to(".hero-sub", { opacity: 1, duration: 0.8 }, "-=0.5")
    .to(".hero-tag", { opacity: 1, duration: 0.8 }, "-=0.6")
    .to(".scroll-cue", { opacity: 1, duration: 0.8 }, "-=0.5");
}

/* ============================================================
   Loader
   ============================================================ */
const loader = document.getElementById("loader");
const loaderBar = loader.querySelector(".loader-bar span");

let progress = 0;
const fakeLoad = setInterval(() => {
  progress += Math.random() * 18;
  if (progress >= 100) progress = 100;
  loaderBar.style.width = progress + "%";
  if (progress >= 100) clearInterval(fakeLoad);
}, 90);

function revealSite() {
  if (revealSite.done) return; // evita ejecutarlo dos veces
  revealSite.done = true;
  setTimeout(() => {
    loaderBar.style.width = "100%";
    setTimeout(() => {
      loader.classList.add("hidden");
      playIntro();
      ScrollTrigger.refresh();
    }, 250);
  }, 350);
}

// el evento "load" puede haber ocurrido YA antes de llegar a esta línea
// (por ejemplo, mientras el módulo esperaba /api/content) — en ese caso
// nunca volvería a dispararse y el loader se quedaría pegado para siempre.
if (document.readyState === "complete") {
  revealSite();
} else {
  window.addEventListener("load", revealSite);
}
// red de seguridad: pase lo que pase, el loader nunca queda colgado más de 6s.
setTimeout(revealSite, 6000);

// las fuentes web pueden cargar después del layout inicial y cambiar la
// altura real de las secciones — recalculamos cuando estén listas.
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}

/* ============================================================
   Stats — conteo animado al entrar en pantalla
   ============================================================ */
document.querySelectorAll(".stat-num").forEach((el) => {
  const target = parseFloat(el.dataset.count);
  const decimals = parseInt(el.dataset.decimals || "0", 10);
  const suffix = el.dataset.suffix || "";
  const counter = { val: 0 };

  ScrollTrigger.create({
    trigger: el,
    start: "top 85%",
    once: true,
    onEnter: () => {
      gsap.to(counter, {
        val: target,
        duration: 1.8,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = counter.val.toFixed(decimals) + suffix;
        },
      });
    },
  });
});

/* ============================================================
   Pilares — entrada escalonada de las 3 cards
   ============================================================ */
ScrollTrigger.create({
  trigger: "#pillars-grid",
  start: "top 80%",
  once: true,
  onEnter: () => {
    gsap.utils.toArray(".pillar").forEach((card, i) => {
      setTimeout(() => card.classList.add("is-active"), i * 130);
    });
  },
});

/* ============================================================
   Materiales / Máquinas — entrada escalonada de las info-cards
   ============================================================ */
function initInfoGridReveal(gridSelector) {
  const grid = document.querySelector(gridSelector);
  if (!grid) return;
  const cards = grid.querySelectorAll(".info-card");
  gsap.set(cards, { opacity: 0, y: 30 });
  ScrollTrigger.create({
    trigger: grid,
    start: "top 80%",
    once: true,
    onEnter: () => {
      gsap.to(cards, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: "power3.out" });
    },
  });
}
initInfoGridReveal("#materiales-grid");

/* ============================================================
   Misión / Visión — entrada suave
   ============================================================ */
gsap.utils.toArray(".mv-card").forEach((card, i) => {
  gsap.set(card, { opacity: 0, y: 30 });
  ScrollTrigger.create({
    trigger: card,
    start: "top 82%",
    once: true,
    onEnter: () => gsap.to(card, { opacity: 1, y: 0, duration: 0.7, delay: i * 0.1, ease: "power3.out" }),
  });
});

/* ============================================================
   Títulos de sección — revelado kinetic con SplitText
   ============================================================ */
function initTitleReveals() {
  document.querySelectorAll(".section-title, .cta-title").forEach((el) => {
    const split = new SplitText(el, { type: "lines", mask: "lines", linesClass: "split-line" });
    gsap.set(split.lines, { yPercent: 100, opacity: 0 });
    ScrollTrigger.create({
      trigger: el,
      start: "top 85%",
      once: true,
      onEnter: () => {
        gsap.to(split.lines, {
          yPercent: 0,
          opacity: 1,
          duration: 1,
          stagger: 0.08,
          ease: "power4.out",
        });
      },
    });
  });
}

if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(initTitleReveals);
} else {
  initTitleReveals();
}

/* ============================================================
   Parallax sutil del fondo de "Servicios"
   ============================================================ */
const pillarsBg = document.querySelector(".pillars-bg");
if (pillarsBg && !REDUCED_MOTION) {
  gsap.to(pillarsBg, {
    yPercent: 12,
    ease: "none",
    scrollTrigger: {
      trigger: "#servicios",
      start: "top bottom",
      end: "bottom top",
      scrub: true,
    },
  });
}

/* ============================================================
   Cursor personalizado (solo mouse/trackpad)
   ============================================================ */
if (HAS_FINE_POINTER && !REDUCED_MOTION) {
  document.body.classList.add("has-cursor");
  const dot = document.getElementById("cursor-dot");
  const ring = document.getElementById("cursor-ring");

  const setDot = gsap.quickTo(dot, "x", { duration: 0.05, ease: "none" });
  const setDotY = gsap.quickTo(dot, "y", { duration: 0.05, ease: "none" });
  const setRing = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3.out" });
  const setRingY = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3.out" });

  window.addEventListener("mousemove", (e) => {
    setDot(e.clientX);
    setDotY(e.clientY);
    setRing(e.clientX);
    setRingY(e.clientY);
  });

  document.addEventListener("mouseover", (e) => {
    if (e.target.closest("a, button, .job-card, .pillar, .info-card")) ring.classList.add("is-hover");
  });
  document.addEventListener("mouseout", (e) => {
    if (e.target.closest("a, button, .job-card, .pillar, .info-card") && !e.relatedTarget?.closest("a, button, .job-card, .pillar, .info-card")) {
      ring.classList.remove("is-hover");
    }
  });
}

/* ============================================================
   Botones magnéticos
   ============================================================ */
if (HAS_FINE_POINTER && !REDUCED_MOTION) {
  document.querySelectorAll(".btn, .nav-cta").forEach((btn) => {
    const moveX = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
    const moveY = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });

    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const relX = e.clientX - rect.left - rect.width / 2;
      const relY = e.clientY - rect.top - rect.height / 2;
      moveX(relX * 0.35);
      moveY(relY * 0.35);
    });
    btn.addEventListener("mouseleave", () => {
      moveX(0);
      moveY(0);
    });
  });
}

/* ============================================================
   Texto "scramble" al pasar el mouse (nav CTA + botón principal)
   ============================================================ */
if (HAS_FINE_POINTER && !REDUCED_MOTION) {
  document.querySelectorAll(".nav-cta, .btn-primary").forEach((el) => {
    el.addEventListener("mouseenter", () => {
      gsap.to(el, {
        duration: 0.6,
        scrambleText: { text: el.textContent, chars: "01·", revealDelay: 0.15, speed: 0.4 },
        ease: "none",
      });
    });
  });
}

/* ============================================================
   Galerías dinámicas (trabajos + modelos, vía panel admin)
   — la vista principal solo muestra las primeras 6 de cada una;
   "VER MÁS" lleva a la página independiente con el listado completo.
   Las tarjetas son estáticas (sin tilt ni animaciones de hover).
   ============================================================ */
const GALLERY_PREVIEW_LIMIT = 6;

loadGallery({
  endpoint: "/api/jobs",
  responseKey: "jobs",
  containerId: "gallery",
  emptyId: "gallery-empty",
  metaFields: ["material", "price"],
  emptyMessage: "Aún no hay trabajos publicados. Sube tus primeras piezas desde el panel de administración (/admin.html).",
  limit: GALLERY_PREVIEW_LIMIT,
}).then(({ total }) => {
  const moreWrap = document.getElementById("trabajos-more");
  if (moreWrap) moreWrap.hidden = total <= GALLERY_PREVIEW_LIMIT;
});

loadGallery({
  endpoint: "/api/models",
  responseKey: "models",
  containerId: "models-gallery",
  emptyId: "models-gallery-empty",
  metaFields: ["software"],
  emptyMessage: "Aún no hay modelos publicados. Sube capturas de tus modelos y laminados desde el panel de administración (/admin.html).",
  limit: GALLERY_PREVIEW_LIMIT,
}).then(({ total }) => {
  const moreWrap = document.getElementById("modelados-more");
  if (moreWrap) moreWrap.hidden = total <= GALLERY_PREVIEW_LIMIT;
});
