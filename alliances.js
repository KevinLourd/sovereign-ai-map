/* Labs and industry report: a visual scroll. Data: data/alliances.json (gold). */
(function () {
  "use strict";
  const { esc } = SC;
  const root = document.getElementById("report");
  SC.chrome("alliances");
  SC.json("data/alliances.json").then(build).catch((e) => { root.textContent = "The report failed to load (" + e.message + "). Reload."; throw e; });

  const dchip = (v) => `<span class="dchip d${v}" title="${v === "unknown" ? "Depth unknown" : "Depth " + v}">${v === "unknown" ? "?" : v}</span>`;
  const DEPTHS = [4, 3, 2, 1, "unknown"];

  function build(d) {
    const A = d.alliances;
    const labs = [...new Set(A.map((a) => a.lab))];
    const countries = new Set(A.map((a) => a.companyCountry));
    const count = (v) => A.filter((a) => a.depth === v).length;
    const byLab = labs.map((lab) => ({ lab, domain: A.find((a) => a.lab === lab).labDomain, deals: A.filter((a) => a.lab === lab) }))
      .sort((x, y) => y.deals.length - x.deals.length);
    const most = byLab[0].deals.length;
    const domestic = A.filter((a) => a.labCountry === a.companyCountry).length;

    let h = `
    <div id="aglobe" class="lr-globe"></div>
    <section class="lr-hero">
      <p class="kicker">Report 2</p>
      <h1 class="reveal">Labs and industry</h1>
      <p class="lr-sub reveal">Which industrial giants tie themselves to which AI lab.</p>
      <div class="stats">
        <div class="stat reveal"><b data-count="${A.length}">${A.length}</b><span>deals</span></div>
        <div class="stat reveal"><b data-count="${labs.length}">${labs.length}</b><span>labs</span></div>
        <div class="stat reveal"><b data-count="${countries.size}">${countries.size}</b><span>company countries</span></div>
      </div>
      <ol class="ladder">
        ${[1, 2, 3, 4].map((k) => `<li class="reveal"><span class="top">${dchip(k)}<b>${esc(d.scale[k].name)}</b><span class="n" data-count="${count(k)}">${count(k)}</span></span><p>${esc(d.scale[k].def)}</p></li>`).join("")}
      </ol>
    </section>

    <section class="who">
      <h2 class="sec reveal">Who signs the most</h2>
      <p class="sec-sub reveal">Deals per lab, deepest on the left.</p>
      <ol class="stack" data-stagger>
        ${byLab.map((x) => `<li>
          ${KIT.logo(x.lab, x.domain, 30)}
          <span class="name">${esc(x.lab)}</span>
          <span class="seg"><span class="grow" style="--w:${(x.deals.length / most).toFixed(4)}">${DEPTHS.map((v) => {
            const n = x.deals.filter((a) => a.depth === v).length;
            return n ? `<span style="flex:${n};background:var(--d${v})" title="${n} at depth ${v}"></span>` : "";
          }).join("")}</span></span>
          <b class="cnt" data-count="${x.deals.length}">${x.deals.length}</b>
        </li>`).join("")}
      </ol>
      <p class="sec-sub reveal">${A.length - domestic} of ${A.length} deals cross a border.</p>
    </section>

    <section class="deals" id="deals">
      <h2 class="sec reveal">Deepest first</h2>
      <p class="sec-sub reveal">Tap a deal for what was signed and its sources.</p>
      ${DEPTHS.filter((v) => count(v)).map((v) => `<div class="tier">
        <h3 class="reveal">${dchip(v)} ${v === "unknown" ? "Depth unknown" : esc(d.scale[v].name)} <small>${count(v)}</small></h3>
        <div class="dcards" data-stagger>
          ${A.filter((a) => a.depth === v).map((a) => `<article class="dcard">
            <div class="pair">
              ${KIT.logo(a.lab, a.labDomain, 36)}
              <span class="plus">+</span>
              <span class="co"><b>${esc(a.company)}</b><small>${KIT.flag(a.companyCountry)} ${esc(d.countries[a.companyCountry])} · ${esc(a.sector)}${a.date && a.date !== "unknown" ? " · " + esc(a.date) : ""}</small></span>
              ${dchip(a.depth)}
            </div>
            <p class="dwhy">${esc(a.depthWhy)}</p>
            <details class="dmore"><summary>What and sources</summary>
              <p>${esc(a.what)}</p>
              <ul>${a.facts.map((f) => `<li>${esc(f.fact)}${SC.src(f.url)}</li>`).join("")}</ul>
            </details>
          </article>`).join("")}
        </div>
      </div>`).join("")}
    </section>

    <aside class="rulebox reveal"><b>${esc(d.rule.name)}.</b> ${esc(d.rule.text)} Each deal is graded on its public facts only. Proposed by Claude, open to change.</aside>`;

    root.innerHTML = h;
    root.removeAttribute("aria-busy");
    KIT.fixLogos(root);
    KIT.animate(root);
    map();
  }

  function map() {
    const g = Globe.create(document.getElementById("aglobe"), {
      label: "World map of lab and industry deals", rotate: [-10, -30],
      onPick: () => document.getElementById("deals").scrollIntoView({ behavior: KIT.reduce ? "auto" : "smooth" }),
    });
    SC.layers(["alliances"]).then((ls) => {
      g.setLayers(ls);
      const lg = document.createElement("ul");
      lg.className = "legend";
      lg.innerHTML = ls[0].legend.map((x) => `<li><i style="background:${x.color}"></i>${esc(x.text)}</li>`).join("") + "<li>Line = lab country to company country</li>";
      document.getElementById("aglobe").after(lg);
    });
  }
})();
