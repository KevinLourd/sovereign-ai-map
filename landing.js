/* Landing: one globe where each live report is a layer the reader switches on or off, then the report list. */
(function () {
  "use strict";
  const { esc, REPORTS } = SC;
  SC.chrome("index");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const live = REPORTS.filter((r) => r.status === "live" && r.layer);
  const globe = Globe.create(document.getElementById("globe"), { label: "World map with report layers" });
  const on = new Set(live.map((r) => r.id));
  let layers = [];

  const bar = document.getElementById("layerbar");
  bar.innerHTML = REPORTS.map((r) => r.status === "live" && r.layer
    ? `<button type="button" class="lyr" data-id="${r.id}" aria-pressed="true" style="--c:${r.color}"><i></i>${esc(r.title)}</button>`
    : `<button type="button" class="lyr" disabled style="--c:${r.color}"><i></i>${esc(r.title)} <small>soon</small></button>`).join("");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest(".lyr[data-id]"); if (!b) return;
    const id = b.dataset.id, now = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(now));
    if (now) on.add(id); else on.delete(id);
    globe.toggle(id, now); legend();
  });

  function legend() {
    document.getElementById("legend").innerHTML = layers.filter((l) => on.has(l.id)).map((l) =>
      `<li class="lg-row"><b>${esc(l.name)}</b>` + (l.legend || []).map((x) => `<span><i style="background:${x.color}"></i>${esc(x.text)}</span>`).join("") +
      `<a href="${esc(l.href)}">Open</a></li>`).join("");
  }

  SC.layers(live.map((r) => r.id)).then((ls) => { layers = ls; globe.setLayers(ls, [...on]); legend(); })
    .catch((e) => { document.getElementById("legend").textContent = "A layer failed to load (" + e.message + "). Reload."; });

  const list = document.getElementById("rlist");
  list.innerHTML = REPORTS.map((r, i) => {
    const inner = `<span class="num">Report ${i + 1}</span><h3>${esc(r.title)}</h3><p>${esc(r.theme)}</p>
      <span class="st" style="--c:${r.color}"><i></i>${r.status === "live" ? "Read the report" : "Coming"}</span>`;
    return `<li>${r.status === "live" ? `<a class="rcard" href="${esc(r.href)}">${inner}</a>` : `<div class="rcard coming">${inner}</div>`}</li>`;
  }).join("");
  if (!reduce) {
    const cards = [...list.querySelectorAll(".rcard")];
    cards.forEach((c) => { c.style.opacity = "0"; });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.disconnect();
      cards.forEach((c, i) => { c.style.opacity = ""; c.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: c.classList.contains("coming") ? 0.55 : 1, transform: "none" }], { duration: 480, delay: i * 60, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "backwards" }); });
    }), { rootMargin: "0px 0px -10% 0px" });
    io.observe(list);
  }
})();
