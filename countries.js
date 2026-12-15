/* Country grades report: a visual scroll. Data: data/country-grades.json (gold). */
(function () {
  "use strict";
  const { esc } = SC;
  const root = document.getElementById("report");
  SC.chrome("countries");
  SC.json("data/country-grades.json").then(build).catch((e) => { root.textContent = "The report failed to load (" + e.message + "). Reload."; throw e; });

  const ORDER = ["A", "B", "C", "D", "unranked", "none"];
  const NAME = { A: "Grade A", B: "Grade B", C: "Grade C", D: "Grade D", unranked: "Home lab, no public score", none: "No home lab" };
  const COLV = { A: "var(--A)", B: "var(--B)", C: "var(--C)", D: "var(--D)", unranked: "#56707f", none: "#3b4f5e" };
  const ROLE = { enabler: "Power helps", blocker: "Power holds back", noise: "Power no factor" };
  const chip = (g) => `<span class="lchip g${g}" title="${NAME[g]}">${g.length === 1 ? g : g === "unranked" ? "?" : "-"}</span>`;

  function build(d) {
    const C = d.countries;
    const n = (g) => C.filter((c) => c.grade === g).length;
    const ranked = C.filter((c) => c.best).length;
    const max = Math.max(...ORDER.map(n));
    const roles = ["enabler", "blocker", "noise"].map((r) => [r, C.filter((c) => c.power.role === r).length]).filter(([, k]) => k);

    let h = `
    <div id="cglobe" class="lr-globe"></div>
    <section class="lr-hero">
      <p class="kicker">Report 3</p>
      <h1 class="reveal">Country grades</h1>
      <p class="lr-sub reveal">Which countries build top AI at home.</p>
      <div class="stats">
        <div class="stat reveal"><b data-count="${C.length}">${C.length}</b><span>countries</span></div>
        <div class="stat reveal"><b data-count="${ranked}">${ranked}</b><span>with a ranked lab</span></div>
        <div class="stat reveal"><b data-count="${n("A")}">${n("A")}</b><span>at grade A</span></div>
      </div>
      <ol class="dist" data-stagger>
        ${ORDER.filter(n).map((g) => `<li>${chip(g)}<span>${esc(g.length === 1 ? d.rule[g] : NAME[g])}</span><span class="seg"><span class="grow" style="--w:${(n(g) / max).toFixed(4)};background:${COLV[g]}"></span></span><b data-count="${n(g)}">${n(g)}</b></li>`).join("")}
      </ol>
      <p class="rule-src">Grade = rank of the country's best home lab on <a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>.</p>
    </section>

    <section class="power">
      <h2 class="sec reveal">Power for compute</h2>
      <p class="sec-sub reveal">Does the grid help or hold back big AI data centres?</p>
      <div class="pbar reveal">${roles.map(([r, k]) => `<div class="${r}" style="flex:${k}"><span><span data-count="${k}">${k}</span><br>${ROLE[r].replace("Power ", "")}</span></div>`).join("")}</div>
    </section>

    <section class="grades" id="grades">
      <h2 class="sec reveal">Every country</h2>
      <p class="sec-sub reveal">Best lab, compute, power, 2031 plan. Sources one tap away.</p>
      ${ORDER.filter(n).map((g) => `<div class="gtier">
        <h3 class="reveal">${chip(g)} ${esc(NAME[g])} <small>${n(g)}</small></h3>
        <div class="ccards" data-stagger>
          ${C.filter((c) => c.grade === g).map((c) => `<article class="ccard" id="k-${c.iso2}">
            <header><span class="fl" aria-hidden="true">${KIT.flag(c.iso2)}</span><h4>${esc(c.name)}</h4>${chip(c.grade)}</header>
            ${c.best ? `<div class="best">${KIT.logo(c.best.lab, c.best.domain, 28)}<span>Best lab <b>${esc(c.best.lab)}</b></span><a class="sc" href="${esc(c.best.url)}" target="_blank" rel="noopener" title="Source">${c.best.score}</a></div>`
              : c.labs.length ? `<div class="best">${KIT.logo(c.labs[0].lab, c.labs[0].domain, 28)}<span>${c.labs.map((l) => esc(l.lab)).join(", ")}: no public score</span></div>` : ""}
            <ul class="facts3">
              <li><span class="k">Compute</span><span>${esc(c.compute.summary)}</span></li>
              <li><span class="k">Power</span><span><span class="role ${c.power.role}">${esc(ROLE[c.power.role] || c.power.role)}</span>${esc(c.power.summary)}</span></li>
              <li><span class="k">2031 plan</span><span>${esc(c.plans.summary)}</span></li>
            </ul>
            <details class="csrc"><summary>Sources</summary><ul>${[...c.compute.facts, ...c.power.facts, ...c.plans.facts].map((f) => `<li>${esc(f.fact)}${SC.src(f.url)}</li>`).join("")}</ul></details>
          </article>`).join("")}
        </div>
      </div>`).join("")}
    </section>

    <aside class="rulebox reveal"><b>One rule.</b> ${esc(d.rule.text)} No public score means no rank, never guessed. Checked ${esc(d.asOf)}. Proposed by Claude, open to change.</aside>`;

    root.innerHTML = h;
    root.removeAttribute("aria-busy");
    KIT.fixLogos(root);
    KIT.animate(root);
    map();
  }

  function map() {
    const g = Globe.create(document.getElementById("cglobe"), {
      label: "World map of country grades", rotate: [-30, -30],
      onCountry: (iso2) => { const el = document.getElementById("k-" + iso2); if (el) setTimeout(() => el.scrollIntoView({ behavior: KIT.reduce ? "auto" : "smooth", block: "center" }), 700); },
    });
    SC.layers(["countries"]).then((ls) => {
      g.setLayers(ls);
      const lg = document.createElement("ul");
      lg.className = "legend";
      lg.innerHTML = ls[0].legend.map((x) => `<li><i style="background:${x.color}"></i>${esc(x.text)}</li>`).join("") + "<li>Tap a country for its card</li>";
      document.getElementById("cglobe").after(lg);
    });
  }
})();
