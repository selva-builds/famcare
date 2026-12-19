// Three plain answers first, then the readings themselves.
document.addEventListener("DOMContentLoaded", () => UI.boot.health((root, s, f) => {
  const n = s.visit ? UI.days(UI.F.today, s.visit.date) : 0;
  root.innerHTML = `<div class="title"><div><h1>Mom’s readings</h1><p class="rec">${s.stale ? "Last reading" : "Latest reading"}: ${UI.ago(f.newest.date).toLowerCase()}, ${UI.date(f.newest.date)} at ${f.newest.time}.</p></div>${UI.callButton()}</div>
  ${s.status ? `<section class="allow">${UI.status(s)}</section>` : ""}
  <section class="answers" aria-label="Summary"><div><h2>What changed?</h2><p>${s.stale ? "Nothing new has come in. These are old readings, so they can’t tell you how Mom is now." : `BP was ${UI.value(f.bp)} on ${UI.date(f.bp.date)}. ${f.change}`}</p></div><div><h2>What matters now?</h2><p>${s.stale ? "Call Mom and ask if she has checked lately." : s.visit ? `Mom sees her doctor in ${n} days, on ${UI.weekday(s.visit.date)}, ${UI.date(s.visit.date)}.` : "There’s no doctor visit date yet. You could ask Mom when she goes next."}</p></div><div><h2>How complete is this?</h2><p>${s.stale ? "Nothing in the last 4 weeks." : `BP was checked on ${f.recent.length} days in the last 4 weeks.`} ${f.missing.length ? `Not shared yet: ${f.missing.join(", ")}.` : "BP, sugar and HbA1c have all been shared."}</p></div></section>
  <section id="xp" aria-label="Readings by date"></section>
  <div class="more">${f.other ? `<div>${UI.latest(f.other)}</div>` : [f.before, f.after].filter(Boolean).map(r => `<div>${UI.latest(r, s.stale)}</div>`).join("")}<div>${s.hba1c ? UI.latest(s.hba1c) : `<p class="what">HbA1c</p><p>No result shared yet.</p>`}</div><div>${UI.visit(s)}</div></div>
  <details class="numbers alltab"><summary>See all readings as a table</summary>${UI.table([...s.bp, ...s.sugar], "All readings")}</details>`;
  explorer(UI.$("#xp"), s);
}));
