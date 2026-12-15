/* Landing: the question map (qmap.js), then the report list. */
(function () {
  "use strict";
  const { esc, REPORTS } = SC;
  SC.chrome("index");
  QMap.mount(document.getElementById("qmap")).catch((e) => { document.getElementById("qmap").textContent = "The map failed to load (" + e.message + "). Reload."; });
  const live = REPORTS.filter((r) => r.status === "live");
  // Each card shows its edition month, read from Gold.
  SC.json("data/labs.json").then((d) => document.querySelectorAll("#rlist [data-view]").forEach((el) => {
    const r = (d.reports || {})[el.dataset.view]; if (r) el.querySelector(".rc-ed").textContent = SC.month(r.asOf);
  }));
  document.getElementById("rlist").innerHTML = live.map((r) => `<li><a class="rcard" href="${esc(r.href)}" data-view="${esc(r.view)}"><span class="rc-ed"></span><h3>${esc(r.title)}</h3><p>${esc(r.theme)}</p>
      <span class="st" style="--c:${r.color}"><i></i>Read the report</span></a></li>`).join("");
})();
