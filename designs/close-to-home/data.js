// Design B’s own copy, so its words can change without touching A, C and D. All readings are fictional.
// "today" is fixed so that dates, graphs and sentences always agree.
(() => {
  const today = "2026-12-19";
  const bp = [
    ["2026-11-24", "8:15 am", 134, 84], ["2026-11-28", "7:50 am", 128, 78], ["2026-12-02", "8:05 am", 136, 84], ["2026-12-05", "8:20 am", 132, 82],
    ["2026-12-09", "7:55 am", 126, 78], ["2026-12-12", "8:30 am", 134, 82], ["2026-12-15", "8:00 am", 138, 84], ["2026-12-19", "8:10 am", 136, 84],
  ].map(([date, time, top, bottom]) => ({ type: "bp", date, time, top, bottom, how: "Typed and confirmed by Mom" }));
  const sugar = [
    ["2026-11-27", "7:10 am", 118, "before"], ["2026-11-30", "10:40 am", 162, "after"], ["2026-12-03", "7:05 am", 126, "before"], ["2026-12-06", "10:30 am", 171, "after"],
    ["2026-12-08", "7:15 am", 121, "before"], ["2026-12-11", "10:45 am", 158, "after"], ["2026-12-14", "7:00 am", 128, "before"], ["2026-12-16", "10:35 am", 166, "after"], ["2026-12-18", "7:10 am", 124, "before"],
  ].map(([date, time, value, food]) => ({ type: "sugar", date, time, value, food, how: "Typed and confirmed by Mom" }));
  // Lower sample BP values, used only by the "On target" illustration.
  const bpOnTarget = bp.map((r, i) => ({ ...r, top: [128, 124, 126, 122, 126, 124, 128, 124][i], bottom: [78, 76, 78, 74, 78, 76, 78, 76][i] }));

  // Guideline targets from section 8 of the product document, for a parent with high BP AND type 2 diabetes.
  const targets = { bp: { top: 130, bottom: 80, text: "under 130/80" }, before: { low: 80, high: 130, text: "80 to 130" }, after: { high: 180, text: "under 180" }, hba1c: { text: "7% or less" } };

  // Replies below are copied from the working chat in src/messages.ts. `draft` marks wording that is designed but not built.
  const agreeSave = { from: "famcare", text: "Welcome to FamCare, Meena. Arun invited you. FamCare is a simple helper that keeps your BP and sugar readings in one place. When you check, you send us the number, and we save it.\n\nWe are not a doctor or an ambulance.\n\nIt is your choice, and you can stop at any time by typing STOP.\n\nDo you agree to us saving your readings?", buttons: ["I agree", "I do not agree"] };
  const agreeShare = { from: "famcare", text: "Arun will see every reading you send. If a reading needs quick action, Arun may see it before you confirm the number.\n\nYou can stop this at any time. Type STOP.\n\nDo you agree?", buttons: ["I agree", "I do not agree"] };
  const me = text => ({ from: "parent", text });
  const ask = { buttons: ["Yes", "Wrong number", "Taken earlier"] };
  const chats = {
    consent: { label: "Agreeing", note: "Two separate questions. If Mom says no to either one, FamCare does not start.", messages: [agreeSave, me("I agree"), agreeShare, me("I agree"), { from: "famcare", text: "Thank you, Meena. Now a few short questions, so we compare your readings with the right target for you.\n\n\"Not sure\" is always a fine answer." }, { from: "famcare", text: "Has a doctor told you that you have hypertension (BP)?", buttons: ["Yes", "No", "Not sure"] }] },
    typed: { label: "Typing a reading", note: "Nothing is saved until Mom says yes.", messages: [me("BP 136/84"), { from: "famcare", text: "Thank you. BP 136/84, taken just now.\n\nIs that right?", ...ask }, me("Yes"), { from: "famcare", text: "Saved: BP 136/84. Thank you for checking." }] },
    photo: { label: "Sending a photo", note: "Your parent can send a photo of the meter. FamCare reads the numbers, and your parent checks them before anything is saved.", messages: [{ from: "parent", photo: true, text: "136/84" }, { from: "famcare", text: "We read these numbers from your photo. Please check them carefully." }, { from: "famcare", text: "Thank you. BP 136/84, taken just now.\n\nIs that right?", ...ask }, me("Yes"), { from: "famcare", text: "Saved: BP 136/84. Thank you for checking." }] },
    unclear: { label: "When it’s unclear", note: "FamCare asks. It never guesses.", messages: [me("124"), { from: "famcare", text: "Is 124 your BP or your sugar?", buttons: ["BP", "Sugar"] }, me("Sugar"), { from: "famcare", text: "Was this sugar reading before food or after food?", buttons: ["Before food", "After food", "Not sure"] }, me("Before food"), { from: "famcare", text: "Thank you. Sugar 124 mg/dL, before food, taken just now.\n\nIs that right?", ...ask }, me("Yes"), { from: "famcare", text: "Saved: sugar 124 mg/dL, before food. Thank you for checking." }] },
  };

  const full = { bp, sugar, hba1c: { type: "hba1c", date: "2026-11-04", value: 6.9, how: "From a lab report, confirmed by Mom" }, visit: { date: "2026-12-28", time: "10:30 am" } };
  const none = { bp: [], sugar: [], hba1c: null, visit: null };
  const shift = (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10);
  const older = r => ({ ...r, date: shift(r.date, -41) });
  const scenarios = {
    ready: { label: "Readings only (what families would see first)", view: "page", ...full },
    consent: { label: "Waiting for consent", view: "consent", ...none },
    first: { label: "Waiting for the first reading", view: "first", ...none },
    stale: { label: "No recent readings", view: "page", stale: true, bp: bp.map(older), sugar: sugar.map(older), hba1c: full.hba1c, visit: null },
    incomplete: { label: "Incomplete information", view: "page", incomplete: true, bp: bp.slice(-2), sugar: [{ ...sugar[8], food: "unknown" }], hba1c: null, visit: null },
    loading: { label: "Loading", view: "loading", ...none },
    error: { label: "Connection failed", view: "error", ...none },
    stopped: { label: "Consent withdrawn", view: "stopped", ...none },
    ontarget: { label: "Illustration: On target", view: "page", status: "on", ...full, bp: bpOnTarget },
    attention: { label: "Illustration: Needs attention", view: "page", status: "attention", ...full },
  };
  const faq = [
    ["Does my parent need to install anything?", "Only Telegram, a free chat app like WhatsApp, if they don’t have it already. WhatsApp is coming soon. You open a private web page."],
    ["What does “confirmed” mean?", "FamCare repeats the number back and asks if it’s right. It saves the reading only after your parent says yes. If something is unclear, it asks again instead of guessing."],
    ["Who can see the readings?", "Your parent agrees to share with you by name, and can stop at any time by typing STOP. We’re still deciding how long readings are kept after someone stops. We’ll tell families before they start."],
    ["Does a doctor check the readings?", "No. No doctor looks at readings inside FamCare. The page shows readings beside guideline targets. It won’t suggest what to do until a doctor has approved those messages. Your parent keeps seeing their own doctor."],
    ["Will it warn me in an emergency?", "Please don’t rely on it for that. FamCare shows what your parent has sent. It does not watch over them, and it is not an emergency service. In an emergency, call 108."],
    ["Where is AI used?", "Only to read photos of meters and lab reports. Your parent confirms what it read. AI does not decide what a reading means."],
    ["Can I use it today?", "Yes. Sign up, add your parent, and send them their invitation link. FamCare starts once they agree in Telegram."],
  ];
  globalThis.FAM = { today, faq, parent: "Mom", targets, chats, scenarios, shift };
})();
