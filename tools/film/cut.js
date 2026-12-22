// BEYOND THE TOGGLE · 30 bars / 144 BPM. One beat = 25 master frames.
// Each shot is seekable. All action cues are beat numbers, not frame counters.
import {art,put,begin,ribbon,mascot,finish} from './stage.js';
import {icon,ink,pink,mint,mono,sans,gradient,box,dot,line,path,text,type,orb,ping} from './art.js';
import {
  order,customer,launcher,view,condition,views,security,block,grant,rpc,code,perf,diagnosis,extras,
  mix,at,E,O,peak,violet,aqua,coral,light,dark,lemon,pane,zoom,tool,chip,headline,arrow,titleBar,mask,
} from './demo.js';

const ice=['#fff','#eceeff','#fbd1ff'],sea=['#c9ffcf','#6bffe3','#72dcff'],red=['#ffcf95','#ff735e','#fc589c'];
const indigo=[.47,.23,1],rose=[1,.25,.59],sun=[1,.69,.26];
const sec=b=>b*5/12;
function studio(b,base,tone,hot,strength=1) {
  begin(sec(b),{tone,hot,field:[...base,strength],dust:.13});
}
function sweep(b,start,end,col=mint){
  // Thin coloured edge leading the incoming camera whip.
  const u=at(b,start,end);
  if(u<=0||u>=1)return;
  const t=art('wipe'+col,950,1800,(g,w,h)=>{
    const c=gradient(g,0,0,w,0,col+'00',col+'77',col,col+'00');
    box(g,0,0,w,h,0,c);
  },1);
  put(t,-900+3700*u,540,{rz:18,a:Math.sin(u*Math.PI)*.69,add:true});
}
function key(i,x,y,k,p={}){
  put(tool(i),x,y,{mat:3,r:44,s:k,depth:22,shadow:.54,...p});
}

// From an oversized, tactile shortcut switch to the very field it doesn't explain.
function toggle(b){
  const on=E(b,1,1.47),peel=1-O(b,-.23,.94),away=E(b,3.43,4);
  begin(sec(b),{tone:indigo,hot:aqua,ridges:.81,warp:peel,tunnel:.4*away});
  ribbon([.45,.2,-.18,.25],1.3+b*.28,at(b,.7,3.8),.38,1.36,.8);
  orb(930,535,1950,860,'#7056ff',.28);
  const face=art('switch',696,308,(g,w,h)=>{
    box(g,0,0,w,h,150,gradient(g,0,0,w,h,'#483254','#10111f','#644e89'));
    box(g,10,10,w-20,h-20,150,gradient(g,0,0,w,0,'#1b1729','#110e1c'));
    g.globalAlpha=on;
    box(g,10,10,w-20,h-20,150,gradient(g,0,0,w,h,'#28e6c2','#b8ff7d'));
    text(g,'ON',205,152,100,ink,780,sans,'center',-.03);
    g.globalAlpha=1-on;
    text(g,'OFF',476,152,93,'#cebee4',730,sans,'center',-.03);
    g.globalAlpha=1;
    const x=158+380*on;
    g.shadowBlur=38;g.shadowOffsetY=13;g.shadowColor='#13072098';
    dot(g,x,154,135,gradient(g,x,12,x,296,'#fff','#cbc7dd'));
    g.shadowColor='transparent';
    dot(g,x,151,129,gradient(g,x,22,x,279,'#fff','#e9e8fa'));
    icon(g,'code',x,151,122,'#49305b');
  },1.8,true);
  const s=1+peel*.78+away*2.34+.03*peak(b,1.5);
  put(face,960,542,{s,ry:-25*peel,rx:38*peel,rz:-9*peel,r:154,depth:39,shadow:.94,shine:.05});
  headline('Odoo debug mode',960,240-peel*110-away*470,1690,140,ice,{s:1+away,a:1-away});
  type('?debug=1',960,820+away*460,73,mint,{a:on},600,-.028,mono);
  arrow(1178+352*peel,569+289*peel,b,1,1-E(b,1.18,1.78),1.4);
  finish({blur:.08*peel+.18*away,flash:.17*peak(b,1.43)+away*.36,bloom:.18});
}
function question(b){
  const a=O(b,4,4.9),lock=O(b,4.64,5.4),lift=O(b,5,5.6),out=E(b,7.52,8);
  studio(b,[.91,.90,1],indigo,[.49,.64,1]);
  const s=2.14+.066*(b-4)+.6*out;
  put(customer,960,627+(1-a)*350,{...pane,ry:20*(1-a),rx:-10*(1-a),s,rz:1.8-(b-4)*.86,...zoom([15,71,283,36],lock*.96)});
  headline('Why is Customer locked?',960,201-100*out,1730,119,dark,{a,s:1+.15*out});
  const pin=art('locked',140,140,g=>{
    dot(g,70,70,68,'#191024');
    g.strokeStyle=lemon;g.lineWidth=9;g.beginPath();g.arc(70,57,19,Math.PI,0);g.stroke();
    box(g,40,55,60,45,9,lemon);dot(g,70,77,6,ink);
  },2);
  put(pin,1110,578,{s:lift+.13*peak(b,5.42),rz:-22*(1-lift),a:lift*(1-out)});
  sweep(b,7.36,8.45,'#9578ff');
  finish({blur:.15*(1-a)+.1*out,bloom:.02});
}
function intro(b){
  const e=O(b,8,9.18),side=E(b,10.4,11.97),drop=O(b,13,14.59),exit=E(b,15.5,16);
  begin(sec(b),{tone:indigo,hot:aqua,tunnel:.71*(1-e),ridges:.9,warp:.68*(1-e)});
  ribbon([-.3,-.17,.2,.29],b*.32,at(b,8,12),.73,1.6,.95);
  ribbon([.34,.22,-.18,.29],.9+b*.34,at(b,9,17),.48,1.51,.9,{tone:rose,hot:sun});
  const x=mix(960,471,side)-exit*950,y=440-33*side;
  const mark=1-e,brandScale=1-.32*side;
  orb(x,y,1600,690,'#8833fa',.26);
  mascot(x-491*brandScale+mark*1050,y,200*brandScale+520*mark,
    {rx:mark*29,ry:mark*78+4*Math.sin(b),rz:-45*mark,pulse:.55,sweep:-1.2+.58*(b%8)});
  headline('Odoo Debug',x+120*brandScale+mark*320,y,950,163,ice,{s:brandScale,a:O(b,8.63,9.18)});
  const caption=O(b,8.7,9.65);
  type('Beyond the toggle.',x,y+204-48*side+(1-caption)*78,79,sea,{a:caption,s:brandScale},590,-.024);
  titleBar('CHROME EXTENSION',x,714,pink,{a:side});
  // The compact View panel springs out of the floating launch button inside an order.
  const sx=1410+1170*(1-side)-100*exit,sy=548;
  put(order,sx,sy,{...pane,s:.96+exit*.57,rx:7-4*side,ry:-9*side,rz:-3+exit*3,a:side});
  const ax=sx+334,ay=sy+205;
  put(launcher,ax,ay,{r:20,s:2.11+.18*peak(b,13),shadow:.49,a:side});
  put(view,mix(ax,1440,drop)-exit*55,mix(ay,544,drop),{...pane,s:1.52*drop+exit*.45,ry:34*(1-drop)-3,rz:9*(1-drop)+1,rx:4,depth:13,a:drop});
  const fly=1-O(b,11.46,13);
  arrow(ax+90*fly,ay+202*fly,b,13,side*(1-E(b,13.05,13.67)),.95);
  sweep(b,7.36,8.45,'#9578ff');
  finish({blur:.095*mark+.07*exit,bloom:.17,flash:.083*peak(b,8.22),glint:[.18+.21*(b-8),.44,.56*peak(b,8.91,.52)]});
}

// VIEW: the cursor actually travels between the field picker, the form, and the resolved expression.
function pick(b){
  const enter=1-O(b,16,16.8),pick=E(b,17.06,19),select=O(b,18.66,19.22),out=E(b,21.36,22);
  studio(b,[.82,.98,.94],aqua,indigo);
  headline('Pick the field on the page.',960,149-208*out,1680,99,dark,{a:(1-enter)*(1-out)});
  const f=1.22,x=626-enter*650-out*1240,y=659;
  put(order,x,y,{...pane,s:f,shadow:.28,...zoom([30,227,286,36],select,aqua)});
  const X=1435+enter*900-out*128,Y=657,S=1.31+out*.86;
  put(view,X,Y,{...pane,s:S,shadow:.42,...zoom([357,97,28,28],1-E(b,17.16,17.91))});
  const px=mix(X+160*S,x-219*f,pick),py=mix(Y-166.5*S,y-46*f,pick)-135*Math.sin(Math.PI*pick);
  ping(X+160*S,Y-166.5*S,at(b,17,17.97),'#8b38ff');
  arrow(px,py,b,19,(1-enter)*(1-out),.96);
  const a=O(b,19,19.75)*(1-out);
  const name=art('partner',375,84,g=>{
    box(g,0,0,375,84,18,dark);text(g,'partner_id',187,42,45,mint,580,mono,'center');
  },2);
  put(name,x-210*f,py+145-(1-a)*45,{s:a,a});
  finish({blur:.06*enter+.13*out,bloom:.015});
}
function explain(b){
  const arrival=1-O(b,22,22.88),show=O(b,23.17,24),swap=E(b,27.25,28.2),end=E(b,31.46,32);
  studio(b,[.078,.042,.16],indigo,aqua);
  const x=429+73*swap,y=259;
  chip(1,x,y,{s:1.04,a:1-arrival});
  const a=1-E(b,27.17,27.67);
  if(a){
    headline('Locked',x,464,732,143,light,{a,s:.81+.19*a});
    headline('because',x,603,725,125,light,{a,s:.81+.19*a});
    type("state = 'sale'",x,770+(1-show)*60,74,mint,{a:a*show},620,-.042,mono);
    put(condition,1367+242*arrival+swap*946,540,{...pane,s:2.27+.028*(b-22),ry:arrival*-21,rz:arrival*6,...zoom([6,143,308,54],show*.97,aqua),a});
  }
  if(swap){
    const next=O(b,27.67,28.47);
    headline('Follow the',x,480+88*(1-next),795,133,light,{a:next});
    headline('view chain.',x,631+88*(1-next),815,133,sea,{a:next});
    for(let i=0;i<3;i++){
      const u=O(b,27.67+i*.75,28.51+i*.75),s=1.82+.015*(b-28);
      put(views[i],1337+i*29+522*(1-u),[294,505,692][i]+(1-u)*236-i*end*140,
        {...pane,s,ry:-9+4*u,rx:6,rz:-3*(1-u),a:u,depth:13});
    }
  }
  finish({blur:.1*arrival+.052*peak(b,27.89)+.09*end,bloom:.065});
}

// SECURITY: context, failed rule, simulated alternative. Green means preview, not a permission change.
function why(b){
  const u=O(b,32,32.88),fly=E(b,35.33,36.28),scan=O(b,37.8,38.45),exit=E(b,40.36,41);
  studio(b,[.123,.037,.087],rose,coral);
  if(fly<1){
    const x=960+fly*1670;
    put(security,x,787+510*(1-u),{...pane,s:1.14+.02*(b-32),ry:7*(1-u),rx:-6,rz:-1.6,depth:12,a:1-fly,
      ...zoom([214,87,588,107],.74*O(b,33,34),coral)});
    chip(3,x,96,{a:u},'#ff9e8f');
    headline("Marc can’t open S00007.",x,231,1760,111,light,{a:u});
  }
  if(fly>0){
    const x=960-1710*(1-fly);
    headline('Blocked by the rule',x,147-28*scan,1620,87,light,{a:fly});
    headline('Personal Orders.',x,266+44*(1-scan),1710,137,red,{a:fly*scan});
    put(block,x,661-exit*40,{...pane,s:2.53+.11*scan+.31*exit,a:fly,...zoom([12,89,568,35],scan,coral)});
    ping(x-535,672,at(b,38,39.39),'#ff583a');
  }
  sweep(b,40.48,41.48,'#ffd6ad');
  finish({blur:.08*(1-u)+.05*peak(b,35.84)+exit*.092,bloom:.04});
}
function simulate(b){
  const incoming=1-O(b,41,41.84),pass=O(b,43.85,44.54),out=E(b,47.4,48);
  studio(b,[.86,.98,.94],aqua,violet);
  headline('Try the group first.',960,156-315*out-22*pass,1620,116,dark,{a:1-incoming});
  const s=2.58+.032*(b-41),y=567+incoming*513-88*pass;
  put(grant,960,y,{...pane,s,...zoom([13,70,570,40],.85*(1-incoming),aqua),shadow:.27});
  const u=1-O(b,41.55,43);
  arrow(960-90*s+376*u,y+5*s+255*u,b,43,1-E(b,43.25,44.13),1.14);
  const result=art('simulation',1500,193,g=>{
    box(g,0,0,1500,193,43,'#0e3938');
    dot(g,103,96,51,mint);path(g,[[78,96],[96,115],[129,77]],'#0e3938',11);
    text(g,'Read allowed',191,95,71,'#bcffdb',710,sans,'left',-.027);
    line(g,729,55,729,137,'#bcffdb70',2);
    text(g,'Simulation only',787,68,48,'#fff',660);
    text(g,'No permissions changed.',787,126,43,'#cbede4',490);
  },1.5);
  put(result,960,861+132*(1-pass)+out*391,{s:.92+.08*pass,a:pass,r:44,mat:0,shadow:.2});
  sweep(b,40.48,41.48,'#ffd6ad');
  finish({blur:.06*incoming+.065*out,bloom:.017,flash:.09*peak(b,43.99)});
}

function replay(b){
  const arrived=O(b,48,48.82),show=O(b,51.22,51.89),profile=E(b,52.16,53.22),out=E(b,55.21,56);
  studio(b,[.022,.049,.151],[.11,.35,.93],[.33,.72,1]);
  const x=435-737*out,a=1-E(b,52.07,52.61);
  chip(2,x,248,{a:arrived},'#99d8ff');
  if(a){
    headline('Replay',x,463-profile*111,700,153,light,{a});
    headline('web_read',x,623-profile*80,735,144,sea,{a:O(b,48.73,49.66)*a});
    type('HTTP 200',x,830,68,mint,{a:a*show},620,-.016,mono);
  }
  if(profile){
    const next=O(b,52.61,53.32);
    headline('Profile',x,460+105*(1-next),723,140,ice,{a:next});
    headline('that call.',x,620+105*(1-next),734,135,sea,{a:next});
  }
  const s=2.13+profile*.16+out*2.45;
  const X=1355+933*(1-arrived)+5*profile-531*out;
  const Y=542-5*profile-131*out;
  put(rpc,X,Y,{...pane,s,...zoom([174,220,123,30],profile,violet)});
  if(!show)mask(X,Y,s,rpc,3,251,414,154);
  const d=1-O(b,48.75,51),px=X+s*mix(-176,28,profile),py=Y+s*31;
  arrow(px+390*d,py-184*d,b,b<52.26?51:55,arrived*(1-out),1.14);
  finish({blur:.073*(1-arrived)+.19*out,bloom:.035,flash:.23*out});
}

// The 70-query web_read entry zooms into ten closely spaced pulses, then the profiler's exact file and line.
function profile(b){
  const a=O(b,56,56.86),stack=E(b,59.38,60.07),reveal=O(b,63.92,64.67),exit=E(b,71.31,72);
  studio(b,[.01,.103,.13],[.08,.43,.62],aqua);
  if(stack<1){
    const X=960-222*(1-a);
    put(perf,X,692+146*(1-a),{...pane,s:1.12+.075*a+.35*stack,ry:-15*(1-a),rx:2*(1-a),a:1-stack,
      ...zoom([207,350,493,55],.89*O(b,56.47,57.57),aqua)});
    chip(7,292,147-228*stack,{a:a*(1-stack)});
    headline('One call. 70 queries.',1084,146-228*stack,1325,106,light,{a:a*(1-stack)});
  }
  if(stack&&reveal<1){
    const peel=E(b,63.22,63.95),k=stack*(1-peel);
    // Each pulse is one execution, never ten copies of the entire RPC.
    for(let i=0;i<10;i++){
      const t=60+i*.066*12/5;
      const v=O(b,t-.16,t+.39),flash=peak(b,t+.1,.22);
      const pulse=art('query'+i,771,74,g=>{
        box(g,0,0,771,74,12,gradient(g,0,0,771,75,'#dbfff4','#dce6ff'));
        text(g,String(i+1).padStart(2,'0'),40,36,29,'#536271',560,mono);
        text(g,'_get_rules()',133,36,35,dark,640,mono);
        for(let j=0;j<40;j++){
          const h=6+29*Math.sin(j*13.24)**4;
          line(g,447+j*5,37-h/2,447+j*5,37+h/2,'#15a08a',2.8);
        }
        text(g,'SQL',681,38,30,'#0b7868',750,mono);
      });
      put(pulse,1331+(1-v)*1023+361*peel,148+i*86+(1-stack)*385-401*peel,
        {...pane,s:1.058+flash*.17,rx:14,ry:-13+flash*15,rz:1.3,r:12,shadow:.22,depth:8,a:k*v});
    }
    const n=Math.min(10,Math.max(1,1+Math.floor(sec(b-60)/.066)));
    headline(n+'×',425-730*peel,449,705,346,sea,{a:k,s:.86+.14*O(b,60,61.4)+.046*peak(b,61.44)});
    headline('Same SQL query.',425-730*peel,698,767,82,light,{a:k});
  }
  if(reveal>0){
    const y=636+(1-reveal)*830;
    chip(7,960,104-415*exit,{a:reveal});
    headline('N+1, down to the Python line.',960,268-355*exit,1740,110,light,{a:reveal});
    const s=2.21+.16*E(b,64,69)+exit*.75;
    put(diagnosis,960,y-37,{...pane,s,rx:(1-reveal)*33,depth:12,a:reveal,...zoom([15,52,282,25],O(b,65.64,66.85),aqua)});
    const hit=O(b,66,66.95);
    type('base/models/ir_rule.py:134',960,899+67*(1-hit)+190*exit,86,mint,{a:hit},600,-.04,mono);
    ping(798,552,at(b,66,67.16),'#43d9ab');
  }
  sweep(b,71.41,72.45,lemon);
  finish({blur:.08*(1-a)+.043*peak(b,59.74)+.06*peak(b,63.89)+.12*exit,bloom:.049});
}

// The console is a 2× capture. A reveal mask follows the original editor's wrap, then uncovers the result table.
function dryRun(b){
  const entrance=1-O(b,72,72.86),show=O(b,78.75,79.45),rev=E(b,82.51,83.26);
  studio(b,[1,.908,.655],sun,rose);
  const x=458-970*rev;
  chip(8,x,207,{a:1-entrance},'#fff');
  if(rev<1){
    headline('What if we',x,366,771,109,dark,{a:1-rev});
    headline('take off',x,481,743,108,dark,{a:1-rev});
    headline('10%?',x,697,795,267,'#873044',{a:1-rev,s:(1+.04*peak(b,78))});
    type('Total:  $1,706.00',x,901,63,dark,{a:1-E(b,78,78.62)},620);
  }
  const s=2.13+.06*show,X=1362+861*entrance+951*rev,Y=526-36*rev;
  put(code,X,Y,{...pane,s,shadow:.33,...zoom([296,343,118,61],show*(1-rev),aqua)});
  const toX=x=>X+(x-code.w/2)*s, toY=y=>Y+(y-code.h/2)*s;
  for(const [i,end] of [336,313,171].entries()){
    const k=at(b,[74,75.2,76.26][i],[75.2,76.26,76.8][i]);
    if(k===1)continue;
    const left=38+Math.round(k*(end-38)/7.4)*7.4;
    mask(X,Y,s,code,left,141+19*i,351-left,19);
  }
  if(show<1)mask(X,Y,s,code,4,284+126*show,412,126*(1-show));
  const travel=1-O(b,76.7,78);
  arrow(toX(335)-301*travel,toY(260)+285*travel,b,78,E(b,76,76.67)*(1-E(b,78.4,79)),1.05);
  const tag=art('simulated',699,109,g=>{
    box(g,0,0,699,109,55,'#27172d');text(g,'Dry run:  $1,535.40',349,54,57,lemon,640,sans,'center');
  },2);
  put(tag,x,912+79*(1-show)-228*rev,{a:show*(1-rev)});
  sweep(b,71.41,72.45,lemon);
  finish({blur:.06*entrance+.11*rev,bloom:.015});
}

// Rewind the discount on the scratch, with price reels stopping on the downbeat.
function rollback(b){
  const u=E(b,83,84),exit=E(b,87.41,88),enter=1-O(b,83,83.87);
  begin(sec(b),{tone:indigo,hot:sun,tunnel:.77*enter,ridges:.86,warp:enter});
  ribbon([-.39,.11,.15,.29],b*.49,1-at(b,82.7,85),.74,1.28,.74,{tone:rose,hot:sun});
  ribbon([.4,.32,-.18,.28],b*.32,1-at(b,82.7,85),.48,1.25,.68);
  const strip=art('price-reels',1500,305,(g,w,h)=>{
    const before='$1,535.40',after='$1,706.00';
    for(let i=0;i<after.length;i++){
      const x=w/2+[-519,-376,-270,-165,-20,125,232,340,486][i],y=148;
      const draw=(value,y)=>text(g,value,x,y,224,lemon,740,sans,'center');
      if(before[i]===after[i])draw(before[i],y);
      else{
        const p=E(b,83+.03*i,83.84+.02*i);
        draw(before[i],y+p*h);
        draw(after[i],y+(p-1)*h);
      }
    }
  },1.6,true);
  put(strip,960,532,{s:1+.28*enter+.09*peak(b,84.1,.24)+exit,rx:19*enter,a:1-exit});
  const caption=O(b,83.86,84.6);
  headline('Rolled back.',960,266-65*(1-caption)-431*exit,1350,122,ice,{a:caption});
  type('Original total unchanged.',960,788+73*(1-caption)+410*exit,75,mint,{a:caption},630,-.02);
  finish({blur:.12*enter+.14*exit,flash:.21*enter+.11*peak(b,84.04,.13),bloom:.16,
    glint:[.9-u*.89,.59,.51*peak(b,83.5,.28)]});
}

// Four short match cuts keep the tool name and verb in the same place, while the evidence changes.
const more=[
  [0,'Trace field dependencies.',[.11,.05,.22],indigo,rose,pink,[29,125,342,92]],
  [5,'Preview auto-installs.',[.025,.12,.116],aqua,sun,mint,[23,78,705,48]],
  [4,'Find a label’s source.',[.055,.07,.22],indigo,aqua,'#a6cdff',[3,30,384,52]],
  [6,'Jump to technical menus.',[.18,.035,.092],rose,sun,lemon,[4,38,412,40]],
];
function montage(b){
  const i=Math.floor((b-88)/4),u=b-88-4*i;
  const [tab,caption,base,tone,hot,fill,box]=more[i];
  const enter=1-O(u,0,.81),snap=O(u,1,1.89),out=E(u,3.55,4);
  studio(b,base,tone,hot);
  const wide=i===2;
  const s=[1.69,2.18,1.42,2.43][i]+u*.013;
  const center=668-37*wide;
  chip(tab,960,126,{a:1-enter},fill);
  headline(caption,960,290-36*out,1750,116,light,{a:1-enter});
  put(extras[i],960+enter*(i%2?-1382:1382)-out*480,center-142*out,{...pane,
    s,rx:7*enter,ry:(i%2?-14:14)*enter,rz:7*enter-8*out,r:10,depth:11,
    ...zoom(box,snap*.77,i===1||i===3?aqua:violet)});
  if(i===2)type('Order Date   →   sale.order.date_order',960,837,53,fill,{a:snap},580,-.033,mono);
  finish({blur:.095*enter+.08*out,bloom:.045});
}

function suite(b){
  const exit=E(b,111.03,112),start=1-O(b,104,105.1);
  begin(sec(b),{tone:indigo,hot:rose,tunnel:.61*start+exit,ridges:.68,warp:start+exit});
  ribbon([.38,.15,-.12,.31],b*.23,at(b,105,112),.44,1.65,.8);
  const x=482-900*exit;
  const title=O(b,104,105.25);
  mascot(x,229,134,{rx:13*start,ry:-22*start,a:title});
  headline('Nine tools.',x,476,841,145,light,{a:title});
  headline('One panel.',x,634,846,145,sea,{a:O(b,105.25,106.31)});
  titleBar('RIGHT INSIDE ODOO',x,837,pink,{a:O(b,106.38,107.38)});
  for(let i=0;i<9;i++){
    const u=1-O(b,103.84+.385*i,105.18+.385*i),j=i%3-1,k=Math.floor(i/3)-1;
    const r=i*2.3999,h=(1-u)*(.6*Math.sin(.68*b+r));
    const x=1384+j*272+u*(650+540*Math.sin(r))+exit*(671*j-418);
    const y=540+k*269+u*1260*Math.cos(r)+exit*1020*k;
    key(i,x,y,1.22+u*.87+exit*1.3,{ry:67*u+6*h,rx:44*u+7*h,rz:51*u+3*h,depth:28,sweep:-1.4+(b-105)*.45-i*.09,a:(1-u)*(1-exit)});
  }
  finish({blur:.13*start+.14*exit,flash:exit*.25,bloom:.21});
}
import {end} from './end.js';

function film(t){
  const b=t*12/5;
  if(b<4)return toggle(b);
  if(b<8)return question(b);
  if(b<16)return intro(b);
  if(b<22)return pick(b);
  if(b<32)return explain(b);
  if(b<41)return why(b);
  if(b<48)return simulate(b);
  if(b<56)return replay(b);
  if(b<72)return profile(b);
  if(b<83)return dryRun(b);
  if(b<88)return rollback(b);
  if(b<104)return montage(b);
  if(b<112)return suite(b);
  end(b);
}
window.renderAt=film;
window.DURATION=50;
window.POSTER_AT=6.29;
window.ready=true;
film(window.POSTER_AT);
if(new URLSearchParams(location.search).has('play')){
  const start=performance.now();
  const tick=ms=>{film(((ms-start)/1000)%window.DURATION);requestAnimationFrame(tick)};
  requestAnimationFrame(tick);
}
