// Every sentence the parent can see lives here, so wording can be reviewed in one place.
// DRAFT: not yet approved by a doctor. Buttons: at most 3, up to 20 characters (WhatsApp limit).

export type Out = { text: string; buttons?: string[] };

export const say = {
  agreeSave: (parent: string): Out => ({
    text: `Hello ${parent}. FamCare keeps your BP and sugar readings in one place. We are a computer service, not a doctor or an ambulance.\n\nYou send your readings. We save them. You can stop at any time by typing STOP.\n\nDo you agree to us saving your readings?`,
    buttons: ["I agree", "I do not agree"],
  }),
  agreeShare: (child: string): Out => ({
    text: `${child} will see every reading you send.\n\nYou can stop this at any time. Type STOP.\n\nDo you agree?`,
    buttons: ["I agree", "I do not agree"],
  }),
  ready: (): Out => ({ text: "Thank you. You can send your first reading now.\n\nFor example: BP 128/78, or sugar 110 before food." }),
  declined: (): Out => ({ text: "That is fine. We have not saved anything. If you change your mind, type START." }),
  stopped: (): Out => ({ text: "FamCare has stopped. We will not save or share anything new. To begin again, type START." }),
  emergency: (): Out => ({
    text: "If you have chest pain, trouble breathing, sudden weakness, trouble speaking, fainting or a sudden severe headache now: call 108 now. Do not wait for our reply.",
  }),
  confirm: (reading: string): Out => ({
    text: `I have ${reading}.\n\nIs this correct, and taken just now?`,
    buttons: ["Yes", "Wrong number", "Taken earlier"],
  }),
  whichType: (value: number): Out => ({ text: `Is ${value} your BP or your sugar?`, buttons: ["BP", "Sugar"] }),
  bottomMissing: (top: number): Out => ({ text: `BP has two numbers. The top one is ${top}. What is the bottom number?` }),
  food: (): Out => ({ text: "Was this sugar reading before food or after food?", buttons: ["Before food", "After food", "Not sure"] }),
  unit: (): Out => ({ text: "Which of these does your sugar meter show next to the number?", buttons: ["mg/dL", "mmol/L", "Not sure"] }),
  unitNotSure: (): Out => ({ text: "That is fine. Please ask someone nearby to look at the meter, then send the number again. We have not saved it." }),
  unlikely: (shown: string): Out => ({ text: `I could not be sure about ${shown}. Please look at the meter and type it again.\n\nFor example: BP 128/78, or sugar 110 before food.` }),
  retype: (): Out => ({ text: "Please type the correct reading.\n\nFor example: BP 128/78, or sugar 110 before food." }),
  when: (): Out => ({ text: "When was it taken? Tap Yesterday, or type the date, such as 12 Dec.", buttons: ["Yesterday"] }),
  whenUnclear: (): Out => ({ text: "I could not read that date. Please type it like this: 12 Dec." }),
  saved: (reading: string, date?: string): Out => ({ text: `Saved: ${reading}${date ? `, taken on ${date}` : ""}. Thank you.` }),
  hba1cLater: (): Out => ({ text: "We cannot save HbA1c yet. Please keep the report. We will tell you when this is ready." }),
  photoLater: (): Out => ({ text: "We cannot read photos yet. Please type the numbers.\n\nFor example: BP 128/78, or sugar 110 before food." }),
  help: (): Out => ({ text: "Please type your reading.\n\nFor example: BP 128/78, or sugar 110 before food.\n\nFor any health question, please ask your doctor." }),
};
