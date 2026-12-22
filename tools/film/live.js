// On the order — one real Chrome recording. No screenshots or hand-drawn panel.
// Screen samples, cursor, camera, sound effects and captions use a single monotone time map.
import {art,put,begin,ribbon,mascot,finish,filmGate} from './stage.js';
import {type,box,text,icon,dot,gradient,sans,pointer,ping} from './art.js';
import {end} from './end.js';

const {marks:m,frames,mouse,width:W,height:H}=await (await fetch('/track.json')).json();
const endBeat=148,beatSeconds=60/144;
const beats={
  start:0,question:2,launch:6,opened:7.75,view:9,inspect:10.5,picker:12,customer:16,readonly:19,chain:26,
  security:32,people:34,marc:37,denied:39.7,try:48,simulated:49,rights:49.08,discard:57,reset:58.6,
  rpc:60,webread:62,body:62.9,send:64.4,answer:65.3,profile:70.5,grant:72,diagnosis:73.4,
  source:78,repeat:84,sql:87,statement:88.3,code:96,python:97.6,editor:99,typed:105,
  run:106.5,discount:107.5,record:116,fields:117,filter:118.6,total:123,details:124.4,
  modes:131,full:133,expanded:134.6,escape:144,minimize:145.7,end:147.9,
};
const track=Object.entries(beats).filter(([name])=>m[name]).map(([name,beat])=>({name,beat,...m[name]}));
window.clicks=track.filter(p=>p.click);
// Keep track of the unedited source clock between actions. Extend only settled
// results; stretching the approach to a click makes the cursor creep over the text.
const timeline=[];
const linger=new Set(['readonly','chain','denied','rights','answer','diagnosis','source','statement','discount','details','expanded']);
for(const [i,p] of track.entries()){
  timeline.push(p);
  const q=track[i+1];
  if(!q)break;
  if(q.time<p.time||q.beat<=p.beat)throw Error('Out of sequence: '+q.name);
  if(linger.has(p.name)){
    const extra=q.beat-p.beat-(q.time-p.time)/(1000*beatSeconds);
    if(extra>.12){
      const rest=Math.min(180,(q.time-p.time)*.28);
      const beat=p.beat+rest/(1000*beatSeconds);
      // Move the pause after scrolling to before it, while the blocking rule is legible.
      const idle=p.name==='denied'&&q.time-p.time>2500?750:0;
      const resume=beat+extra+idle/(1000*beatSeconds);
      timeline.push({beat,time:p.time+rest},{beat:resume,time:p.time+rest});
      if(idle){
        const cut=resume+(1260-rest)/(1000*beatSeconds);
        timeline.push({beat:cut,time:p.time+1260},{beat:cut,time:p.time+1260+idle});
      }
    }
  }
}
const clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),fraction=(x,a,b)=>clip((x-a)/(b-a));
const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t),E=(x,a,b)=>smooth(fraction(x,a,b));
const bell=(t,c,w)=>Math.exp(-(((t-c)/w)**2));
// CDP can finish encoding a smaller frame ahead of its predecessor. Sort by presentation
// time, not arrival. When the iframe resizes, Chrome can defer its first complete repaint
// until the next input. Cut past the torn resize frames to the recorded full-screen hold.
const samples=frames.map((time,id)=>({time,id})).sort((a,b)=>a.time-b.time);
const wide=samples.findIndex(p=>p.time>=m.expanded.time);
const fullIn=beats.full+.48,fullOut=beats.escape+.15;
let resize;
if(wide>0 && samples[wide].time-samples[wide-1].time>1200 &&
   Math.abs(samples[wide].time-m.escape.time)<80 && samples[wide-1].time<m.full.time+400){
  resize={after:samples[wide].id};
  samples[wide].time=samples[wide-1].time+2;
}
function between(seq,point,key){
  const i=seq.findLastIndex(p=>key(p)<=point);
  const a=seq[Math.max(i,0)],b=seq[Math.min(i+1,seq.length-1)];
  return [a,b,a===b||key(b)===key(a)?0:fraction(point,key(a),key(b))];
}
function sample(time){
  const [a,b,v]=between(mouse,time,k=>k[0]);
  const i=(samples.findLast(p=>p.time<=time)??samples[0]).id;
  return {time,i,x:mix(a[1],b[1],v),y:mix(a[2],b[2],v)};
}
const plate=filmGate();
let active=-1;
async function expose(i){
  if(i===active)return;
  const response=await fetch('/live/'+i+'.jpg');
  if(!response.ok)throw Error('Missing video frame '+i);
  const pic=await createImageBitmap(await response.blob());
  if(pic.width*H!==pic.height*W)throw Error('Unexpected aspect ratio');
  plate.update(pic);pic.close();active=i;
}

// Fixed compositions, not a mouse-following camera. Each row is an interval
// [first beat, last beat, pixels per CSS pixel, top of the crop, right edge].
// Only the gaps travel. In particular there is no re-centring for Send → Response,
// the simulation, the code editor → dry-run result, or an individual tab click.
const wideScale=858/H;
const shots=[
  [0,16.4,wideScale,0],                     // keep form + picker together
  [20.7,28.55,2.22,301],                   // rule and view stack
  [31.9,37.2,2.22,82],                     // change user
  [40.35,54.9,2.22,264],                   // denial, Try and its result in one frame
  [58.7,62.1,2.22,82],                     // RPC tab & list
  [65,72.14,1.56,237],                     // replay, response & profiling prompt together
  [76.1,87.05,2.54,399],                   // Python file:line and repeated queries
  [89.6,95.4,2.54,468],                    // expanded SQL
  [95.4,116.05,2.14,109],                  // cut to editor; no racing back up the SQL stack
  [119.9,128.1,2.14,305],                  // saved amount and its dependencies
  [131,fullIn,2.14,60],                    // window menu
  [fullIn,fullOut,1.47,0],                 // cut on actual window mode changes
  [fullOut,endBeat,wideScale,0],
];
function lens(b){
  const i=shots.findLastIndex(row=>row[0]<=b);
  const [,stop,s0,y0,right0=W]=shots[i];
  const [start,,s1,y1,right1=W]=shots[i+1]??shots[i];
  // Minimum-jerk interpolation: zero velocity and acceleration on both ends.
  const t=stop>=start?0:fraction(b,stop,start),u=t**3*(10+t*(-15+6*t));
  const s=mix(s0,s1,u),w=Math.min(1824,W*s),h=858,cw=w/s,ch=h/s;
  const left=clip(mix(right0,right1,u)-cw,0,W-cw),top=clip(mix(y0,y1,u),0,H-ch);
  const project=(x,y)=>[(x-left)*s,(y-top)*s];
  return {w,h,s,project,region:[left/W,top/H,cw/W,ch/H]};
}

const chapters=[
  [0,'View','view','#8af7e1',[.42,.23,.86]],
  [beats.security,'Security','security','#ffb59d',[.93,.28,.38]],
  [beats.rpc,'RPC','rpc','#91cbff',[.16,.37,.96]],
  [beats.profile,'Perf','perf','#75fed6',[.05,.62,.52]],
  [beats.code,'Code','code','#ffe697',[.91,.43,.12]],
  [beats.record,'Record','record','#e9b6ff',[.71,.24,.95]],
];
const captions=[
  [0,'Why is Customer read-only?'],
  [5.1,'Open Odoo Debug on the order.'],
  [10.5,'Pick Customer on the form.'],
  [18.9,'The order is confirmed, so Customer is locked.'],
  [25.7,'See which views touch the field.'],
  [31.3,'Why can’t Marc open this order?'],
  [39.5,'The Personal Orders rule blocks him.'],
  [46.4,'Try a group without granting it.'],
  [50.5,'Read access in simulation only.'],
  [59.4,'Replay the web_read call.'],
  [69.7,'Profile that same request.'],
  [75.1,m.diagnosis.repeats?'One query ran '+m.diagnosis.repeats+' times. Here’s the Python line.':'See where the request spent its time.'],
  [83.8,'Open the repeated SQL statement.'],
  [95.5,'What would a 10% discount change?'],
  [102.6,'Test the discount with Dry run.'],
  [107.8,'Preview: $1,535.40. No changes saved.'],
  [115.8,'Check the saved total in Fields.'],
  [123.2,'Still $1,706.00.'],
  [130.2,'Go full screen to trace the calculation.'],
  [135.5,'See what feeds the total and what it affects.'],
  [143.4,'All without leaving the order.'],
];
function chrome(b,i,accent,a){
  const veil=art('header veil',1920,102,(g,w,h)=>{
    g.fillStyle=gradient(g,0,0,0,h,'#0b081be0','#0b081bc8','#0b081b40');
    g.fillRect(0,0,w,h);
  },1);
  put(veil,960,51,{a});
  const bar=art('navigation'+i,1830,89,g=>{
    text(g,'Odoo Debug',80,43,43,'#fff',710,sans,'left',-.028);
    const X=[588,763,997,1167,1347,1538];
    for(let j=0;j<chapters.length;j++){
      const [,name,symbol]=chapters[j];
      const x=X[j],on=i===j,color=on?'#150d24':'#d6cde4';
      const w=[163,222,158,168,179,207][j];
      if(on)box(g,x,11,w,63,32,accent);
      icon(g,symbol,x+39,42,30,color);
      text(g,name,x+65,42,31,color,on?710:540,sans,'left',-.015);
    }
  },1.6);
  put(bar,960,54,{a});
  mascot(78,53,56,{a,shadow:0,depth:4,ry:5*Math.sin(b*.52)});
  const idx=captions.findLastIndex(c=>c[0]<=b);
  const [start,caption]=captions[idx];
  const next=captions[idx+1]?.[0]??endBeat;
  const u=E(b,start,start+.29),v=E(b,next-.23,next);
  type(caption,960,1020+(1-u)*21-v*18,49,'#fff',{a:(idx?u:1)*(1-v)*a},620,-.016);
  const progress=art('progress'+i,124,6,(g,w,h)=>{
    g.fillStyle=accent;g.fillRect(0,0,w,h);
  },1);
  const w=b*1920/endBeat;
  if(w>1)put({...progress,w},w/2,1076,{a});
}
// One focus at a time. The rectangle stays with the answer, not the cursor.
const spots=[
  [1.25,4.78,'question',165,244,270,35],
  [9.95,12,'picker',m.picker.x,m.picker.y,35,35],
  [20.25,25.58,'readonly'],
  [25.7,28.55,'chain'],
  [40.1,45.25,'denied'],
  [49.79,54.9,'rights'],
  [65.25,69.92,'answer'],
  [75.5,83.55,'diagnosis'],
  [89.52,95.03,'statement'],
  [107.85,115.08,'discount'],
  [124.21,128,'total'],
  [135,143.57,'expanded'],
];
// Lens and focus in viewport coordinates. No value or result is composited over the recording.
function focus(b,cam){
  const s=spots.find(([start,stop])=>start<=b&&b<stop);
  if(!s)return {};
  const [start,stop,name,x=m[name].x,y=m[name].y,w=m[name].w,h=m[name].h]=s;
  const [l,t]=cam.project(x-w/2,y-h/2);
  const color=name==='denied'?[.98,.20,.26]:[.22,.08,.9];
  const pad=4*cam.s;
  return {focus:[l-pad,t-pad,w*cam.s+pad*2,h*cam.s+pad*2],highlight:[...color,.60*E(b,start,start+.54)*(1-E(b,stop-.5,stop))]};
}
function cursor(b,input,cam,a){
  if(a<=0)return;
  const [x,y]=cam.project(input.x,input.y);
  const dx=960-cam.w/2+x,dy=533-cam.h/2+y;
  const visible=E(Math.min(x,y,cam.w-x,cam.h-y),6,54);
  const event=window.clicks.findLast(e=>e.beat<=b);
  const hit=event?bell(b,event.beat,.112):0;
  const size=(.67+.075*cam.s)*(1-.22*hit);
  const movement=mouse.findLast(t=>t[0]<=input.time);
  const wait=input.time-movement[0];
  const active=Math.max(0,...window.clicks.map(c=>1-E(Math.abs(b-c.beat),.33,.67)));
  const quiet=Math.max(0,...spots.map(([u,v])=>E(b,u,u+.65)*(1-E(b,v-.4,v))));
  const alpha=a*visible*(1-(1-active)*Math.max(quiet,E(wait,320,720)));
  if(event){
    const u=(b-event.beat)/.82;
    if(u>=0&&u<1){
      const [cx,cy]=cam.project(event.x,event.y);
      const px=960-cam.w/2+cx,py=533-cam.h/2+cy;
      if(px>50&&px<1870&&py>105&&py<962){
        ping(px,py,u,'#8441ed');
      }
    }
  }
  const halo=art('halo',142,142,g=>{
    dot(g,71,71,67,'#812fff23');
    g.beginPath();g.arc(71,71,65,0,Math.PI*2);g.strokeStyle='#6f36d84f';g.lineWidth=2;g.stroke();
  },2);
  put(halo,dx,dy,{s:size*.82,a:alpha});
  pointer(dx,dy,{s:size,a:alpha});
}
async function film(t){
  const b=t/beatSeconds;
  if(b>=endBeat)return end(b-endBeat+112,true);
  const [p,q,u]=between(timeline,b,k=>k.beat);
  const input=sample(mix(p.time,q.time,u));
  // Match the window cut exactly, skipping partial paints during the iframe resize.
  if(resize&&b>=beats.full&&b<fullOut){
    input.i=b>=fullIn?resize.after:sample(Math.min(input.time,m.full.time+150)).i;
  }
  await expose(input.i);
  const cam=lens(b);
  const i=chapters.findLastIndex(c=>c[0]<=b);
  const [,,,accent,tone]=chapters[i];
  const opacity=1-E(b,endBeat-1.13,endBeat);
  begin(t,{tone,hot:[.32,.67,.98],ridges:.35,dust:.14});
  ribbon([-.38,-.17,.15,.29],t*.19,-1,.14,1.42,.66);
  ribbon([.36,.23,-.14,.32],t*.12,-1,.14,1.2,.78);
  put({...plate,w:cam.w,h:cam.h,region:cam.region},960,533,
      {r:26,shine:0,shadow:.43,a:opacity,...focus(b,cam)});
  cursor(b,input,cam,opacity*(1-E(b,beats.full+.14,fullIn)+E(b,fullOut,fullOut+.5)));
  chrome(b,i,accent,opacity);
  finish({bloom:.014});
}
// Optional reference export: browser only, silent, at wall-clock speed. Chrome's
// screen stream omits the OS cursor, so draw it at the recorded pointer position.
async function plain(t){
  const input=sample(m.start.time+t*1000);
  await expose(input.i);
  begin(t,{dust:0});
  put({...plate,w:1920,h:1080},960,540);
  pointer(input.x*1920/W,input.y*1080/H,{s:.49});
  finish({bloom:0,clean:true});
}
const uncut=new URLSearchParams(location.search).has('uncut');
window.renderAt=uncut?plain:film;
window.DURATION=uncut?(m.end.time-m.start.time)/1000:(endBeat+8)*beatSeconds;
window.POSTER_AT=9.55;
await window.renderAt(window.POSTER_AT);
window.ready=true;
