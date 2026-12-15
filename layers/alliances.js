/* Map layer of the Labs and industry report: an arc from the lab's country to the company's country,
   a bubble on each company country (size = number of deals, colour = deepest deal). Data: data/alliances.json. */
SC.registerLayer({
  id: "alliances",
  async load() {
    const d = await SC.json("data/alliances.json");
    const DEPTH = { 1: "#3f6f6a", 2: "#5fa39a", 3: "#7fd1c7", 4: "#d4fff7", unknown: "#4a5f70" };
    const lvl = (v) => (typeof v === "number" ? v : 0);
    const by = {};
    d.alliances.forEach((a) => { (by[a.companyCountry] = by[a.companyCountry] || []).push(a); });
    const deepest = (as) => as.reduce((m, a) => Math.max(m, lvl(a.depth)), 0) || "unknown";
    return {
      depthColor: DEPTH,
      legend: [1, 2, 3, 4].map((k) => ({ color: DEPTH[k], text: d.scale[k].name })),
      arcs: d.alliances.filter((a) => a.labCountry !== a.companyCountry).map((a) => ({ from: a.labCountry, to: a.companyCountry, color: DEPTH[a.depth] || DEPTH.unknown, w: 1 + lvl(a.depth) * 0.6 })),
      bubbles: Object.entries(by).map(([iso2, as]) => ({
        iso2, r: 5 + Math.sqrt(as.length) * 4, color: DEPTH[deepest(as)], text: String(as.length), href: "alliances-report.html#deals",
        label: `<b>${SC.esc(d.countries[iso2])}</b><br>${as.map((a) => SC.esc(a.company.split(" / ")[0]) + " + " + SC.esc(a.lab)).slice(0, 6).join("<br>")}${as.length > 6 ? "<br>..." : ""}`,
      })),
      tip: (iso2) => by[iso2] ? `<b>${SC.esc(d.countries[iso2])}</b><br>${by[iso2].length} lab ${by[iso2].length === 1 ? "deal" : "deals"}` : null,
    };
  },
});
