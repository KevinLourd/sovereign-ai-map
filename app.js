/* Sovereign Frontier AI map. Data: data/countries.json (see README). */
(function () {
  "use strict";

  // world-atlas numeric ids -> ISO2, for the countries we research.
  const NUM_TO_ISO2 = {
    "840": "US", "156": "CN", "826": "GB", "250": "FR", "276": "DE", "124": "CA", "376": "IL",
    "784": "AE", "682": "SA", "634": "QA", "356": "IN", "392": "JP", "410": "KR", "702": "SG",
    "158": "TW", "528": "NL", "756": "CH", "752": "SE", "246": "FI", "578": "NO", "380": "IT",
    "724": "ES", "616": "PL", "643": "RU", "792": "TR", "076": "BR", "036": "AU", "360": "ID",
    "458": "MY", "704": "VN", "484": "MX", "032": "AR", "710": "ZA", "398": "KZ", "818": "EG",
    "040": "AT", "056": "BE", "208": "DK", "372": "IE", "620": "PT", "203": "CZ", "554": "NZ",
    "764": "TH", "608": "PH", "566": "NG", "404": "KE", "152": "CL", "170": "CO", "586": "PK",
    "364": "IR", "804": "UA", "300": "GR", "348": "HU", "642": "RO"
  };
  const GRADES = ["A", "B", "C", "D"];
  const state = { year: "y2026", selected: null, data: null, byIso: {} };

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } };
  const src = (u) => u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>` : "";
  const gradeOf = (c, year) => (c && c[year] && GRADES.includes(c[year].grade)) ? c[year].grade : null;
  const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  const cname = (iso) => { try { return regionNames.of(iso); } catch (e) { return iso; } };
  const depthOf = (a) => [1, 2, 3, 4].includes(a.depth) ? a.depth : null;
  const fillOf = (g) => g ? `var(--${g})` : "var(--none)";

  Promise.all([
    fetch("data/countries.json").then((r) => { if (!r.ok) throw new Error("data " + r.status); return r.json(); }),
    fetch("vendor/countries-50m.json").then((r) => { if (!r.ok) throw new Error("map " + r.status); return r.json(); })
  ]).then(([data, world]) => {
    state.data = data;
    data.countries.forEach((c) => { state.byIso[c.iso2] = c; });
    renderStatic(data);
    drawMap(world);
    bindToggle();
    bindSignup();
    const fromHash = () => { const h = location.hash.replace("#", "").toUpperCase(); if (state.byIso[h]) openCard(h); };
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }).catch((e) => {
    document.getElementById("yearnote").textContent = "The map failed to load (" + e.message + "). Reload the page.";
    throw e;
  });

  function renderStatic(data) {
    document.getElementById("updated").textContent = data.updated;
    document.getElementById("gradedefs").innerHTML = GRADES.map((g) =>
      `<div><dt><span class="chip g${g}">${g}</span></dt><dd><b>${esc(data.grades[g].name)}</b><span>${esc(data.grades[g].def)}</span></dd></div>`
    ).join("") + `<div><dt><span class="chip gnone">&nbsp;</span></dt><dd><b>Not graded</b><span>No frontier lab, or not researched in this version.</span></dd></div>`;
    document.getElementById("refs").innerHTML = data.indexes.map((x) =>
      `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>, ${esc(x.publisher)}${x.date ? ", " + esc(x.date) : ""}. ${esc(x.fact)}</li>`
    ).join("");
    renderScenarios(data);
    renderAlliances(data);
    renderLegend();
  }

  function renderLegend() {
    const counts = {};
    state.data.countries.forEach((c) => { const g = gradeOf(c, state.year); if (g) counts[g] = (counts[g] || 0) + 1; });
    document.getElementById("legend").innerHTML = GRADES.map((g) =>
      `<li><span class="chip g${g}">${g}</span><span><b>${esc(state.data.grades[g].name)}.</b> ${esc(state.data.grades[g].short)}</span><span class="n">${counts[g] || 0}</span></li>`
    ).join("") + `<li><span class="chip gnone">&nbsp;</span><span>Not graded</span><span class="n"></span></li>`;
  }

  function renderScenarios(data) {
    const s = data.scenarios;
    const row = (sc) => GRADES.map((g) => `<tr><td>Grade ${g} in 2031</td><td>${fmtPct(sc.byGrade[g])}</td></tr>`).join("");
    document.getElementById("scen").innerHTML = ["hypothesis", "tiered"].map((k) =>
      `<article><h3>${esc(s[k].name)}</h3><p>${esc(s[k].rule)}${src(s[k].url)}</p><table>${row(s[k])}</table></article>`
    ).join("") + `<p class="basis" style="grid-column:1/-1">Change in GDP over 5 years versus a world where AI does not exist. Basis: ${esc(s.baseline.fact)}${src(s.baseline.url)}. ${esc(s.baseline.how)}</p>`;
  }
  function fmtPct(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1) + "%"; }

  function renderAlliances(data) {
    const al = data.alliances || [];
    document.getElementById("depthdefs").innerHTML = [1, 2, 3, 4].map((n) =>
      `<div><dt><span class="depth d${n}">${n}</span></dt><dd><b>${esc(data.depthScale[n].name)}.</b> ${esc(data.depthScale[n].def)}</dd></div>`
    ).join("") + `<div><dt><span class="depth">?</span></dt><dd><b>Unknown.</b> Not enough public evidence to grade.</dd></div>`;
    const sorted = al.slice().sort((a, b) => (depthOf(b) || 0) - (depthOf(a) || 0) || String(b.date).localeCompare(String(a.date)));
    document.getElementById("allylist").innerHTML = sorted.map((a) =>
      `<li><span class="depth d${depthOf(a) || ""}">${depthOf(a) || "?"}</span><div>
        <h3>${esc(a.lab)} and ${esc(a.company)}</h3>
        <p class="meta">${esc(a.sector)}, ${esc(cname(a.companyCountry))}. Lab from ${esc(cname(a.labCountry))}. ${a.date && a.date !== "unknown" ? "Signed " + esc(a.date) + "." : "Date unknown."}</p>
        <p>${esc(a.what)}</p>
        <p>${esc(a.depthWhy)} ${(a.facts || []).map((f) => src(f.url)).join(" ")}</p>
      </div></li>`).join("");
  }

  let paths, dots, arcs;
  function drawMap(world) {
    const svg = d3.select("#map");
    const node = svg.node();
    const W = node.clientWidth || 1200, H = node.clientHeight || 700;
    svg.attr("viewBox", `0 0 ${W} ${H}`);
    const features = topojson.feature(world, world.objects.countries).features
      .filter((f) => f.properties.name !== "Antarctica");
    const isMobile = W < 760;
    const projection = d3.geoNaturalEarth1().fitExtent(
      isMobile ? [[4, 4], [W - 4, H - 4]] : [[W * 0.2, 150], [W - 20, H - 16]],
      { type: "FeatureCollection", features });
    const path = d3.geoPath(projection);
    const g = svg.append("g");
    g.append("path").datum(d3.geoGraticule10()).attr("class", "graticule").attr("d", path);
    features.forEach((f) => { f.iso2 = NUM_TO_ISO2[f.id] || null; });
    const centroidOf = {};
    features.forEach((f) => { if (f.iso2 && !centroidOf[f.iso2]) centroidOf[f.iso2] = d3.geoCentroid(f); });
    centroidOf.US = [-98, 39]; centroidOf.FR = [2.5, 46.5]; centroidOf.NO = [10, 61];
    paths = g.selectAll("path.country").data(features).join("path")
      .attr("class", (f) => "country" + (state.byIso[f.iso2] ? " graded" : ""))
      .attr("d", path)
      .on("click", (ev, f) => { if (state.byIso[f.iso2]) openCard(f.iso2); })
      .on("mousemove", (ev, f) => showTip(ev, f.iso2, f.properties.name))
      .on("mouseleave", hideTip);

    // Countries too small to click get a dot.
    const small = features.filter((f) => state.byIso[f.iso2] && path.area(f) < 40);
    dots = g.selectAll("circle.dot").data(small).join("circle")
      .attr("class", "dot")
      .attr("r", isMobile ? 4 : 5)
      .attr("cx", (f) => path.centroid(f)[0]).attr("cy", (f) => path.centroid(f)[1])
      .on("click", (ev, f) => openCard(f.iso2))
      .on("mousemove", (ev, f) => showTip(ev, f.iso2, f.properties.name))
      .on("mouseleave", hideTip);

    // Alliance arcs: one line per cross-border deal, from the lab's country to the company's.
    const pairs = {};
    (state.data.alliances || []).forEach((a) => {
      if (a.labCountry === a.companyCountry || !centroidOf[a.labCountry] || !centroidOf[a.companyCountry]) return;
      const k = a.labCountry + ">" + a.companyCountry;
      pairs[k] = pairs[k] || { from: centroidOf[a.labCountry], to: centroidOf[a.companyCountry], n: 0 };
      pairs[k].n += 1;
    });
    arcs = g.append("g").attr("class", "arcs").style("display", "none")
      .selectAll("path").data(Object.values(pairs)).join("path").attr("class", "arc")
      .attr("stroke-width", (p) => 1 + Math.min(p.n, 4) * 0.6)
      .attr("d", (p) => {
        const [x1, y1] = projection(p.from), [x2, y2] = projection(p.to);
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
        const lift = Math.min(160, len * 0.25);
        const mx = (x1 + x2) / 2 + (dy / len) * lift, my = (y1 + y2) / 2 - lift;
        return `M${x1},${y1} Q${mx},${my} ${x2},${y2}`;
      });
    const layerBtn = document.getElementById("layer");
    layerBtn.addEventListener("click", () => {
      const on = layerBtn.getAttribute("aria-pressed") !== "true";
      layerBtn.setAttribute("aria-pressed", String(on));
      g.select("g.arcs").style("display", on ? null : "none");
      layerBtn.lastChild.textContent = on ? "Hide alliances" : "Show lab and industry alliances";
    });

    // Keyboard: graded countries are focusable.
    paths.filter((f) => state.byIso[f.iso2])
      .attr("tabindex", 0).attr("role", "button")
      .attr("aria-label", (f) => state.byIso[f.iso2].name)
      .on("keydown", (ev, f) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); openCard(f.iso2); } });

    // Desktop: drag to pan, ctrl/cmd + wheel or double click to zoom. Phone: no zoom so the page scrolls.
    if (!isMobile) {
      const zoom = d3.zoom().scaleExtent([1, 8]).translateExtent([[0, 0], [W, H]])
        .filter((ev) => !ev.button && (ev.type !== "wheel" || ev.ctrlKey || ev.metaKey))
        .on("zoom", (ev) => { g.attr("transform", ev.transform); dots.attr("r", 5 / Math.sqrt(ev.transform.k)); });
      svg.call(zoom);
    }
    paint();
  }

  function paint() {
    paths.attr("fill", (f) => fillOf(gradeOf(state.byIso[f.iso2], state.year)))
      .classed("sel", (f) => f.iso2 && f.iso2 === state.selected);
    dots.attr("fill", (f) => fillOf(gradeOf(state.byIso[f.iso2], state.year)))
      .classed("sel", (f) => f.iso2 === state.selected);
  }

  const tip = document.getElementById("tip");
  function showTip(ev, iso, name) {
    const c = state.byIso[iso];
    const g = gradeOf(c, state.year);
    tip.textContent = c ? `${c.name}: ${g ? "grade " + g : "unknown"}` : `${name}: not graded`;
    const r = document.querySelector(".stage").getBoundingClientRect();
    tip.style.left = (ev.clientX - r.left + 14) + "px";
    tip.style.top = (ev.clientY - r.top + 14) + "px";
    tip.hidden = false;
  }
  function hideTip() { tip.hidden = true; }

  function bindToggle() {
    document.querySelectorAll(".toggle button").forEach((b) => b.addEventListener("click", () => {
      state.year = b.dataset.year;
      document.querySelectorAll(".toggle button").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      document.getElementById("yearnote").textContent = state.year === "y2026"
        ? "Snapshot from public sources, December 2026."
        : "Projection from announced plans only. Not a prediction.";
      paint(); renderLegend();
      if (state.selected) renderCard(state.selected);
    }));
  }

  const card = document.getElementById("card");
  document.getElementById("close").addEventListener("click", closeCard);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !card.hidden) closeCard(); });
  function openCard(iso) {
    state.selected = iso; paint(); renderCard(iso); card.hidden = false;
    history.replaceState(null, "", "#" + iso);
    document.getElementById("close").focus({ preventScroll: true });
  }
  function closeCard() { card.hidden = true; state.selected = null; paint(); history.replaceState(null, "", location.pathname); }

  const facts = (arr) => (arr && arr.length) ? `<ul>${arr.map((x) => `<li>${x.name ? "<b>" + esc(x.name) + "</b>: " : ""}${esc(x.fact)}${src(x.url)}</li>`).join("")}</ul>` : `<p class="note">Unknown. We found no public source.</p>`;

  function renderCard(iso) {
    const c = state.byIso[iso];
    const y = state.year, now = c.y2026, fut = c.y2031;
    const cur = c[y];
    const other = y === "y2026" ? fut : now;
    const g = gradeOf(c, y);
    const og = gradeOf(c, y === "y2026" ? "y2031" : "y2026");
    const s = state.data.scenarios;
    const g31 = gradeOf(c, "y2031");
    let h = `<p class="yr">${y === "y2026" ? "Today, December 2026" : '2031 <span class="proj">Projection from announced plans</span>'}</p>`;
    h += `<h2>${esc(c.name)}</h2>`;
    h += `<div class="gradeline"><span class="chip g${g || "none"}">${g || "?"}</span><p>${esc(cur.gradeWhy || "")}</p></div>`;
    h += `<p class="compare">${y === "y2026" ? "2031" : "Today"}: grade ${og || "unknown"}. <button class="cardyear" data-to="${y === "y2026" ? "y2031" : "y2026"}">See ${y === "y2026" ? "2031" : "today"}</button></p>`;
    if (y === "y2026") {
      h += `<h3>Frontier labs</h3>` + facts(now.labs);
      h += `<h3>Sovereign hardware</h3><p>${esc(now.hardware.summary)}</p>` + facts(now.hardware.facts);
      h += `<h3>Electricity</h3><p><span class="role ${esc(now.power.role)}">${esc(roleName(now.power.role))}</span>${esc(now.power.summary)}</p>` + (now.power.facts && now.power.facts.length ? facts(now.power.facts) : "");
    } else {
      h += `<h3>Announced plans</h3>` + facts(fut.plans);
      h += `<h3>Sovereign hardware by 2031</h3><p>${esc(fut.hardware)}</p>`;
      h += `<h3>Electricity</h3><p><span class="role ${esc(fut.power.role)}">${esc(roleName(fut.power.role))}</span>${esc(fut.power.summary)}</p>`;
    }
    h += `<h3>Access to chips and models</h3><p>${esc(c.access)}</p>` + (c.accessFacts && c.accessFacts.length ? facts(c.accessFacts) : "");
    if (g31) {
      h += `<h3>GDP over 5 years, two scenarios</h3><p class="note">Scenarios from stated rules, based on the 2031 grade. Not a forecast.</p>
        <div class="scen2"><div><b>${fmtPct(s.hypothesis.byGrade[g31])}</b><small>${esc(s.hypothesis.name)}</small></div>
        <div><b>${fmtPct(s.tiered.byGrade[g31])}</b><small>${esc(s.tiered.name)}</small></div></div>`;
    }
    const mine = (state.data.alliances || []).filter((a) => a.labCountry === iso || a.companyCountry === iso);
    if (mine.length) {
      h += `<h3>Lab and industry alliances</h3>` + mine.map((a) =>
        `<p class="ally"><span class="depth d${depthOf(a) || ""}">${depthOf(a) || "?"}</span> <b>${esc(a.lab)}</b> with <b>${esc(a.company)}</b> (${esc(a.sector)}, ${esc(cname(a.companyCountry))}, ${esc(a.date)}). ${esc(a.what)}${(a.facts || []).slice(0, 1).map((f) => src(f.url)).join("")}</p>`).join("");
    }
    if (c.uncertain) h += `<h3>Not sourced yet</h3><p class="note">${esc(c.uncertain)}</p>`;
    document.getElementById("cardbody").innerHTML = h;
    const cy = document.querySelector("#cardbody .cardyear");
    cy.addEventListener("click", () => document.querySelector(`.toggle button[data-year="${cy.dataset.to}"]`).click());
    void other;
  }
  function roleName(r) { return { blocker: "Blocker", enabler: "Enabler", noise: "Not a factor" }[r] || "Unknown"; }

  function bindSignup() {
    const form = document.getElementById("signup"), msg = document.getElementById("msg");
    const input = document.getElementById("email"), btn = form.querySelector("button");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      msg.className = "msg";
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { msg.textContent = "Enter a full email address, like name@company.com."; msg.classList.add("err"); return; }
      btn.disabled = true; msg.textContent = "Saving...";
      try {
        const r = await fetch(window.SIGNUP.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: window.SIGNUP.key, Prefer: "return=minimal" },
          body: JSON.stringify({ email, source: "map" })
        });
        if (r.status === 201 || r.status === 409) {
          msg.textContent = r.status === 409 ? "You are already on the list. We will email you." : "Done. We will email you when the first report is out.";
          msg.classList.add("ok"); form.reset();
        } else {
          throw new Error("status " + r.status);
        }
      } catch (err) {
        msg.textContent = "Could not save your email (" + err.message + "). Try again in a minute.";
        msg.classList.add("err");
      } finally { btn.disabled = false; }
    });
  }
})();
