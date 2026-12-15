/* Home: map of the five blocs, one stage picker per industry, two figures per bloc. */
(function () {
  "use strict";
  const { esc, pct } = SC;
  let data, state, paths;

  Promise.all([SC.load(), fetch("vendor/countries-50m.json").then((r) => { if (!r.ok) throw new Error("map " + r.status); return r.json(); })])
    .then(([d, world]) => {
      data = d; state = SC.readState(data);
      SC.chrome(data, state, "index.html");
      drawMap(world); renderLayers(); renderYear(); render();
    }).catch((e) => { document.getElementById("tiles").textContent = "The page failed to load (" + e.message + "). Reload."; throw e; });

  const blocOfId = (id) => (data.blocs.find((b) => b.mapIds.includes(id)) || data.blocs.find((b) => b.isRest));

  function drawMap(world) {
    const svg = d3.select("#map"), node = svg.node();
    const W = node.clientWidth || 1200, H = node.clientHeight || 700;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const features = topojson.feature(world, world.objects.countries).features.filter((f) => f.properties.name !== "Antarctica");
    const proj = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: "FeatureCollection", features });
    const path = d3.geoPath(proj);
    const g = svg.append("g");
    g.append("path").datum(d3.geoGraticule10()).attr("class", "graticule").attr("d", path);
    paths = g.selectAll("path.country").data(features).join("path").attr("class", "country bloc-country").attr("d", path)
      .attr("fill", (f) => blocOfId(f.id).color)
      .on("click", (ev, f) => { location.href = SC.link(data, state, "blocs.html", "id=" + blocOfId(f.id).id); })
      .on("mousemove", (ev, f) => tip(ev, `${f.properties.name}: ${blocOfId(f.id).name}`))
      .on("mouseleave", () => { document.getElementById("tip").hidden = true; });
    // Tiny members get a dot so they can be seen.
    const small = features.filter((f) => !blocOfId(f.id).isRest && path.area(f) < 30);
    g.selectAll("circle").data(small).join("circle").attr("class", "dot").attr("r", 3.5)
      .attr("cx", (f) => path.centroid(f)[0]).attr("cy", (f) => path.centroid(f)[1]).attr("fill", (f) => blocOfId(f.id).color);
  }
  function tip(ev, text) {
    const t = document.getElementById("tip"), r = document.querySelector(".home-stage").getBoundingClientRect();
    t.textContent = text; t.style.left = (ev.clientX - r.left + 12) + "px"; t.style.top = (ev.clientY - r.top + 12) + "px"; t.hidden = false;
  }

  function renderLayers() {
    const el = document.getElementById("layerlist");
    el.innerHTML = data.industries.map((ind) => `<label class="layer-row${ind.by === "proposed" ? " prop" : ""}">
        <span class="layer-name">${esc(ind.name)}${ind.by === "proposed" ? ' <small>proposed</small>' : ""}</span>
        <select data-id="${ind.id}">${ind.stages.map((s, i) => `<option value="${i}"${state.stages[ind.id] === i ? " selected" : ""}>${esc(s.label)}</option>`).join("")}</select>
      </label>`).join("");
    el.querySelectorAll("select").forEach((s) => s.addEventListener("change", () => { state.stages[s.dataset.id] = +s.value; render(); }));
    document.getElementById("reset").addEventListener("click", (e) => { e.preventDefault(); data.industries.forEach((i) => { state.stages[i.id] = i.defaultStage; }); renderLayers(); render(); });
    document.getElementById("clear").addEventListener("click", (e) => { e.preventDefault(); data.industries.forEach((i) => { state.stages[i.id] = 0; }); renderLayers(); render(); });
  }
  function renderYear() {
    document.querySelectorAll(".home-year button").forEach((b) => {
      b.setAttribute("aria-checked", String(b.dataset.year === state.year));
      b.onclick = () => { state.year = b.dataset.year; renderYear(); render(); };
    });
  }

  function render() {
    SC.refresh(data, state);
    document.getElementById("tiles").innerHTML = data.blocs.map((b) => {
      const r = SC.blocResults(data, state, b);
      const idx = r.idx ? `<b>${pct(r.idx.keep)}</b>` : `<b class="na">none</b>`;
      return `<a class="tile" style="--bloc:${b.color}" href="${SC.link(data, state, "blocs.html", "id=" + b.id)}">
        <span class="tile-name" title="${esc(b.name)}">${esc(b.short || b.name)} <span class="tile-grade">${r.grade}</span></span>
        <span class="tile-fig"><b>${pct(r.gdp.keep)}</b><small>GDP left</small></span>
        <span class="tile-fig">${idx}<small>${r.idx ? esc(data.indexes.find((x) => x.id === b.index).short) + " value left" : "no stock market"}</small></span>
      </a>`;
    }).join("") + cryptoTile();
  }
  function cryptoTile() {
    if (!data.crypto) return "";
    const ind = data.industries.find((i) => i.id === "crypto");
    const k = SC.keepOf(ind, state.stages.crypto, "default", "A");
    return `<a class="tile tile-crypto" href="${SC.link(data, state, "industries.html", "id=crypto")}"><span class="tile-name">Crypto</span><span class="tile-fig"><b>${pct(k)}</b><small>value left</small></span></a>`;
  }
})();
