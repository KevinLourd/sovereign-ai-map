/* Landing: the flat world map coloured by the live report's layer, then the report list. */
(function () {
  "use strict";
  const { esc, REPORTS } = SC;
  SC.chrome("index");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const live = REPORTS.filter((r) => r.status === "live" && r.layer);
  const map = Globe.create(document.getElementById("globe"), { label: "World map of frontier AI labs by country" });

  SC.layers(live.map((r) => r.id)).then((ls) => {
    map.setLayers(ls, ls.map((l) => l.id));
    document.getElementById("legend").innerHTML = ls.map((l) =>
      (l.legend || []).map((x) => `<li><i style="background:${x.color}"></i>${esc(x.text)}</li>`).join("") +
      `<li><a href="${esc(l.href)}">Open the report</a></li>`).join("");
  }).catch((e) => { document.getElementById("legend").textContent = "The map failed to load (" + e.message + "). Reload."; });

  const list = document.getElementById("rlist");
  list.innerHTML = live.map((r) => `<li><a class="rcard" href="${esc(r.href)}"><h3>${esc(r.title)}</h3><p>${esc(r.theme)}</p>
      <span class="st" style="--c:${r.color}"><i></i>Read the report</span></a></li>`).join("");
  if (!reduce) {
    const cards = [...list.querySelectorAll(".rcard")];
    cards.forEach((c) => { c.style.opacity = "0"; });
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.disconnect();
      cards.forEach((c, i) => { c.style.opacity = ""; c.animate([{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: i * 60, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "backwards" }); });
    }), { rootMargin: "0px 0px -10% 0px" });
    io.observe(list);
  }
})();
