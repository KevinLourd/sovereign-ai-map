/* Shared by every page: scenario state in the URL, the model, the nav and the hypothesis trail.
   Data: data/scenarios.json (see README). */
(function () {
  "use strict";
  const GRADES = ["A", "B", "C", "D"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } };
  const src = (u) => u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>` : "";

  // ---- State: ?st=services.2,hardware.1&y=y2031 ; missing industry = its default stage.
  function readState(data) {
    const q = new URLSearchParams(location.search);
    const stages = {};
    data.industries.forEach((ind) => { stages[ind.id] = ind.defaultStage; });
    const st = q.get("st");
    if (st !== null) {
      data.industries.forEach((ind) => { stages[ind.id] = 0; });
      st.split(",").filter(Boolean).forEach((p) => {
        const [id, n] = p.split(".");
        const ind = data.industries.find((x) => x.id === id);
        if (ind) stages[id] = Math.max(0, Math.min(ind.stages.length - 1, parseInt(n, 10) || 0));
      });
    }
    const year = q.get("y") === "y2026" ? "y2026" : "y2031";
    return { stages, year };
  }
  function query(data, state, extra) {
    const q = new URLSearchParams(extra || "");
    const parts = data.industries.filter((i) => state.stages[i.id] > 0).map((i) => `${i.id}.${state.stages[i.id]}`);
    q.set("st", parts.join(","));
    q.set("y", state.year);
    return "?" + q.toString();
  }
  function link(data, state, page, extra) { return page + query(data, state, extra); }

  // ---- Model.
  // keep(stage, role, grade): share of today's value left at this stage.
  function keepOf(ind, stageIdx, role, grade) {
    const st = ind.stages[stageIdx];
    let k = st.keep;
    if (k && typeof k === "object" && !(GRADES.some((g) => g in k))) k = k[role] !== undefined ? k[role] : k.default;
    if (typeof k === "number") return k;
    if (k && typeof k === "object") return k[grade];
    throw new Error(`No keep value for ${ind.id} stage ${stageIdx} role ${role}`);
  }
  function blocGrade(data, bloc, year) { return bloc.grade[year]; }

  // Returns {keep, lost, rows[]} for a list of weighted segments.
  function evaluate(data, state, segments, grade) {
    let keep = 0, total = 0, labs = 0;
    const rows = segments.map((s) => {
      const ind = data.industries.find((x) => x.id === s.industry);
      const stage = state.stages[ind.id];
      const k = keepOf(ind, stage, s.role || "default", grade);
      total += s.share; keep += s.share * k;
      if (ind.id === "labs") labs += s.share;
      return Object.assign({}, s, { keepNow: k, stage, industryName: ind.name, stageLabel: ind.stages[stage].label });
    });
    return { keep: keep / total, lost: 1 - keep / total, labsShare: labs / total, rows };
  }
  function blocResults(data, state, bloc) {
    const g = blocGrade(data, bloc, state.year);
    const gdp = evaluate(data, state, bloc.gdp.segments, g);
    const idx = bloc.index ? indexResults(data, state, data.indexes.find((x) => x.id === bloc.index), g) : null;
    return { grade: g, gdp, idx };
  }
  function indexResults(data, state, index, grade) {
    return evaluate(data, state, index.segments, grade);
  }
  const capturing = (data, state) => state.stages.labs > 0;

  const pct = (x) => Math.round(x * 100) + "%";
  const arrow = (x) => x >= 0.995 ? "flat" : x >= 0.7 ? "down" : x >= 0.3 ? "way down" : "near zero";

  // ---- Chrome: nav + trail, injected at the top of <body>.
  function chrome(data, state, current) {
    const pages = [["index.html", "Map"], ["blocs.html", "Blocs"], ["industries.html", "Industries"], ["method.html", "Method"], ["countries.html", "Countries"], ["alliances.html", "Alliances"], ["labs.html", "Labs"], ["reports.html", "Reports"]];
    const nav = document.createElement("nav");
    nav.className = "topnav";
    nav.setAttribute("aria-label", "Pages");
    nav.innerHTML = `<a class="brand" data-page="index.html" href="${link(data, state, "index.html")}">Sovereign AI map</a>` +
      pages.map(([p, n]) => `<a data-page="${p}" href="${link(data, state, p)}"${p === current ? ' aria-current="page"' : ""}>${n}</a>`).join("");
    const trail = document.createElement("div");
    trail.className = "trail";
    trail.id = "trail";
    document.body.prepend(trail);
    document.body.prepend(nav);
    renderTrail(data, state);
  }
  function refresh(data, state) {
    history.replaceState(null, "", query(data, state, new URLSearchParams(location.search).get("id") ? "id=" + new URLSearchParams(location.search).get("id") : ""));
    document.querySelectorAll("[data-page]").forEach((a) => { a.href = link(data, state, a.dataset.page, a.dataset.extra || ""); });
    renderTrail(data, state);
  }
  function renderTrail(data, state) {
    const el = document.getElementById("trail");
    if (!el) return;
    const on = data.industries.filter((i) => state.stages[i.id] > 0);
    el.innerHTML = `<span class="trail-h">Scenario, not a forecast. Hypotheses on:</span> ` +
      (on.length ? on.map((i) => `<a class="hyp${i.by === "proposed" ? " prop" : ""}" href="${link(data, state, "industries.html", "id=" + i.id)}">${esc(i.name)}: ${esc(i.stages[state.stages[i.id]].label)}</a>`).join("")
        : `<span class="hyp none">none, today's world</span>`) +
      ` <span class="trail-y">Bloc grades: ${state.year === "y2026" ? "today" : "2031"}</span>`;
  }

  // ---- Build weighted segments from the raw inputs kept in the data file.
  function buildSegments(data) {
    data.blocs.forEach((b) => {
      const g = b.gdp, s = g.sectors, sp = g.splits;
      const va = Object.values(s).reduce((a, x) => a + x, 0);
      const re = Math.min(s.other, va * sp.realEstatePct.value / 100);
      const land = s.agriculture * sp.farmlandPct.value / 100;
      const mining = s.miningUtilities * sp.miningPctOfMU.value / 100;
      const feed = s.manufacturing * (sp.labfeedPctOfManufacturing ? sp.labfeedPctOfManufacturing.value : 0) / 100;
      const seg = (label, v, industry, role) => ({ label, usd: v, share: v / va, industry, role: role || "default" });
      g.valueAdded = va;
      g.segments = [
        seg("Farmland", land, "agriculture", "land"),
        seg("Farming, forestry, fishing (rest)", s.agriculture - land, "agriculture"),
        seg("Mining, oil and gas", mining, "raw"),
        seg("Electricity, gas, water", s.miningUtilities - mining, "energy"),
        seg("Chip making", feed, "hardware", "labfeed"),
        seg("Manufacturing", s.manufacturing - feed, "hardware"),
        seg("Construction", s.construction, "construction"),
        seg("Trade, restaurants, hotels", s.trade, "services"),
        seg("Transport, storage, communication", s.transport, "services"),
        seg("Real estate", re, "realestate"),
        seg("Finance, business, public and other services", s.other - re, "services")
      ].filter((x) => x.usd > 0);
    });
    data.indexes.forEach((ix) => {
      const left = Object.assign({}, ix.sectors);
      const segs = [];
      (ix.carve || []).forEach((c) => {
        left[c.from] = (left[c.from] || 0) - c.weight;
        segs.push({ label: c.name, share: c.weight / 100, industry: c.industry, role: c.role || "default", sector: c.from, carved: true });
      });
      Object.entries(left).forEach(([sector, w]) => {
        if (w <= 0) return;
        const [industry, role] = data.gicsMap[sector];
        segs.push({ label: (ix.carve || []).some((c) => c.from === sector) ? sector + " (rest)" : sector, share: w / 100, industry, role, sector });
      });
      ix.segments = segs;
    });
  }

  async function load() {
    const r = await fetch("data/scenarios.json");
    if (!r.ok) throw new Error("scenarios " + r.status);
    const data = await r.json();
    buildSegments(data);
    return data;
  }

  window.SC = { GRADES, esc, src, host, readState, query, link, keepOf, evaluate, blocResults, indexResults, capturing, pct, arrow, chrome, renderTrail, refresh, load };
})();
