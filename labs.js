/* Frontier AI labs report: a visual scroll. Data: data/labs.json. No library: IntersectionObserver + WAAPI. */
(function () {
  "use strict";
  const { esc } = SC;
  const root = document.getElementById("report");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
  const TOKEN = window.LOGO_DEV_TOKEN || "";

  SC.chrome("labs");
  SC.json("data/labs.json")
    .then((d) => { build(d); map(); })
    .catch((e) => { root.textContent = "The report failed to load (" + e.message + "). Reload."; throw e; });

  // ---------- Pieces
  const chip = (g) => `<span class="lchip g${g || "none"}" title="${g ? "Rank " + g : "Unranked"}">${g || "?"}</span>`;
  const initials = (name) => name.replace(/[^A-Za-z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  function logo(l, size) {
    const ph = `<span class="logo ph" style="--s:${size}px" aria-hidden="true">${esc(initials(l.lab))}</span>`;
    if (!l.domain || !TOKEN) return ph;
    const src = `https://img.logo.dev/${encodeURIComponent(l.domain)}?token=${TOKEN}&size=${size}&format=png&retina=true&fallback=404`;
    return `<img class="logo" style="--s:${size}px" src="${src}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" data-ph="${esc(initials(l.lab))}">`;
  }
  const fmt = (x) => (Math.round(x * 10) / 10).toString();

  function build(d) {
    const ranked = d.labs.filter((l) => l.score != null).sort((a, b) => b.score - a.score);
    const unranked = d.labs.filter((l) => l.score == null);
    const byCountry = d.countries.map((c) => ({ c, labs: d.labs.filter((l) => l.country === c.iso2).sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) })).filter((x) => x.labs.length)
      .sort((a, b) => b.labs.length - a.labs.length || (b.labs[0].score ?? 0) - (a.labs[0].score ?? 0));
    const top = d.top;

    let h = `
    <div id="lglobe" class="lr-globe"></div>
    <section class="lr-hero">
      <p class="kicker">Report 1</p>
      <h1 class="reveal">Frontier AI labs</h1>
      <p class="lr-sub reveal">Who trains the smartest AI, country by country.</p>
      <div class="stats">
        <div class="stat reveal"><b data-count="${d.labs.length}">${d.labs.length}</b><span>labs</span></div>
        <div class="stat reveal"><b data-count="${byCountry.length}">${byCountry.length}</b><span>countries</span></div>
        <div class="stat reveal"><b data-count="${top.score}">${fmt(top.score)}</b><span>best score</span></div>
      </div>
      <ol class="scale">
        ${["A", "B", "C", "D"].map((g) => `<li class="reveal">${chip(g)}<span>${esc(d.rule[g])}</span></li>`).join("")}
      </ol>
      <p class="rule-src">Score: <a href="${esc(d.index.url)}" target="_blank" rel="noopener">${esc(d.index.name)}</a>. Best: ${esc(top.model)}, ${fmt(top.score)}.</p>
      <div class="cue" aria-hidden="true"><span></span></div>
    </section>

    <section class="lr-race">
      <h2 class="sec reveal">The race</h2>
      <p class="sec-sub reveal">Best model of each lab. Bar = score.</p>
      <ol class="bars">
        ${ranked.map((l, i) => `<li class="bar-row">
          <span class="rk">${i + 1}</span>
          ${logo(l, 28)}
          <span class="bn"><b>${esc(l.lab)}</b><small>${esc(l.model)}</small></span>
          <span class="track"><span class="fill g${l.grade}" style="--w:${(l.score / top.score).toFixed(4)}"></span></span>
          <a class="bs" href="${esc(l.url)}" target="_blank" rel="noopener" title="Source"><b data-count="${l.score}">${fmt(l.score)}</b></a>
          ${chip(l.grade)}
        </li>`).join("")}
      </ol>
    </section>

    <nav class="cnav" aria-label="Countries"><div class="cnav-in">
      ${byCountry.map(({ c, labs }) => `<a href="#c-${c.iso2}" data-c="${c.iso2}">${esc(c.name)} <small>${labs.length}</small></a>`).join("")}
    </div></nav>`;

    h += byCountry.map(({ c, labs }) => `
    <section class="ctry" id="c-${c.iso2}" data-c="${c.iso2}">
      <header class="ctry-h">
        <h2 class="reveal">${esc(c.name)}</h2>
        <p class="reveal"><span class="big" data-count="${labs.length}">${labs.length}</span> ${labs.length === 1 ? "lab" : "labs"}
          ${c.grade ? `<span class="cgrade">Best lab ${chip(c.grade)}</span>` : ""}</p>
      </header>
      <div class="lcards">
        ${labs.map((l) => `<article class="lcard">
          ${logo(l, 56)}
          <div class="lc-body">
            <h3>${esc(l.lab)}</h3>
            <p class="lc-model">${esc(l.model)}</p>
          </div>
          <div class="lc-score">
            ${l.score != null ? `<b data-count="${l.score}">${fmt(l.score)}</b>` : `<b class="na">${l.status && l.status.startsWith("Announced") ? "Announced" : "No score"}</b>`}
            ${chip(l.grade)}
          </div>
          ${l.url ? `<a class="lc-src" href="${esc(l.url)}" target="_blank" rel="noopener">Source</a>` : ""}
        </article>`).join("")}
      </div>
    </section>`).join("");

    if (d.leftOut && d.leftOut.length) {
      h += `<section class="lr-out">
        <h2 class="sec reveal">Left out</h2>
        <p class="sec-sub reveal">Known names that build on others' models, stopped, or are not language labs.</p>
        <details class="outs-wrap reveal"><summary><b>${d.leftOut.length}</b> names, and why</summary>
        <ul class="outs">${d.leftOut.map((o) => `<li><b>${esc(o.lab)}</b><span>${esc(o.why)}</span></li>`).join("")}</ul></details>
      </section>`;
    }
    h += `<section class="lr-end"><p class="reveal">${unranked.length} ${unranked.length === 1 ? "lab has" : "labs have"} no public score: unranked, never guessed.</p>
      <p class="reveal">Checked ${esc(d.asOf)}. <a href="https://logo.dev" target="_blank" rel="noopener">Logos provided by Logo.dev</a></p></section>`;

    root.innerHTML = h;
    root.removeAttribute("aria-busy");
    root.querySelectorAll("img.logo").forEach((img) => img.addEventListener("error", () => {
      const s = document.createElement("span");
      s.className = "logo ph"; s.style.cssText = img.style.cssText; s.setAttribute("aria-hidden", "true"); s.textContent = img.dataset.ph;
      img.replaceWith(s);
    }, { once: true }));
    animate();
  }

  // ---------- Map: the report's own globe, one bubble per country; a tap jumps to that country.
  function map() {
    const g = Globe.create(document.getElementById("lglobe"), {
      label: "World map of frontier AI labs by country",
      onCountry: (iso2) => { const el = document.getElementById("c-" + iso2); if (el) setTimeout(() => el.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }), 900); },
    });
    SC.layers(["labs"]).then((ls) => {
      g.setLayers(ls);
      const lg = document.createElement("ul");
      lg.className = "legend";
      lg.innerHTML = ls[0].legend.map((x) => `<li><i style="background:${x.color}"></i>${esc(x.text)}</li>`).join("") + "<li>Tap a country for its labs</li>";
      document.getElementById("lglobe").after(lg);
    });
  }

  // ---------- Motion
  function countUp(el, delay) {
    const to = parseFloat(el.dataset.count), dec = to % 1 ? 1 : 0;
    if (reduce || !isFinite(to)) { el.textContent = to.toFixed(dec); return; }
    const t0 = performance.now() + (delay || 0), dur = 900;
    el.textContent = (0).toFixed(dec);
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / dur));
      const e = 1 - Math.pow(1 - p, 4); // ease-out quart, matches the strong ease-out curve
      el.textContent = (to * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function enter(el, delay, from) {
    if (reduce) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay, easing: "ease", fill: "backwards" });
    return el.animate([{ opacity: 0, transform: from || "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 560, delay, easing: EASE_OUT, fill: "backwards" });
  }
  function onView(els, fn, margin) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { rootMargin: margin || "0px 0px -12% 0px" });
    els.forEach((el) => io.observe(el));
  }

  function animate() {
    // Elements hidden until their reveal fires (no flash). Done in JS so no-JS never hides anything.
    const hide = (els) => els.forEach((el) => { el.style.opacity = "0"; });
    const show = (el) => { el.style.opacity = ""; };

    // Hero: staggered entrance on load.
    const hero = [...document.querySelectorAll(".lr-hero .reveal")];
    hide(hero);
    hero.forEach((el, i) => { show(el); enter(el, 80 + i * 60); });
    document.querySelectorAll(".lr-hero [data-count]").forEach((el, i) => countUp(el, 300 + i * 120));

    // Section titles and loose reveals.
    const rev = [...document.querySelectorAll(".reveal")].filter((el) => !el.closest(".lr-hero"));
    hide(rev);
    onView(rev, (el) => { show(el); enter(el, 0); el.querySelectorAll("[data-count]").forEach((c) => countUp(c, 120)); });

    // Race: bars grow in a cascade as they scroll in.
    const rows = [...document.querySelectorAll(".bar-row")];
    hide(rows);
    let batch = 0, batchT = 0;
    onView(rows, (row) => {
      const now = performance.now();
      if (now - batchT > 120) batch = 0;
      batchT = now; const delay = Math.min(batch++, 10) * 45;
      show(row); enter(row, delay, "translateX(-12px)");
      const fill = row.querySelector(".fill");
      const w = parseFloat(getComputedStyle(fill).getPropertyValue("--w")) || 0;
      if (!reduce) fill.animate([{ transform: "scaleX(0.02)" }, { transform: `scaleX(${w})` }], { duration: 900, delay: delay + 80, easing: EASE_OUT, fill: "backwards" });
      countUp(row.querySelector("[data-count]"), delay + 80);
    }, "0px 0px -6% 0px");

    // Lab cards: rise in with a short stagger per country.
    document.querySelectorAll(".lcards").forEach((grid) => {
      const cards = [...grid.children];
      hide(cards);
      onView([grid], () => cards.forEach((card, i) => {
        show(card); enter(card, i * 55, "translateY(20px) scale(0.97)");
        card.querySelectorAll("[data-count]").forEach((c) => countUp(c, i * 55 + 150));
      }), "0px 0px -8% 0px");
    });

    // Country nav: highlight the section in view and keep its chip visible.
    const links = new Map([...document.querySelectorAll(".cnav a")].map((a) => [a.dataset.c, a]));
    const spy = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.removeAttribute("aria-current"));
      const a = links.get(e.target.dataset.c);
      if (a) { a.setAttribute("aria-current", "true"); a.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" }); }
    }), { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll(".ctry").forEach((s) => spy.observe(s));

    // Left-out list: items cascade in when the reader opens it.
    const det = document.querySelector(".outs-wrap");
    if (det) det.addEventListener("toggle", () => { if (det.open) [...det.querySelectorAll(".outs li")].forEach((li, i) => enter(li, Math.min(i, 12) * 30, "translateY(8px)")); });

    // Reading progress: transform only, one rAF per scroll burst.
    const bar = document.getElementById("progress");
    let ticking = false;
    const upd = () => { ticking = false; const max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
    addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(upd); } }, { passive: true });
    upd();
  }
})();
