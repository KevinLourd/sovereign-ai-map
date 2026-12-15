/* The question map, ported from the v1 map (commit 104c4a7, site/app.js): full-bleed SVG, Natural Earth,
   v1 fills and strokes. Question: which countries have a frontier AI lab, and how advanced is it?
   A country's colour = grade of its best lab (rule lab_rank). Click a country: right panel with its labs.
   Added to v1: drag to move, pinch / ctrl + wheel zoom on every device, + / - / reset. Data: data/labs.json. */
(function () {
  "use strict";
  const NUM_TO_ISO2 = {
    "840": "US", "156": "CN", "826": "GB", "250": "FR", "276": "DE", "124": "CA", "376": "IL", "784": "AE", "682": "SA", "634": "QA",
    "356": "IN", "392": "JP", "410": "KR", "702": "SG", "158": "TW", "528": "NL", "756": "CH", "752": "SE", "246": "FI", "578": "NO",
    "380": "IT", "724": "ES", "616": "PL", "643": "RU", "792": "TR", "076": "BR", "036": "AU", "360": "ID", "458": "MY", "704": "VN",
    "484": "MX", "032": "AR", "710": "ZA", "398": "KZ", "818": "EG", "040": "AT", "056": "BE", "208": "DK", "372": "IE", "620": "PT",
    "203": "CZ", "554": "NZ", "764": "TH", "608": "PH", "566": "NG", "404": "KE", "152": "CL", "170": "CO", "586": "PK", "364": "IR",
    "804": "UA", "300": "GR", "348": "HU", "642": "RO", "408": "KP", "112": "BY", "344": "HK", "446": "MO", "862": "VE", "630": "PR"
  };
  const GRADES = ["A", "B", "C", "D"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } };
  const initials = (n) => n.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const cls = (iso, by) => !by[iso] ? "none" : (by[iso].grade || "u");

  function mount(root) {
    root.classList.add("qm");
    root.innerHTML = `
      <section class="qm-stage" aria-label="World map">
        <header class="qm-mast">
          <h1>Which countries have a frontier AI lab, and how advanced is it?</h1>
          <p class="qm-lede">Colour = the grade of the country's best lab. Click a country to see its labs.</p>
        </header>
        <div class="qm-box"><svg class="qm-map" role="img" aria-label="World map coloured by the grade of each country's best AI lab"></svg>
        <div class="qm-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="reset" aria-label="Reset map">&#8634;</button></div></div>
        <ol class="qm-legend" aria-label="Grades"></ol>
        <div class="qm-tip" hidden></div>
      </section>
      <aside class="qm-card" hidden aria-live="polite">
        <button type="button" class="qm-close" aria-label="Close country panel">Close</button>
        <div class="qm-body"></div>
      </aside>`;
    const $ = (s) => root.querySelector(s);
    return Promise.all([
      fetch("data/labs.json").then((r) => { if (!r.ok) throw new Error("data " + r.status); return r.json(); }),
      fetch("vendor/countries-50m.json").then((r) => { if (!r.ok) throw new Error("map " + r.status); return r.json(); })
    ]).then(([d, world]) => draw(root, $, d, world));
  }

  function draw(root, $, d, world) {
    const by = {}, labsOf = {};
    d.countries.forEach((c) => { by[c.iso2] = c; });
    d.labs.forEach((l) => { (labsOf[l.country] = labsOf[l.country] || []).push(l); });
    Object.values(labsOf).forEach((ls) => ls.sort((a, b) => (b.score ?? -1) - (a.score ?? -1)));
    const TOKEN = window.LOGO_DEV_TOKEN || "";
    const labels = Object.assign({}, d.rule, { u: "Has labs, none ranked yet", none: "No frontier AI lab" });
    const chip = (g) => `<span class="qm-chip g${g}">${GRADES.includes(g) ? g : g === "u" ? "?" : "&nbsp;"}</span>`;

    const svg = d3.select($(".qm-map")), node = svg.node();
    const W = node.clientWidth || 1200, H = node.clientHeight || 700;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const features = topojson.feature(world, world.objects.countries).features.filter((f) => f.properties.name !== "Antarctica");
    features.forEach((f) => { f.iso2 = NUM_TO_ISO2[f.id] || null; });
    const isMobile = W < 760;
    const projection = d3.geoNaturalEarth1().fitExtent(isMobile ? [[4, 4], [W - 4, H - 4]] : [[W * 0.2, 150], [W - 20, H - 16]], { type: "FeatureCollection", features });
    const path = d3.geoPath(projection);
    const g = svg.append("g");
    g.append("path").datum(d3.geoGraticule10()).attr("class", "qm-grat").attr("d", path);
    const open = (f) => openCard(f.iso2 && by[f.iso2] ? f.iso2 : null, f.properties.name);
    const paths = g.selectAll("path.qm-c").data(features).join("path")
      .attr("class", (f) => "qm-c g" + cls(f.iso2, by)).attr("d", path)
      .attr("tabindex", 0).attr("role", "button").attr("aria-label", (f) => (by[f.iso2] || {}).name || f.properties.name)
      .on("click", (ev, f) => open(f))
      .on("keydown", (ev, f) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(f); } })
      .on("mousemove", (ev, f) => showTip(ev, f)).on("mouseleave", hideTip);
    const small = features.filter((f) => by[f.iso2] && path.area(f) < 40);
    const dots = g.selectAll("circle.qm-dot").data(small).join("circle")
      .attr("class", (f) => "qm-dot g" + cls(f.iso2, by)).attr("r", isMobile ? 4 : 5)
      .attr("cx", (f) => path.centroid(f)[0]).attr("cy", (f) => path.centroid(f)[1])
      .on("click", (ev, f) => open(f)).on("mousemove", (ev, f) => showTip(ev, f)).on("mouseleave", hideTip);

    // Legend with the count of countries in each class.
    const isos = new Set(features.map((f) => f.iso2 || "n" + f.id));
    const count = { none: 0 };
    isos.forEach((i) => { const k = cls(i, by); count[k] = (count[k] || 0) + 1; });
    $(".qm-legend").innerHTML = [...GRADES, "u", "none"].filter((k) => GRADES.includes(k) || count[k]).map((k) =>
      `<li>${chip(k)}<span>${esc(labels[k])}</span><span class="n">${count[k] || 0}</span></li>`).join("");

    // Move and zoom. Mouse: drag, ctrl / cmd + wheel (a trackpad pinch sends ctrl + wheel). Touch: two-finger pinch;
    // one finger is left to the page so a phone still scrolls past the map.
    const zoom = d3.zoom().scaleExtent([1, 8]).translateExtent([[0, 0], [W, H]])
      .filter((ev) => !ev.button && !ev.touches && (ev.type !== "wheel" || ev.ctrlKey || ev.metaKey))
      .on("zoom", (ev) => { g.attr("transform", ev.transform); dots.attr("r", (isMobile ? 4 : 5) / Math.sqrt(ev.transform.k)); });
    svg.call(zoom).on("dblclick.zoom", null).style("touch-action", "pan-y");
    let pinch = null;
    const pt = (t) => { const r = node.getBoundingClientRect(); return [(t.clientX - r.left) * W / r.width, (t.clientY - r.top) * H / r.height]; };
    node.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 2) { pinch = null; return; }
      const a = pt(e.touches[0]), b = pt(e.touches[1]);
      pinch = { t: d3.zoomTransform(node), dist: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
    }, { passive: true });
    node.addEventListener("touchmove", (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      const a = pt(e.touches[0]), b = pt(e.touches[1]);
      const k = Math.max(1, Math.min(8, pinch.t.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.dist));
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], p0 = pinch.t.invert(pinch.mid);
      zoom.transform(svg, d3.zoomIdentity.translate(mid[0] - p0[0] * k, mid[1] - p0[1] * k).scale(k));
    }, { passive: false });
    node.addEventListener("touchend", (e) => { if (e.touches.length < 2) pinch = null; });
    const ease = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280;
    $(".qm-ctl").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const t = svg.transition().duration(ease);
      if (b.dataset.z === "reset") zoom.transform(t, d3.zoomIdentity); else zoom.scaleBy(t, b.dataset.z === "in" ? 1.6 : 1 / 1.6);
    });

    const tip = $(".qm-tip"), stage = $(".qm-stage");
    function showTip(ev, f) {
      if (isMobile) return;
      const c = by[f.iso2], k = cls(f.iso2, by);
      tip.textContent = c ? `${c.name}: ${GRADES.includes(k) ? "best lab " + k : "labs, none ranked"}` : `${f.properties.name}: no frontier AI lab`;
      const r = stage.getBoundingClientRect();
      tip.style.left = (ev.clientX - r.left + 14) + "px"; tip.style.top = (ev.clientY - r.top + 14) + "px"; tip.hidden = false;
    }
    function hideTip() { tip.hidden = true; }

    const card = $(".qm-card"), body = $(".qm-body");
    let selected = null;
    $(".qm-close").addEventListener("click", closeCard);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) closeCard(); });
    function paintSel() { paths.classed("sel", (f) => !!selected && (f.iso2 || f.properties.name) === selected); dots.classed("sel", (f) => f.iso2 === selected); }
    function logo(l) {
      const ph = `<span class="qm-logo ph" aria-hidden="true">${esc(initials(l.lab))}</span>`;
      if (!l.domain || !TOKEN) return ph;
      return `<img class="qm-logo" src="https://img.logo.dev/${encodeURIComponent(l.domain)}?token=${TOKEN}&size=80&format=png&retina=true&fallback=404" alt="" width="40" height="40" loading="lazy" data-ph="${esc(initials(l.lab))}">`;
    }
    function openCard(iso, name) {
      selected = iso || name; paintSel(); hideTip();
      const c = iso && by[iso], ls = (iso && labsOf[iso]) || [], k = cls(iso, by);
      let h = `<h2>${esc(c ? c.name : name)}</h2>`;
      if (!ls.length) h += `<p class="qm-none">No frontier AI lab found in this country.</p>`;
      else {
        h += `<div class="qm-gl">${chip(k)}<p>${GRADES.includes(k) ? `Best lab: grade ${k}. ${esc(labels[k])}.` : "Has labs, none ranked yet: no public score."} ${ls.length} ${ls.length === 1 ? "lab" : "labs"}.</p></div>`;
        h += `<ul class="qm-labs">${ls.map((l) => `<li class="qm-lab">${logo(l)}<div class="qm-ln"><b>${esc(l.lab)}</b><small>${esc(l.model || "")}</small></div>
          <div class="qm-ls">${l.score != null ? `<b>${l.score}</b>` : `<b class="na">${l.status && l.status.startsWith("Announced") ? "Announced" : "No score"}</b>`}${chip(l.grade || "u")}</div>
          ${l.url ? `<a class="qm-src" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(host(l.url))}</a>` : ""}</li>`).join("")}</ul>`;
        h += `<p class="qm-note">Score: <a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>, best in the world ${d.top.score}. Checked ${esc(d.asOf)}.</p>`;
      }
      body.innerHTML = h;
      body.querySelectorAll("img.qm-logo").forEach((img) => img.addEventListener("error", () => {
        const s = document.createElement("span"); s.className = "qm-logo ph"; s.textContent = img.dataset.ph; img.replaceWith(s);
      }, { once: true }));
      card.hidden = false; body.scrollTop = 0;
      $(".qm-close").focus({ preventScroll: true });
    }
    function closeCard() { card.hidden = true; selected = null; paintSel(); }
    root.QM = { openCard, zoom, svg };
  }

  window.QMap = { mount, NUM_TO_ISO2 };
})();
