// Finds text and controls that cover each other or leave the screen, in every language and many sizes:
// node tests/overlap.mjs [url] [languages, comma separated]
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const url=process.argv[2]??"http://localhost:4322/voila";const langs=process.argv[3]?.split(",")??Object.keys(JSON.parse(readFileSync("src/i18n/app.json","utf8")));
const sizes=[[320,568],[360,640],[360,740],[390,844],[412,915],[600,960],[768,1024],[820,1180],[844,390],[1024,600],[1024,768],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1300]];
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL,args:["--disable-gpu","--disable-3d-apis"]});
const look=()=>{const out=[];const vis=e=>{const s=getComputedStyle(e);return s.visibility!=="hidden"&&s.display!=="none"&&+s.opacity>.05};
 const items=[];
 for(const e of document.querySelectorAll("h1 *,h1,h2,h3,p,a,button,label,summary,small,.orb,figcaption,legend,span,canvas.orb")){
  if(e.closest(".bar,.wall,[aria-hidden=true],.device,noscript")||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
  const own=e.matches("a,button,.orb")||[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());if(!own)continue;
  const r=document.createRange();r.selectNodeContents(e);let rs=e.matches("a.apk,a.zapstore,button,.orb")?[e.getBoundingClientRect()]:[...r.getClientRects()];
  for(const q of rs)if(q.width>2&&q.height>2)items.push([e,q]);
 }
 const name=e=>(e.className?.baseVal??e.className??"")+":"+(e.innerText||e.tagName).slice(0,22).replace(/\n/g," ");
 for(let i=0;i<items.length;i++){const [e,q]=items[i];if(q.left<-1||q.right>innerWidth+1)out.push("OUT "+name(e));
  for(let j=i+1;j<items.length;j++){const [f,p]=items[j];if(e===f||e.contains(f)||f.contains(e))continue;
   const w=Math.min(q.right,p.right)-Math.max(q.left,p.left),h=Math.min(q.bottom,p.bottom)-Math.max(q.top,p.top);
   const m=Math.min(q.height,p.height);if(w>3&&h>Math.max(3,m*.22))out.push(name(e)+" × "+name(f)+" "+Math.round(h)+"px")}}
 return [...new Set(out)]};
let bad=0;
for(const lang of langs){const c=await b.newContext({locale:lang,reducedMotion:"reduce"});const p=await c.newPage();
 await p.goto(`${url}/${lang==="en"?"":lang+"/"}`);
 for(const [w,h] of sizes){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(120);
  const r=await p.evaluate(look);const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  if(r.length||over>0){bad++;console.log(lang,w+"x"+h,over>0?"WIDE "+over:"",r.slice(0,5).join(" ; "))}}
 // the other views of the stage, with the words they show
 for(const view of ["trouble","result"]){await p.evaluate((v)=>{const t=JSON.parse(document.querySelector("#stage-texts").textContent),q=s=>document.querySelector(".stage "+s);
   q("[data-title]").hidden=true;q("[data-ask]").hidden=true;q("[data-status]").classList.toggle("large",v==="trouble");q("[data-watch]").hidden=v==="result";q("[data-get]").hidden=v==="trouble";q("[data-page]").hidden=v==="trouble";
   q("[data-status]").textContent=v==="trouble"?[t.nothing,t.denied,t.failed,t.unsupported].sort((a,b)=>b.length-a.length)[0]:t.result;document.querySelector(".stage").dataset.state=v==="trouble"?"idle":"result"},view);
  for(const [w,h] of [[320,568],[390,844],[844,390],[1024,600],[1440,900]]){await p.setViewportSize({width:w,height:h});await p.waitForTimeout(120);
   const r=await p.evaluate(look);const over=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   if(r.length||over>0){bad++;console.log(lang,view,w+"x"+h,over>0?"WIDE "+over:"",r.slice(0,5).join(" ; "))}}}
 await c.close()}
console.log("bad views:",bad);process.exitCode=bad?1:0;await b.close();
