// "Add your parent": the child fills this in. It makes an invitation and the child's private page link.
// Where it saves: data-save on <body>. The private link is shown once and never stored by us.
document.addEventListener("DOMContentLoaded", () => {
  const root = UI.$("#add"), save = document.body.dataset.save, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const field = (id, label, help, attrs = "") => `<div class="field"><label for="${id}">${label}</label>${help ? `<p class="help" id="${id}-h">${help}</p>` : ""}<input id="${id}" name="${id}" ${attrs} aria-describedby="${help ? id + "-h " : ""}${id}-e"><p class="err" id="${id}-e"></p></div>`;
  const choice = (id, legend, help, options) => `<fieldset class="choice" id="${id}" aria-describedby="${id}-e"><legend>${legend}</legend>${help ? `<p class="help">${help}</p>` : ""}${options.map(([v, t]) => `<label><input type="radio" name="${id}" value="${v}"> ${t}</label>`).join("")}<p class="err" id="${id}-e"></p></fieldset>`;
  const YNC = [["yes", "Yes"], ["no", "No"], ["check", "Not sure. Check with my parent"]];

  function form() {
    root.innerHTML = `<form novalidate>
      ${field("access", "Access code", "We send one to each family we invite.", 'autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="40"')}
      ${field("child", "Your name", "Your parent will see this in the chat.", 'autocomplete="name" maxlength="60"')}
      ${field("parent", "What do you call them?", "Mom, Dad, or any name you use.", 'maxlength="60"')}
      ${choice("bp", "Has a doctor told them they have hypertension (high BP)?", "", YNC)}
      ${choice("diabetes", "Has a doctor told them they have diabetes?", "", YNC)}
      ${choice("lang", "Which language is easiest for them to read?", "Messages are in English for now. Tamil is coming soon.", [["en", "English"], ["ta", "Tamil (தமிழ்)"]])}
      <button class="btn" type="submit">Make the invitation</button><p class="formerr" role="alert"></p>
      <p class="mock">Test version: use made-up details only. Your parent confirms every answer before it is saved.</p></form>`;
    const f = UI.$("form", root), btn = UI.$("button", f), say = m => { UI.$(".formerr", f).textContent = m; };
    const mark = (id, m) => { UI.$(`#${id}-e`).textContent = m; const el = f.elements[id]; (el.length ? el[0] : el).closest(".field,fieldset").toggleAttribute("data-bad", !!m); if (el.setAttribute) el.setAttribute("aria-invalid", !!m); };
    f.onsubmit = async e => {
      e.preventDefault(); say(""); if (btn.disabled) return;
      const val = id => f.elements[id].value, need = { access: "Please type your access code.", child: "Please type your name.", parent: "Please type what you call them, for example Mom.", bp: "Please choose one.", diabetes: "Please choose one.", lang: "Please choose a language." };
      let first;
      for (const [id, m] of Object.entries(need)) { const bad = !val(id).trim(); mark(id, bad ? m : ""); if (bad && !first) first = id; }
      if (first) { const el = f.elements[first]; (el.length ? el[0] : el).focus(); return; }
      btn.disabled = true; btn.textContent = "Making the invitation…";
      try {
        const r = await fetch(save, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(Object.keys(need).map(id => [id, val(id)]))), signal: AbortSignal.timeout(15000) });
        const d = await r.json().catch(() => ({}));
        if (r.ok) return done(d);
        if (d.field) { mark(d.field, d.message); const el = f.elements[d.field]; (el.length ? el[0] : el).focus(); }
        else say("Something went wrong. Please try again in a minute.");
      } catch { say("We couldn’t reach FamCare. Check your connection and try again."); }
      btn.disabled = false; btn.textContent = "Make the invitation";
    };
  }

  function done(d) {
    const page = `${location.origin}${location.pathname.replace(/add\.html$/, "live.html")}#${d.childPageKey}`, n = esc(d.parent);
    root.innerHTML = `<div class="done" tabindex="-1"><h2>Your invitation for ${n} is ready</h2>
      <ol class="steps">
        <li><h3>Send ${n} this link</h3><p>It opens FamCare in Telegram. ${n} taps <b>Start</b>, then decides whether to take part.</p><p class="copyrow"><code id="tg">${esc(d.telegramLink)}</code> <button type="button" class="btn line" data-copy="tg">Copy</button></p></li>
        <li><h3>Keep your private page link</h3><p><b>Save it now.</b> We show it only once and cannot find it again. Anyone with this link can see ${n}’s readings, so don’t share it.</p><p class="copyrow"><code id="pg">${esc(page)}</code> <button type="button" class="btn line" data-copy="pg">Copy</button></p><p><a class="btn" href="${esc(page)}">Open my private page</a></p></li>
      </ol>
      <p class="aside">Only ${n} can agree to FamCare. Nothing is saved until they do.</p></div>`;
    UI.$(".done", root).focus();
    root.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(UI.$("#" + b.dataset.copy).textContent); b.textContent = "Copied"; } catch { b.textContent = "Select and copy it"; } });
  }
  form();
});
