/* Motion and pieces shared by the reports: reveal on scroll, count-ups, bar grow, logos, progress bar.
   WAAPI + IntersectionObserver only. Reduced motion: opacity fades, no movement. */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
  const TOKEN = window.LOGO_DEV_TOKEN || "";
  const initials = (n) => String(n).replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  function logo(name, domain, size) {
    const ph = `<span class="logo ph" style="--s:${size}px" aria-hidden="true">${SC.esc(initials(name))}</span>`;
    if (!domain || !TOKEN) return ph;
    return `<img class="logo" style="--s:${size}px" src="https://img.logo.dev/${encodeURIComponent(domain)}?token=${TOKEN}&size=${size}&format=png&retina=true&fallback=404" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" data-ph="${SC.esc(initials(name))}">`;
  }
  function fixLogos(root) {
    root.querySelectorAll("img.logo").forEach((img) => img.addEventListener("error", () => {
      const s = document.createElement("span"); s.className = "logo ph"; s.style.cssText = img.style.cssText; s.setAttribute("aria-hidden", "true"); s.textContent = img.dataset.ph; img.replaceWith(s);
    }, { once: true }));
  }
  function countUp(el, delay) {
    const to = parseFloat(el.dataset.count), dec = to % 1 ? 1 : 0;
    if (reduce || !isFinite(to)) { el.textContent = to.toFixed(dec); return; }
    const t0 = performance.now() + (delay || 0), dur = 900;
    el.textContent = (0).toFixed(dec);
    const step = (t) => { const p = Math.min(1, Math.max(0, (t - t0) / dur)); el.textContent = (to * (1 - Math.pow(1 - p, 4))).toFixed(dec); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function enter(el, delay, from) {
    if (reduce) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay, easing: "ease", fill: "backwards" });
    return el.animate([{ opacity: 0, transform: from || "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 560, delay, easing: EASE, fill: "backwards" });
  }
  function onView(els, fn, margin) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { rootMargin: margin || "0px 0px -12% 0px" });
    els.forEach((el) => io.observe(el));
  }
  // .reveal: rise in on view; [data-stagger] children cascade; .grow (with --w): bar grows; [data-count]: counts up.
  function animate(root) {
    const hero = [...root.querySelectorAll(".lr-hero .reveal")];
    hero.forEach((el, i) => enter(el, 80 + i * 60));
    root.querySelectorAll(".lr-hero [data-count]").forEach((el, i) => countUp(el, 300 + i * 120));
    const rev = [...root.querySelectorAll(".reveal")].filter((el) => !el.closest(".lr-hero"));
    rev.forEach((el) => { el.style.opacity = "0"; });
    onView(rev, (el) => { el.style.opacity = ""; enter(el, 0); el.querySelectorAll("[data-count]").forEach((c) => countUp(c, 120)); });
    root.querySelectorAll("[data-stagger]").forEach((grid) => {
      const kids = [...grid.children];
      kids.forEach((k) => { k.style.opacity = "0"; });
      onView([grid], () => kids.forEach((k, i) => {
        k.style.opacity = ""; enter(k, Math.min(i, 14) * 50, "translateY(18px) scale(0.98)");
        k.querySelectorAll(".grow").forEach((g) => { const w = parseFloat(getComputedStyle(g).getPropertyValue("--w")) || 0; if (!reduce) g.animate([{ transform: "scaleX(0.02)" }, { transform: `scaleX(${w})` }], { duration: 900, delay: Math.min(i, 14) * 50 + 80, easing: EASE, fill: "backwards" }); });
        k.querySelectorAll("[data-count]").forEach((c) => countUp(c, Math.min(i, 14) * 50 + 120));
      }), "0px 0px -8% 0px");
    });
    const bar = document.getElementById("progress");
    if (bar) {
      let ticking = false;
      const upd = () => { ticking = false; const max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
      addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
      upd();
    }
  }
  const flag = (iso2) => iso2 && iso2.length === 2 ? String.fromCodePoint(...[...iso2.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : "";
  window.KIT = { reduce, logo, fixLogos, countUp, enter, onView, animate, flag };
})();
