/* World map shared by the landing and every report: a near-flat Natural Earth map, like v1.
   Drag to move (east-west wraps around the world), pinch (touch, trackpad) or ctrl+wheel to zoom.
   A plain wheel and a vertical swipe scroll the page, so the map never traps the scroll.
   Countries are coloured by the active layers; nothing is drawn over them. Details show on hover / tap.
   Layer: {id, name, color, fill(iso2) -> css color | null, tip(iso2) -> html | null, legend: [{color, text}]} */
(function () {
  "use strict";
  const NUM_TO_ISO2 = {
    "840": "US", "156": "CN", "826": "GB", "250": "FR", "276": "DE", "124": "CA", "376": "IL", "784": "AE", "682": "SA", "634": "QA",
    "356": "IN", "392": "JP", "410": "KR", "702": "SG", "158": "TW", "528": "NL", "756": "CH", "752": "SE", "246": "FI", "578": "NO",
    "380": "IT", "724": "ES", "616": "PL", "643": "RU", "792": "TR", "076": "BR", "036": "AU", "360": "ID", "458": "MY", "704": "VN",
    "484": "MX", "032": "AR", "710": "ZA", "398": "KZ", "818": "EG", "040": "AT", "056": "BE", "208": "DK", "372": "IE", "620": "PT",
    "203": "CZ", "554": "NZ", "764": "TH", "608": "PH", "566": "NG", "404": "KE", "152": "CL", "170": "CO", "586": "PK", "364": "IR",
    "804": "UA", "300": "GR", "348": "HU", "642": "RO", "408": "KP", "112": "BY", "344": "HK", "446": "MO", "862": "VE", "630": "PR"
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let worldP = null;
  function world() {
    if (!worldP) worldP = fetch("vendor/countries-50m.json").then((r) => r.json()).then((topo) => {
      const fc = topojson.feature(topo, topo.objects.countries);
      fc.features = fc.features.filter((f) => f.id !== "010"); // Antarctica: no data, eats space
      fc.features.forEach((f) => { f.num = String(f.id).padStart(3, "0"); f.iso2 = NUM_TO_ISO2[f.num] || null; });
      return { fc, borders: topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b) };
    });
    return worldP;
  }

  function create(host, opts) {
    opts = opts || {};
    host.classList.add("globe", "flatmap");
    host.innerHTML = `<canvas aria-hidden="true"></canvas>
      <div class="g-ctl"><button type="button" data-z="1" aria-label="Zoom in">+</button><button type="button" data-z="-1" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Reset view">&#8634;</button></div>
      <div class="g-tip" hidden></div><p class="g-hint">${matchMedia("(pointer: coarse)").matches ? "Swipe sideways to move. Pinch to zoom." : "Drag to move. Pinch or ctrl + scroll to zoom."}</p>`;
    host.setAttribute("role", "img");
    host.setAttribute("aria-label", opts.label || "World map");
    const canvas = host.querySelector("canvas"), ctx = canvas.getContext("2d"), tip = host.querySelector(".g-tip");
    const lon0 = opts.center != null ? opts.center : 0;
    // view: lon = rotation (wraps), k = zoom, y = vertical offset in px (clamped)
    const st = { lon: lon0, k: 1, y: 0, w: 0, h: 0, dpr: 1, layers: [], active: new Set(), W: null, hover: null };
    const proj = d3.geoNaturalEarth1().precision(0.4);
    const path = d3.geoPath(proj, ctx);
    let base = { s: 1, tx: 0, ty: 0 };

    function size() {
      const r = host.getBoundingClientRect();
      st.w = r.width; st.h = r.height; st.dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(st.w * st.dpr); canvas.height = Math.round(st.h * st.dpr);
      canvas.style.width = st.w + "px"; canvas.style.height = st.h + "px";
      proj.rotate([0, 0]).fitExtent([[6, 6], [st.w - 6, st.h - 6]], { type: "Sphere" });
      base = { s: proj.scale(), tx: proj.translate()[0], ty: proj.translate()[1] };
      draw();
    }
    function clampY() { const lim = (st.k - 1) * st.h / 2; st.y = Math.max(-lim, Math.min(lim, st.y)); }
    function apply() { clampY(); proj.rotate([st.lon, 0]).scale(base.s * st.k).translate([base.tx, base.ty + st.y]); }
    function draw() {
      if (!st.W || !st.w) return;
      apply();
      const c = ctx, css = getComputedStyle(host);
      c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      c.clearRect(0, 0, st.w, st.h);
      c.beginPath(); path({ type: "Sphere" }); c.fillStyle = css.getPropertyValue("--g-sea").trim() || "#0a1a26"; c.fill();
      c.beginPath(); path(d3.geoGraticule10()); c.strokeStyle = "rgba(159,178,193,0.08)"; c.lineWidth = 0.5; c.stroke();
      c.beginPath(); path(st.W.fc); c.fillStyle = css.getPropertyValue("--g-land").trim() || "#2c3e4d"; c.fill();
      const fills = st.layers.filter((l) => st.active.has(l.id) && l.fill);
      fills.forEach((l) => {
        c.globalAlpha = fills.length > 1 ? 0.62 : 1;
        st.W.fc.features.forEach((f) => { const col = l.fill(f.iso2, f); if (!col) return; c.beginPath(); path(f); c.fillStyle = col; c.fill(); });
      });
      c.globalAlpha = 1;
      c.beginPath(); path(st.W.borders); c.strokeStyle = "rgba(10,26,38,0.9)"; c.lineWidth = 0.6; c.stroke();
      if (st.hover) { c.beginPath(); path(st.hover); c.strokeStyle = "#e9eef2"; c.lineWidth = 1.5; c.stroke(); }
    }

    const clampK = (k) => Math.max(1, Math.min(10, k));
    const degPerPx = () => 360 / (2 * Math.PI * base.s * st.k) * 1.06; // natural earth equator is a bit wider than 2*pi*s
    function zoomAt(k, x, y) {
      // keep the point under (x, y) still while zooming
      apply();
      const ll = proj.invert([x, y]), oldK = st.k;
      st.k = clampK(k);
      if (ll && st.k !== oldK) {
        apply();
        const p = proj(ll);
        if (p) { st.lon += (x - p[0]) * degPerPx(); st.y += y - p[1]; }
      }
      draw();
    }

    let drag = null;
    const pts = new Map();
    canvas.style.touchAction = "pan-y"; // vertical swipes stay page scroll
    canvas.addEventListener("pointerdown", (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      canvas.setPointerCapture(e.pointerId);
      if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, moved: 0 };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; drag = { pinch: Math.hypot(a.x - b.x, a.y - b.y), k: st.k, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) { hoverAt(e); return; }
      const p = pts.get(e.pointerId); p.x = e.clientX; p.y = e.clientY;
      if (!drag) return;
      const r = canvas.getBoundingClientRect();
      if (drag.pinch) {
        const [a, b] = [...pts.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        st.lon += (mx - drag.mx) * degPerPx(); st.y += my - drag.my; drag.mx = mx; drag.my = my; // two fingers also move the map
        zoomAt(drag.k * Math.hypot(a.x - b.x, a.y - b.y) / drag.pinch, mx - r.left, my - r.top);
        return;
      }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      st.lon += dx * degPerPx();
      if (e.pointerType !== "touch") st.y += dy;
      drag.x = e.clientX; drag.y = e.clientY;
      tip.hidden = true;
      draw();
    });
    const up = (e) => {
      const wasTap = drag && !drag.pinch && drag.moved < 6;
      pts.delete(e.pointerId);
      if (pts.size === 1 && drag && drag.pinch) { const [p] = [...pts.values()]; drag = { x: p.x, y: p.y, moved: 99 }; return; }
      if (pts.size === 0) { if (wasTap) tapAt(e); drag = null; }
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", (e) => { pts.delete(e.pointerId); drag = null; });
    canvas.addEventListener("wheel", (e) => {
      if (!e.ctrlKey) return; // plain wheel scrolls the page
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoomAt(st.k * Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    let g0 = 1; // Safari trackpad pinch
    host.addEventListener("gesturestart", (e) => { e.preventDefault(); g0 = st.k; });
    host.addEventListener("gesturechange", (e) => { e.preventDefault(); zoomAt(g0 * e.scale, st.w / 2, st.h / 2); });
    host.querySelector(".g-ctl").addEventListener("click", (e) => {
      const z = e.target.closest("button"); if (!z) return;
      if (z.dataset.z === "0") return ease({ k: 1, lon: lon0, y: 0 });
      const k = clampK(st.k * (z.dataset.z === "1" ? 1.6 : 1 / 1.6));
      ease({ k, lon: st.lon, y: st.y * k / st.k });
    });
    function ease(to) {
      const f = { k: st.k, lon: st.lon, y: st.y }, t0 = performance.now(), dur = reduce ? 1 : 380;
      const dl = ((to.lon - f.lon + 540) % 360) - 180;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
        st.k = f.k + (to.k - f.k) * e; st.lon = f.lon + dl * e; st.y = f.y + (to.y - f.y) * e; draw();
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    function featureAt(e) {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      apply();
      const ll = proj.invert([x, y]);
      if (!ll || !isFinite(ll[0])) return { x, y };
      const back = proj(ll);
      if (!back || Math.hypot(back[0] - x, back[1] - y) > 2) return { x, y }; // outside the map outline
      return { f: st.W.fc.features.find((f) => d3.geoContains(f, ll)), x, y };
    }
    function tipHtml(at) {
      if (!at.f || !at.f.iso2) return null;
      const parts = st.layers.filter((l) => st.active.has(l.id) && l.tip).map((l) => l.tip(at.f.iso2, at.f)).filter(Boolean);
      return parts.length ? parts.join('<hr>') : null;
    }
    let hoverRaf = 0;
    function hoverAt(e) {
      if (e.pointerType === "touch" || hoverRaf) return;
      hoverRaf = requestAnimationFrame(() => {
        hoverRaf = 0;
        const at = featureAt(e), html = tipHtml(at), f = html ? at.f : null;
        if (f !== st.hover) { st.hover = f; draw(); }
        canvas.style.cursor = f && opts.onCountry ? "pointer" : "grab";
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
      const at = featureAt(e), html = tipHtml(at);
      st.hover = html ? at.f : null; draw(); showTip(html, at);
      if (html && at.f && opts.onCountry) opts.onCountry(at.f.iso2);
    }
    canvas.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch" && !pts.size) { tip.hidden = true; if (st.hover) { st.hover = null; draw(); } } });

    new ResizeObserver(size).observe(host);
    world().then((W) => { st.W = W; size(); if (opts.onReady) opts.onReady(); });

    return {
      setLayers(layers, active) { st.layers = layers; st.active = new Set(active || layers.map((l) => l.id)); draw(); },
      toggle(id, on) { if (on) st.active.add(id); else st.active.delete(id); draw(); },
      redraw: draw,
    };
  }
  window.Globe = { create, world, NUM_TO_ISO2 };
})();
