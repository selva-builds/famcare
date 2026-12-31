// "Add your parent": the child adds Mom, Dad, or both. It makes one Telegram invitation per parent and one private page for the child.
// Where it saves: data-save on <body>. The private link is shown once and never stored by us.
document.addEventListener("DOMContentLoaded", () => {
  const root = UI.$("#add"), save = document.body.dataset.save, esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const field = (id, label, help, attrs = "") => `<div class="field"><label for="${id}">${label}</label>${help ? `<p class="help" id="${id}-h">${help}</p>` : ""}<input id="${id}" name="${id}" ${attrs} aria-describedby="${help ? id + "-h " : ""}${id}-e"><p class="err" id="${id}-e"></p></div>`;
  const choice = (id, legend, help, options, extra = "") => `<fieldset class="choice" id="${id}" aria-describedby="${id}-e"${extra}><legend>${legend}</legend>${help ? `<p class="help">${help}</p>` : ""}${options.map(([v, t]) => `<label><input type="radio" name="${id}" value="${v}"> ${t}</label>`).join("")}<p class="err" id="${id}-e"></p></fieldset>`;
  const YNC = [["yes", "Yes"], ["no", "No"], ["check", "Not sure"]];
  const WHO = { mom: ["Mom"], dad: ["Dad"], both: ["Mom", "Dad"] };

  // One block of questions per parent. Every id starts with p0- or p1-, so Mom's and Dad's answers never mix.
  const parentBlock = (i, call, two) => {
    const p = id => `p${i}-${id}`;
    return `<fieldset class="parent" data-i="${i}"><legend><h2>${two ? call : "Your parent"}</h2></legend>
      ${field(p("parent"), "What do you call them?", "Mom, Dad, or their name. FamCare greets them with this.", `maxlength="60" value="${call}"`)}
      ${field(p("phone"), "Their mobile number <span class=\"soft\">(you can leave this empty)</span>", "For the Call button on your page. FamCare doesn’t send messages to this number.", 'type="tel" inputmode="tel" autocomplete="off" maxlength="16"')}
      ${field(p("age"), "Their age <span class=\"soft\">(you can leave this empty)</span>", "The right BP target can depend on age.", 'inputmode="numeric" maxlength="3"')}
      ${choice(p("bp"), "Has a doctor told them they have hypertension (high BP)?", "", YNC)}
      ${choice(p("diabetes"), "Has a doctor told them they have diabetes (sugar)?", "", YNC)}
      <div class="ifdiab" hidden>
        ${choice(p("diabetesType"), "Which type of diabetes?", "Their prescription may say. Most adults in India have type 2.", [["2", "Type 2"], ["1", "Type 1"], ["check", "Not sure"]])}
        ${choice(p("insulin"), "Do they take insulin injections?", "", YNC)}
      </div>
      ${choice(p("lang"), "Which language is easiest for them to read?", "Messages are in English for now. Tamil is coming soon.", [["en", "English"], ["ta", "Tamil (தமிழ்)"]])}
    </fieldset>`;
  };

  // Words that are what someone calls a parent, not a person's own name.
  const PARENT_WORDS = /^(mom|mum|mummy|mommy|mummi|mommi|mumma|mamma|mammi|mama|mother|ma|amma|ammaa|ammi|maa|mata|mataji|dad|daddy|father|papa|pappa|pa|appa|appaa|abba|baba|pita|pitaji|parent|parents|son|daughter|beta|beti|அம்மா|அப்பா|माँ|मां|मम्मी|माता|पापा|पिता|अम्मा)$/u;
  const LINK_WORDS = /^(and|n|in|law|ji|जी|और)$/u;
  const ownName = (s) => s.toLowerCase().replace(/[^\p{L}\p{M}\s]/gu, " ").replace(/\s+/g, " ").trim().replace(/^my /, "").replace(/ ji$/, "");
  // "Mom", "Mummyji", "Mom and Dad", "Mother-in-law": every word is a parent word (or "and", "ji"). "Ma Li" has a real name in it, so it passes.
  const isParentWord = (s) => { const w = ownName(s).split(" ").filter(Boolean); const parent = (x) => PARENT_WORDS.test(x) || (/(ji|जी)$/u.test(x) && PARENT_WORDS.test(x.replace(/(ji|जी)$/u, ""))); return w.some(parent) && w.every(x => parent(x) || LINK_WORDS.test(x)); };
  function form() {
    root.innerHTML = `<form novalidate>
      ${field("child", "Your name", "Your parents will see this in the chat.", 'autocomplete="name" maxlength="60"')}
      ${choice("who", "Who are you adding?", "You can add the other parent later.", [["mom", "Mom only"], ["dad", "Dad only"], ["both", "Both Mom and Dad"]])}
      <div id="parents"></div>
      <p class="help">Answer what you know. “Not sure” is fine: FamCare asks your parent in their chat, and your parent checks every answer before it counts.</p>
      <button class="btn" type="submit">Make the invitation</button><p class="formerr" role="alert"></p>
      <p class="aside">Your parent confirms every answer in their Telegram chat before it is saved.</p></form>`;
    const f = UI.$("form", root), btn = UI.$("button[type=submit]", f), say = m => { UI.$(".formerr", f).textContent = m; };
    const box = UI.$("#parents", f);
    const who = () => f.elements.who.value;
    const count = () => (WHO[who()] ?? []).length;
    // Keeps what was typed when the choice changes, e.g. from "Mom only" to "Both".
    let shown = [], saved = {}; // saved: what was typed for each parent, by "Mom"/"Dad", so a switch never moves Mom's answers to Dad
    const draw = () => {
      new FormData(f).forEach((v, k) => { const m = /^p(\d)-(.+)$/.exec(k); if (m && shown[+m[1]]) (saved[shown[+m[1]]] ??= {})[m[2]] = v; });
      const list = WHO[who()] ?? []; shown = list;
      box.innerHTML = list.map((call, i) => parentBlock(i, call, list.length === 2)).join("");
      list.forEach((call, i) => { for (const [k, v] of Object.entries(saved[call] ?? {})) { const radios = f.querySelectorAll(`input[name="p${i}-${k}"]`); if (radios[0]?.type === "radio") radios.forEach(r => r.checked = r.value === v); else if (radios[0]) radios[0].value = v; } });
      list.forEach((_, i) => diab(i));
      btn.textContent = list.length === 2 ? "Make the invitations" : "Make the invitation";
    };
    const diab = i => { const yes = f.elements[`p${i}-diabetes`]?.value === "yes", el = UI.$(`.parent[data-i="${i}"] .ifdiab`, f); if (el) el.hidden = !yes; };
    f.addEventListener("change", e => { if (e.target.name === "who") draw(); const m = /^p(\d)-diabetes$/.exec(e.target.name); if (m) diab(+m[1]); });
    const mark = (id, m) => { const err = UI.$(`#${id}-e`); if (!err) return false; err.textContent = m; err.closest(".field,fieldset").toggleAttribute("data-bad", !!m); const input = UI.$(`#${id}`); if (input?.tagName === "INPUT") input.setAttribute("aria-invalid", !!m); return true; };
    // A group of Yes/No/Not sure buttons can't take the cursor itself: move it to the group's first button.
    const focus = id => (f.querySelector(`input[name="${id}"]`) ?? UI.$(`#${id}`))?.focus();
    f.onsubmit = async e => {
      e.preventDefault(); say(""); if (btn.disabled) return;
      const val = id => f.elements[id]?.value ?? "";
      const need = { child: "Please type your name.", who: "Please choose who you are adding." };
      for (let i = 0; i < count(); i++) Object.assign(need, { [`p${i}-parent`]: "Please type what you call them, for example Mom.", [`p${i}-bp`]: "Please choose one.", [`p${i}-diabetes`]: "Please choose one.", [`p${i}-lang`]: "Please choose a language." });
      let first;
      for (const [id, m] of Object.entries(need)) { const bad = !val(id).trim(); mark(id, bad ? m : ""); if (bad && !first) first = id; }
      // The parent sees this name in their chat ("Asha told us…"), so it must be the child's own name, not "Mom".
      const own = ownName(val("child")), names = [...Array(count()).keys()].map(i => val(`p${i}-parent`).trim()).filter(Boolean);
      if (own && (isParentWord(own) || names.some(n => ownName(n) === own))) { mark("child", `Please type your own name. ${names.join(" and ") || "Your parent"} will see it in the chat.`); first = first || "child"; }
      if (first) return focus(first);
      const parents = [...Array(count()).keys()].map(i => {
        const g = k => val(`p${i}-${k}`), d = g("diabetes") === "yes";
        return { parent: g("parent"), phone: g("phone"), age: g("age"), bp: g("bp"), diabetes: g("diabetes"), lang: g("lang"), ...(d ? { diabetesType: g("diabetesType") || "check", insulin: g("insulin") || "check" } : {}) };
      });
      const label = btn.textContent; btn.disabled = true; btn.textContent = "Making the invitation…";
      try {
        const r = await fetch(save, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ child: val("child"), parents }), signal: AbortSignal.timeout(15000) });
        const d = await r.json().catch(() => ({}));
        if (r.ok) return done(d);
        if (d.field === "parents") say(d.message);
        else if (d.field) { const id = d.index === undefined ? d.field : `p${d.index}-${d.field}`; if (mark(id, d.message)) focus(id); else say(d.message); }
        else say("Something went wrong. Please try again in a minute.");
      } catch { say("We couldn’t reach FamCare. Check your connection and try again."); }
      btn.disabled = false; btn.textContent = label;
    };
  }

  function done(d) {
    const page = `${location.origin}${location.pathname.replace(/add(\.html)?$/, "live.html")}#${d.childPageKey}`;
    try { localStorage.setItem("famcare-page", page); localStorage.setItem("famcare-signed-up", "1"); } catch { /* private browsing: the page still works */ }
    const list = d.parents ?? [{ parent: d.parent, telegramLink: d.telegramLink }], names = list.map(p => esc(p.parent)).join(" and ");
    const invite = (p, i) => {
      const n = esc(p.parent), text = `Hi ${p.parent}, I’ve set up FamCare for you. It keeps your BP and sugar readings in one place, so I can see them too.\n\nFirst, install Telegram if you don’t have it: https://telegram.org/dl\n\nThen tap this link, and tap Start: ${p.telegramLink}`;
      return `<li><h3>Send ${n} their link</h3><p><b>${n} needs the Telegram app first.</b> If ${n} doesn’t have it, they install it from the Play Store or App Store and sign in with their number. Then they tap the link, and tap <b>Start</b>. FamCare opens in Telegram with a welcome message, and ${n} decides whether to take part. ${list.length === 2 ? "Each parent has their own link, so send the right one to each." : ""}</p>
        <p class="copyrow"><code id="tg${i}">${esc(p.telegramLink)}</code> <button type="button" class="btn line" data-copy="tg${i}">Copy</button> <a class="btn line" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Send on WhatsApp</a></p></li>`;
    };
    root.innerHTML = `<div class="done" tabindex="-1"><h2>${list.length === 2 ? "Your invitations are ready" : `Your invitation for ${names} is ready`}</h2>
      <ol class="steps">
        ${list.map(invite).join("")}
        <li><h3>Keep your private page link</h3><p><b>Save it now.</b> We can’t find it again for you. We’ve also kept it on this phone, so coming back to FamCare here opens it. ${list.length === 2 ? `It shows both ${names}.` : ""} Anyone with this link can see ${names}’s readings, so don’t share it.</p><p class="copyrow"><code id="pg">${esc(page)}</code> <button type="button" class="btn line" data-copy="pg">Copy</button></p><p><a class="btn" href="${esc(page)}">Open my private page</a></p></li>
      </ol>
      <p class="aside">Only ${names} can agree to FamCare. Nothing is saved until they do.</p></div>`;
    UI.$(".done", root).focus();
    root.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(UI.$("#" + b.dataset.copy).textContent); b.textContent = "Copied"; } catch { b.textContent = "Select and copy it"; } });
  }
  form();
});
