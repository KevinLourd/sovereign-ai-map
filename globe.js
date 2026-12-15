/* World globe shared by the landing and every report.
   Drag to spin it all the way round, pinch (touch, trackpad) or ctrl+wheel to zoom.
   A plain wheel and a vertical swipe scroll the page, so the globe never traps the scroll.
   Layers: {id, name, color, fill(iso2) -> css color | null, bubbles: [{iso2, r, color, label, href}],
            arcs: [{from: iso2, to: iso2, color, w, label}], tip(iso2) -> html | null}
   Canvas drawing (fast on phones), d3 for projection and paths. */
(function () {
  "use strict";
  const NUM_TO_ISO2 = {
    "840": "US", "156": "CN", "826": "GB", "250": "FR", "276": "DE", "124": "CA", "376": "IL", "784": "AE", "682": "SA", "634": "QA",
    "356": "IN", "392": "JP", "410": "KR", "702": "SG", "158": "TW", "528": "NL", "756": "CH", "752": "SE", "246": "FI", "578": "NO",
    "380": "IT", "724": "ES", "616": "PL", "643": "RU", "792": "TR", "076": "BR", "036": "AU", "360": "ID", "458": "MY", "704": "VN",
    "484": "MX", "032": "AR", "710": "ZA", "398": "KZ", "818": "EG", "040": "AT", "056": "BE", "208": "DK", "372": "IE", "620": "PT",
    "203": "CZ", "554": "NZ", "764": "TH", "608": "PH", "566": "NG", "404": "KE", "152": "CL", "170": "CO", "586": "PK", "364": "IR",
    "804": "UA", "300": "GR", "348": "HU", "642": "RO", "408": "KP", "112": "BY", "344": "HK"
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let worldP = null;
  function world() {
    if (!worldP) worldP = fetch("vendor/countries-50m.json").then((r) => r.json()).then((topo) => {
      const fc = topojson.feature(topo, topo.objects.countries);
      fc.features.forEach((f) => {
        f.iso2 = NUM_TO_ISO2[String(f.id).padStart(3, "0")] || null;
        // label point: centroid of the biggest polygon (France without its overseas parts)
        let best = null, bestA = -1;
        const polys = f.geometry ? (f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates]) : [];
        polys.forEach((p) => { const g = { type: "Polygon", coordinates: p }; const a = d3.geoArea(g); if (a > bestA) { bestA = a; best = g; } });
        f.center = best ? d3.geoCentroid(best) : [0, 0];
      });
      const byIso = {};
      fc.features.forEach((f) => { if (f.iso2) byIso[f.iso2] = f; });
      return { fc, byIso, borders: topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b) };
    });
    return worldP;
  }

  function create(host, opts) {
    opts = opts || {};
    host.classList.add("globe");
    host.innerHTML = `<canvas aria-hidden="true"></canvas>
      <div class="g-ctl"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Reset view">&#8634;</button></div>
      <div class="g-tip" hidden></div><p class="g-hint">${matchMedia("(pointer: coarse)").matches ? "Swipe sideways to spin. Pinch to zoom." : "Drag to spin. Pinch or ctrl + scroll to zoom."}</p>`;
    host.setAttribute("role", "img");
    host.setAttribute("aria-label", opts.label || "World map");
    const canvas = host.querySelector("canvas"), ctx = canvas.getContext("2d"), tip = host.querySelector(".g-tip");
    const start = opts.rotate || [-20, -25];
    const st = { rot: [start[0], start[1]], k: 1, w: 0, h: 0, dpr: 1, layers: [], active: new Set(), W: null, spin: !reduce && opts.spin !== false, vel: 0, hover: null };
    const proj = d3.geoOrthographic().clipAngle(90).precision(0.6);
    const path = d3.geoPath(proj, ctx);
    const grat = d3.geoGraticule10();

    function size() {
      const r = host.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(st.w * st.dpr); canvas.height = Math.round(st.h * st.dpr);
      canvas.style.width = st.w + "px"; canvas.style.height = st.h + "px";
      draw();
    }
    function base() { return Math.min(st.w, st.h) / 2 - 8; }
    function draw() {
      if (!st.W || !st.w) return;
      proj.translate([st.w / 2, st.h / 2]).scale(base() * st.k).rotate([st.rot[0], st.rot[1], 0]);
      const c = ctx, css = getComputedStyle(host);
      c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      c.clearRect(0, 0, st.w, st.h);
      c.beginPath(); path({ type: "Sphere" }); c.fillStyle = css.getPropertyValue("--g-sea") || "#0a1a26"; c.fill();
      c.beginPath(); path(grat); c.strokeStyle = "rgba(159,178,193,0.10)"; c.lineWidth = 0.5; c.stroke();
      c.beginPath(); path(st.W.fc); c.fillStyle = css.getPropertyValue("--g-land") || "#2c3e4d"; c.fill();
      const on = st.layers.filter((l) => st.active.has(l.id));
      const fills = on.filter((l) => l.fill);
      fills.forEach((l, i) => {
        c.globalAlpha = fills.length > 1 ? 0.62 : 1;
        st.W.fc.features.forEach((f) => {
          const col = f.iso2 && l.fill(f.iso2);
          if (!col) return;
          c.beginPath(); path(f); c.fillStyle = col; c.fill();
        });
      });
      c.globalAlpha = 1;
      c.beginPath(); path(st.W.borders); c.strokeStyle = "rgba(10,26,38,0.85)"; c.lineWidth = 0.6; c.stroke();
      if (st.hover) { c.beginPath(); path(st.hover); c.strokeStyle = "#e9eef2"; c.lineWidth = 1.4; c.stroke(); }
      on.forEach((l) => (l.arcs || []).forEach((a) => {
        const A = st.W.byIso[a.from], B = st.W.byIso[a.to];
        if (!A || !B) return;
        c.beginPath(); path({ type: "LineString", coordinates: [A.center, B.center] });
        c.strokeStyle = a.color || l.color; c.globalAlpha = 0.75; c.lineWidth = a.w || 1.5; c.stroke(); c.globalAlpha = 1;
      }));
      st.hits = [];
      const center = proj.invert([st.w / 2, st.h / 2]);
      on.forEach((l) => (l.bubbles || []).forEach((b) => {
        const f = st.W.byIso[b.iso2];
        if (!f || d3.geoDistance(f.center, center) > Math.PI / 2 - 0.05) return; // back side of the globe
        const [x, y] = proj(f.center), r = b.r * Math.sqrt(st.k);
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
        c.fillStyle = b.color || l.color; c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1;
        c.lineWidth = 1.5; c.strokeStyle = "#0a1a26"; c.stroke();
        if (b.text && r > 9) { c.fillStyle = "#0a1a26"; c.font = `700 ${Math.min(15, r)}px "IBM Plex Sans Condensed", sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.text, x, y + 0.5); }
        st.hits.push({ x, y, r, b, l });
      }));
    }

    // ---- motion: idle spin, drag with momentum, pinch zoom
    let last = 0;
    function tick(t) {
      const dt = last ? Math.min(50, t - last) : 16; last = t;
      let moved = false;
      if (st.spin && !drag) { st.rot[0] += dt * 0.006; moved = true; }
      if (!drag && Math.abs(st.vel) > 0.002) { st.rot[0] += st.vel * dt; st.vel *= Math.pow(0.94, dt / 16); moved = true; }
      if (moved) draw();
      requestAnimationFrame(tick);
    }
    const sens = () => 0.25 / st.k;
    const clampK = (k) => Math.max(1, Math.min(8, k));
    let drag = null;
    const pts = new Map();
    canvas.style.touchAction = "pan-y"; // vertical swipes stay page scroll
    canvas.addEventListener("pointerdown", (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      st.spin = false; st.vel = 0;
      canvas.setPointerCapture(e.pointerId);
      if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), k: st.k }; }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) { hoverAt(e); return; }
      const p = pts.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
      if (!drag) return;
      if (drag.pinch) {
        const [a, b] = [...pts.values()];
        st.k = clampK(drag.k * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch); draw(); return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
      drag.moved += Math.abs(dx) + Math.abs(dy);
      st.rot[0] += dx * sens();
      if (e.pointerType !== "touch") st.rot[1] = Math.max(-80, Math.min(80, st.rot[1] - dy * sens()));
      st.vel = (dx * sens()) / Math.max(8, now - drag.t);
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
      tip.hidden = true;
      draw();
    });
    const up = (e) => {
      const wasTap = drag && !drag.pinch && drag.moved < 6;
      pts.delete(e.pointerId);
      if (pts.size === 1 && drag && drag.pinch) { const [p] = [...pts.values()]; drag = { x: p.x, y: p.y, t: performance.now(), moved: 99 }; return; }
      if (pts.size === 0) { if (wasTap) tapAt(e); drag = null; if (reduce) st.vel = 0; }
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", (e) => { pts.delete(e.pointerId); drag = null; st.vel = 0; });
    canvas.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return; // plain wheel scrolls the page
      e.preventDefault(); st.spin = false;
      st.k = clampK(st.k * Math.exp(-e.deltaY * 0.01)); draw();
    }, { passive: false });
    let g0 = 1; // Safari trackpad pinch
    host.addEventListener("gesturestart", (e) => { e.preventDefault(); g0 = st.k; st.spin = false; });
    host.addEventListener("gesturechange", (e) => { e.preventDefault(); st.k = clampK(g0 * e.scale); draw(); });
    host.querySelector(".g-ctl").addEventListener("click", (e) => {
      const z = e.target.closest("button"); if (!z) return;
      st.spin = false;
      const to = z.dataset.z === "0" ? { k: 1, rot: [start[0], start[1]] } : { k: clampK(st.k * (z.dataset.z === "1" ? 1.6 : 1 / 1.6)), rot: st.rot.slice() };
      ease(to);
    });
    function ease(to) {
      const k0 = st.k, r0 = st.rot.slice(), t0 = performance.now(), dur = reduce ? 1 : 420;
      const dl = ((to.rot[0] - r0[0] + 540) % 360) - 180;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        st.k = k0 + (to.k - k0) * e; st.rot = [r0[0] + dl * e, r0[1] + (to.rot[1] - r0[1]) * e]; draw();
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    function featureAt(e) {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = (st.hits || []).find((h) => Math.hypot(h.x - x, h.y - y) <= h.r + 3);
      if (hit) return { hit, x, y };
      const ll = proj.invert([x, y]);
      if (!ll || d3.geoDistance(ll, proj.invert([st.w / 2, st.h / 2])) > Math.PI / 2) return { x, y };
      const f = st.W.fc.features.find((f) => d3.geoContains(f, ll));
      return { f, x, y };
    }
    function tipHtml(at) {
      if (at.hit) return at.hit.b.label;
      if (!at.f || !at.f.iso2) return null;
      const parts = st.layers.filter((l) => st.active.has(l.id) && l.tip).map((l) => l.tip(at.f.iso2)).filter(Boolean);
      return parts.length ? parts.join("") : null;
    }
    let hoverRaf = 0;
    function hoverAt(e) {
      if (e.pointerType === "touch" || hoverRaf) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0;
        const at = featureAt(e), html = tipHtml(at);
        const f = at.f && html ? at.f : null;
        if (f !== st.hover) { st.hover = f; draw(); }
        canvas.style.cursor = at.hit ? "pointer" : "grab";
        showTip(html, at);
      });
    }
    function showTip(html, at) {
      if (!html) { tip.hidden = true; return; }
      tip.innerHTML = html; tip.hidden = false;
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.transform = `translate(${Math.max(4, Math.min(st.w - tw - 4, at.x + 14))}px, ${Math.max(4, Math.min(st.h - th - 4, at.y + 14))}px)`;
    }
    function tapAt(e) {
      const at = featureAt(e);
      if (at.hit && at.hit.b.href) { if (opts.onPick) opts.onPick(at.hit.b, at.hit.l); else location.href = at.hit.b.href; return; }
      const html = tipHtml(at);
      st.hover = html ? at.f : null; draw(); showTip(html, at);
      if (at.f && opts.onCountry) opts.onCountry(at.f.iso2);
    }
    canvas.addEventListener("pointerleave", () => { if (!pts.size) { tip.hidden = true; if (st.hover) { st.hover = null; draw(); } } });

    new ResizeObserver(size).observe(host);
    world().then((W) => { st.W = W; size(); requestAnimationFrame(tick); if (opts.onReady) opts.onReady(); });

    return {
      setLayers(layers, active) { st.layers = layers; st.active = new Set(active || layers.map((l) => l.id)); draw(); },
      toggle(id, on) { if (on) st.active.add(id); else st.active.delete(id); draw(); },
      focus(iso2, k) { world().then((W) => { const f = W.byIso[iso2]; if (!f) return; st.spin = false; ease({ k: k || 2.2, rot: [-f.center[0], -f.center[1]] }); }); },
      redraw: draw,
    };
  }
  window.Globe = { create, world, NUM_TO_ISO2 };
})();
