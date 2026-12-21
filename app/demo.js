const $ = s => document.querySelector(s);
function draw(s) {
  $("#lines").replaceChildren(...s.lines.map(l => { const li = document.createElement("li"), b = document.createElement("div"), who = document.createElement("span"); li.className = l.from; who.className = "vh"; who.textContent = l.from === "parent" ? "Mom: " : "FamCare: "; b.className = "bubble"; b.textContent = l.text; li.append(who, b); return li; }));
  $("#taps").replaceChildren(...s.buttons.map(t => { const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.onclick = () => send("say", { text: t }); return b; }));
  $("#clock").textContent = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(s.now));
  const box = $(".scroll"); box.scrollTop = box.scrollHeight; $("iframe").contentWindow.loadFamily?.();
}
async function send(what, body) { draw(await (await fetch(`/api/${what}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json()); }
$("#send").onsubmit = e => { e.preventDefault(); const i = $("#text"), text = i.value.trim(); if (!text) return; i.value = ""; send("say", { text }); };
$("#story").onchange = e => { if (e.target.value) send("story", { name: e.target.value }); e.target.value = ""; };
document.querySelectorAll("[data-wait]").forEach(b => { b.onclick = () => send("wait", { minutes: Number(b.dataset.wait) }); });
fetch("/api/state").then(r => r.json()).then(draw);
$("#report").onclick = () => send("report", {});
