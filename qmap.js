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
        </header>
        <div class="qm-box"><svg class="qm-map" role="img" aria-label="World map coloured by the grade of each country's best AI lab"></svg>
        <div class="qm-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="reset" aria-label="Reset map">&#8634;</button></div></div>
        <ol class="qm-legend" aria-label="Grades"></ol>
        <div class="qm-tip" hidden></div>
      </section>
      <aside class="qm-card" hidden aria-live="polite">
        <div class="qm-top"><button type="button" class="qm-back" aria-label="Back to the country's labs" hidden>&larr; Back</button><button type="button" class="qm-close" aria-label="Close panel">Close</button></div>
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

    // The intelligence score of each country's best ranked lab, as a plain number on the country.
    // Too small to hold it: the number sits beside it on the sea with a thin leader line, never over another number.
    const best = {};
    Object.entries(labsOf).forEach(([iso, ls]) => { const sc = ls.map((l) => l.score).filter((x) => x != null); if (sc.length) best[iso] = Math.max(...sc); });
    const bigPoly = (f) => f.geometry.type !== "MultiPolygon" ? f : { type: "Feature", geometry: { type: "Polygon", coordinates: f.geometry.coordinates.reduce((a, c) => path.area({ type: "Polygon", coordinates: c }) > path.area({ type: "Polygon", coordinates: a }) ? c : a) } };
    const anchors = features.filter((f) => best[f.iso2] != null && true).map((f) => { const bp = bigPoly(f); return { iso: f.iso2, v: best[f.iso2], g: cls(f.iso2, by), p: path.centroid(bp), b: path.bounds(bp) }; })
      .filter((a, i, arr) => arr.findIndex((x) => x.iso === a.iso) === i).sort((a, b) => (b.b[1][0] - b.b[0][0]) - (a.b[1][0] - a.b[0][0]));
    const FS = isMobile ? 11 : 15;
    const gl = svg.append("g").attr("class", "qm-nums").attr("aria-hidden", "true");
    const lab = gl.selectAll("g").data(anchors).join("g").attr("data-iso", (a) => a.iso);
    lab.append("line").attr("class", "qm-lead");
    lab.append("text").attr("class", (a) => "qm-num g" + a.g).attr("data-iso", (a) => a.iso).style("font-size", FS + "px").text((a) => a.v);
    function placeNums(t) {
      const placed = [];
      lab.each(function (a) {
        const [x, y] = t.apply(a.p), w = String(a.v).length * FS * 0.62 + 6, h = FS + 2;
        const fits = (a.b[1][0] - a.b[0][0]) * t.k > w + 8 && (a.b[1][1] - a.b[0][1]) * t.k > h + 6;
        let tx = x, ty = y;
        if (!fits) {
          const offs = [[26, 22], [-26, 22], [26, -22], [-26, -22], [40, 0], [-40, 0]];
          for (const [dx, dy] of offs) { tx = x + dx; ty = y + dy; if (!placed.some((r) => Math.abs(r[0] - tx) < (r[2] + w) / 2 && Math.abs(r[1] - ty) < h)) break; }
        }
        placed.push([tx, ty, w]);
        const el = d3.select(this);
        el.select("text").attr("x", tx).attr("y", ty).classed("out", !fits);
        el.select("line").attr("x1", x).attr("y1", y).attr("x2", tx + (tx < x ? w / 2 - 2 : -w / 2 + 2)).attr("y2", ty).style("display", fits ? "none" : null);
      });
    }
    placeNums(d3.zoomIdentity);

    // Legend with the count of countries in each class.
    const isos = new Set(features.map((f) => f.iso2 || "n" + f.id));
    const count = { none: 0 };
    isos.forEach((i) => { const k = cls(i, by); count[k] = (count[k] || 0) + 1; });
    $(".qm-legend").innerHTML = [...GRADES, "u", "none"].filter((k) => GRADES.includes(k) || count[k]).map((k) =>
      `<li>${chip(k)}<span>${esc(labels[k])}</span><span class="n">${count[k] || 0}</span></li>`).join("") +
      `<li class="qm-sc"><span class="qm-numkey">65</span><span>Number = intelligence score of the country's best lab (<a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>)</span><span></span></li>`;

    // Move and zoom. Mouse: drag, ctrl / cmd + wheel (a trackpad pinch sends ctrl + wheel). Touch: two-finger pinch;
    // one finger is left to the page so a phone still scrolls past the map.
    const zoom = d3.zoom().scaleExtent([1, 8]).translateExtent([[0, 0], [W, H]])
      .filter((ev) => !ev.button && !ev.touches && (ev.type !== "wheel" || ev.ctrlKey || ev.metaKey))
      .on("zoom", (ev) => { g.attr("transform", ev.transform); dots.attr("r", (isMobile ? 4 : 5) / Math.sqrt(ev.transform.k)); placeNums(ev.transform); });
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

    const card = $(".qm-card"), body = $(".qm-body"), back = $(".qm-back");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let selected = null, view = null;
    $(".qm-close").addEventListener("click", closeCard);
    back.addEventListener("click", () => showList(true));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) { if (view && view.lab) showList(true); else closeCard(); } });
    function paintSel() { paths.classed("sel", (f) => !!selected && (f.iso2 || f.properties.name) === selected); dots.classed("sel", (f) => f.iso2 === selected); }
    function logo(l, size) {
      const ph = `<span class="qm-logo ph" style="--s:${size}px" aria-hidden="true">${esc(initials(l.lab))}</span>`;
      if (!l.domain || !TOKEN) return ph;
      return `<img class="qm-logo" style="--s:${size}px" src="https://img.logo.dev/${encodeURIComponent(l.domain)}?token=${TOKEN}&size=${size * 2}&format=png&retina=true&fallback=404" alt="" width="${size}" height="${size}" loading="lazy" data-ph="${esc(initials(l.lab))}">`;
    }
    const fig = (big, label, cap, cls2) => `<div class="qm-fig${cls2 ? " " + cls2 : ""}"><b>${big}</b><span>${esc(label)}</span>${cap ? `<small>${esc(cap)}</small>` : ""}</div>`;
    function fixLogos() {
      body.querySelectorAll("img.qm-logo").forEach((img) => img.addEventListener("error", () => {
        const s2 = document.createElement("span"); s2.className = "qm-logo ph"; s2.style.cssText = img.style.cssText; s2.textContent = img.dataset.ph; img.replaceWith(s2);
      }, { once: true }));
    }
    function slide(from) { if (!reduce) body.animate([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
    function openCard(iso, name) {
      selected = iso || name; paintSel(); hideTip();
      view = { iso, name, lab: null, scroll: 0 };
      showList(false); card.hidden = false; body.scrollTop = 0;
      $(".qm-close").focus({ preventScroll: true });
    }
    function showList(fromLab) {
      const { iso, name } = view, c = iso && by[iso], ls = (iso && labsOf[iso]) || [], k = cls(iso, by);
      view.lab = null; back.hidden = true;
      let h = `<h2>${esc(c ? c.name : name)}</h2>`;
      if (!ls.length) h += `<p class="qm-none">No frontier AI lab found in this country.</p>`;
      else {
        h += `<div class="qm-figs">` + fig(ls.length, ls.length === 1 ? "frontier AI lab" : "frontier AI labs", "", "lead") +
          (best[iso] != null ? fig(best[iso], "best intelligence score") : "") +
          (GRADES.includes(k) ? fig(chip(k), "grade of its best lab", labels[k]) : fig(chip("u"), "no lab ranked yet")) + `</div>`;
        h += `<div class="qm-lh"><span>Lab</span><span>Intelligence score</span></div>`;
        h += `<ul class="qm-labs">${ls.map((l, i) => `<li class="qm-lab" tabindex="0" role="button" data-i="${i}" aria-label="${esc(l.lab)}: open its sheet">${logo(l, 40)}<div class="qm-ln"><b>${esc(l.lab)}</b><small>${esc(l.model || "")}</small></div>
          <div class="qm-ls">${l.score != null ? `<b>${l.score}</b>` : `<b class="na">${l.status && l.status.startsWith("Announced") ? "Announced" : "No score"}</b>`}${chip(l.grade || "u")}<span class="qm-chev" aria-hidden="true">&rsaquo;</span></div>
          ${l.url ? `<a class="qm-src" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(host(l.url))}</a>` : ""}</li>`).join("")}</ul>`;
        h += `<p class="qm-note">Intelligence score: <a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>, best in the world ${d.top.score}. Checked ${esc(d.asOf)}.</p>`;
      }
      body.innerHTML = h; fixLogos();
      if (fromLab) { body.scrollTop = view.scroll; slide(-24); }
    }
    function showLab(i) {
      const l = labsOf[view.iso][i];
      view.scroll = body.scrollTop; view.lab = l; back.hidden = false;
      const g2 = l.grade || "u";
      let h = `<div class="qm-lhead">${logo(l, 56)}<div><h2>${esc(l.lab)}</h2><p class="qm-cty">${esc(l.countryName)}</p></div></div>`;
      h += `<div class="qm-figs">` + (l.score != null ? fig(l.score, "intelligence score") : "") +
        fig(chip(g2), l.grade ? "grade" : "not ranked", l.grade ? labels[l.grade] : (l.status || "No public score")) + `</div>`;
      const rows = [];
      if (l.model) rows.push(["Best model", esc(l.model) + (l.date ? ` <span class="qm-dim">released ${esc(l.date)}</span>` : "")]);
      if (l.note) rows.push(["Note", esc(l.note)]);
      if (rows.length) h += `<dl class="qm-dl">${rows.map(([k2, v]) => `<div><dt>${k2}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
      h += `<p class="qm-links">${l.domain ? `<a href="https://${esc(l.domain)}" target="_blank" rel="noopener">${esc(l.domain)}</a>` : ""}${l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">Source: ${esc(host(l.url))}</a>` : ""}</p>`;
      if (l.score != null) h += `<p class="qm-note">Intelligence score: <a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>, best in the world ${d.top.score}.</p>`;
      body.innerHTML = h; fixLogos(); body.scrollTop = 0; slide(24);
      back.focus({ preventScroll: true });
    }
    body.addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const row = e.target.closest(".qm-lab"); if (row) showLab(+row.dataset.i);
    });
    body.addEventListener("keydown", (e) => {
      const row = e.target.closest(".qm-lab");
      if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); showLab(+row.dataset.i); }
    });
    function closeCard() { card.hidden = true; selected = null; view = null; paintSel(); }
    root.QM = { openCard, zoom, svg };
  }

  window.QMap = { mount, NUM_TO_ISO2 };
})();
