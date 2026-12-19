// Pick a date in the list, on the graph, or with the buttons. All three always show the same reading.
globalThis.explorer = (el, s, level = "h2") => {
  const { $, $$ } = UI, of = k => k === "bp" ? s.bp : s.sugar.filter(r => r.food === k), title = { bp: "BP", before: "Sugar before food", after: "Sugar after food" };
  const kinds = Object.keys(title).filter(k => of(k).length); let kind = kinds[0], i = of(kind).length - 1, api;
  el.className = "xp"; el.innerHTML = `<div class="bar"><div class="tabs" role="group" aria-label="Choose a kind of reading">${kinds.map(k => `<button type="button" data-k="${k}">${title[k]}</button>`).join("")}</div><span class="soft">Mom. Sample data</span></div><div class="panes"><div class="days"></div><div class="plotpane"><p class="glabel"></p><div class="plot"></div></div><div class="detail" aria-live="polite"></div></div>`;
  const gap = (a, b) => a === b ? "same" : `${Math.abs(a - b)} ${a > b ? "higher" : "lower"}`;
  function detail() {
    const rows = of(kind), r = rows[i], p = rows[i - 1];
    $(".detail", el).innerHTML = `<div class="in"><div class="pulse"><${level}>${UI.date(r.date)}, ${UI.weekday(r.date)}</${level}><p class="num">${UI.value(r)} <small>${UI.unit(r)}</small></p></div><div><dl><dt>Taken</dt><dd>${r.time}${s.stale ? `, ${UI.ago(r.date).toLowerCase()}` : ""}</dd>${r.food ? `<dt>When</dt><dd>${UI.foodText[r.food]}</dd>` : ""}<dt>Change</dt><dd>${p ? (r.type === "bp" ? `Top ${gap(r.top, p.top)}, bottom ${gap(r.bottom, p.bottom)}` : gap(r.value, p.value)[0].toUpperCase() + gap(r.value, p.value).slice(1)) + `, since ${UI.date(p.date)}` : "First one in this view"}</dd><dt>Source</dt><dd>${r.how}</dd></dl><div class="move"><button type="button" data-go="-1" aria-disabled="${!p}">${UI.icon("left")}Earlier</button><button type="button" data-go="1" aria-disabled="${i === rows.length - 1}">Later${UI.icon("right")}</button></div></div></div>`;
    $$(".days button", el).forEach(b => b.setAttribute("aria-pressed", +b.dataset.i === i));
  }
  function show(k) {
    kind = k; const rows = of(k); i = rows.length - 1; $$(".tabs button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k));
    $(".days", el).innerHTML = `<${level}>Pick a date</${level}>` + rows.map((r, j) => `<button type="button" data-i="${j}"><span>${UI.date(r.date)}</span><b>${UI.value(r)}</b></button>`).reverse().join("");
    $(".glabel", el).innerHTML = `<span>${k === "bp" ? "mmHg. Top and bottom number" : "mg/dL"}</span><span class="tkey">Guideline target: ${UI.F.targets[k].text}</span>`;
    api = UI.chart($(".plot", el), { rows, kind: k, look: "grid", start: s.stale ? UI.F.shift(UI.F.today, -70) : undefined, height: innerWidth < 700 ? 260 : 350, onPick: j => { i = j; detail(); } }); detail();
  }
  el.onclick = e => {
    const t = e.target.closest(".tabs button"), d = e.target.closest(".days button"), m = e.target.closest(".move button");
    if (t) show(t.dataset.k); if (d) api.choose(+d.dataset.i);
    if (m && m.getAttribute("aria-disabled") !== "true") { const go = m.dataset.go; api.choose(i + +go); $(`[data-go="${go}"]`, el).focus(); }
  };
  show(kind);
};
