document.addEventListener("DOMContentLoaded", () => {
  UI.boot.landing();
  const { $, $$, F } = UI, s = F.scenarios.ready, el = $("#demo"), msgs = F.chats.typed.messages;
  const stages = [["Mom sends", 1, "Mom types her reading. It is not on your page yet, because she hasn’t confirmed it."], ["Mom confirms", 3, "FamCare repeats the number and Mom says yes. Until then, nothing is saved."], ["You see it", 4, "Now the reading is on your page, with the date and time it was taken."]];
  el.innerHTML = `<div class="steps" role="group" aria-label="Steps in this sample">${stages.map((x, i) => `<button type="button" data-i="${i}">${x[0]}</button>`).join("")}</div><div class="side"><h2>Mom’s WhatsApp</h2><ol class="chat">${msgs.map(UI.bubble).join("")}</ol><p class="say" role="status"></p></div><article class="hcard" aria-label="Sample health card"></article>`;
  const v = s.sugar[s.sugar.length - 1];
  const card = after => {
    const rows = after ? s.bp : s.bp.slice(0, -1), r = UI.last(rows);
    $(".hcard", el).innerHTML = `<div class="who"><b>Mom</b><span class="soft">Sample data</span></div>${UI.latest(r)}<div class="plot${after ? " fresh" : ""}"></div><div class="mini"><div><p class="what">Sugar, before food</p><p class="num">${v.value} <small>mg/dL</small></p><p class="when">${UI.date(v.date)}</p></div><div><p class="what">HbA1c</p><p class="num">${s.hba1c.value}%</p><p class="when">${UI.date(s.hba1c.date)}</p></div><div><p class="what">Next doctor visit</p><p class="num">${UI.date(s.visit.date)}</p><p class="when">${s.visit.time}</p></div></div>`;
    UI.chart($(".plot", el), { rows, kind: "bp", look: "capsule", height: 230 });
  };
  const go = i => { const [, n, say] = stages[i]; $$(".steps button", el).forEach((b, j) => b.setAttribute("aria-pressed", i === j)); $$(".chat li", el).forEach((li, j) => { li.classList.toggle("off", j >= n); }); $(".say", el).textContent = say; card(i === 2); };
  $(".steps", el).onclick = e => { const b = e.target.closest("button"); if (b) go(+b.dataset.i); };
  go(2);
});
