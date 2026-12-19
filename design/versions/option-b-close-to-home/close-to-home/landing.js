document.addEventListener("DOMContentLoaded", () => {
  UI.boot.landing(); const s = UI.F.scenarios.ready, m = UI.F.chats.typed.messages;
  UI.$$("[data-say]").forEach(el => { el.innerHTML = el.dataset.say.split(",").map(i => UI.bubble(m[i])).join(""); });
  UI.$("#card").innerHTML = UI.latest(UI.last(s.bp)) + `<p class="soft">Sample data</p>`;
  UI.chart(UI.$("#weeks"), { rows: s.bp, kind: "bp", look: "thread" });
});
