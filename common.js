/* Shared by every page: helpers, the report list, the top bar and the always-visible dock
   (newsletter field + owner's links). Reports read their own gold file in data/. */
(function () {
  "use strict";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "source"; } };
  const src = (u) => u ? ` <a class="src" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>` : "";
  const pct = (x) => Math.round(x * 100) + "%";
  // Edition dates, read from Gold (YYYY-MM-DD), formatted in UTC so no time zone shifts the day.
  const dt = (iso) => new Date(iso + "T00:00:00Z");
  const month = (iso) => iso ? dt(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "";
  const longDate = (iso) => iso ? dt(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "";

  // Every report, in reading order. layer: script that registers its map layer.
  const REPORTS = [
    { id: "intelligence", view: "intelligence", href: "intelligence.html", title: "Intelligence of Frontier AI Labs", theme: "Every lab and country ranked by its best intelligence score.", status: "live", color: "#ffd36b" },
    { id: "labs-count", view: "labs", href: "labs-count.html", title: "Number of Frontier AI Labs", theme: "How many frontier AI labs each country has, and which ones.", status: "live", color: "#c9a0ff" },
    { id: "market-share", view: "share", href: "market-share.html", title: "Market Share of Frontier AI Labs", theme: "Who earns the money in frontier AI.", status: "live", color: "#ff8f7a" },
    { id: "valuation", view: "valuation", href: "valuation.html", title: "Valuation of Frontier AI Labs", theme: "What independent labs are worth, and where.", status: "live", color: "#7fd1c7" },
  ];

  const ICON = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.3L5.3 21H2.2l7.3-8.3L1.8 3h6.4l4.4 5.8L17.8 3Zm-1.1 16.2h1.7L7.4 4.7H5.6l11.1 14.5Z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2Zm5-9.2a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2ZM12 2c-2.7 0-3.1 0-4.1.1-4 .2-5.6 1.8-5.8 5.8C2 8.9 2 9.3 2 12s0 3.1.1 4.1c.2 4 1.8 5.6 5.8 5.8 1 .1 1.4.1 4.1.1s3.1 0 4.1-.1c4-.2 5.6-1.8 5.8-5.8.1-1 .1-1.4.1-4.1s0-3.1-.1-4.1c-.2-4-1.8-5.6-5.8-5.8C15.1 2 14.7 2 12 2Zm0 1.8c2.7 0 3 0 4 .1 2.9.1 3.9 1.2 4.1 4.1.1 1 .1 1.3.1 4s0 3-.1 4c-.1 2.9-1.2 3.9-4.1 4.1-1 .1-1.3.1-4 .1s-3 0-4-.1c-2.9-.1-3.9-1.2-4.1-4.1-.1-1-.1-1.3-.1-4s0-3 .1-4C3.9 5 5 4 7.9 3.9c1-.1 1.4-.1 4.1-.1Z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.2.2 1.9 2.9 4.6 4 1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3Z"/></svg>',
    substack: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v2.4H4V3Zm0 4.5h16v2.4H4V7.5ZM4 12h16v9l-8-4.5L4 21v-9Z"/></svg>',
  };
  const NAMES = { x: "X", instagram: "Instagram", whatsapp: "WhatsApp", substack: "Substack" };

  // ?embed=1: the page is shown inside another site (kevinlourd.com/ai), without this site's top bar and dock.
  const EMBED = new URLSearchParams(location.search).has("embed");
  if (EMBED) document.documentElement.classList.add("embed");
  // ?embed=1&title=0: also hide the map's own title and date, for a host page that already shows them.
  if (EMBED && new URLSearchParams(location.search).get("title") === "0") document.documentElement.classList.add("notitle");

  function chrome(current) {
    if (EMBED) return;
    const bar = document.createElement("nav");
    bar.className = "topbar";
    bar.setAttribute("aria-label", "Site");
    bar.innerHTML = `<a class="brand" href="/">Sovereign AI</a><a href="/#reports"${current === "index" ? ' aria-current="page"' : ""}>Reports</a>`;
    document.body.prepend(bar);

    const S = window.SOCIAL || {};
    const dock = document.createElement("aside");
    dock.className = "dock";
    dock.setAttribute("aria-label", "Follow and subscribe");
    dock.innerHTML = `<form class="dock-form" novalidate>
        <label class="sr" for="dock-email">Email for new reports</label>
        <input id="dock-email" type="email" autocomplete="email" placeholder="Email for new reports" required>
        <button type="submit" aria-label="Subscribe">&rarr;</button>
        <span class="dock-msg" role="status"></span>
      </form>
      <span class="dock-links">${Object.keys(NAMES).filter((k) => S[k]).map((k) =>
        `<a href="${esc(S[k])}" target="_blank" rel="noopener" aria-label="${NAMES[k]}" title="${NAMES[k]}">${ICON[k]}</a>`).join("")}</span>`;
    document.body.append(dock);
    bindSignup(dock.querySelector("form"), current);
  }

  function bindSignup(form, page) {
    const input = form.querySelector("input"), btn = form.querySelector("button"), msg = form.querySelector(".dock-msg");
    const say = (t, cls) => { msg.textContent = t; msg.className = "dock-msg " + (cls || ""); };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = input.value.trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { say("Enter a full email.", "err"); input.focus(); return; }
      btn.disabled = true; say("Saving...");
      try {
        const r = await fetch(window.SIGNUP.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: window.SIGNUP.key, Prefer: "return=minimal" },
          body: JSON.stringify({ email, source: "report:" + page })
        });
        if (r.status === 201 || r.status === 409) { say(r.status === 409 ? "Already on the list." : "Done. New reports by email.", "ok"); form.reset(); }
        else throw new Error("status " + r.status);
      } catch (err) { say("Could not save. Try again.", "err"); }
      finally { btn.disabled = false; }
    });
  }

  // Map layers: each report registers one; pages load the scripts they need.
  const layerDefs = {};
  function registerLayer(def) { layerDefs[def.id] = def; }
  function loadScript(s) { return new Promise((ok, ko) => { const el = document.createElement("script"); el.src = s; el.onload = ok; el.onerror = () => ko(new Error(s)); document.head.append(el); }); }
  async function layers(ids) {
    const reps = REPORTS.filter((r) => r.layer && ids.includes(r.id));
    await Promise.all(reps.map((r) => layerDefs[r.id] ? null : loadScript(r.layer)));
    return Promise.all(reps.map(async (r) => Object.assign({ id: r.id, name: r.title, color: r.color, href: r.href }, await layerDefs[r.id].load())));
  }
  async function json(path) { const r = await fetch(path); if (!r.ok) throw new Error(path + " " + r.status); return r.json(); }

  window.SC = { esc, host, src, pct, month, longDate, REPORTS, chrome, registerLayer, layers, json };
})();
