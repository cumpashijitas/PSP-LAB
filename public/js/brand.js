// PSP LAB — carga el logo real si existe en /assets/.
// Usa la versión de fondo CLARO en el nav/admin (fondos blancos) y la de
// fondo OSCURO en el footer (fondo negro), para que cada una se integre
// sin mostrar un recuadro de color distinto al de su sección.
// Si ninguna existe todavía, se queda con el logo de texto (fallback).
(function () {
  const LIGHT_LOGO = "/assets/logo_claro.png";
  const DARK_LOGO = "/assets/logo.png";

  function probe(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
      img.src = src + "?" + Date.now();
    });
  }

  function applyLogo(lightOk, darkOk) {
    const defaultSrc = lightOk ? LIGHT_LOGO : DARK_LOGO;
    const footerSrc = darkOk ? DARK_LOGO : defaultSrc;
    document.querySelectorAll(".brand-logo-crop").forEach((wrap) => {
      const img = wrap.querySelector(".brand-logo");
      img.src = wrap.closest("footer") ? footerSrc : defaultSrc;
      wrap.hidden = false;
    });
    document.querySelectorAll(".brand-mark").forEach((el) => {
      el.hidden = true;
    });
  }

  Promise.all([probe(LIGHT_LOGO), probe(DARK_LOGO)]).then(([lightOk, darkOk]) => {
    if (lightOk || darkOk) applyLogo(lightOk, darkOk);
  });
})();
