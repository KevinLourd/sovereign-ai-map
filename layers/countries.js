/* Map layer of the Country grades report: each graded country filled by its grade
   (the rank of its best home lab). Data: data/country-grades.json. */
SC.registerLayer({
  id: "countries",
  async load() {
    const d = await SC.json("data/country-grades.json");
    const css = getComputedStyle(document.documentElement);
    const COL = { A: css.getPropertyValue("--A").trim(), B: css.getPropertyValue("--B").trim(), C: css.getPropertyValue("--C").trim(), D: css.getPropertyValue("--D").trim(), unranked: "#56707f", none: "#3b4f5e" };
    const NAME = { A: "Grade A", B: "Grade B", C: "Grade C", D: "Grade D", unranked: "Home lab, no score", none: "No home lab" };
    const by = Object.fromEntries(d.countries.map((c) => [c.iso2, c]));
    const seen = [...new Set(d.countries.map((c) => c.grade))];
    return {
      colors: COL, names: NAME,
      legend: ["A", "B", "C", "D", "unranked", "none"].filter((g) => seen.includes(g)).map((g) => ({ color: COL[g], text: NAME[g] })),
      fill: (iso2) => by[iso2] ? COL[by[iso2].grade] : null,
      tip: (iso2) => {
        const c = by[iso2]; if (!c) return null;
        return `<b>${SC.esc(c.name)}</b><br>${NAME[c.grade]}${c.best ? `<br>Best lab: ${SC.esc(c.best.lab)} (${c.best.score})` : ""}`;
      },
    };
  },
});
