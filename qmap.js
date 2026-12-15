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
  const VIEWS = [{ id: "intelligence", name: "Intelligence" }, { id: "labs", name: "Labs" }, { id: "share", name: "Market share" }, { id: "valuation", name: "Valuation" }];
  const money = (x) => x >= 1e12 ? "$" + (x / 1e12).toFixed(x >= 1e13 ? 0 : 1).replace(/\.0$/, "") + "T" : x >= 1e9 ? "$" + (x / 1e9).toFixed(x >= 1e11 ? 0 : 1).replace(/\.0$/, "") + "B" : "$" + Math.round(x / 1e6) + "M";
  const orPct = (x) => (x >= 0.1 ? x.toFixed(1) : x >= 0.01 ? x.toFixed(2) : "<0.01") + "%";
  const pctTxt = (x) => x > 0 && x < 0.5 ? "<1%" : Math.round(x) + "%";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } };
  const initials = (n) => n.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const cls = (iso, by) => !by[iso] ? "none" : (by[iso].grade || "u");

  // opts.view: open on one view with no selector (a report page); opts.title: its H1.
  function mount(root, opts) {
    opts = opts || {};
    root.classList.add("qm");
    if (opts.view) root.classList.add("qm-fixed");
    root.innerHTML = `
      <section class="qm-stage" aria-label="World map">
        ${opts.view ? "" : `<div class="qm-views" role="tablist" aria-label="What the map shows">${VIEWS.map((v) => `<button type="button" role="tab" data-view="${v.id}">${v.name}</button>`).join("")}</div>`}
        <header class="qm-mast">
          <h1>${esc(opts.title || "Map of Frontier AI Labs")}</h1>
        </header>
        <div class="qm-box"><svg class="qm-map" role="img" aria-label="World map coloured by the grade of each country's best AI lab"></svg>
        <div class="qm-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="reset" aria-label="Reset map">&#8634;</button></div></div>
        <ol class="qm-legend" aria-label="Legend"></ol>
        <details class="qm-method"></details>
        <div class="qm-tip" hidden></div>
      </section>
      <aside class="qm-card" hidden aria-live="polite">
        <div class="qm-top"><button type="button" class="qm-back" aria-label="Back to the country's labs" hidden>&larr; Back</button><button type="button" class="qm-close" aria-label="Close panel">Close</button></div>
        <div class="qm-body"></div>
      </aside>`;
    const $ = (s) => root.querySelector(s);
    return Promise.all([
      fetch("data/labs.json").then((r) => { if (!r.ok) throw new Error("data " + r.status); return r.json(); }),
      fetch("vendor/countries-50m.json").then((r) => { if (!r.ok) throw new Error("map " + r.status); return r.json(); }),
      document.fonts ? document.fonts.ready : null
    ]).then(([d, world]) => draw(root, $, d, world, opts));
  }

  function draw(root, $, d, world, opts) {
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
    // Desktop: the land starts below the H1 (measured after fonts load), so the question never touches the map.
    const mr = $(".qm-mast h1").getBoundingClientRect(), nr = node.getBoundingClientRect();
    const y0 = Math.max(150, (mr.bottom - nr.top) * H / nr.height + 16);
    const projection = d3.geoNaturalEarth1().fitExtent(isMobile ? [[4, 4], [W - 4, H - 4]] : [[W * 0.2, y0], [W - 20, H - 16]], { type: "FeatureCollection", features });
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

    // Four views of the same map. Each view: a value per country (written on it), a fill, a legend.
    const sum = (ls, f) => ls.reduce((t, l) => t + (f(l) || 0), 0);
    const usd = (l) => (l.valuation || {}).usd || 0;
    const M = d.metrics, valTotal = M.valuation.totalUsd || 1;
    const VAL = {
      intelligence: (iso) => { const sc = (labsOf[iso] || []).map((l) => l.score).filter((x) => x != null); return sc.length ? Math.max(...sc) : null; },
      labs: (iso) => (labsOf[iso] || []).length || null,
      share: (iso) => { const ls = (labsOf[iso] || []).filter((l) => l.share != null); return ls.length ? sum(ls, (l) => l.share) : null; },
      valuation: (iso) => { const ls = (labsOf[iso] || []).filter(usd); return ls.length ? sum(ls, usd) / valTotal * 100 : null; },
    };
    const TXT = { intelligence: String, labs: String, share: pctTxt, valuation: pctTxt };
    const isos = [...new Set(features.map((f) => f.iso2).filter(Boolean))];
    let view = "intelligence", scale = null;
    const SEQ = d3.interpolateRgb("#4b3f2c", "#ffd36b");
    function fillOf(iso) {
      if (view === "intelligence") return null; // the grade classes paint it
      const v = VAL[view](iso);
      if (v == null) return labsOf[iso] ? "var(--qu)" : null;
      return SEQ(scale(v));
    }
    const lum = (c) => { const r = d3.rgb(c); return 0.2126 * r.r + 0.7152 * r.g + 0.0722 * r.b; };

    const bigPoly = (f) => f.geometry.type !== "MultiPolygon" ? f : { type: "Feature", geometry: { type: "Polygon", coordinates: f.geometry.coordinates.reduce((a, c) => path.area({ type: "Polygon", coordinates: c }) > path.area({ type: "Polygon", coordinates: a }) ? c : a) } };
    const geo = {};
    features.forEach((f) => { if (f.iso2 && labsOf[f.iso2] && !geo[f.iso2]) { const bp = bigPoly(f); geo[f.iso2] = { p: path.centroid(bp), b: path.bounds(bp) }; } });
    const FS = isMobile ? 11 : 15;
    const gl = svg.append("g").attr("class", "qm-nums").attr("aria-hidden", "true");
    let lab = gl.selectAll("g");
    function paintView() {
      const vals = isos.map((i) => VAL[view](i)).filter((x) => x != null);
      const max = Math.max(...vals, 1);
      scale = view === "labs" ? d3.scaleLog().domain([1, Math.max(max, 2)]).range([0.15, 1]).clamp(true) : d3.scaleSqrt().domain([0, max]).range([0.15, 1]);
      paths.style("fill", (f) => f.iso2 ? fillOf(f.iso2) : null);
      dots.style("fill", (f) => fillOf(f.iso2));
      const anchors = Object.keys(geo).filter((i) => VAL[view](i) != null).map((i) => ({ iso: i, v: VAL[view](i), ...geo[i] }))
        .sort((a, b) => (b.b[1][0] - b.b[0][0]) - (a.b[1][0] - a.b[0][0]));
      lab = gl.selectAll("g").data(anchors, (a) => a.iso).join((e) => { const g2 = e.append("g"); g2.append("line").attr("class", "qm-lead"); g2.append("text").style("font-size", FS + "px"); return g2; });
      lab.attr("data-iso", (a) => a.iso);
      lab.select("text").attr("data-iso", (a) => a.iso).attr("data-v", (a) => a.v).text((a) => TXT[view](a.v))
        .attr("class", (a) => { const fc = fillOf(a.iso); return "qm-num " + (view === "intelligence" ? "g" + cls(a.iso, by) : lum(fc) > 140 ? "dk" : "lt"); });
      placeNums(d3.zoomTransform(node));
      legend();
      root.querySelectorAll(".qm-views button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === view)));
    }
    function placeNums(t) {
      const placed = [];
      lab.each(function (a) {
        const txt = TXT[view](a.v), [x, y] = t.apply(a.p), w = txt.length * FS * 0.62 + 6, h = FS + 2;
        const fits = (a.b[1][0] - a.b[0][0]) * t.k > w + 8 && (a.b[1][1] - a.b[0][1]) * t.k > h + 6;
        let tx = x, ty = y;
        if (!fits) {
          const offs = [[26, 22], [-26, 22], [26, -22], [-26, -22], [44, 0], [-44, 0], [0, 30], [0, -30], [52, 30], [-52, 30]];
          for (const [dx, dy] of offs) { tx = x + dx; ty = y + dy; if (!placed.some((r) => Math.abs(r[0] - tx) < (r[2] + w) / 2 && Math.abs(r[1] - ty) < h)) break; }
        }
        placed.push([tx, ty, w]);
        const el = d3.select(this);
        el.select("text").attr("x", tx).attr("y", ty).classed("out", !fits);
        el.select("line").attr("x1", x).attr("y1", y).attr("x2", tx + (tx < x ? w / 2 - 2 : -w / 2 + 2)).attr("y2", ty).style("display", fits ? "none" : null);
      });
    }

    // Legend of the current view.
    const link = (u, t) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
    function legend() {
      let h = "";
      const nolab = isos.length ? features.length : 0; void nolab;
      if (view === "intelligence") {
        const count = { none: 0 };
        new Set(features.map((f) => f.iso2 || "n" + f.id)).forEach((i) => { const k = cls(i, by); count[k] = (count[k] || 0) + 1; });
        h = [...GRADES, "u", "none"].filter((k) => GRADES.includes(k) || count[k]).map((k) =>
          `<li>${chip(k)}<span>${esc(labels[k])}</span><span class="n">${count[k] || 0}</span></li>`).join("") +
          `<li class="qm-sc"><span class="qm-numkey">65</span><span>Best intelligence score</span><span></span></li>`;
      } else {
        const vals = isos.map((i) => VAL[view](i)).filter((x) => x != null), max = Math.max(...vals);
        const lo = view === "labs" ? "1" : "0%", hi = TXT[view](max);
        const line = { labs: "Frontier AI labs", share: "Share of market", valuation: "Share of total valuation" }[view];
        h = `<li class="qm-grad"><span class="qm-gbar" style="background:linear-gradient(90deg, ${SEQ(0.15)}, ${SEQ(1)})"></span><span class="qm-gl2"><span>${lo}</span><span>${hi}</span></span></li>` +
          (view === "labs" ? "" : `<li>${chip("u")}<span>Has labs, no figure</span><span class="n">${isos.filter((i) => labsOf[i] && VAL[view](i) == null).length}</span></li>`) +
          `<li>${chip("none")}<span>No frontier AI lab</span><span class="n"></span></li>` +
          `<li class="qm-sc"><span class="qm-numkey">${view === "labs" ? "24" : "%"}</span><span>${line}</span><span></span></li>`;
      }
      const rep = !opts.view && window.SC && SC.REPORTS.find((r) => r.view === view && r.status === "live");
      if (rep) h += `<li class="qm-open"><a href="${esc(rep.href)}">Open the report</a></li>`;
      $(".qm-legend").innerHTML = h;
      method();
    }
    // Method, per view: a small collapsed note under the map, for the few who want it.
    function method() {
      const n = { intelligence: d.labs.filter((l) => l.score != null).length, labs: d.labs.length, share: M.share.labsWith, valuation: M.valuation.labsWith }[view];
      const txt = {
        intelligence: `Score: ${link(d.index.url, d.index.name)}, best in the world ${d.top.score} (${esc(d.top.model)}). A lab it does not score takes its Epoch Capabilities Index or LMArena score, mapped onto the same scale by a line fitted on the labs both rate (${d.metrics.intelligence.labsMapped} labs). Grade: A within 5% of the best, B within 20%, C own model further back, D built on another lab's model. A country shows its best lab. ${n} of ${d.labs.length} labs scored. Checked ${esc(d.asOf)}.`,
        labs: `${d.labs.length} labs that train their own frontier models, in ${isos.filter((i) => labsOf[i]).length} countries. Every lab and its source is in the report below.`,
        share: `Share of the annualised revenue of the ${n} of ${d.labs.length} labs with a reliable figure (${money(M.share.totalUsd)}): ${M.share.byBasis.published} published, ${M.share.byBasis.company} company-stated, ${M.share.byBasis.analyst} from analyst estimates, ${M.share.byBasis.signals} from usage signals (each calibrated on labs with published revenue). ${M.share.notCounted} labs with only weak signals are not counted. Wider-business figures and forecasts are shown on sheets, never counted.`,
        valuation: `Share of the total valuation of independent labs, ${money(valTotal)}. Market cap if listed, last priced round if private. Labs inside bigger companies (Google DeepMind, Meta, Alibaba...) are not valued alone and not counted. ${n} of ${d.labs.length} labs valued.`,
      }[view];
      $(".qm-method").innerHTML = `<summary>Method</summary><p>${txt}</p>`;
    }
    function setView(v, push) {
      view = VIEWS.some((x) => x.id === v) ? v : "intelligence";
      if (push) { const u = new URL(location.href); if (view === "intelligence") u.searchParams.delete("view"); else u.searchParams.set("view", view); history.replaceState(null, "", u); }
      paintView();
      if (!card.hidden && cur) { cur.lab ? showLab(cur.labIndex) : showList(false); }
    }
    if (!opts.view) root.querySelector(".qm-views").addEventListener("click", (e) => { const b = e.target.closest("button[data-view]"); if (b) setView(b.dataset.view, true); });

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
      const v = VAL[view](f.iso2), what = { intelligence: "best intelligence score", labs: "frontier AI labs", share: "market share", valuation: "of lab valuation" }[view];
      tip.textContent = !c ? `${f.properties.name}: no frontier AI lab` : v != null ? `${c.name}: ${TXT[view](v)} ${what}` : `${c.name}: ${view === "intelligence" ? "labs, none ranked" : "no figure"}`;
      void k;
      const r = stage.getBoundingClientRect();
      tip.style.left = (ev.clientX - r.left + 14) + "px"; tip.style.top = (ev.clientY - r.top + 14) + "px"; tip.hidden = false;
    }
    function hideTip() { tip.hidden = true; }

    const card = $(".qm-card"), body = $(".qm-body"), back = $(".qm-back");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let selected = null, cur = null;
    $(".qm-close").addEventListener("click", closeCard);
    back.addEventListener("click", () => showList(true));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) { if (cur && cur.lab) showList(true); else closeCard(); } });
    function paintSel() { paths.classed("sel", (f) => !!selected && (f.iso2 || f.properties.name) === selected); dots.classed("sel", (f) => f.iso2 === selected); }
    function logo(l, size) {
      const ph = `<span class="qm-logo ph" style="--s:${size}px" aria-hidden="true">${esc(initials(l.lab))}</span>`;
      if (!l.domain || !TOKEN) return ph;
      return `<img class="qm-logo" style="--s:${size}px" src="https://img.logo.dev/${encodeURIComponent(l.domain)}?token=${TOKEN}&size=${size * 2}&format=png&retina=true&fallback=404" alt="" width="${size}" height="${size}" loading="lazy" data-ph="${esc(initials(l.lab))}">`;
    }
    const fig = (big, label, cap, cls2) => `<div class="qm-fig${cls2 ? " " + cls2 : ""}"><b>${big}</b><span>${esc(label)}</span>${cap ? `<small>${cap}</small>` : ""}</div>`;
    function fixLogos() {
      body.querySelectorAll("img.qm-logo").forEach((img) => img.addEventListener("error", () => {
        const s2 = document.createElement("span"); s2.className = "qm-logo ph"; s2.style.cssText = img.style.cssText; s2.textContent = img.dataset.ph; img.replaceWith(s2);
      }, { once: true }));
    }
    function slide(from) { if (!reduce) body.animate([{ opacity: 0, transform: `translateX(${from}px)` }, { opacity: 1, transform: "none" }], { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }); }
    // A lab's figure in the current view (row cell) and the country figure that leads the header.
    const valCell = (l) => {
      const v = l.valuation || {};
      if (v.usd) return `<b>${money(v.usd)}</b>`;
      if (v.status === "division") return `<b class="na">Part of ${esc(v.parent || "a bigger company")}</b>`;
      if (v.status === "public") return `<b class="na">Public lab</b>`;
      return `<b class="na">No figure</b>`;
    };
    const CELL = {
      intelligence: (l) => (l.score != null ? `<b>${l.score}</b>` : `<b class="na">${l.status && l.status.startsWith("Announced") ? "Announced" : "No score"}</b>`) + chip(l.grade || "u"),
      labs: (l) => (l.score != null ? `<b>${l.score}</b>` : `<b class="na">No score</b>`) + chip(l.grade || "u"),
      share: (l) => l.share != null ? `<b>${l.share < 0.5 && l.share > 0 ? "<1" : l.share.toFixed(l.share < 10 ? 1 : 0)}%</b>` : `<b class="na">No figure</b>`,
      valuation: valCell,
    };
    const COLHEAD = { intelligence: "Intelligence score", labs: "Intelligence score", share: "Market share", valuation: "Valuation" };
    const SORT = { intelligence: (l) => l.score ?? -1, labs: (l) => l.score ?? -1, share: (l) => l.share ?? -1, valuation: (l) => usd(l) || -1 };
    function openCard(iso, name) {
      selected = iso || name; paintSel(); hideTip();
      cur = { iso, name, lab: null, labIndex: null, scroll: 0 };
      showList(false); card.hidden = false; body.scrollTop = 0;
      $(".qm-close").focus({ preventScroll: true });
    }
    const listOf = (iso) => ((iso && labsOf[iso]) || []).slice().sort((a, b) => SORT[view](b) - SORT[view](a) || (b.score ?? -1) - (a.score ?? -1));
    function showList(fromLab) {
      const { iso, name } = cur, c = iso && by[iso], ls = listOf(iso), k = cls(iso, by);
      cur.lab = null; back.hidden = true;
      let h = `<h2>${esc(c ? c.name : name)}</h2>`;
      if (!ls.length) h += `<p class="qm-none">No frontier AI lab found in this country.</p>`;
      else {
        const nLabs = fig(ls.length, ls.length === 1 ? "frontier AI lab" : "frontier AI labs", "", view === "intelligence" || view === "labs" ? "lead" : "");
        const bestSc = VAL.intelligence(iso), grade = GRADES.includes(k) ? fig(chip(k), "grade of its best lab", esc(labels[k])) : fig(chip("u"), "no lab ranked yet");
        const sh = VAL.share(iso), va = VAL.valuation(iso);
        const first = view === "share" ? fig(sh != null ? pctTxt(sh) : "None", "share of market", sh != null ? "" : "no lab with a figure", "lead")
          : view === "valuation" ? fig(va != null ? pctTxt(va) : "None", "share of total valuation", va != null ? money(sum(ls, usd)) : "no lab valued alone", "lead") : "";
        h += `<div class="qm-figs">` + first + nLabs + (bestSc != null ? fig(bestSc, "best intelligence score") : "") + grade + `</div>`;
        h += `<div class="qm-lh"><span>Lab</span><span>${COLHEAD[view]}</span></div>`;
        h += `<ul class="qm-labs">${ls.map((l) => `<li class="qm-lab" tabindex="0" role="button" data-i="${labsOf[iso].indexOf(l)}" aria-label="${esc(l.lab)}: open its sheet">${logo(l, 40)}<div class="qm-ln"><b>${esc(l.lab)}</b><small>${esc(l.model || "")}</small></div>
          <div class="qm-ls">${CELL[view](l)}<span class="qm-chev" aria-hidden="true">&rsaquo;</span></div>
          ${l.url ? `<a class="qm-src" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(host(l.url))}</a>` : ""}</li>`).join("")}</ul>`;
      }
      body.innerHTML = h; fixLogos();
      if (fromLab) { body.scrollTop = cur.scroll; slide(-24); }
    }
    function showLab(i) {
      const l = labsOf[cur.iso][i];
      if (!cur.lab) cur.scroll = body.scrollTop;
      cur.lab = l; cur.labIndex = i; back.hidden = false;
      const g2 = l.grade || "u", v = l.valuation || {};
      let h = `<div class="qm-lhead">${logo(l, 56)}<div><h2>${esc(l.lab)}</h2><p class="qm-cty">${esc(l.countryName)}</p></div></div>`;
      const fs = [];
      if (view === "share" && l.share != null) fs.push(fig(CELL.share(l).replace(/<\/?b>/g, ""), "market share"));
      if (view === "share" && l.revenue && l.revenue.counted) fs.push(fig(money(l.revenue.usd) + (l.revenue.basis !== "published" ? ' <span class="qm-tag">estimated</span>' : ""), "revenue a year"));
      if (view === "valuation" && v.usd) fs.push(fig(money(v.usd), "valuation"));
      if (l.score != null) fs.push(fig(l.score, "intelligence score"));
      fs.push(fig(chip(g2), l.grade ? "grade" : "not ranked", esc(l.grade ? labels[l.grade] : (l.status || "No public score"))));
      if (view !== "share" && l.share != null) fs.push(fig(CELL.share(l).replace(/<\/?b>/g, ""), "market share"));
      if (view !== "valuation" && v.usd) fs.push(fig(money(v.usd), "valuation"));
      h += `<div class="qm-figs">${fs.join("")}</div>`;
      const rows = [];
      if (l.model) rows.push(["Best model", esc(l.model) + (l.date ? ` <span class="qm-dim">released ${esc(l.date)}</span>` : "")]);
      const dim = (t) => ` <span class="qm-dim">${t}</span>`;
      if ((l.scores || []).length) rows.push(["Intelligence scores", `<ul class="qm-src-rows">${l.scores.map((x) => `<li>${esc(x.index)}: <b>${x.raw}</b>${x.index !== d.index.name ? (x.mapped != null ? dim(`= ${Math.round(x.mapped)} on the AA scale`) : dim("outside the mapped range")) : ""}${dim(esc(x.model) + (x.date ? ", " + esc(x.date) : ""))} ${link(x.url, host(x.url))}</li>`).join("")}</ul>${l.scoreBasis && l.scoreBasis !== "aa" ? dim("Score shown comes from the first mapped index.") : ""}`]);
      if (l.share != null) rows.push(["Market share", `${l.share < 0.01 ? "<0.01" : l.share.toFixed(2)}% of the annualised revenue of all labs with a figure`]);
      const R = l.revenue, BASIS = { published: "published by the lab", company: "stated by the company", analyst: "median of independent estimates", signals: "from usage signals" };
      if (R && R.counted) rows.push([`Revenue${R.basis !== "published" ? ' <span class="qm-tag">estimated</span>' : ""}`, `<b>${money(R.usd)}</b> a year, ${BASIS[R.basis]}${R.n_sources > 1 ? `, ${R.n_sources} sources, range ${money(R.lo)} to ${money(R.hi)}` : ""}${R.factor ? dim(`typical error: a factor of ${R.factor}`) : ""}`]);
      else if (R) rows.push(["Revenue", `No reliable figure${dim(`only ${R.n_sources} weak signal${R.n_sources > 1 ? "s" : ""}, typical error a factor of ${R.factor}; not counted in the map`)}`]);
      const VERD = { wider: "wider than the lab, not counted", forecast: "forecast, not counted", unsourced: "no named source, not counted" };
      if ((l.revenues || []).length) rows.push(["Revenue figures", `<ul class="qm-src-rows">${l.revenues.map((r) => `<li><b>${money(r.usd)}</b> a year${dim(esc(r.basis) + ", " + esc(r.period))}${r.used ? dim("used") : VERD[r.verdict] ? dim(VERD[r.verdict]) : ""}<br>${dim(esc(r.who ? r.who + ": " : "") + esc(r.scope))} ${link(r.url, host(r.url) + ", " + r.date)}</li>`).join("")}</ul>`]);
      const sval = (x) => x.unit === "pct" ? orPct(x.value) : x.value >= 1e12 ? (x.value / 1e15).toFixed(1) + " quadrillion tokens a month" : x.value >= 1e6 ? Math.round(x.value / 1e6) + "M " + (x.unit === "users/week" ? "weekly" : "monthly") + " users" : String(x.value);
      if ((l.signals || []).length) rows.push(["Usage signals", `<ul class="qm-src-rows">${l.signals.map((x) => `<li><b>${sval(x)}</b> ${esc(x.measure)}${x.used ? dim(`used, typical error a factor of ${x.factor}`) : x.calibrated ? "" : dim("not calibrated: fewer than 3 labs with published revenue")}<br>${dim(esc(x.who))} ${link(x.url, host(x.url) + ", " + x.date)}</li>`).join("")}</ul>`]);
      if (v.usd) rows.push(["Valuation", `${money(v.usd)}, ${v.basis === "market cap" ? `market cap${v.ticker ? ` (${esc(v.exchange || "")} ${esc(v.ticker)})` : ""}` : v.basis === "talks" ? "reported in funding talks, no closed round" : "last priced round, post-money"}${v.date ? ` <span class="qm-dim">${esc(v.date)}</span>` : ""}${v.url ? ` (${link(v.url, host(v.url))})` : ""}`]);
      else if (v.status === "division") rows.push(["Valuation", `Part of ${esc(v.parent || "a bigger company")}, not valued alone${v.url ? ` (${link(v.url, host(v.url))})` : ""}`]);
      else if (v.status === "public") rows.push(["Valuation", "Public or academic lab, no valuation"]);
      if (l.note) rows.push(["Note", esc(l.note)]);
      if (rows.length) h += `<dl class="qm-dl">${rows.map(([k2, x]) => `<div><dt>${k2}</dt><dd>${x}</dd></div>`).join("")}</dl>`;
      h += `<p class="qm-links">${l.domain ? link("https://" + l.domain, l.domain) : ""}${l.url ? link(l.url, "Source: " + host(l.url)) : ""}</p>`;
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
    function closeCard() { card.hidden = true; selected = null; cur = null; paintSel(); }
    if (opts.view && d.reports && d.reports[opts.view] && window.SC) {
      const e = document.createElement("p"); e.className = "qm-edition"; e.textContent = SC.month(d.reports[opts.view].asOf); $(".qm-mast").appendChild(e);
    }
    setView(opts.view || new URLSearchParams(location.search).get("view"), false);
    const openLab = (iso, name) => { openCard(iso, (by[iso] || {}).name || iso); const i = labsOf[iso].findIndex((l) => l.lab === name); if (i >= 0) showLab(i); };
    root.QM = { openCard, openLab, zoom, svg, setView, VAL, TXT, labsOf, by, d, money, methodHtml: () => $(".qm-method p") ? $(".qm-method p").innerHTML : "" };
  }

  window.QMap = { mount, NUM_TO_ISO2 };
})();
