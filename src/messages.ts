// Every sentence the parent or child can see in a message lives here, so wording can be reviewed in one place.
// DRAFT: not yet approved by a doctor. Buttons: at most 3, up to 20 characters (WhatsApp limit).
import type { Profile, Told } from "./profile.ts";
import { showTest, type Report } from "./photo.ts";

// menu: on Telegram, also show the BP / Sugar / Report buttons that stay under the typing box.
export type Out = { text: string; buttons?: string[]; menu?: boolean };
export const MENU = ["🩺 BP", "🩸 Sugar", "📄 Report"];

// "Your son or daughter" is used when we do not have a name. In the middle of a sentence it starts small.
export const mid = (name: string) => (name.startsWith("Your ") ? "y" + name.slice(1) : name);

const BP_HOW = "To send BP, type it like this:\nBP 128/78", SUGAR_HOW = "To send sugar, type it like this:\nsugar 110 before food";
const how = (p: Profile) => [!(p.bp === "no" && p.diabetes === "yes") && BP_HOW, !(p.diabetes === "no" && p.bp === "yes") && SUGAR_HOW].filter(Boolean).join("\n\n");
// HELP and "did not understand" show both: a parent told "no diabetes" may still check sugar.
const howAll = `${BP_HOW}\n\n${SUGAR_HOW}`;
const TAP = "Or tap BP, Sugar or Report below.";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const example = "For example: BP 128/78, or sugar 110 before food.";
const CALL = "Call 108 if you get chest pain, sudden weakness, or trouble speaking or seeing.";

const yn = (a: "yes" | "no") => (a === "yes" ? "Yes" : "No");
export const say = {
  // Starting and stopping
  notOpen: (): Out => ({ text: "Thank you for writing to FamCare. We are not open yet, so please do not send any readings." }),
  needInvite: (): Out => ({ text: "Hello. This is FamCare. To start, please use the invitation your son or daughter sent you." }),
  agreeSave: (parent: string, child?: string): Out => ({
    text: `Welcome to FamCare, ${parent}.${child ? ` ${child} invited you.` : ""} FamCare is a simple helper that keeps your BP and sugar readings in one place. When you check, you send us the number, and we save it.\n\nWe are not a doctor or an ambulance.\n\nIt is your choice, and you can stop at any time by typing STOP.\n\nDo you agree to us saving your readings?`,
    buttons: ["I agree", "I do not agree"],
  }),
  agreeShare: (child: string): Out => ({
    text: `${child} will see every reading you send. If a reading needs quick action, ${mid(child)} may see it before you confirm the number.\n\nYou can stop this at any time. Type STOP.\n\nDo you agree?`,
    buttons: ["I agree", "I do not agree"],
  }),
  toldCheck: (child: string, t: Told): Out => ({
    text: `${child} (who added you to FamCare) told us:\n\n${[t.bp && `Hypertension (BP): ${yn(t.bp)}`, t.diabetes && `Diabetes (sugar): ${yn(t.diabetes)}`, t.diabetesType && `Diabetes type: Type ${t.diabetesType}`, t.insulin && `Insulin injections: ${yn(t.insulin)}`, t.kidneyHeart && `Kidney or heart disease: ${yn(t.kidneyHeart)}`, t.age && `Age: ${t.age}`].filter(Boolean).join("\n")}\n\nIs that right?`,
    buttons: ["Yes, that's right", "Something is wrong"],
  }),
  // Only the language names are in Tamil. Tamil messages need a native speaker to check them first.
  tamilSoon: (child: string): Out => ({ text: `${child} chose Tamil (தமிழ்) for you. Tamil messages are coming soon. Until then, we will write in English.\n\nTo change your language, type LANGUAGE.` }),
  langAsk: (): Out => ({ text: "Which language would you like FamCare to use?", buttons: ["English", "Tamil (தமிழ்)"] }),
  langSaved: (lang: "en" | "ta"): Out => ({ text: lang === "ta" ? "Thank you. We have noted Tamil (தமிழ்). Tamil messages are coming soon. Until then, we will write in English." : "Thank you. We will write in English." }),
  toldWrong: (): Out => ({ text: "Thank you for telling us. Let us ask you instead." }),
  questionsFirstTold: (parent: string, child: string): Out => ({ text: `Thank you, ${parent}. ${child} told us a few things about your health. Please check them first. Then we have a few short questions, so we compare your readings with the right target for you.\n\n"Not sure" is always a fine answer.` }),
  questionsFirst: (parent: string): Out => ({ text: `Thank you, ${parent}. Now a few short questions, so we compare your readings with the right target for you.\n\n"Not sure" is always a fine answer.` }),
  ready: (parent: string, child: string, p: Profile): Out => ({ menu: true, text: `Thank you, ${parent}. You are all set.\n\n${how(p)}\n\n${TAP}\n\nWe will ask you to check each number before we save it. ${child} will see it too.\n\nType HELP to see this again. If you feel unwell, please call your doctor or visit a clinic.` }),
  help: (p: Profile): Out => ({ menu: true, text: `${howAll}\n\n${TAP}\n\nTo tell us your next doctor visit, type VISIT.\nTo stop reminders, type NO REMINDERS.\nTo change your language, type LANGUAGE.\nTo stop, type STOP.\n\nIf you feel unwell or have a health question, please call your doctor or visit a clinic. In an emergency, call 108.` }),
  thanks: (): Out => ({ text: "Thank you. Please send your next reading when you are ready. Type HELP if you need it." }),
  welcome: (): Out => ({ text: "You are welcome. Take care." }),
  hi: (parent: string, dropped = false): Out => ({ menu: true, text: `Hi ${parent} 👋${dropped ? " We have not saved the last number." : ""} What would you like to send? Tap BP, Sugar or Report below.\n\nYou can also type it, like BP 128/78, or send a photo of your meter.` }),
  askBp: (): Out => ({ text: "Please type your BP, like 128/78. Or send a photo of your BP machine." }),
  askSugar: (): Out => ({ text: "Please type your sugar number, like 140. Or send a photo of your sugar meter." }),
  askReport: (): Out => ({ text: "Please send a photo of your blood test report: the whole page, flat and in good light, with the date showing. A PDF is fine too." }),
  fine: (): Out => ({ text: "Thank you for telling us. Enjoy the rest of your day." }),
  unclear: (p: Profile): Out => ({ menu: true, text: `Sorry, I did not understand that.\n\n${howAll}\n\n${TAP}\n\nFor other help, type HELP. For any health question, please ask your doctor.` }),
  declined: (): Out => ({ text: "That is fine. We have not saved any readings. If you change your mind, type START." }),
  stopped: (child: string): Out => ({ text: `FamCare has stopped. We will not save anything new, and ${mid(child)} can no longer see your readings.\n\nYour saved readings are still here. Would you like us to delete them?`, buttons: ["Delete my readings", "Keep my readings"] }),
  stillStopped: (): Out => ({ text: "FamCare has stopped. We will not save or share anything new. To begin again, type START." }),
  eraseCheck: (): Out => ({ text: "We will delete your readings, health answers and doctor visit date. This cannot be undone.\n\nShall we delete them?", buttons: ["Yes, delete", "No, keep"] }),
  erased: (): Out => ({ text: "Done. We have deleted your readings, health answers and doctor visit date.\n\nThank you for trying FamCare. To begin again one day, type START." }),
  wrongPerson: (): Out => ({ text: "Sorry for the trouble. We have stopped and will not write again." }),

  // One reading
  confirm: (reading: string, date?: string): Out => date
    ? { text: `Thank you. ${cap(reading)}, taken on ${date}.\n\nIs that right?`, buttons: ["Yes", "Wrong number", "Wrong date"] }
    : { text: `Thank you. ${cap(reading)}, taken just now.\n\nIs that right?`, buttons: ["Yes", "Wrong number", "Taken earlier"] },
  whichType: (value: number): Out => ({ text: `Is ${value} your BP or your sugar?`, buttons: ["BP", "Sugar"] }),
  whichTypeLow: (value: number): Out => ({ text: `If ${value} is your sugar and you can swallow, take 3 teaspoons of sugar now. Do not wait for our reply.\n\nIs ${value} your sugar or your BP?`, buttons: ["Sugar", "BP"] }),
  whose: (parent: string): Out => ({ text: `Whose reading is this? We can save only ${parent}'s own readings here.`, buttons: ["Mine", "Someone else's"] }),
  notTheirs: (): Out => ({ text: "Thank you for telling us. We have not saved it. Yours is welcome whenever you check." }),
  bottomMissing: (top: number): Out => ({ text: `BP has two numbers. The top one is ${top}. What is the bottom number?` }),
  food: (): Out => ({ text: "Was this sugar reading before food or after food?", buttons: ["Before food", "After food", "Not sure"] }),
  unit: (): Out => ({ text: "Which of these does your sugar meter show next to the number?", buttons: ["mg/dL", "mmol/L", "Not sure"] }),
  unitNotSure: (): Out => ({ text: "That is fine. Please ask someone nearby to look at the meter, then send the number again. We have not saved it." }),
  unlikely: (shown: string): Out => ({ text: `We may have misread this: ${shown}. Please look at the meter and type it once more.\n\n${example}` }),
  retype: (): Out => ({ text: `No problem. Please type the number again.\n\n${example}` }),
  oldButton: (): Out => ({ text: "That button is from an earlier message, so we did not use it. Please use the buttons on the latest message, or tap BP, Sugar or Report below." }),
  retypeDropped: (): Out => ({ menu: true, text: `Okay, we have not saved that reading. You can send a new one any time. ${TAP}` }),
  when: (): Out => ({ text: "When was it taken? Tap Yesterday, or type the date, such as 12 Dec.", buttons: ["Today", "Yesterday"] }),
  whenUnclear: (): Out => ({ text: "Sorry, we could not read that date. Please type it like this: 12 Dec." }),
  whenNotSure: (): Out => ({ text: "That's fine. We have not saved that reading, so your page stays right. If you remember the day, send it again with the date, such as 12 Dec." }),
  saved: (reading: string, date?: string): Out => ({ text: `Saved: ${reading}${date ? `, taken on ${date}` : ""}. Thank you for checking.` }),
  savedOld: (reading: string, date: string, low: boolean): Out => ({ text: `Please check again now and type the number. If you feel very unwell, call 108.\n\nPlease also tell your doctor today about this reading: ${reading}, taken on ${date}. That was ${low ? "low" : "very high"}.\n\nIt is saved. Thank you for sending it.` }),
  remindReading: (parent: string, child: string, p: Profile): Out => ({ text: `Good morning, ${parent}. Whenever you check your ${p.bp === "no" && p.diabetes === "yes" ? "sugar" : p.diabetes === "no" && p.bp === "yes" ? "BP" : "BP or sugar"} today, please send the numbers here. ${child} likes to see them.\n\nTo stop these reminders, type NO REMINDERS.` }),
  remindVisit: (parent: string, date: string): Out => ({ text: `Good morning, ${parent}. Your doctor visit is tomorrow, ${date}. You could show your doctor the readings you sent us.\n\nWe hope it goes well.` }),
  remindHba1c: (parent: string, date: string): Out => ({ text: `Good morning, ${parent}. Your last HbA1c test was on ${date}. It may be time to ask your doctor about the next one.\n\nWhen you have the report, you can send us a photo of it.` }),
  remindersOff: (): Out => ({ text: "Okay. We will not send reminders. You can still send readings any time. To get reminders again, type REMINDERS ON." }),
  remindersOn: (): Out => ({ text: "Okay. We will send a gentle reminder if we have not had a reading for a few days, before a doctor visit, and when an HbA1c test may be due." }),
  hba1cLater: (): Out => ({ text: "We cannot save an HbA1c number typed here. Please send a photo of the report instead, and we will read it." }),
  photoReading: (): Out => ({ text: "Thank you. We are reading your photo. This takes a few seconds." }),
  photoRead: (): Out => ({ text: "We read these numbers from your photo. Please check them carefully." }),
  reportUnclear: (): Out => ({ text: "Sorry, we could not read this report well enough to save it. Please send a clearer photo of the whole page, flat and in good light, with the date showing." }),
  kept: (): Out => ({ text: "Okay, we have kept everything. FamCare carries on as before." }),
  photoUnclear: (): Out => ({ text: `Sorry, we could not read the numbers clearly. Please type them.\n\n${example}` }),
  reportCheck: (r: Report, date: string): Out => ({ text: `We read this from your report of ${date}:\n\n${r.tests.map(showTest).join("\n")}\n\nIs that right?`, buttons: ["Yes, that's right", "Something is wrong"] }),
  reportSaved: (child: string): Out => ({ text: `Thank you. Saved. ${child} will see these results too. Please talk to your doctor about what they mean for you.` }),
  reportWrong: (): Out => ({ text: "Thank you for checking. We have not saved it. You can send a clearer photo of the report, or a PDF." }),
  photoLater: (): Out => ({ text: `We cannot read photos yet. Please type the numbers.\n\n${example}` }),
  medicine: (): Out => ({ text: "Please ask your doctor before you change any medicine. We cannot advise on medicines or doses.\n\nUntil you speak to them, follow your prescription. If you feel unwell, please call your doctor or visit a clinic." }),

  // Next doctor visit
  visit: (): Out => ({ text: "Do you have a date for your next doctor visit? Please type it, such as 28 Dec.", buttons: ["Not booked yet"] }),
  visitCheck: (date: string): Out => ({ text: `Your next doctor visit is on ${date}. Is this correct?`, buttons: ["Yes", "Wrong date"] }),
  visitSaved: (date: string, child: string): Out => ({ text: `Saved. Your next doctor visit is on ${date}. ${child} will see the date too.` }),
  visitUnclear: (): Out => ({ text: "Sorry, we could not read that date. Please type a coming date, such as 28 Dec.", buttons: ["Not booked yet"] }),
  visitNone: (): Out => ({ text: "That is fine. When you have a date, type VISIT." }),

  // After a routine reading (rules B4 to B8, N1, S5 to S9)
  onTarget: (reading: string, target: string): Out => ({ text: `Saved: ${reading}. This reading is within your target (${target}).\n\nIf you feel unwell, call your doctor, whatever the number says.` }),
  checkTomorrow: (reading: string, target: string, bp: boolean): Out => ({ text: `Please check once more tomorrow.${bp ? " Sit and rest for 5 minutes before you check." : ""} If you feel unwell, call your doctor.\n\nSaved: ${reading}. Your target is ${target}. One reading is only one reading, and it can go up for many reasons. Thank you for checking.` }),
  planVisit: (reading: string, what: string, above: number, days: number): Out => ({ text: `Please plan a visit to your doctor.\n\nYour ${what} was above target on ${above} of the last ${days} days you checked. Because you kept checking, your doctor has something clear to look at.\n\nUntil then, keep taking your medicines as your doctor told you.\n\nSaved: ${reading}.` }),
  doctorThisWeek: (reading: string): Out => ({ text: `Please see your doctor this week. This reading is high: ${reading}.\n\nIt is worth going even if you feel fine, because hypertension often gives no signs. Your doctor can tell you what to do next.\n\n${CALL}\n\nYour reading is saved. Thank you for checking.` }),
  doctorTomorrow: (reading: string): Out => ({ text: `Please see your doctor today or tomorrow. Your ${reading} has a very high bottom number.\n\nPlease go even if you feel fine, because hypertension often gives no signs.\n\n${CALL}\n\nYour reading is saved. Thank you for checking.` }),
  askDoctorToCheck: (reading: string): Out => ({ text: `Please ask your doctor to check your BP when you can.\n\nSaved: ${reading}. One reading cannot tell us what this means, and your doctor can. Thank you for checking.` }),
  closeToLow: (reading: string): Out => ({ text: `Please check again in 15 minutes. Your ${reading} is close to low.\n\nIf it goes under 70, take 3 teaspoons of sugar.\n\nWe have saved this reading.` }),
  afterLow: (reading: string): Out => ({ text: `Thank you. Your ${reading} is no longer low. We have saved it.\n\nEat your next meal on time. Tell your doctor about the low reading at your next visit.\n\nIf you feel unwell again, check your sugar again.` }),
  lowTwice: (n: number): Out => ({ text: `Please call your doctor this week. Your sugar was low on ${n} days in the last 4 weeks.\n\nDo not change your medicines on your own.` }),

  // Warning signs, at any reading or none
  emergency: (): Out => ({
    text: "Call 108 now. Tell them what is happening and where you are.\n\nDo not wait for our reply. If 108 does not connect, call 112.\n\nIf someone cannot wake or swallow, or is having fits, give nothing by mouth.",
    buttons: ["I called 108", "I cannot call", "Sent by mistake"],
  }),
  byMistake: (): Out => ({ text: "All right. If you get chest pain, trouble breathing, sudden weakness, or trouble speaking or seeing, call 108 at once." }),
  anySigns: (): Out => ({ text: "Call 108 now if you have chest pain, trouble breathing, sudden weakness, or trouble speaking or seeing.\n\nDo you have any of these now?", buttons: ["Yes", "No"] }),
  noSigns: (p: Profile): Out => ({ text: `Please call your doctor today and tell them how you feel.${p.diabetes === "no" ? "" : "\n\nIf you have a sugar meter, please check your sugar now and type the number."}` }),
  distress: (): Out => ({ text: "Please call Tele-MANAS now on 14416. It is free, day and night, and you can talk to a person.\n\nIf you might hurt yourself, call 108 or 112 now.\n\nYou do not have to face this alone. Please ask someone to sit with you." }),
  needHelp: (child: string): Out => ({ text: `Call 108 now if you are very weak, confused, or getting worse.\n\nPlease also call ${mid(child)}, or someone near you.`, buttons: ["I called 108", "I cannot call"] }),
  cannotCall: (child: string): Out => ({ text: `Please ask anyone near you to call 108 now. Call ${mid(child)} if you can.\n\nUnlock your door and sit down.` }),
  noted: (): Out => ({ text: "Thank you. Please keep your phone near you. If you get worse, call 108." }),

  // Urgent readings: sent before the number is confirmed
  veryHighBp: (reading: string): Out => ({ text: `Call 108 now if you have any of these:\n• Chest pain or trouble breathing\n• Headache, dizziness or confusion\n• Trouble seeing, speaking or swallowing\n• Sudden weakness\n\nYour ${reading} is very high.\n\nDo you have any of these now?`, buttons: ["Yes", "No", "Wrong number"] }),
  veryHighBpSign: (reading: string): Out => ({ text: `Call 108 now. Say: "My ${reading.replace(" ", " is ")} and I feel unwell."\n\nUnlock your door and sit down. Do not travel alone.`, buttons: ["I called 108", "I cannot call"] }),
  veryHighBpNoSign: (reading: string): Out => ({ text: `Call your doctor today. Your ${reading} is very high, even if you feel fine.\n\nIf you cannot reach your doctor, go to a clinic or hospital today. Do not take extra tablets unless your doctor tells you.\n\nCall 108 if you get any of the signs we listed.` }),
  lowBp: (reading: string): Out => ({ text: `Please sit or lie down. Your ${reading} is low.\n\nCall 108 if you have fainted, have chest pain, or cannot stand.\n\nDo you feel dizzy or faint now?`, buttons: ["Yes", "No", "Wrong number"] }),
  lowBpSign: (reading: string): Out => ({ text: `Stay sitting or lying down, and call your doctor now. Tell them your ${reading.replace(" ", " is ")} and you feel dizzy.\n\nIf you faint, get worse or cannot reach your doctor, call 108.`, buttons: ["I called doctor", "I need help"] }),
  lowBpNoSign: (reading: string): Out => ({ text: `Call your doctor today. Tell them your ${reading} is low.\n\nStand up slowly. Do not stop or change your tablets unless your doctor tells you.` }),
  veryHighSugar: (reading: string): Out => ({ text: `Go to hospital now if you have any of these:\n• Vomiting or stomach pain\n• Fast breathing\n• Confusion\n• You missed your insulin, if you take it\n\nCall 108 if you cannot travel. Your ${reading} is very high.\n\nDo any of these apply to you now?`, buttons: ["Yes", "No", "Wrong number"] }),
  veryHighSugarSign: (): Out => ({ text: "Go to hospital now. Take your meter and medicines with you.\n\nDo not go alone. If you cannot travel, call 108.", buttons: ["I am going", "I need help"] }),
  veryHighSugarNoSign: (reading: string): Out => ({ text: `Call your doctor today. Your ${reading} is very high.\n\nDo not change your insulin or tablets on your own.\n\nIf you start vomiting, breathing fast or feeling confused, go to hospital at once.` }),
  lowSugar: (reading: string, again: boolean, others = false): Out => ({ text: `If you can swallow, take 3 teaspoons of sugar ${again ? "again " : ""}now. You can mix it in water.\n\nYour ${reading} is ${again ? "still " : ""}low. Please do this even if you feel fine, then sit down.\n\nIf someone cannot wake or swallow, or is having fits, give nothing by mouth. Call 108.${others ? "\n\nYou sent more than one number. Please send the others later." : ""}`, buttons: ["I took sugar", "I need help", "Wrong number"] }),
  lowSugarHospital: (reading: string): Out => ({ text: `Go to the nearest hospital or health centre now. Your ${reading} is still low after taking sugar.\n\nDo not go alone. If you cannot travel, call 108.`, buttons: ["I am going", "I need help"] }),
  tookSugar: (): Out => ({ text: "Thank you. That was the right thing to do.\n\nPlease stay sitting. In 15 minutes we will ask you to check your sugar again." }),
  recheck: (): Out => ({ text: "Please check your sugar again now, and type the number.\n\nFor example: sugar 92.", buttons: ["I cannot check", "I need help"] }),
  stillUnwell: (): Out => ({ text: "Do you still feel shaky, sweaty, weak or confused?", buttons: ["Yes", "No", "Not sure"] }),
  takeSugarAgain: (): Out => ({ text: "If you can swallow, take 3 teaspoons of sugar again now.\n\nIf you do not feel better in 15 minutes, go to the nearest hospital or health centre. If you cannot travel, call 108.", buttons: ["I need help"] }),
  stayWithSomeone: (child: string): Out => ({ text: `Please call ${mid(child)} and stay on the phone. Check your sugar as soon as you can, and type the number.` }),
  retypeUrgent: (): Out => ({ text: "Please type the correct number now. If you feel unwell, do not wait for us. Call 108." }),
};

// What the child is told. In this build these appear on the child's page only. No WhatsApp alert is sent.
export const tell = {
  unwell: (p: string) => `Call ${p} now. They told us they feel very unwell. Please make sure 108 has been called.`,
  byMistake: (p: string) => `Please check on ${p}. They say the message about feeling very unwell was sent by mistake.`,
  distress: (p: string) => `Call ${p} now and stay on the phone. They are having a very hard time and need someone with them.`,
  old: (p: string, r: string, date: string) => `Help ${p} tell their doctor today. Their ${r} on ${date} needs attention. We asked them to check again now.`,
  cannotCall: (p: string) => `Call ${p} now. They told us they cannot call 108. Please call 108 for them and give their address.`,
  asked: (p: string) => `Call ${p} now. They asked for help.`,
  stillLow: (p: string, r: string) => `Call ${p} now. They need to go to a hospital or health centre. Their ${r} is still low after taking sugar.`,
  low: (p: string, r: string) => `Call ${p} now. Their ${r} is low. Ask them to take 3 teaspoons of sugar if they can swallow. If they cannot wake or swallow, or have fits, they need 108 and nothing by mouth.`,
  bpSign: (p: string, r: string) => `Call ${p} now. Their ${r} is very high and they feel unwell. We told them to call 108. Please make sure someone has called.`,
  bpNoSign: (p: string, r: string) => `Call ${p} and help them speak to a doctor today. Their ${r} is very high. They say they have no warning signs.`,
  lowBpSign: (p: string, r: string) => `Call ${p} now. Their ${r} is low and they feel dizzy or faint. If they fainted or cannot stand, they need 108.`,
  lowBpNoSign: (p: string, r: string) => `Help ${p} speak to their doctor today. Their ${r} is low. They say they are not dizzy.`,
  sugarSign: (p: string, r: string) => `Call ${p} now. They need to go to hospital. Their ${r} is very high and they have a warning sign. If they cannot travel, 108 must be called.`,
  sugarNoSign: (p: string, r: string) => `Call ${p} and help them speak to a doctor today. Their ${r} is very high. They say they have no warning signs.`,
  noReply: (p: string, r: string) => `Call ${p} now. They sent ${r} and have not replied to our message.`,
  noRecheck: (p: string) => `Call ${p} now. Their sugar was low, and they have not sent a new reading.`,
  undelivered: (p: string) => `Please call ${p}. Our last message may not have reached them.`,
  wrongNumber: (p: string) => `${p} says the last number was wrong. We have asked for the correct one.`,
  week: (p: string, r: string) => `Help ${p} see a doctor this week. Their ${r} is high.`,
  tomorrow: (p: string, r: string) => `Call ${p} today and help them see a doctor today or tomorrow. Their ${r} has a very high bottom number.`,
  planVisit: (p: string, what: string, above: number, days: number) => `Help ${p} book a doctor visit. Their ${what} was above target on ${above} of the last ${days} days they checked.`,
  lowTwice: (p: string, n: number) => `Help ${p} call their doctor this week. Their sugar was low on ${n} days in the last 4 weeks.`,
  recovered: (p: string, r: string) => `${p}'s ${r} is no longer low.`,
};
