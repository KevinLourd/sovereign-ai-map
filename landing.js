/* Landing: the question map (qmap.js), then the report list. */
(function () {
  "use strict";
  const { esc, REPORTS } = SC;
  SC.chrome("index");
  QMap.mount(document.getElementById("qmap")).catch((e) => { document.getElementById("qmap").textContent = "The map failed to load (" + e.message + "). Reload."; });
  const live = REPORTS.filter((r) => r.status === "live");
  document.getElementById("rlist").innerHTML = live.map((r) => `<li><a class="rcard" href="${esc(r.href)}"><h3>${esc(r.title)}</h3><p>${esc(r.theme)}</p>
      <span class="st" style="--c:${r.color}"><i></i>Read the report</span></a></li>`).join("");
})();
