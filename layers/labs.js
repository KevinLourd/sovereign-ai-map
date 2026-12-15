/* Map layer of the Frontier AI labs report: one bubble per country, size = number of labs,
   colour = rank of its best lab (same A to D rule as every lab). Data: data/labs.json. */
SC.registerLayer({
  id: "labs",
  async load() {
    const d = await SC.json("data/labs.json");
    const css = getComputedStyle(document.documentElement);
    const col = (g) => css.getPropertyValue("--" + (g || "none")).trim() || "#2c3e4d";
    const by = {};
    d.labs.forEach((l) => { (by[l.country] = by[l.country] || []).push(l); });
    const best = (ls) => ls.map((l) => l.grade).filter(Boolean).sort()[0] || null;
    const names = Object.fromEntries(d.countries.map((c) => [c.iso2, c.name]));
    return {
      legend: ["A", "B", "C", "D"].filter((g) => d.labs.some((l) => l.grade === g)).map((g) => ({ color: col(g), text: "Best lab " + g })).concat([{ color: col("none"), text: "No ranked lab" }]),
      bubbles: Object.entries(by).map(([iso2, ls]) => ({
        iso2, r: 6 + Math.sqrt(ls.length) * 5, color: col(best(ls)), text: String(ls.length), href: "labs.html#c-" + iso2,
        label: `<b>${SC.esc(names[iso2] || iso2)}</b><br>${ls.length} ${ls.length === 1 ? "lab" : "labs"}, best rank ${best(ls) || "none"}`,
      })),
      tip: (iso2) => by[iso2] ? `<b>${SC.esc(names[iso2])}</b><br>${by[iso2].length} frontier ${by[iso2].length === 1 ? "lab" : "labs"}` : null,
    };
  },
});
