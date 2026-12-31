// Reads like a short note about Mom, with the numbers in the margin.
document.addEventListener("DOMContentLoaded", () => UI.boot.health((root, s, f) => {
  const r = f.newest, when = { Today: "today", Yesterday: "yesterday" }[UI.ago(r.date)] ?? `on ${UI.date(r.date)}`, rows = f.all.map(x => `<li><b>${UI.date(x.date)}</b><span>${x.type === "bp" ? "BP" : "Sugar"} <b>${UI.value(x)}</b> ${UI.unit(x)}${x.food ? ", " + UI.foodText[x.food] : ""}<br><span class="soft">${x.time}${/^Typed/.test(x.how) ? "" : ". " + x.how}</span></span></li>`);
  root.innerHTML = `<p class="day">Sample page. ${UI.weekday(UI.F.today)}, ${UI.date(UI.F.today)}</p><h1>${s.stale ? `No reading from Mom since ${UI.date(r.date)}.` : `Mom checked her ${r.type === "bp" ? "BP" : "sugar"} ${when}. It was ${UI.value(r)}.`}</h1><p class="rec">${UI.recency(s)}</p>
  ${s.status ? `<section class="allow">${UI.status(s)}</section>` : ""}
  <div class="nums">${[f.bp, f.before, f.after, f.other].filter(Boolean).map(x => UI.latest(x, s.stale)).join("")}</div>
  <div class="cols"><div><h2>${s.stale ? "What she shared before" : "The last four weeks"}</h2><div id="trend"></div>
  <section class="diary"><h2>What Mom sent</h2><ol>${rows.slice(0, 5).join("")}</ol>${rows.length > 5 ? `<details class="numbers"><summary>Show ${rows.length - 5} earlier readings</summary><ol>${rows.slice(5).join("")}</ol></details>` : ""}</section></div>
  <aside aria-label="Next visit and contact"><div class="first">${UI.visit(s)}</div><div>${s.hba1c ? UI.latest(s.hba1c) : `<p class="what">HbA1c (average sugar)</p><p>No result shared yet.</p>`}</div><div><p class="what">Talk to her</p><p style="margin-bottom:14px">A call can tell you what numbers can’t.</p>${UI.callButton()}</div></aside></div>
  ${UI.LIVE ? `<section class="next"><h2>See your own parent’s readings like this</h2><p>Add Mom, Dad, or both. Each gets their own invitation in Telegram, and decides whether to take part.</p><div class="acts">${UI.nextStep()}</div></section>` : ""}`;
  UI.trend(UI.$("#trend"), { data: s, look: "thread" });
}));
