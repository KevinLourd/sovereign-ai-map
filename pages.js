/* Bloc, industry and method pages. Everything is computed from data/scenarios.json. */
(function () {
  "use strict";
  const { esc, src, pct } = SC;
  const view = document.body.dataset.view;
  const id = new URLSearchParams(location.search).get("id");
  const el = document.getElementById("page");
  let data, state;

  SC.load().then((d) => {
    data = d; state = SC.readState(data);
    SC.chrome(data, state, view + ".html");
    render();
  }).catch((e) => { el.textContent = "The page failed to load (" + e.message + "). Reload."; throw e; });

  // Amounts in USD billions (UN figures are stored in billions).
  const usd = (bn) => bn >= 1000 ? "$" + (bn / 1000).toFixed(bn >= 10000 ? 0 : 1) + " trillion" : "$" + Math.round(bn) + " billion";
  const ind = (iid) => data.industries.find((i) => i.id === iid);
  const L = (page, extra) => SC.link(data, state, page, extra);
  const warn = `<p class="warnline">The owner's hypotheses pushed to their limit. Not a forecast, not a finding.</p>`;

  function render() {
    if (view === "blocs") return id ? bloc(data.blocs.find((b) => b.id === id)) : blocList();
    if (view === "industries") return id ? industry(ind(id)) : industryList();
    if (view === "method") return method();
  }
  function rerender() { SC.refresh(data, state); render(); }

  // ---------- Blocs
  function blocList() {
    document.title = "Blocs: Sovereign AI map (draft)";
    el.innerHTML = `<h1>Five blocs</h1><p class="lead">The owner's thesis: each bloc stays sovereign and keeps its own level of AI for itself.</p>${warn}
      <div class="cards">${data.blocs.map((b) => { const r = SC.blocResults(data, state, b);
        return `<a class="cardlink" href="${L("blocs.html", "id=" + b.id)}"><b><span class="swatch" style="background:${b.color}"></span>${esc(b.name)}</b>
        <span>Grade ${r.grade}. GDP left ${pct(r.gdp.keep)}. ${r.idx ? esc(idxOf(b).short) + " left " + pct(r.idx.keep) : "No stock market"}.</span></a>`; }).join("")}</div>`;
  }
  const idxOf = (b) => data.indexes.find((x) => x.id === b.index);

  function bloc(b) {
    if (!b) { el.innerHTML = "<h1>Unknown bloc</h1>"; return; }
    document.title = b.name + ": Sovereign AI map (draft)";
    const r = SC.blocResults(data, state, b);
    const lostUsd = r.gdp.lost * b.gdp.valueAdded;
    const capture = SC.capturing(data, state);
    let h = `<h1><span class="swatch" style="background:${b.color}"></span>${esc(b.name)}</h1>${warn}
      <div class="figs">
        <div class="fig"><b>${pct(r.gdp.keep)}</b><small>of today's GDP left: what the bloc produces</small></div>
        <div class="fig"><b>${r.idx ? pct(r.idx.keep) : "none"}</b><small>${r.idx ? "of the " + esc(idxOf(b).name) + "'s value left: what its companies are worth" : "No stock market"}</small></div>
        <div class="fig"><b>${usd(lostUsd)}</b><small>of yearly output lost${capture ? (b.hasLabs ? ", moving to the bloc's own labs (not added)" : ". No lab in this bloc to take it") : ""}</small></div>
      </div>
      <p>Bloc grade ${r.grade} (${state.year === "y2026" ? "today" : "2031"}). ${esc(b.gradeWhy)}${src(b.gradeUrl)} <a href="${L("method.html")}#speed">How the grade sets the speed</a></p>`;
    h += `<h2>Who is in it</h2><p>${esc(b.membersText)}</p>`;
    if (b.vassals && b.vassals.length) {
      h += `<p><span class="prop-tag">Proposed reading</span> The owner puts the USA's vassals in this bloc and names Venezuela. We add the places below from public facts.</p>
      <table class="t"><thead><tr><th>Place</th><th>Why it is in</th></tr></thead><tbody>${b.vassals.map((v) => `<tr><td>${esc(v.name)}</td><td>${esc(v.why)}${src(v.url)}</td></tr>`).join("")}</tbody></table>`;
    }
    h += `<h2>GDP: what the bloc produces</h2><p>Value added ${usd(b.gdp.valueAdded)} in ${b.gdp.year}.${src(b.gdp.url)} Each line follows the stage you picked for its industry.</p>`
      + segTable(r.gdp.rows, true);
    h += `<p class="note">Split sources: ${b.gdp.splitNotes.map((n) => esc(n.text) + src(n.url)).join(" ")}</p>`;
    if (r.idx) {
      const ix = idxOf(b);
      h += `<h2>${esc(ix.name)}: what its companies are worth</h2><p>Sector weights as of ${esc(ix.asOf)}.${(ix.urls || [ix.url]).map(src).join("")} ${esc(ix.note || "")}</p>` + segTable(r.idx.rows, false);
      if (capture && r.idx.labsShare > 0) h += `<p>Companies that own a frontier lab make up ${pct(r.idx.labsShare)} of the index. Under "Labs take the value" they also take the value the rest loses. We show it, we never add it.</p>`;
    }
    el.innerHTML = h;
  }
  function segTable(rows, gdp) {
    return `<table class="t"><thead><tr><th>${gdp ? "Activity" : "Sector"}</th><th class="n">Share today</th><th>Hypothesis and stage</th><th class="n">Value left</th></tr></thead><tbody>${rows.map((s) => {
      const i = ind(s.industry);
      return `<tr><td>${esc(s.label)}</td><td class="n">${(s.share * 100).toFixed(1)}%</td><td><a href="${L("industries.html", "id=" + i.id)}">${esc(i.name)}</a>: ${esc(s.stageLabel)}${s.role === "land" ? " (land)" : s.role === "labfeed" ? " (feeds the labs)" : s.role === "moat" ? " (network moat)" : ""}</td><td class="n">${pct(s.keepNow)}</td></tr>`; }).join("")}</tbody></table>`;
  }

  // ---------- Industries
  function industryList() {
    document.title = "Industries: Sovereign AI map (draft)";
    el.innerHTML = `<h1>One scenario per industry</h1><p class="lead">Each industry has stages, from today to the end of the owner's thesis. Pick a stage per industry. Stages add up across industries.</p>${warn}
      <div class="cards">${data.industries.map((i) => `<a class="cardlink" href="${L("industries.html", "id=" + i.id)}"><b>${esc(i.name)} ${i.by === "proposed" ? '<span class="prop-tag">proposed</span>' : ""}</b><span>Now: ${esc(i.stages[state.stages[i.id]].label)}</span></a>`).join("")}</div>`;
  }
  function industry(i) {
    if (!i) { el.innerHTML = "<h1>Unknown industry</h1>"; return; }
    document.title = i.name + ": Sovereign AI map (draft)";
    let h = `<h1>${esc(i.name)}</h1>${warn}
      <p class="lead">${i.by === "owner" ? "The owner's hypothesis: " : '<span class="prop-tag">Proposed by us, in the owner\'s logic</span> '}${esc(i.thesis)}</p>
      <p>Where it shows: ${esc(i.touches)}</p><h2>Stages</h2><ol class="stagelist">${i.stages.map((s, n) => `<li class="${state.stages[i.id] === n ? "on" : ""}">
        <b>${esc(s.label)}</b>${state.stages[i.id] === n ? " (selected)" : ` <a href="#" data-stage="${n}">Pick this stage</a>`}<br>${esc(s.desc)}<br><small>${keepText(s.keep)}</small></li>`).join("")}</ol>`;
    if (i.id === "crypto" && data.crypto) {
      const k = SC.keepOf(i, state.stages.crypto, "default", "A");
      h += `<h2>Crypto value</h2><p>Total crypto market value today: ${usd(data.crypto.marketCapUsd / 1e9)} (${esc(data.crypto.asOf)}).${src(data.crypto.url)} At this stage: ${usd(data.crypto.marketCapUsd * k / 1e9)}.</p>`;
    } else {
      h += `<h2>Effect per bloc at this stage</h2><table class="t"><thead><tr><th>Bloc</th><th class="n">Share of GDP</th><th class="n">GDP value left in it</th><th class="n">Share of index</th><th class="n">Index value left in it</th></tr></thead><tbody>${data.blocs.map((b) => {
        const r = SC.blocResults(data, state, b);
        const part = (res) => { const rows = res.rows.filter((x) => x.industry === i.id); const sh = rows.reduce((a, x) => a + x.share, 0); const k = rows.reduce((a, x) => a + x.share * x.keepNow, 0); return [sh, sh ? k / sh : null]; };
        const [gs, gk] = part(r.gdp); const [is, ik] = r.idx ? part(r.idx) : [null, null];
        return `<tr><td><a href="${L("blocs.html", "id=" + b.id)}">${esc(b.name)}</a> (${r.grade})</td><td class="n">${(gs * 100).toFixed(1)}%</td><td class="n">${gk === null ? "" : pct(gk)}</td><td class="n">${is === null ? "no index" : (is * 100).toFixed(1) + "%"}</td><td class="n">${ik === null ? "" : pct(ik)}</td></tr>`; }).join("")}</tbody></table>`;
    }
    el.innerHTML = h;
    el.querySelectorAll("[data-stage]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); state.stages[i.id] = +a.dataset.stage; rerender(); }));
  }
  function keepText(k) {
    const g = (o) => SC.GRADES.map((x) => `${x} ${pct(o[x])}`).join(", ");
    if (typeof k === "number") return `Value left: ${pct(k)} in every bloc.`;
    if (SC.GRADES.some((x) => x in k)) return `Value left by bloc grade: ${g(k)}.`;
    return Object.entries(k).map(([role, v]) => `${({ default: "Rest", land: "Land", moat: "Network moat", labfeed: "Chips that feed the labs" })[role] || role}: ${typeof v === "number" ? pct(v) : g(v)}`).join(". ") + ".";
  }

  // ---------- Method
  function method() {
    document.title = "Method: Sovereign AI map (draft)";
    const m = data.midStage;
    let h = `<h1>Method</h1>${warn}
      <p class="lead">${esc(data.method.intro)}</p>
      <h2>The thesis</h2><ul>${data.method.thesis.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      <h2 id="speed">How a grade sets the speed</h2><p>${esc(data.midStageNote)}</p>
      <table class="t"><thead><tr><th>Bloc grade</th>${SC.GRADES.map((g) => `<th class="n">${g}</th>`).join("")}</tr></thead><tbody><tr><td>Value left at a middle stage</td>${SC.GRADES.map((g) => `<td class="n">${pct(m[g])}</td>`).join("")}</tr></tbody></table>
      <p>End stages ignore the grade: the owner sets those sectors to $0 in every bloc, or keeps them whole.</p>
      <h2>Blocs and their grades</h2><table class="t"><thead><tr><th>Bloc</th><th>Grade today / 2031</th><th>Why</th></tr></thead><tbody>${data.blocs.map((b) => `<tr><td>${esc(b.name)}</td><td>${b.grade.y2026} / ${b.grade.y2031}</td><td>${esc(b.gradeWhy)}${src(b.gradeUrl)}</td></tr>`).join("")}</tbody></table>
      <h2>Frontier labs and infinite value</h2><p>${esc(data.method.labs)}</p>
      <h2>GDP and stock indexes are two different things</h2><p>${esc(data.method.gdpVsIndex)}</p>
      <h2>Every hypothesis and its stages</h2>${data.industries.map((i) => `<h3>${esc(i.name)} ${i.by === "proposed" ? '<span class="prop-tag">proposed</span>' : ""}</h3><p>${esc(i.thesis)}</p><ol>${i.stages.map((s) => `<li><b>${esc(s.label)}.</b> ${esc(s.desc)} <small>${keepText(s.keep)}</small></li>`).join("")}</ol>`).join("")}
      <h2>GDP sector shares per bloc</h2>${data.blocs.map((b) => `<h3>${esc(b.name)}</h3><p>${src(b.gdp.url)} ${b.gdp.splitNotes.map((n) => esc(n.text) + src(n.url)).join(" ")}</p><table class="t"><tbody>${b.gdp.segments.map((s) => `<tr><td>${esc(s.label)}</td><td class="n">${(s.share * 100).toFixed(1)}%</td></tr>`).join("")}</tbody></table>`).join("")}
      <h2>Index sector weights</h2>${data.indexes.map((ix) => `<h3>${esc(ix.name)}</h3><p>As of ${esc(ix.asOf)}.${(ix.urls || [ix.url]).map(src).join("")} ${esc(ix.note || "")}</p><table class="t"><tbody>${ix.segments.map((s) => `<tr><td>${esc(s.label)}</td><td class="n">${(s.share * 100).toFixed(1)}%</td><td>${esc(ind(s.industry).name)}</td></tr>`).join("")}</tbody></table>`).join("")}
      <h2>Limits</h2><ul>${data.method.limits.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
    el.innerHTML = h;
  }
})();
