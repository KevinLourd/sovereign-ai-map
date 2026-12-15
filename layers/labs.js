/* Map layer of the Frontier AI labs report: each country filled by the rank of its best lab
   (same A to D rule as every lab). Labs but none ranked: own colour. No lab: neutral. Data: data/labs.json. */
SC.registerLayer({
  id: "labs",
  async load() {
    const d = await SC.json("data/labs.json");
    const css = getComputedStyle(document.documentElement);
    const COL = { A: css.getPropertyValue("--A").trim(), B: css.getPropertyValue("--B").trim(), C: css.getPropertyValue("--C").trim(), D: css.getPropertyValue("--D").trim(), unranked: "#7f97a8" };
    const by = {};
    d.labs.forEach((l) => { (by[l.country] = by[l.country] || []).push(l); });
    const best = (ls) => ls.map((l) => l.grade).filter(Boolean).sort()[0] || "unranked";
    const names = Object.fromEntries(d.countries.map((c) => [c.iso2, c.name]));
    const seen = new Set(Object.values(by).map(best));
    return {
      legend: ["A", "B", "C", "D", "unranked"].filter((g) => seen.has(g)).map((g) => ({ color: COL[g], text: g === "unranked" ? "Labs, none ranked" : "Best lab " + g })),
      fill: (iso2) => by[iso2] ? COL[best(by[iso2])] : null,
      tip: (iso2) => {
        const ls = by[iso2]; if (!ls) return null;
        const top = ls.slice().sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
        return `<b>${SC.esc(names[iso2] || iso2)}</b> · ${ls.length} ${ls.length === 1 ? "lab" : "labs"}<br>` +
          top.slice(0, 5).map((l) => `${SC.esc(l.lab)} <span class="tg">${l.grade || "unranked"}</span>`).join("<br>") + (ls.length > 5 ? `<br>+${ls.length - 5} more` : "");
      },
    };
  },
});
