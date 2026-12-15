/* One report per map view. The page names its view on <body data-view data-title>: the map opens on that view,
   then the ranking of countries and the ranking of labs on the same metric (Gold data only), then the Method note.
   A lab or country with no figure for the metric is listed at the end as "No figure". */
(function () {
  "use strict";
  const { esc } = SC;
  const view = document.body.dataset.view, title = document.body.dataset.title;
  SC.chrome("report");
  const root = document.getElementById("qmap"), main = document.getElementById("report");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
  const TOKEN = window.LOGO_DEV_TOKEN || "";
  const initials = (n) => n.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const logo = (l) => !l.domain || !TOKEN ? `<span class="rp-logo ph">${esc(initials(l.lab))}</span>`
    : `<img class="rp-logo" src="https://img.logo.dev/${encodeURIComponent(l.domain)}?token=${TOKEN}&size=56&format=png&retina=true&fallback=404" alt="" width="28" height="28" loading="lazy" data-ph="${esc(initials(l.lab))}">`;

  QMap.mount(root, { view, title }).then(() => build(root.QM)).catch((e) => { main.textContent = "The report failed to load (" + e.message + "). Reload."; throw e; });

  // What each report ranks: the country figure comes from the map (one source of truth), the lab figure from Gold.
  const usd = (l) => (l.valuation || {}).usd || 0;
  const LAB = {
    intelligence: { v: (l) => l.score, t: (l) => String(l.score), label: "Intelligence score", chip: true },
    labs: { v: () => 1, t: () => "", label: "Frontier AI labs", byCountry: true },
    share: { v: (l) => l.share, t: (l) => (l.share < 0.5 ? "<1" : l.share.toFixed(l.share < 10 ? 1 : 0)) + "%", label: "Share of market" },
    valuation: { v: (l) => usd(l) || null, t: null, label: "Valuation" },
  };
  const COUNTRY_LABEL = { intelligence: "Best intelligence score", labs: "Frontier AI labs", share: "Share of market", valuation: "Share of total valuation" };

  function build(QM) {
    const { d, labsOf, by, VAL, TXT, money } = QM;
    const L = LAB[view];
    if (!L.t) L.t = (l) => money(usd(l));
    const isos = Object.keys(labsOf);
    const name = (iso) => (by[iso] || {}).name || iso;
    const cRows = isos.map((iso) => ({ iso, v: VAL[view](iso) })).sort((a, b) => (b.v ?? -1) - (a.v ?? -1) || name(a.iso).localeCompare(name(b.iso)));
    const cMax = Math.max(...cRows.map((r) => r.v || 0));
    const chip = (g) => `<span class="qm-chip g${g || "u"}">${g || "?"}</span>`;
    let h = `<section class="rp-sec"><h2 class="rp-h">Countries</h2><p class="rp-sub">${esc(COUNTRY_LABEL[view])}</p><ol class="rp-bars" data-list="countries">` +
      cRows.map((r, i) => `<li class="rp-row${r.v == null ? " nofig" : ""}" data-iso="${r.iso}" data-v="${r.v ?? ""}" data-rank="${i + 1}">
        <span class="rp-rk">${r.v == null ? "" : i + 1}</span><span class="rp-flag">${flag(r.iso)}</span><span class="rp-name">${esc(name(r.iso))}</span>
        <span class="rp-track">${r.v == null ? "" : `<span class="rp-fill" style="--w:${(r.v / cMax).toFixed(4)}"></span>`}</span>
        <b class="rp-val">${r.v == null ? '<span class="rp-nofig">No figure</span>' : esc(TXT[view](r.v))}</b></li>`).join("") + `</ol></section>`;

    // Labs: ranked on the metric; on the "Number of labs" report, every lab under its country (the count is the bar above).
    const labs = d.labs.slice();
    let lRows;
    if (L.byCountry) lRows = labs.sort((a, b) => (VAL.labs(b.country) - VAL.labs(a.country)) || a.countryName.localeCompare(b.countryName) || (b.score ?? -1) - (a.score ?? -1));
    else lRows = labs.sort((a, b) => (L.v(b) ?? -1) - (L.v(a) ?? -1) || (b.score ?? -1) - (a.score ?? -1));
    const lMax = Math.max(...labs.map((l) => L.v(l) || 0));
    let rank = 0;
    h += `<section class="rp-sec"><h2 class="rp-h">Labs</h2><p class="rp-sub">${esc(L.label)}</p><ol class="rp-bars rp-labs" data-list="labs">` +
      lRows.map((l) => {
        const v = L.v(l), has = v != null;
        if (has) rank++;
        return `<li class="rp-row rp-lab${has ? "" : " nofig"}" tabindex="0" role="button" data-lab="${esc(l.lab)}" data-iso="${l.country}" data-v="${has ? v : ""}" aria-label="${esc(l.lab)}: open its sheet">
          <span class="rp-rk">${has && !L.byCountry ? rank : ""}</span>${logo(l)}<span class="rp-name"><b>${esc(l.lab)}</b><small>${flag(l.country)} ${esc(l.countryName)}</small></span>
          <span class="rp-track">${has && !L.byCountry ? `<span class="rp-fill" style="--w:${(v / lMax).toFixed(4)}"></span>` : ""}</span>
          <b class="rp-val">${has ? (L.byCountry ? "" : esc(L.t(l))) : `<span class="rp-nofig">${esc(noFig(l))}</span>`}${L.chip ? chip(l.grade) : ""}</b><span class="rp-chev" aria-hidden="true">&rsaquo;</span></li>`;
      }).join("") + `</ol></section>`;
    const asOf = (d.reports && d.reports[view] || {}).asOf;
    h += `<div class="rp-foot"><details class="rp-method"><summary>Method</summary><p>${QM.methodHtml()}</p></details>${asOf ? `<p class="rp-asof">Data as of ${esc(SC.longDate(asOf))}.</p>` : ""}</div>`;
    main.innerHTML = h;
    main.removeAttribute("aria-busy");
    main.querySelectorAll("img.rp-logo").forEach((img) => img.addEventListener("error", () => {
      const s = document.createElement("span"); s.className = "rp-logo ph"; s.textContent = img.dataset.ph; img.replaceWith(s);
    }, { once: true }));
    const open = (row) => QM.openLab(row.dataset.iso, row.dataset.lab);
    main.addEventListener("click", (e) => { const r = e.target.closest(".rp-lab"); if (r) open(r); });
    main.addEventListener("keydown", (e) => { const r = e.target.closest(".rp-lab"); if (r && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); open(r); } });
    animate();
  }

  // Why a lab has no figure, when Gold says so (valuation: inside a bigger company, or a public lab).
  function noFig(l) {
    const v = l.valuation || {};
    if (view === "valuation" && v.status === "division") return "Part of " + (v.parent || "a bigger company");
    if (view === "valuation" && v.status === "public") return "Public lab";
    if (view === "share" && l.revenue && !l.revenue.counted) return "No reliable figure";
    return "No figure";
  }
  function flag(iso) { return iso && iso.length === 2 ? String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : ""; }

  // Bars grow as they scroll in, in short cascades.
  function animate() {
    if (reduce) return;
    const rows = [...main.querySelectorAll(".rp-row")];
    rows.forEach((r) => { r.style.opacity = "0"; });
    let batch = 0, t0 = 0;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const now = performance.now(); if (now - t0 > 120) batch = 0; t0 = now;
      const delay = Math.min(batch++, 12) * 40, row = e.target;
      row.style.opacity = "";
      row.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay, easing: EASE, fill: "backwards" });
      const fill = row.querySelector(".rp-fill");
      if (fill) { const w = parseFloat(fill.style.getPropertyValue("--w")) || 0; fill.animate([{ transform: "scaleX(0.02)" }, { transform: `scaleX(${w})` }], { duration: 800, delay: delay + 60, easing: EASE, fill: "backwards" }); }
    }), { rootMargin: "0px 0px -6% 0px" });
    rows.forEach((r) => io.observe(r));
  }
})();
