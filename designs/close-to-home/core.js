// Design B’s own copy of the shared behaviour, so its words can change without touching A, C and D.
(() => {
  // Chrome 102 and older (older Android phones) have no AbortSignal.timeout; every form and page needs it.
  if (typeof AbortSignal !== "undefined" && !AbortSignal.timeout) AbortSignal.timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
  const LIVE = document.documentElement.hasAttribute("data-live"); // set only on the public site
  // Remembers on this device that someone signed up, so pages offer "Add your parent" in place of "Sign up". Nothing is sent anywhere.
  const signedUp = () => { try { return localStorage.getItem("famcare-signed-up") === "1"; } catch { return false; } };
  // After a parent is added, this device also keeps the private page link, so coming back opens it instead of the form again.
  const myPage = () => { try { const u = localStorage.getItem("famcare-page") || ""; return /^https?:\/\/[^#]+\/live(\.html)?#[0-9a-f]{64}$/.test(u) ? u : ""; } catch { return ""; } };
  const nextStep = (cls = "btn") => myPage() ? `<a class="${cls}" href="${myPage()}">Open my private page</a>` : `<a class="${cls}" href="signup.html">Sign up</a>`;
  const F = globalThis.FAM, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const D = s => new Date(s + "T00:00:00Z"), days = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  const fmt = (s, o) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", ...o }).format(D(s));
  const date = s => `${D(s).getUTCDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][D(s).getUTCMonth()]}`;
  const weekday = s => fmt(s, { weekday: "long" });
  const ago = s => { const n = days(s, F.today); return n === 0 ? "Today" : n === 1 ? "Yesterday" : `${n} days ago`; };
  const foodText = { before: "before food", after: "after food", unknown: "food time not known" };
  const value = r => r.type === "bp" ? `${r.top}/${r.bottom}` : r.type === "hba1c" ? `${r.value}%` : `${r.value}`;
  const unit = r => r.type === "bp" ? "mmHg" : r.type === "hba1c" ? "" : "mg/dL";
  const name = r => r.type === "bp" ? "Blood pressure" : r.type === "hba1c" ? "HbA1c (average sugar)" : `Blood sugar, ${foodText[r.food]}`;
  const targetOf = r => r.type === "bp" ? F.targets.bp.text : r.type === "hba1c" ? F.targets.hba1c.text : F.targets[r.food]?.text;
  const byNew = (a, b) => b.date.localeCompare(a.date);
  const last = a => a[a.length - 1];

  const ICONS = {
    check: '<path d="M4 12.5l5 5L20 6.5"/>', attention: '<path d="M12 3.5L22 20.5H2z"/><path d="M12 10v4.5M12 17.6v.1"/>', phone: '<path d="M6 3h3.5l1.7 4.6-2.1 1.6a12 12 0 0 0 5.7 5.7l1.6-2.1L21 14.500V18a3 3 0 0 1-3.200 3A16 16 0 0 1 3 6.200 3 3 0 0 1 6 3z"/>',
    calendar: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3v5M15.500 3v5"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.300l3.500 2"/>', stop: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>', offline: '<path d="M3 3l18 18M5 12.500a10 10 0 0 1 4-2.400M15.500 10.400a10 10 0 0 1 3.500 2.100M8.500 16a5 5 0 0 1 7 0M12 19.500v.1"/>',
    left: '<path d="M14.500 5l-7 7 7 7"/>', right: '<path d="M9.500 5l7 7-7 7"/>',
  };
  const icon = n => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

  // ---------- graphs ----------
  // Dates sit at their true distance apart, so a gap in readings looks like a gap.
  // look: "capsule" (A), "thread" (B), "grid" (C)
  function chart(el, o) {
    const { rows, kind, look, onPick } = o, isBp = kind === "bp", t = F.targets[kind];
    const start = o.start ?? F.shift(F.today, -28), end = F.today, span = days(start, end);
    const uid = el.id || (el.id = "g" + Math.random().toString(36).slice(2, 8));
    let pick = o.pick ?? rows.length - 1;
    const tip = r => `${date(r.date)}, ${r.time}: ${value(r)} ${unit(r)}${r.food ? ", " + foodText[r.food] : ""}`;
    function draw() {
      const W = Math.max(260, el.clientWidth), H = o.height ?? (W < 480 ? 250 : 280), L = 38, R = 28, T = 26, B = 34;
      let [lo, hi, step] = isBp ? [60, 160, 20] : kind === "after" ? [60, 220, 40] : [60, 180, 30];
      const all = rows.flatMap(r => isBp ? [r.top, r.bottom] : [r.value]); while (Math.max(...all) > hi) hi += step; while (Math.min(...all) < lo) lo -= step; while ((hi - lo) / step > 7) step *= 2;
      const x = s => L + (W - L - R) * days(start, s) / span, y = v => T + (H - T - B) * (hi - v) / (hi - lo), at = r => x(r.date) + (r.nudge ?? 0);
      let g = "";
      for (let v = lo; v <= hi; v += step) g += `<line class="rule" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
      const every = span > 200 ? 61 : span > 70 ? 28 : span > 35 ? 14 : 7;
      for (let d = span % every; d <= span; d += every) { const s = F.shift(start, d); g += `<text class="tick" x="${x(s)}" y="${H - 8}" text-anchor="middle">${d === span ? "Today" : date(s)}</text>`; }
      const tl = v => `<line class="target" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`;
      if (t) g += isBp ? tl(t.top) + tl(t.bottom) : (t.low ? tl(t.low) : "") + tl(t.high);
      const lines = key => rows.slice(1).map((r, i) => `<line class="join${days(rows[i].date, r.date) > 7 ? " gap" : ""}" x1="${at(rows[i])}" y1="${y(rows[i][key])}" x2="${at(r)}" y2="${y(r[key])}"/>`).join("");
      if (isBp && look !== "capsule") g += lines("top") + lines("bottom"); else if (!isBp) g += lines("value");
      if (isBp && rows.length && look === "grid") g += `<line class="cross" x1="${x(rows[pick].date)}" x2="${x(rows[pick].date)}" y1="${T}" y2="${H - B}"/>`;
      if (!isBp && rows.length && look === "grid") g += `<line class="cross" x1="${x(rows[pick].date)}" x2="${x(rows[pick].date)}" y1="${T}" y2="${H - B}"/>`;
      rows.forEach((r, i) => {
        const X = at(r), prev = i ? at(rows[i - 1]) : -99, next = i < rows.length - 1 ? at(rows[i + 1]) : 1e4;
        const hit = Math.min(44, X - prev, next - X), on = i === pick, shown = look === "capsule" || on;
        let m = `<rect class="hit" x="${X - hit / 2}" y="${T - 8}" width="${hit}" height="${H - T - B + 12}"/>`;
        if (isBp && look === "capsule") m += `<rect class="cap" x="${X - 7}" y="${y(r.top)}" width="14" height="${y(r.bottom) - y(r.top)}" rx="7"/>`;
        else if (isBp) m += `<line class="stem" x1="${X}" x2="${X}" y1="${y(r.top)}" y2="${y(r.bottom)}"/><circle class="dot" cx="${X}" cy="${y(r.top)}" r="5.500"/><circle class="dot low" cx="${X}" cy="${y(r.bottom)}" r="5.500"/>`;
        else m += `<circle class="dot" cx="${X}" cy="${y(r.value)}" r="6"/>`;
        if (shown) m += isBp ? `<text class="val" x="${X}" y="${y(r.top) - 11}" text-anchor="middle">${r.top}</text><text class="val" x="${X}" y="${y(r.bottom) + 21}" text-anchor="middle">${r.bottom}</text>` : `<text class="val" x="${X}" y="${y(r.value) - 13}" text-anchor="middle">${r.value}</text>`;
        g += `<g class="pt${on ? " on" : ""}" data-i="${i}" role="button" tabindex="${on ? 0 : -1}" aria-pressed="${on}" aria-label="${tip(r)}">${m}</g>`;
      });
      const label = `${isBp ? "Blood pressure" : "Blood sugar " + foodText[kind]}, ${rows.length} readings, ${date(start)} to ${date(end)}. Use the arrow keys to move between readings.`;
      el.innerHTML = `<svg class="graph ${look}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="${label}">${g}</svg>`;
    }
    const choose = (i, focus) => { if (i < 0 || i >= rows.length) return; pick = i; draw(); if (focus) $(`[data-i="${i}"]`, el).focus(); onPick?.(i, rows[i]); };
    el.onclick = e => { const p = e.target.closest(".pt"); if (p) choose(+p.dataset.i, true); };
    el.onkeydown = e => { const n = { ArrowLeft: pick - 1, ArrowRight: pick + 1, Home: 0, End: rows.length - 1, Enter: pick, " ": pick }[e.key]; if (n === undefined) return; e.preventDefault(); choose(n, true); };
    draw(); let w = el.clientWidth;
    new ResizeObserver(() => { if (el.isConnected && Math.abs(el.clientWidth - w) > 1) { w = el.clientWidth; draw(); } }).observe(el);
    return { choose, uid };
  }

  const table = (rows, caption) => `<div class="tablewrap" tabindex="0" role="region" aria-label="${esc(caption)}"><table><caption>${esc(caption)}</caption><thead><tr><th scope="col">Taken</th><th scope="col">Reading</th><th scope="col">How it was sent</th></tr></thead><tbody>${[...rows].sort(byNew).map(r => `<tr><td>${date(r.date)}<br><span class="soft">${r.time ?? ""}</span></td><td><b>${value(r)}</b> ${unit(r)}${r.food ? `<br><span class="soft">${foodText[r.food]}</span>` : ""}</td><td>${r.how}</td></tr>`).join("")}</tbody></table></div>`;

  // A graph with its tabs, a line describing the chosen reading, and the same numbers as a table.
  function trend(el, o) {
    const { data, look } = o, kinds = o.kinds ?? ["bp", "before", "after"], rowsOf = k => k === "bp" ? data.bp : data.sugar.filter(r => r.food === k);
    const usable = kinds.filter(k => rowsOf(k).length), title = { bp: "Blood pressure", before: "Sugar before food", after: "Sugar after food" };
    if (!usable.length) { el.innerHTML = `<p class="soft">No readings to show yet.</p>`; return {}; }
    let kind = usable[0], api;
    el.innerHTML = `${usable.length > 1 ? `<div class="tabs" role="group" aria-label="Choose a graph">${usable.map(k => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${title[k]}</button>`).join("")}</div>` : ""}<p class="glabel"></p><div class="plot"></div><p class="picked" aria-live="polite"></p><details class="numbers"><summary>See these readings as a table</summary><div></div></details>`;
    const start = o.start ?? (data.stale ? F.shift(F.today, -70) : undefined);
    function show(k, pick) {
      kind = k; const rows = rowsOf(k); $$(".tabs button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k));
      $(".glabel", el).innerHTML = `<span>${k === "bp" ? "BP in mmHg. Upper line: top number (SYS). Lower line: bottom number (DIA)." : "Sugar is measured in mg/dL"}</span>${F.targets[k] ? `<span class="tkey">Guideline target: ${F.targets[k].text}</span>` : ""}`;
      const say = r => { $(".picked", el).innerHTML = `<b>${date(r.date)}, ${r.time}</b> ${value(r)} ${unit(r)}${r.food ? ", " + foodText[r.food] : ""}. ${r.how}.`; };
      api = chart($(".plot", el), { rows, kind: k, look, start, pick, height: o.height, onPick: (i, r) => { say(r); o.onPick?.(r); } });
      say(rows[pick ?? rows.length - 1]); $(".numbers div", el).innerHTML = table(rows, `${title[k]} readings`);
    }
    $(".tabs", el)?.addEventListener("click", e => { const b = e.target.closest("button"); if (b) { show(b.dataset.k); o.onPick?.(last(rowsOf(b.dataset.k))); } });
    show(kind);
    return { select(r) { const k = r.type === "bp" ? "bp" : r.food; if (!usable.includes(k)) return; show(k, rowsOf(k).indexOf(r)); }, get kind() { return kind; } };
  }

  // ---------- WhatsApp conversation ----------
  const meter = text => { const [a, b] = text.split("/"); return `<svg class="meter" viewBox="0 0 150 104" role="img" aria-label="Photo of a BP meter showing ${a} over ${b}"><rect x="3" y="3" width="144" height="98" rx="14"/><rect x="18" y="14" width="76" height="76" rx="6"/><text x="86" y="46" text-anchor="end">${a}</text><text x="86" y="80" text-anchor="end">${b}</text><circle cx="120" cy="40" r="13"/><path d="M110 72h20M110 82h20"/></svg>`; };
  const bubble = m => `<li class="${m.from}"><span class="vh">${m.from === "parent" ? "Mom" : "FamCare"}: </span><div class="bubble">${m.photo ? meter(m.text) : esc(m.text).replace(/\n\n/g, "<br><br>")}</div>${m.buttons ? `<div class="replies" aria-label="Reply buttons Mom can tap">${m.buttons.map(b => `<span>${b}</span>`).join("")}</div>` : ""}</li>`;
  const conversation = key => `<ol class="chat">${F.chats[key].messages.map(bubble).join("")}</ol>`;
  function chats(el) {
    const keys = (el.dataset.only || "consent,typed,photo,unclear").split(",");
    el.innerHTML = `<div class="tabs" role="group" aria-label="Choose a part of the conversation">${keys.map((k, i) => `<button type="button" data-k="${k}" aria-pressed="${!i}">${F.chats[k].label}</button>`).join("")}</div><div class="chatbox"><p class="chathead"><b>FamCare</b><span>What Mom sees in Telegram. Sample chat</span></p><div class="body" aria-live="polite"></div></div><p class="chatnote"></p>`;
    const show = k => { $$(".tabs button", el).forEach(b => b.setAttribute("aria-pressed", b.dataset.k === k)); $(".body", el).innerHTML = conversation(k); $(".chatnote", el).textContent = F.chats[k].note; };
    $(".tabs", el).onclick = e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); }; show(keys[0]);
  }

  // ---------- facts and allowed status ----------
  function facts(s) {
    const all = [...s.bp, ...s.sugar].sort(byNew), bp = last(s.bp), before = last(s.sugar.filter(r => r.food === "before")), after = last(s.sugar.filter(r => r.food === "after")), other = s.sugar.find(r => r.food === "unknown");
    const from = F.shift(F.today, -28), recent = s.bp.filter(r => r.date >= from), high = recent.filter(r => r.top >= F.targets.bp.top || r.bottom >= F.targets.bp.bottom);
    const missing = [!s.bp.length && "BP", !s.sugar.length && "sugar", !s.hba1c && "HbA1c", !s.visit && "next doctor visit"].filter(Boolean);
    const prev = s.bp[s.bp.length - 2], diff = (a, b) => a === b ? "the same" : `${Math.abs(a - b)} ${a > b ? "higher" : "lower"}`;
    return { all, newest: all[0], bp, before, after, other, recent, high, missing, change: bp && prev ? `Top number ${diff(bp.top, prev.top)}, bottom number ${diff(bp.bottom, prev.bottom)}, compared with ${date(prev.date)}.` : "" };
  }
  const illustration = `<p class="illus"><b>Illustration only.</b> These words and rules have not been checked by a doctor, and are not used for any family.</p>`;
  function status(s) {
    const f = facts(s);
    if (s.status === "on") return `${illustration}<p class="status">${icon("check")} On target</p><p>Mom’s latest BP and sugar readings are on target. If she feels unwell, she should call her doctor, whatever the number says. In an emergency, call 108.</p>`;
    if (s.status === "attention") return `${illustration}<p class="status warn">${icon("attention")} Needs attention</p><p>BP was above target on ${f.high.length} of the ${f.recent.length} days with a reading. Help Mom show these readings to her doctor at the visit on ${date(s.visit.date)}.</p>`;
    return "";
  }
  const callButton = (cls = "btn") => `<div class="call"><button type="button" class="${cls}" data-call>${icon("phone")}Call Mom</button><p class="callnote" role="status"></p></div>`;
  const latest = (r, stale) => `<div class="latest"><p class="what">${name(r)}</p><p class="num">${value(r)} <small>${unit(r)}</small></p>${r.type === "bp" ? `<p class="sysdia">Top number (SYS) ${r.top}, bottom number (DIA) ${r.bottom}</p>` : ""}<p class="when">${stale ? "Last known, " : ""}${date(r.date)}${r.time ? ", " + r.time : ""} <span>(${ago(r.date).toLowerCase()})</span></p>${targetOf(r) ? `<p class="tgt">Guideline target: ${targetOf(r)}</p>` : `<p class="tgt">No target shown, because we don’t know if this was before or after food</p>`}</div>`;
  const visit = s => s.visit ? `<p class="what">Next doctor visit</p><p class="num">${date(s.visit.date)}</p><p class="when">${weekday(s.visit.date)}, ${s.visit.time} <span>(in ${days(F.today, s.visit.date)} days)</span></p>` : `<p class="what">Next doctor visit</p><p class="when">No date shared yet. Mom can send it in her FamCare chat.</p>`;
  const recency = s => { const f = facts(s); return `Last reading: ${ago(f.newest.date).toLowerCase()}, ${date(f.newest.date)} at ${f.newest.time}. ${s.stale ? "Nothing has been shared in the last 4 weeks." : `BP was shared on ${f.recent.length} days in the last 4 weeks.`}${f.missing.length ? ` Not shared yet: ${f.missing.join(", ")}.` : ""}`; };
  const limits = `<p class="limits"><b>FamCare is not an emergency service.</b> In an emergency, call 108. No doctor checks these readings inside FamCare.</p>`, targetNote = `<p class="limits soft">Targets shown are Indian guideline targets for someone with hypertension and type 2 diabetes. If Mom’s own doctor gave her a different target, follow that one.</p>`;

  const gate = {
    consent: { icon: "clock", head: "Waiting for Mom to agree", text: "We’ve asked Mom on Telegram. She needs to agree to two things: saving her readings, and sharing them with you. Until she agrees to both, no readings are saved and there is nothing to show here.", act: `<a class="btn" href="setup.html">See the invitation</a>` },
    first: { icon: "clock", head: "Waiting for Mom’s first reading", text: "Mom has agreed. Her first reading will appear here after she sends it and confirms the number. An empty page does not tell you how she is, so give her a call if you’re wondering.", act: "CALL" },
    error: { icon: "offline", head: "We can’t load Mom’s readings", text: "This is a connection problem. It tells you nothing about Mom’s health. If you’re worried, call her now.", act: `<button type="button" class="btn" data-retry>Try again</button>CALL2` },
    stopped: { icon: "stop", head: "Mom has stopped sharing", text: "FamCare is not saving or sharing anything new, and her readings are no longer shown here. This is her choice. She can start again at any time by typing START in her FamCare chat.", act: "CALL" },
  };
  const gateView = v => v === "loading" ? `<section class="gate" aria-busy="true" role="status"><h1>Loading Mom’s readings</h1><div class="bars" aria-hidden="true"><i></i><i></i><i></i></div><p>No reading is shown until it has fully loaded.</p></section>` : `<section class="gate">${icon(gate[v].icon)}<h1>${gate[v].head}</h1><p>${gate[v].text}</p><div class="acts">${gate[v].act.replace("CALL2", callButton("btn line")).replace("CALL", callButton())}</div></section>`;

  function health(layout) {
    const root = $("#health");
    const render = key => {
      const s = F.scenarios[key] ?? F.scenarios.ready; root.dataset.view = key;
      root.innerHTML = s.view === "page" ? "" : gateView(s.view);
      if (s.view === "page") layout(root, s, facts(s));
      root.insertAdjacentHTML("beforeend", `<footer class="pagefoot">${limits}${s.view === "page" ? targetNote : ""}</footer>`);
    };
    root.onclick = e => {
      if (e.target.closest("[data-call]")) e.target.closest(".call").querySelector(".callnote").textContent = "Sample page, so no call is made. On a real page this rings Mom’s number.";
      if (e.target.closest("[data-retry]")) { render("loading"); setTimeout(() => { render("ready"); const p = $("#scenario"); if (p) p.value = "ready"; }, 700); }
    };
    const q = !LIVE && new URLSearchParams(location.search).get("state") || "ready"; render(q); return { render, key: F.scenarios[q] ? q : "ready" };
  }

  // ---------- forms ----------
  const field = (id, label, help, attrs = "") => `<div class="field"><label for="${id}">${label}</label>${help ? `<p class="help" id="${id}-h">${help}</p>` : ""}<input id="${id}" name="${id}" ${attrs} aria-describedby="${help ? id + "-h " : ""}${id}-e"><p class="err" id="${id}-e"></p></div>`;
  const rules = { name: v => v.trim() ? "" : "Please type a name.", phone: v => /^\+?\d{10,15}$/.test(v.replace(/[\s-]/g, "")) ? "" : "Please type the full number, for example 98765 43210." };
  function check(form, map) {
    let bad; for (const [id, rule] of Object.entries(map)) { const i = form.elements[id], m = rules[rule](i.value); $(`#${id}-e`).textContent = m; i.setAttribute("aria-invalid", !!m); if (m && !bad) bad = i; }
    bad?.focus(); return !bad;
  }
  // Saves to the address in data-save. Without that address it stays a preview and saves nothing.
  function join(el) {
    const save = el.dataset.save;
    el.innerHTML = `<form novalidate>${field("yourname", "Your name", "", 'autocomplete="name" maxlength="80"')}${field("yourphone", "Your phone number", "We’ll use this only to write to you about joining FamCare. Include your country code if you live outside India.", 'type="tel" inputmode="tel" autocomplete="tel"')}<button class="btn" type="submit">Sign up</button><p class="formerr" role="alert"></p><p class="mock">${save ? `Your name and number are stored in the US with Convex, our online database.${LIVE ? ` <a href="privacy.html">How we use your details</a>` : ""}` : "Preview: this form checks what you type, but does not send or save it."}</p></form>`;
    const done = phone => {
      if (save) try { localStorage.setItem("famcare-signed-up", "1"); } catch { /* private browsing: the page still works */ }
      el.innerHTML = `<div class="done" tabindex="-1"><h2>${save ? "You’re signed up" : "That’s how signing up would work"}</h2><p>${save ? `We’ve saved your name and number, <b>${esc(phone)}</b>. We haven’t contacted your parent.` : "This is a preview, so you have not been added to a list and nothing was saved."}</p>${LIVE && save ? `<h3>Next, add your parent</h3><p>Add Mom, Dad, or both. Each gets their own invitation link in Telegram, and decides whether to take part.</p><div class="acts"><a class="btn" href="add.html">Add your parent</a><a class="btn line" href="health.html">See a sample page</a><a class="btn line" href="setup.html">See what happens when you’re invited</a></div>` : `<p>We’re starting with a few families. When there’s a place for yours, we’ll write to you. Then your parent decides whether to take part.</p><div class="acts"><a class="btn" href="health.html">See a sample page</a><a class="btn line" href="setup.html">See what happens when you’re invited</a></div>`}</div>`; $(".done", el).focus();
    };
    $("form", el).onsubmit = async e => {
      e.preventDefault(); const f = e.target, btn = $("button", f), say = m => { $(".formerr", f).textContent = m; };
      say(""); if (btn.disabled || !check(f, { yourname: "name", yourphone: "phone" })) return;
      if (!save) return done();
      btn.disabled = true; btn.textContent = "Saving…";
      try {
        const r = await fetch(save, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: f.elements.yourname.value, phone: f.elements.yourphone.value }), signal: AbortSignal.timeout(15000) });
        const d = await r.json();
        if (r.ok) return done(d.phone);
        if (d.field) { const i = f.elements["your" + d.field]; $(`#${i.id}-e`).textContent = d.message; i.setAttribute("aria-invalid", "true"); btn.disabled = false; i.focus(); }
        else say("Many people are signing up right now. Please try again in a minute.");
      } catch { say("We couldn’t confirm that your details were saved. Check your connection and try again. You won’t be added twice."); }
      btn.disabled = false; btn.textContent = "Sign up";
    };
  }

  const STAGES = { pending: "Invited, no reply yet", saving: "Agreed to saving only", accepted: "Agreed to both", declined: "Said no", stopped: "Stopped later" };
  const tick = (state, title, text) => `<li class="${state}"><span class="mark">${state === "yes" ? icon("check") : state === "no" ? icon("stop") : ""}</span><div><h3>${title} <span class="tag">${{ yes: "Agreed", no: "Not agreed", wait: "Waiting", next: "Not started" }[state]}</span></h3><p>${text}</p></div></li>`;
  function setup(el) {
    const form = () => {
      el.innerHTML = `<h1>Invite your parent</h1><p class="lead">You fill in who they are. They decide, in their own Telegram chat.</p><form novalidate>${field("yourname", "Your name", "Your parent will see this in the invitation.", 'autocomplete="name"')}${field("parentname", "What do you call them?", "Mom, Dad, or any name you use.")}${field("parentphone", "Their phone number", "", 'type="tel" inputmode="tel"')}<p class="aside">FamCare will ask your parent about their health in Telegram, after they agree. You don’t need to fill that in.</p><button class="btn" type="submit">Preview the invitation</button><p class="mock">Preview: please use made-up details. Nothing is sent or saved.</p></form>`;
      $("form", el).onsubmit = e => { e.preventDefault(); if (check(e.target, { yourname: "name", parentname: "name", parentphone: "phone" })) { const p = e.target.elements.parentname.value.trim(); invite("pending", p); const pick = $("#scenario"); if (pick) pick.value = "pending"; $("h1", el).focus(); } };
    };
    let who = "Mom";
    const invite = (st, p = who) => {
      who = p; const n = esc(p), s = { pending: ["wait", "next"], saving: ["yes", "wait"], accepted: ["yes", "yes"], declined: ["no", "no"], stopped: ["no", "no"] }[st];
      const head = { pending: `Waiting for ${n} to reply`, saving: `${n} has one more question to answer`, accepted: `${n} has agreed`, declined: `${n} has chosen not to start`, stopped: `${n} has stopped FamCare` }[st];
      const text = { pending: "The invitation link opens FamCare in Telegram. A phone call to explain why you asked may help.", saving: "They’ve agreed to saving, but not to sharing yet. FamCare has not started, and no health information is being collected.", accepted: `FamCare will now ask ${n} a few health questions, one at a time, and then for a first reading.`, declined: "No readings were saved. It’s their decision, and they can change their mind by typing START.", stopped: "Nothing new is being saved or shared. They can begin again by typing START." }[st];
      el.innerHTML = `${LIVE ? `<p class="day">Sample page. After you’re invited, this is what you’d see.</p>` : ""}<h1 tabindex="-1">${head}</h1><p class="lead">${text}</p>${st === "declined" ? "" : `<ol class="agree">${st === "stopped" ? tick("no", "Saving readings", "Agreed before, now stopped.") + tick("no", "Sharing readings with you", "Agreed before, now stopped.") : tick(s[0], "Saving readings", `The question: may FamCare save the readings ${n} confirms?`) + tick(s[1], "Sharing readings with you", `The question: may you see every reading ${n} sends?`)}${st === "stopped" ? "" : `<li class="next"><span class="mark"></span><div><h3>First reading <span class="tag">${st === "accepted" ? "Waiting" : "Not started"}</span></h3><p>It appears on your page after ${n} confirms the number.</p></div></li>`}</ol>`}<p class="aside">Only ${n} can answer these questions. You can’t agree for them.</p><div class="acts">${st === "accepted" ? `<a class="btn" href="health.html?state=first">Open the private page</a>` : ""}${LIVE ? nextStep() : `<button type="button" class="btn line" data-back>Back to the details</button>`}</div>`;
      if (!LIVE) $("[data-back]", el).onclick = () => { form(); const pick = $("#scenario"); if (pick) pick.value = "form"; };
    };
    const show = k => k === "form" ? form() : invite(k);
    const q = LIVE ? "pending" : new URLSearchParams(location.search).get("state") || "form"; show(STAGES[q] ? q : "form");
    return { show, key: STAGES[q] ? q : "form" };
  }

  // ---------- preview bar: only on this computer, never on a public site ----------
  function bar(page, states) {
    if (LIVE || !["localhost", "127.0.0.1", ""].includes(location.hostname) || new URLSearchParams(location.search).has("clean")) return;
    const here = document.body.dataset.design, file = { landing: "index.html", health: "health.html", join: "join.html", setup: "setup.html" }[page];
    const el = document.createElement("div"); el.className = "pbar"; el.setAttribute("role", "region"); el.setAttribute("aria-label", "Design preview controls");
    el.innerHTML = `<a href="../index.html">All designs</a><nav aria-label="Switch design">${[["quiet-confidence", "A", "Quiet Confidence"], ["close-to-home", "B", "Close to Home"], ["clear-signals", "C", "Clear Signals"], ["close-to-home-blue", "D", "Close to Home, blue"]].map(([d, l, n]) => `<a href="../${d}/${file}" ${d === here ? 'aria-current="true"' : ""} aria-label="Design ${l}, ${n}">${l}</a>`).join("")}</nav>${states ? `<label>Show <select id="scenario">${states.options.map(([k, l]) => `<option value="${k}" ${k === states.key ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : `<span>Sample data</span>`}`;
    document.body.prepend(el);
    if (states) $("#scenario").onchange = e => { states.pick(e.target.value); history.replaceState(null, "", `?state=${e.target.value}`); };
  }

  const boot = {
    landing: () => bar("landing"),
    health: layout => { const h = health(layout); bar("health", { key: h.key, options: Object.entries(F.scenarios).map(([k, v]) => [k, v.label]), pick: h.render }); },
    join: () => { join($("#join")); bar("join"); },
    setup: () => { const s = setup($("#setup")); bar("setup", { key: s.key, options: [["form", "Child fills in details"], ...Object.entries(STAGES)], pick: s.show }); },
  };
  document.addEventListener("DOMContentLoaded", () => {
    $$("[data-chats]").forEach(chats);
    $$("[data-faq]").forEach(el => el.innerHTML = F.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join(""));
  });
  // On the public site, once signed up, every "Sign up" link becomes "Add your parent"; once a parent is added, "Open my private page".
  // A link marked data-keep (such as "New here? Sign up") always stays as it is.
  if (LIVE) document.addEventListener("DOMContentLoaded", () => {
    const page = myPage();
    const links = $$('a[href="signup.html"], a[href="join.html"]').filter(a => !a.closest("form") && !a.hasAttribute("data-keep"));
    // 31 Dec: only a saved page link for a family that still exists skips Sign up. Having signed up alone no longer does.
    if (page) links.forEach(a => { a.href = page; a.textContent = "Open my private page"; });
    // If the family behind the saved page was deleted, forget it and the sign-up too, so this phone starts again at Sign up.
    const api = document.documentElement.dataset.family;
    if (page && api) fetch(api, { method: "POST", headers: { Authorization: "Bearer " + page.split("#")[1] }, cache: "no-store", signal: AbortSignal.timeout(15000) }).then(r => {
      if (r.status !== 401) return;
      try { localStorage.removeItem("famcare-page"); localStorage.removeItem("famcare-signed-up"); } catch { /* nothing saved */ }
      links.forEach(a => { a.href = "signup.html"; a.textContent = "Sign up"; });
    }).catch(() => { /* offline: keep what was saved */ });
  });
  globalThis.UI = { LIVE, signedUp, myPage, nextStep, $, $$, F, icon, date, weekday, ago, days, value, unit, name, targetOf, foodText, trend, chart, table, conversation, bubble, facts, status, callButton, latest, visit, recency, boot, byNew, last };
})();
