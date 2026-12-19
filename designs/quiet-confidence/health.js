// One column. The most important thing first; everything else opens when asked.
document.addEventListener("DOMContentLoaded", () => UI.boot.health((root, s, f) => {
  const { $ } = UI, row = (r, id) => r ? `<details class="row" data-row="${id}"><summary><span class="what">${UI.name(r)}</span><span class="num">${UI.value(r)} <small>${UI.unit(r)}</small></span><span class="when">${s.stale ? "Last known, " : ""}${UI.date(r.date)}${UI.targetOf(r) ? ". Guideline target: " + UI.targetOf(r) : ""}</span></summary><div class="open"></div></details>` : "";
  root.innerHTML = `<h1>${s.stale ? "Mom hasn’t shared a reading lately." : s.incomplete ? "Mom has shared a few readings." : "Mom’s latest readings"}</h1><p class="rec">${UI.recency(s)}</p>
  ${s.status ? `<section class="allow">${UI.status(s)}</section>` : ""}
  <article class="hcard" aria-label="Blood pressure"><div class="lead-row">${UI.latest(f.bp, s.stale)}${UI.callButton()}</div><div id="bpt"></div></article>
  ${row(f.before, "before")}${row(f.after, "after")}${row(f.other, "other")}
  ${s.hba1c ? `<div class="flat">${UI.latest(s.hba1c)}</div>` : ""}<div class="flat">${UI.visit(s)}</div>`;
  UI.trend($("#bpt"), { data: s, look: "capsule", kinds: ["bp"] });
  root.querySelectorAll(".row").forEach(d => d.addEventListener("toggle", () => {
    const o = $(".open", d); if (!d.open || o.innerHTML) return;
    if (d.dataset.row === "other") o.innerHTML = `<p>Mom wasn’t sure if this was before or after food, so it isn’t drawn on a graph or compared with a target.</p>`;
    else UI.trend(o, { data: s, look: "capsule", kinds: [d.dataset.row] });
  }));
}));
