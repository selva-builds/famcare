// Which dates make a sugar typed during "When was it taken?" get lost. Run: node qa/tools/conv-when-sugar-probe.mjs
import { Practice } from "../../src/practice.ts";
const at = s => Date.parse(`${s}T04:00:00Z`);
const TOLD = { bp: "yes", diabetes: "yes", diabetesType: "2", insulin: "no", age: 64 };
const ready = () => { const p = new Practice("Mom","Asha",at("2026-12-29"),TOLD).say("Hi","I agree","I agree","Yes, that's right","Hypertension","No"); if (p.chat.step.at!=="ready") p.say("No"); p.say("BP 120/80","Yes"); if (p.chat.step.at==="visit") p.say("Not booked yet"); p.saved=[]; return p; };
const lost = [], kept = [];
for (const first of ["BP 128/78 on 5 Jan", "BP 128/78 on 31 Feb"]) for (const d of [1,2,3,5,9,10,12,15,18,19,20,25,28]) for (const tail of [`on ${d} Dec`, `${d}/12`]) {
  const p = ready().say(first, `sugar 110 fasting ${tail}`);
  for (let i=0;i<8;i++){ const s=p.chat.step.at; if(s==="confirm")p.say("Yes"); else if(s==="food")p.say("Before food"); else if(s==="when")p.say("yesterday"); else if(s==="urgent"||s==="signs")p.say("No"); else break; }
  (p.saved.some(s => s.reading.type === "sugar" && s.reading.value === 110) ? kept : lost).push(`${first} + 'sugar 110 fasting ${tail}'`);
}
console.log("LOST", lost.length, JSON.stringify(lost)); console.log("kept", kept.length);
