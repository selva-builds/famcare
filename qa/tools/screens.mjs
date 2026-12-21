// node qa/tools/screens.mjs <outdir> <width,width> <path> <path>...   (path may end with ::js to run before the picture)
import {spawn} from "node:child_process";import {tmpdir} from "node:os";import {writeFileSync,mkdirSync,mkdtempSync} from "node:fs";
const [,,out,ws,...paths]=process.argv,dir=out.startsWith("/")?out:process.cwd()+"/"+out;mkdirSync(dir,{recursive:true});
const prof=mkdtempSync(tmpdir()+"/qa-chrome-");
const ch=spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",["--headless=new","--remote-debugging-port=0","--user-data-dir="+prof,"--hide-scrollbars","about:blank"],{stdio:["ignore","ignore","pipe"]});
const url=await new Promise((r,j)=>{let b="";ch.stderr.on("data",d=>{b+=d;const m=b.match(/ws:\/\/\S+/);if(m)r(m[0])});ch.on("exit",()=>j(new Error("chrome exit "+b)))});
const sock=new WebSocket(url);await new Promise(r=>sock.onopen=r);let id=0;const p={},on={};
sock.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){p[m.id]?.(m.error?{err:m.error}:m.result);delete p[m.id]}else on[m.sessionId]?.(m)};
const send=(method,params={},sessionId)=>new Promise(r=>{p[++id]=r;sock.send(JSON.stringify({id,method,params,sessionId}))});
const AUDIT=`(()=>{const R=[],vis=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>1&&r.height>1&&c.visibility!=="hidden"&&!e.closest(".vh,.skip,.pbar")};
const lum=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},rgb=s=>s.match(/[\\d.]+/g).map(Number);
const sel=e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==="string"?"."+e.className.trim().split(/\\s+/).join("."):"");
if(document.documentElement.scrollWidth>innerWidth)R.push("OVERFLOW "+document.documentElement.scrollWidth+" "+[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>innerWidth+1&&!e.closest(".tablewrap")).slice(0,3).map(sel).join(" "));
for(const e of document.querySelectorAll("html,body,body *")){if(e.closest("svg"))continue;const c=getComputedStyle(e),b=rgb(c.backgroundColor);if((b[3]??1)>0&&!(b[0]===255&&b[1]===255&&b[2]===255)&&!e.matches(".btn"))R.push("BG "+sel(e)+" "+c.backgroundColor);if(c.backgroundImage!=="none")R.push("BGIMG "+sel(e))}
const seen=new Set;for(const e of document.querySelectorAll("body *")){if(!vis(e)||![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const c=getComputedStyle(e),svg=!!e.closest("svg"),f=rgb(svg?c.fill:c.color),bg=e.closest(".btn")?rgb(getComputedStyle(e.closest(".btn")).backgroundColor):[255,255,255],a=lum(f.slice(0,3)),b=lum(bg.slice(0,3)),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05),s=parseFloat(c.fontSize),need=s>=24||(s>=18.66&&+c.fontWeight>=700)?3:4.5;if(k<need&&!seen.has(sel(e))){seen.add(sel(e));R.push("CONTRAST "+k.toFixed(2)+" "+sel(e))}if(s<12.4)R.push("TINY "+s+" "+sel(e))}
for(const e of document.querySelectorAll("a,button,input,select,summary")){if(!vis(e))continue;const r=e.getBoundingClientRect();if(r.height<43.5&&!e.closest("p"))R.push("SMALL "+sel(e)+" "+Math.round(r.width)+"x"+Math.round(r.height))}
for(const i of document.querySelectorAll("input"))if(!i.labels.length)R.push("NOLABEL "+i.id);const hs=[...document.querySelectorAll("h1")].length;if(hs!==1)R.push("H1 count "+hs);
const ids=[...document.querySelectorAll("[id]")].map(e=>e.id),dup=ids.filter((x,i)=>ids.indexOf(x)!==i);if(dup.length)R.push("DUPID "+dup);
for(const a of document.querySelectorAll("a[href^='#']"))if(!document.querySelector(a.getAttribute("href")))R.push("DEADLINK "+a.getAttribute("href"));
return [...new Set(R)]})()`;
const jobs=paths.flatMap(x=>ws.split(",").map(w=>[x,+w]));let bad=0;
async function one([spec,w]){const [path,js]=spec.split("::"),{targetId}=await send("Target.createTarget",{url:"about:blank"}),{sessionId:s}=await send("Target.attachToTarget",{targetId,flatten:true});
const errs=[];let loaded;const load=new Promise(r=>loaded=r);on[s]=m=>{if(m.method==="Runtime.exceptionThrown")errs.push(m.params.exceptionDetails.exception?.description??"error");if(m.method==="Page.loadEventFired")loaded();if(m.method==="Network.responseReceived"&&m.params.response.status>=400)errs.push(m.params.response.status+" "+m.params.response.url)};
const ev=async x=>{const r=await send("Runtime.evaluate",{expression:x,returnByValue:true,awaitPromise:true},s);if(r.exceptionDetails)errs.push("EV "+(r.exceptionDetails.exception?.description??""));return r.result?.value};
for(const m of ["Page.enable","Runtime.enable","Network.enable"])await send(m,{},s);const h=w<700?800:900;await send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:w<700},s);
if(process.env.RM)await send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]},s);
await send("Page.navigate",{url:(path.startsWith("http")?"":"http://localhost:4321/designs/")+path},s);await load;
const settle="document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>Promise.allSettled(document.getAnimations().filter(a=>a.effect.getComputedTiming().iterations!==Infinity&&!(a.timeline instanceof (window.ScrollTimeline??class{}))).map(a=>a.finished)).then(()=>r(1))))))";
await ev(settle);let said;if(js){said=await ev(js);await ev(settle)}
const A=await ev(AUDIT)??["audit failed"],H=await ev("document.documentElement.scrollHeight");const name=spec.replace(/\W+/g,"_").slice(0,70)+"_"+w;
if(!process.env.NOPIC){const full=process.env.FOLD?h:H;const r=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:!process.env.FOLD,clip:{x:0,y:process.env.FOLD?await ev("scrollY"):0,width:w,height:Math.min(full,16000),scale:1}},s);if(r.data)writeFileSync(`${dir}/${name}.png`,Buffer.from(r.data,"base64"));else errs.push("no picture")}
const all=[...errs.map(e=>"ERROR "+e),...A];bad+=all.length;console.log(`${name} h=${H}${said!==undefined?" -> "+JSON.stringify(said):""}${all.length?"\n   "+all.join("\n   "):" ok"}`);await send("Target.closeTarget",{targetId})}
try{await Promise.all(Array.from({length:4},async()=>{while(jobs.length)await one(jobs.shift())}));console.log("problems:",bad)}finally{sock.close();ch.kill()}
