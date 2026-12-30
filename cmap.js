/* One page for every map made of data alone: map.html?m=<id> reads ai/maps/<id>.json, key "map" (built from data/maps/<id>.json).
   A country has an amount (one colour scale) or a level (one colour each). Click it: its sentence, its facts, their sources.
   Below the map: the same countries as a list. Same look as qmap.js. window.MAP and window.WORLD, when set, replace the two files (pictures of a map not yet online). */
(function () {
  "use strict";
  const { esc, host, longDate } = SC, $ = (s) => document.querySelector(s);
  const LEVELS = ["#ffd36b", "#f0a23a", "#7fd1c7", "#c9a0ff", "#ff8f7a"], SEQ = d3.interpolateRgb("#4b3f2c", "#ffd36b");
  const root = $("#qmap"), main = $("#report"), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + " " + r.status); return r.json(); });
  const id = new URLSearchParams(location.search).get("m") || "";
  SC.chrome("map");
  Promise.all([window.MAP || (/^[a-z0-9-]+$/.test(id) ? get(`ai/maps/${id}.json`).then((x) => x.map) : Promise.reject(new Error("no such map"))), window.WORLD || get("vendor/countries-50m.json"), document.fonts.ready])
    .then(([m, world]) => draw(m, world)).catch((e) => { main.textContent = "The map failed to load (" + e.message + "). Reload."; throw e; });

  function draw(m, world) {
    document.title = m.title;
    const by = Object.fromEntries(m.rows.map((r) => [r.num, r])), vals = m.rows.map((r) => r.value).filter((v) => v != null);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const scale = m.levels ? null : m.scale === "log" && lo > 0 ? d3.scaleLog().domain([lo, hi === lo ? lo * 2 : hi]).range([0.15, 1]) : d3.scaleSqrt().domain([Math.min(0, lo), hi || 1]).range([0.15, 1]);
    const fill = (r) => !r ? null : m.levels ? LEVELS[m.levels.findIndex((l) => l.key === r.level)] : r.value == null ? "var(--qu)" : SEQ(scale(r.value));
    const lum = (c) => { const x = d3.rgb(c); return 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b; };
    root.className = "qm qm-fixed";
    root.innerHTML = `<section class="qm-stage" aria-label="World map">
        <header class="qm-mast"><h1>${esc(m.title)}</h1><p class="qm-edition">${esc(longDate(m.asOf))}</p></header>
        <div class="qm-box"><svg class="qm-map" role="group" aria-label="${esc(m.question)}"></svg>
        <div class="qm-ctl"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="reset" aria-label="Reset map">&#8634;</button></div></div>
        <ol class="qm-legend" aria-label="Legend"></ol>
        <details class="qm-method"><summary>Method</summary><p>${esc(m.method)}</p></details>
        <div class="qm-tip" hidden></div>
      </section>
      <aside class="qm-card" hidden aria-live="polite"><div class="qm-top"><button type="button" class="qm-close">Close</button></div><div class="qm-body"></div></aside>`;
    const chip = (c) => `<span class="qm-chip" style="background:${c}">&nbsp;</span>`, none = `<li>${chip("var(--qnone)")}<span>${esc(m.none)}</span><span></span></li>`;
    $(".qm-legend").innerHTML = m.levels
      ? m.levels.map((l, i) => `<li>${chip(LEVELS[i])}<span>${esc(l.label)}</span><span class="n">${m.rows.filter((r) => r.level === l.key).length}</span></li>`).join("") + none
      : `<li class="qm-grad"><span>${esc(m.legend)}</span><span class="qm-gbar" style="background:linear-gradient(90deg, ${SEQ(0.15)}, ${SEQ(1)})"></span><span class="qm-gl2"><span>${esc(m.rows.find((r) => r.value === lo).show)}</span><span>${esc(m.rows.find((r) => r.value === hi).show)}</span></span></li>` +
        (m.rows.some((r) => r.value == null) ? `<li>${chip("var(--qu)")}<span>In the list, no figure</span><span></span></li>` : "") + none;

    const svg = d3.select($(".qm-map")), node = svg.node(), W = node.clientWidth || 1200, H = node.clientHeight || 700, phone = W < 760;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const land = topojson.feature(world, world.objects.countries).features.filter((f) => f.properties.name !== "Antarctica");
    const mast = $(".qm-mast").getBoundingClientRect(), top = Math.max(120, mast.bottom - node.getBoundingClientRect().top + 16);
    const path = d3.geoPath(d3.geoNaturalEarth1().fitExtent(phone ? [[4, 4], [W - 4, H - 4]] : [[W * 0.2, top], [W - 20, H - 16]], { type: "FeatureCollection", features: land }));
    // Some islands carry the number of their country: one figure and one dot a country, on its largest land.
    const main1 = new Map(); land.forEach((f) => { if (!main1.has(f.id) || path.area(f) > path.area(main1.get(f.id))) main1.set(f.id, f); });
    const whole = land.filter((f) => main1.get(f.id) === f);
    const g = svg.append("g"), row = (f) => by[f.id], name = (f) => (row(f) || {}).name || f.properties.name;
    g.append("path").datum(d3.geoGraticule10()).attr("class", "qm-grat").attr("d", path);
    const live = (s) => s.style("fill", (f) => fill(row(f))).on("click", (ev, f) => open(f)).on("mousemove", tipOn).on("mouseleave", () => { $(".qm-tip").hidden = true; });
    const shapes = live(g.selectAll("path.qm-c").data(land).join("path").attr("class", (f) => "qm-c" + (row(f) ? "" : " gnone")).attr("d", path));
    // The Tab key meets the countries that say something; the list below holds them too.
    shapes.filter((f) => row(f) && main1.get(f.id) === f).attr("tabindex", 0).attr("role", "button").attr("aria-label", (f) => `${name(f)}: ${row(f).show}`)
      .on("keydown", (ev, f) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(f); } });
    const dots = live(g.selectAll("circle.qm-dot").data(whole.filter((f) => row(f) && path.area(f) < 40)).join("circle").attr("class", "qm-dot").attr("r", phone ? 4 : 5)
      .attr("cx", (f) => path.centroid(f)[0]).attr("cy", (f) => path.centroid(f)[1]));

    // The figure on each country, beside it when it does not fit, left out when nothing is free around it.
    const FS = phone ? 11 : 15, nums = svg.append("g").attr("class", "qm-nums").attr("aria-hidden", "true");
    const big = (f) => f.geometry.type !== "MultiPolygon" ? f : { type: "Feature", geometry: { type: "Polygon", coordinates: f.geometry.coordinates.reduce((a, c) => path.area({ type: "Polygon", coordinates: c }) > path.area({ type: "Polygon", coordinates: a }) ? c : a) } };
    const spots = m.levels ? [] : whole.filter((f) => row(f) && row(f).value != null).map((f) => { const b = big(f); return { r: row(f), p: path.centroid(b), b: path.bounds(b) }; }).sort((a, b) => b.r.value - a.r.value);
    const lab = nums.selectAll("g").data(spots).join((e) => { const x = e.append("g"); x.append("line").attr("class", "qm-lead"); x.append("text").style("font-size", FS + "px"); return x; });
    lab.select("text").text((a) => a.r.show).attr("class", (a) => "qm-num " + (lum(fill(a.r)) > 140 ? "dk" : "lt"));
    // Beside a country, first on the side away from its neighbours, so that the lines do not cross.
    const AROUND = [[26, 22], [-26, 22], [26, -22], [-26, -22], [44, 0], [-44, 0], [0, 30], [0, -30], [52, 30], [-52, 30], [52, -30], [-52, -30], [0, 52], [0, -52], [70, 0], [-70, 0]];
    // Nothing is written under the buttons nor on another country's dot.
    const cb = $(".qm-ctl").getBoundingClientRect(), sb = node.getBoundingClientRect(), ctl = [cb.left + cb.width / 2 - sb.left, cb.top + cb.height / 2 - sb.top, cb.width, cb.height];
    function place(t) {
      const h = FS + 2, put = [ctl, ...whole.filter((f) => row(f) && path.area(f) < 40).map((f) => [...t.apply(path.centroid(f)), 12, 12])], free = (x, y, w) => x > w / 2 && x < W - w / 2 && y > h / 2 && y < H - h / 2 && !put.some((r) => Math.abs(r[0] - x) < (r[2] + w) / 2 && Math.abs(r[1] - y) < (r[3] + h) / 2);
      const at0 = spots.map((a) => t.apply(a.p));
      lab.each(function (a, i) {
        const [x, y] = at0[i], near = at0.filter((q) => Math.hypot(q[0] - x, q[1] - y) < 90), w = a.r.show.length * FS * 0.62 + 6, el = d3.select(this);
        const own = put.findIndex((q) => q[2] === 12 && Math.hypot(q[0] - x, q[1] - y) < 1), fits = own < 0 && (a.b[1][0] - a.b[0][0]) * t.k > w + 8 && (a.b[1][1] - a.b[0][1]) * t.k > h + 6 && free(x, y, w);
        const at = fits ? [x, y] : AROUND.map(([dx, dy]) => [dx, dy, near.length > 1 ? (dx * (x - d3.mean(near, (q) => q[0])) + dy * (y - d3.mean(near, (q) => q[1]))) / Math.hypot(dx, dy) - Math.hypot(dx, dy) / 12 : 0]).sort((p, q) => q[2] - p[2]).map(([dx, dy]) => [x + dx, y + dy]).find(([X, Y]) => free(X, Y, w));
        el.style("display", at ? null : "none");
        if (!at) return;
        put.push([...at, w, h]);
        el.select("text").attr("x", at[0]).attr("y", at[1]).classed("out", !fits);
        el.select("line").attr("x1", x).attr("y1", y).attr("x2", at[0] + (at[0] < x ? w / 2 - 2 : 2 - w / 2)).attr("y2", at[1]).style("display", fits ? "none" : null);
      });
    }
    place(d3.zoomIdentity);
    // Drag, buttons, ctrl or cmd + wheel (a trackpad pinch), two fingers on a phone: one finger scrolls the page.
    const zoom = d3.zoom().scaleExtent([1, 8]).translateExtent([[0, 0], [W, H]]).filter((ev) => !ev.button && (ev.touches ? ev.touches.length === 2 : ev.type !== "wheel" || ev.ctrlKey || ev.metaKey))
      .on("zoom", (ev) => { g.attr("transform", ev.transform); dots.attr("r", (phone ? 4 : 5) / Math.sqrt(ev.transform.k)); place(ev.transform); });
    svg.call(zoom).on("dblclick.zoom", null).style("touch-action", "pan-y");
    // Countries that sit in one region (the European Union): the map opens on them. The zoom out button shows the world.
    const HOME = (() => {
      const bs = whole.filter(row).map((f) => path.bounds(big(f))); if (!bs.length) return d3.zoomIdentity;
      const x0 = d3.min(bs, (b) => b[0][0]), y0 = d3.min(bs, (b) => b[0][1]), x1 = d3.max(bs, (b) => b[1][0]), y1 = d3.max(bs, (b) => b[1][1]);
      const [L, T, R, B] = phone ? [8, 8, W - 8, H - 8] : [$(".qm-legend").getBoundingClientRect().right - sb.left + 24, 24, W - 70, H - 24], k = Math.min(8, (R - L) / (x1 - x0), (B - T) / (y1 - y0));
      if (k < 1.6) return d3.zoomIdentity;
      const keep = (t, size) => Math.min(0, Math.max(size * (1 - k), t));
      return d3.zoomIdentity.translate(keep((L + R) / 2 - k * (x0 + x1) / 2, W), keep((T + B) / 2 - k * (y0 + y1) / 2, H)).scale(k);
    })();
    if (HOME.k > 1) zoom.transform(svg, HOME);
    $(".qm-ctl").addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const t = svg.transition().duration(reduce ? 0 : 280);
      if (b.dataset.z === "reset") zoom.transform(t, HOME); else zoom.scaleBy(t, b.dataset.z === "in" ? 1.6 : 1 / 1.6);
    });

    function tipOn(ev, f) {
      if (phone) return;
      const tip = $(".qm-tip"), r = $(".qm-stage").getBoundingClientRect();
      tip.textContent = `${name(f)}: ${row(f) ? row(f).show : m.none}`; tip.style.left = ev.clientX - r.left + 14 + "px"; tip.style.top = ev.clientY - r.top + 14 + "px"; tip.hidden = false;
    }
    const card = $(".qm-card"); let from = null;
    const mark = (f) => { shapes.classed("sel", (x) => x === f); dots.classed("sel", (x) => x === f); };
    function sheet(r, title) {
      if (!r) return `<h2>${esc(title)}</h2><p class="qm-none">${esc(m.none)}</p>`;
      return `<h2>${esc(r.name)}</h2><div class="qm-figs"><div class="qm-fig lead"><b${r.show.length > 7 ? ' class="qm-long"' : ""}>${esc(r.show)}</b><span>${esc(m.legend)}</span></div></div><p class="qm-model">${esc(r.note)}</p>
        <ul class="qm-src-rows">${r.facts.map((f) => `<li>${esc(f.text)} <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.org || host(f.url))}</a>${f.date ? ` <span class="qm-dim">${esc(longDate(f.date))}</span>` : ""}</li>`).join("")}</ul>`;
    }
    function open(f) { from = document.activeElement; mark(f); $(".qm-tip").hidden = true; $(".qm-body").innerHTML = sheet(row(f), name(f)); card.hidden = false; $(".qm-body").scrollTop = 0; $(".qm-close").focus({ preventScroll: true }); }
    function close() { card.hidden = true; mark(null); if (from && from.focus) from.focus({ preventScroll: true }); }
    $(".qm-close").addEventListener("click", close);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) close(); });

    const flag = (iso) => String.fromCodePoint(...[...iso].map((c) => 127397 + c.charCodeAt(0)));
    const order = m.levels ? m.rows.slice().sort((a, b) => m.levels.findIndex((l) => l.key === a.level) - m.levels.findIndex((l) => l.key === b.level) || a.name.localeCompare(b.name)) : m.rows.slice().sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity));
    main.innerHTML = `<section class="rp-sec"><h2 class="rp-h">Countries</h2><p class="rp-sub">${esc(m.legend)}</p><ol class="rp-bars${m.levels ? " qm-levels" : ""}" data-list="countries">${order.map((r, i) =>
      `<li class="rp-row rp-lab" tabindex="0" role="button" data-num="${r.num}"><span class="rp-rk">${m.levels || r.value == null ? "" : i + 1}</span><span class="rp-flag">${flag(r.iso2)}</span><span class="rp-name">${esc(r.name)}</span>
      <span class="rp-track">${r.value > 0 ? `<span class="rp-fill" style="--w:${(r.value / hi).toFixed(4)}"></span>` : ""}</span><b class="rp-val">${m.levels ? chip(fill(r)) : ""}${esc(r.show)}</b></li>`).join("")}</ol></section>
      <div class="rp-foot"><details class="rp-method"><summary>Method</summary><p>${esc(m.method)}</p></details><p class="rp-asof">Figures of ${esc(longDate(m.asOf))}, checked on ${esc(longDate(m.checked))}.</p></div>`;
    main.removeAttribute("aria-busy");
    const byNum = Object.fromEntries(whole.map((f) => [f.id, f])), pick = (e) => { const r = e.target.closest(".rp-lab"); if (r) open(byNum[r.dataset.num] || { id: r.dataset.num, properties: { name: "" } }); return r; };
    main.addEventListener("click", pick);
    main.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && pick(e)) e.preventDefault(); });
    root.CM = { open: (iso2) => { const r = m.rows.find((x) => x.iso2 === iso2); open(byNum[r.num] || { id: r.num, properties: { name: r.name } }); }, close };
    window.RESULT = true;
  }
})();
