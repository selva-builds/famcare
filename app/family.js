// The child's private page. Where readings come from: data-source on <body>. A private link carries its key after "#",
// which browsers never send to a web server. The key is kept for this tab only and removed from the address bar.
document.addEventListener("DOMContentLoaded", () => {
  // Two parents added together share one link: the page shows a Mom / Dad switch above whichever parent is chosen.
  const outer = UI.$("#family"); let root = outer, pick = 0, refocus = false;
  const source = document.body.dataset.source, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const key = location.hash.slice(1) || sessionStorage.getItem("famcare-key") || "";
  if (location.hash) { sessionStorage.setItem("famcare-key", key); history.replaceState(null, "", location.pathname); }
  const LEVEL = { now: "Act now", today: "Today", week: "This week", info: "Update" };
  const foot = `<footer class="pagefoot"><p class="limits"><b>FamCare is not an emergency service.</b> In an emergency, call 108. No doctor checks these readings inside FamCare.</p></footer>`;
  const gate = (icon, head, text, act = "") => { root.innerHTML = `<section class="gate">${UI.icon(icon)}<h1>${head}</h1><p>${text}</p><div class="acts">${act}</div></section>${foot}`; };
  const when = r => `${UI.date(r.date)}${r.time ? `, ${r.time}` : ""}`;
  const notes = v => !v.notes.length ? "" : `<section class="notes" aria-label="What to do">${v.notes.slice(0, 3).map(note).join("")}${v.notes.length > 3 ? `<details class="numbers"><summary>Show ${v.notes.length - 3} earlier updates</summary>${v.notes.slice(3).map(note).join("")}</details>` : ""}</section>`;
  const note = n => `<div class="note-row ${n.level}"><p class="lvl">${n.level === "info" ? "" : UI.icon(n.level === "now" ? "attention" : "calendar")}${LEVEL[n.level]}</p><p class="msg">${esc(n.text)}</p><p class="soft">${esc(n.when)}${n.confirmed || n.level === "info" ? "" : ". They had not confirmed the number yet"}</p></div>`;
  const latest = (title, r) => r ? `<div class="latest"><p class="what">${title}</p><p class="num">${esc(r.shown.split(/[ ,]/)[0])} <small>${r.type === "bp" ? "mmHg" : / mmol/.test(r.shown) ? "mmol/L" : "mg/dL"}</small></p>${r.type === "bp" && r.top ? `<p class="sysdia">Top number (SYS) ${r.top}, bottom number (DIA) ${r.bottom}</p>` : ""}<p class="when">${when(r)} <span>(${UI.ago(r.date).toLowerCase()})</span></p>${r.result ? `<p class="tgt">${esc(r.result)}</p>` : ""}</div>` : "";

  const PERIODS = [[28, "4 weeks"], [91, "3 months"], [365, "1 year"]];
  let period = 28;
  // One plain line per kind of reading: how many were within the guideline target. Counts only, never a judgement.
  function summary(list, p) {
    const kinds = [["BP", x => x.type === "bp"], ["Sugar before food", x => x.food === "before"], ["Sugar after food", x => x.food === "after"]];
    const parts = kinds.map(([name, is]) => {
      const rows = list.filter(x => is(x) && x.result), within = rows.filter(x => x.result.startsWith("Within")).length;
      return rows.length ? `${name}: within target in ${within} of ${rows.length} ${rows.length === 1 ? "reading" : "readings"}.` : "";
    }).filter(Boolean);
    const n = list.length;
    return n ? `${p} sent ${n} ${n === 1 ? "reading" : "readings"} in this period. ${parts.join(" ")}` : `${p} sent no readings in this period.`;
  }
  // Blood test reports: the latest one, with values outside the lab's own printed range marked in words, not just colour.
  function tests(v, p) {
    const r = v.reports?.[0]; if (!r) return "";
    return `<div class="tests"><p class="what">Latest blood test</p><p class="when">${UI.date(r.date)} <span>(${UI.ago(r.date).toLowerCase()})</span></p><ul>${r.tests.map(t => `<li class="${t.outside ? "out" : ""}"><b>${esc(t.name)}</b> ${esc(t.shown)}<br><span class="soft">${t.outside ? `${UI.icon("attention")}Outside the lab’s range${t.range ? ` (${esc(t.range)})` : ""}` : t.range ? `Lab’s range: ${esc(t.range)}` : "No range printed"}</span></li>`).join("")}</ul><p class="soft">${p} sent a photo of the report and checked the numbers. Ask their doctor what these results mean.</p></div>`;
  }
  function page(v) {
    Object.assign(UI.F, { today: v.today, targets: v.targets });
    const p = esc(v.parent), all = [...v.readings].reverse(), r = all[0], find = k => all.find(x => (k === "bp" ? x.type === "bp" : x.food === k));
    const rows = all.map(x => `<li><b>${UI.date(x.date)}</b><span>${x.type === "bp" ? "BP" : "Sugar"} <b>${esc(x.shown)}</b>${x.result ? `<br>${esc(x.result)}` : ""}<br><span class="soft">${[x.time, /^Typed/.test(x.how) ? "" : x.how].filter(Boolean).join(". ")}</span></span></li>`);
    const day = UI.ago(r.date), since = day === "Today" ? "today" : day === "Yesterday" ? "yesterday" : `on ${UI.date(r.date)}`;
    const missing = !v.targets.bp && !v.targets.before ? `<p class="soft">No target is shown, because ${p} hasn’t answered all the health questions, or was not sure.</p>` : "";
    const data = { bp: v.readings.filter(x => x.type === "bp"), sugar: v.readings.filter(x => x.type === "sugar" && x.value !== undefined), stale: v.stale };
    root.innerHTML = `${notes(v)}<p class="day">${UI.weekday(v.today)}, ${UI.date(v.today)}</p><h1>${v.stale ? `No reading from ${p} since ${UI.date(r.date)}.` : `${p}’s last ${r.type === "bp" ? "BP" : "sugar"} was ${esc(r.shown.split(/[ ,]/)[0])}, ${since}.`}</h1>
    <div class="nums">${latest("Blood pressure", find("bp"))}${latest("Sugar before food", find("before"))}${latest("Sugar after food", find("after"))}${latest("Sugar, food time not known", find("unknown"))}</div>${missing}
    <div class="cols"><div><h2>How the readings have gone</h2><div class="tabs range" role="group" aria-label="Choose a period">${PERIODS.map(([d, t]) => `<button type="button" data-days="${d}" aria-pressed="${d === period}">${t}</button>`).join("")}</div><p class="sumline" aria-live="polite"></p><div id="trend"></div><section class="diary"><h2>What ${p} sent</h2><ol>${rows.slice(0, 5).join("")}</ol>${rows.length > 5 ? `<details class="numbers"><summary>Show ${rows.length - 5} earlier readings</summary><ol>${rows.slice(5).join("")}</ol></details>` : ""}</section></div>
    <aside aria-label="Next visit"><div class="first"><p class="what">Next doctor visit</p>${v.visit ? `<p class="num">${UI.date(v.visit.date)}</p><p class="when">${UI.weekday(v.visit.date)} <span>(${v.visit.days === 0 ? "today" : v.visit.days === 1 ? "tomorrow" : `in ${v.visit.days} days`})</span></p>` : `<p class="when">No date shared yet. ${p} can type VISIT in their FamCare chat.</p>`}</div>${tests(v, p)}<div><p class="what">Talk to ${p}</p><p>A call can tell you what numbers can’t. You could ask how they felt when they checked.</p>${v.phone ? `<p><a class="btn" href="tel:${esc(v.phone)}">${UI.icon("phone")}Call ${p}</a></p>` : ""}</div></aside></div>${foot}`;
    const draw = () => {
      // Stale pages look further back, so the last readings still show.
      const span = v.stale && period === 28 ? 70 : period, from = UI.F.shift(v.today, -span), near = list => list.filter(x => x.date >= from);
      UI.trend(UI.$("#trend"), { data: { ...data, bp: near(data.bp), sugar: near(data.sugar) }, look: "thread", start: from });
      UI.$(".sumline").textContent = summary(v.readings.filter(x => x.date >= from), p);
      UI.$$(".range button").forEach(b => b.setAttribute("aria-pressed", +b.dataset.days === period));
    };
    UI.$(".range").onclick = e => { const b = e.target.closest("button"); if (b) { period = +b.dataset.days; draw(); } };
    draw();
  }
  let last = "";
  async function load() {
    // The online page always needs a key. Without one, the link was cut short. (The local demo answers without a key.)
    if (!key && /^https?:/.test(source)) return gate("stop", "This link doesn’t work", "It may be incomplete. Please open the full link you were given.", `<a class="btn" href="signup.html" data-keep>Sign up</a> <a class="btn line" href="add.html">Add your parent</a>`);
    try {
      const res = await fetch(source, { method: key ? "POST" : "GET", headers: key ? { Authorization: `Bearer ${key}` } : {}, cache: "no-store", signal: AbortSignal.timeout(15000) });
      if (res.status === 401) {
        last = "";
        // A link this phone saved for a family that no longer exists: forget it, so the site stops offering it.
        try { if ((localStorage.getItem("famcare-page") || "").endsWith("#" + key)) { localStorage.removeItem("famcare-page"); localStorage.removeItem("famcare-signed-up"); } } catch { /* nothing saved */ }
        return gate("stop", "This link doesn’t work", "It may be incomplete. Please open the full link you were given.", `<a class="btn" href="signup.html" data-keep>Sign up</a> <a class="btn line" href="add.html">Add your parent</a>`);
      }
      if (!res.ok) throw 0;
      const text = await res.text(); if (text === last) return; last = text;
      const all = JSON.parse(text);
      root = outer;
      let v = all;
      if (all.many) {
        pick = Math.min(pick, all.many.length - 1); v = all.many[pick];
        outer.innerHTML = `<div class="tabs who" role="group" aria-label="Whose readings">${all.many.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === pick}">${esc(x.parent)}</button>`).join("")}</div><div id="one"></div>`;
        UI.$(".who", outer).onclick = e => { const b = e.target.closest("button"); if (b && +b.dataset.i !== pick) { pick = +b.dataset.i; last = ""; refocus = true; load(); } };
        root = UI.$("#one", outer);
      }
      const p = esc(v.parent);
      if (v.view === "consent") gate("clock", `Waiting for ${p} to agree`, `${p} needs to agree to two things in their FamCare chat: saving their readings, and sharing them with you. Until then, there is nothing to show here.`);
      else if (v.view === "stopped") gate("stop", `${p} is not sharing readings`, `FamCare is not saving or sharing anything new, and no readings are shown here. This is their choice. They can start again by typing START in their FamCare chat.`);
      else if (v.view === "first") { const sent = v.notes.some(n => !n.confirmed && n.level !== "info"); gate("clock", sent ? `No confirmed reading from ${p} yet` : `Waiting for ${p}’s first reading`, `${sent ? "" : `${p} has agreed. `}The first reading will appear here after they send it and confirm the number. An empty page does not tell you how they are, so call them if you’re wondering.`); root.insertAdjacentHTML("afterbegin", draft + notes(v)); }
      else page(v);
      // After choosing Mom or Dad with the keyboard, stay on that button rather than jumping to the top.
      if (refocus) { refocus = false; UI.$(`.who button[data-i="${pick}"]`, outer)?.focus(); }
    } catch { last = ""; root = outer; gate("offline", "We can’t load the readings", "This is a connection problem. It tells you nothing about your parent’s health. If you’re worried, call them now.", `<button type="button" class="btn" id="again">Try again</button>`); UI.$("#again").onclick = load; }
  }
  globalThis.loadFamily = load; load();
  if (source.startsWith("http")) setInterval(() => { if (!document.hidden) load(); }, 20000);
});
