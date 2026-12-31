// Fills "Add your parent" on the local build (posts to the TEST copy), pictures the ready screen, then removes the made-up family.
// The private key and invitation code are hidden in the picture and never printed or written.
// node qa/tools/add-ready.mjs <outdir> [widths]   (needs the site on http://localhost:4322)
import { spawn, execFileSync } from "node:child_process";
const [, , out, ws = "390,1280"] = process.argv;
const fill = `(async()=>{const f=document.querySelector("#add form"),set=(n,v)=>{const e=f.elements[n];if(e instanceof RadioNodeList){const r=[...e].find(r=>r.value===v);r.checked=true;r.dispatchEvent(new Event("change",{bubbles:true}))}else e.value=v};
set("child","QA Test Arun");set("who","mom");await new Promise(r=>setTimeout(r,50));set("p0-parent","QA Test Mom");set("p0-age","66");set("p0-bp","yes");set("p0-diabetes","no");if(f.elements["p0-kidneyHeart"])return "KIDNEY QUESTION STILL ON FORM";set("p0-lang","en");
f.requestSubmit();for(let i=0;i<100&&!document.querySelector(".done");i++)await new Promise(r=>setTimeout(r,150));if(!document.querySelector(".done"))return "NOTDONE "+(document.querySelector(".formerr")?.textContent||"");
const k=(document.querySelector("#pg").textContent.match(/#([0-9a-f]{64})/)||[])[1];
document.querySelectorAll("code").forEach(c=>c.textContent=c.textContent.replace(/[0-9a-f]{64}/,"(hidden key)").replace(/start=\\S+/,"start=(hidden code)"));
document.querySelectorAll("a[href]").forEach(a=>{if(/#[0-9a-f]{64}|start=/.test(decodeURIComponent(a.href)))a.href="#hidden"});return "KEY:"+k})()`;
let removed = 0;
for (const w of ws.split(",")) {
  const res = await new Promise(r => { let b = ""; const p = spawn("node", ["qa/tools/screens.mjs", out, w, "http://localhost:4322/add.html::" + fill]); p.stdout.on("data", d => b += d); p.stderr.on("data", d => b += d); p.on("exit", () => r(b)); });
  const key = res.match(/KEY:([0-9a-f]{64})/)?.[1];
  console.log(res.replace(/[0-9a-f]{64}/g, "(hidden)").trim());
  if (key) { execFileSync("npx", ["convex", "run", "families:remove", JSON.stringify({ childPageKey: key })], { stdio: "ignore" }); removed++; console.log(`made-up family for width ${w} removed from the test copy`); }
  else console.log(`width ${w}: no family was made (nothing to remove)`);
}
console.log("families removed:", removed);
