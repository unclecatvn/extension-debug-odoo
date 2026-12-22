// All shots come from the project's demo DB screenshots or the local English test fixture.
// The source images are at 2×. Work in CSS pixels so the camera and cursor use the same marks.
import {art,put} from './stage.js';
import {tabs,icon,text,mono,sans,box,dot,pointer,ping,title,ink,mint} from './art.js';

const files=['side-view','side-rpc','side-code','full-security','full-perf','card-apps','card-i18n','card-menus','record'];
const source={};
await Promise.all(files.map(async name=>{
  const img=new Image();
  img.src=(name==='record'?'/tools/film/':'/website/screenshots/')+name+'.png';
  await img.decode();
  source[name]=img;
}));
export function crop(name,x=0,y=0,w=source[name].width/2,h=source[name].height/2) {
  const img=source[name];
  if(x<0||y<0||x+w>img.width/2||y+h>img.height/2) throw Error('Outside '+name+': '+[x,y,w,h]);
  return art([name,x,y,w,h].join(':'),w,h,g=>g.drawImage(img,x*2,y*2,w*2,h*2,0,0,w,h),2);
}
// Break a captured result into independently moving surfaces, without painting imitation UI.
export const order=crop('side-view',0,0,860,586);
export const customer=crop('side-view',17,156,560,219);
export const launcher=crop('side-view',1384,852,40,40);
export const view=crop('side-view',956,172,420,555);
export const condition=crop('side-view',956,172,420,234);
export const views=[crop('side-view',956,408,420,123),crop('side-view',956,532,420,49),crop('side-view',956,583,420,93)];
export const security=crop('full-security',0,0,1440,800);
export const block=crop('full-security',208,585,592,195);
export const grant=crop('full-security',801,119,592,172);
export const rpc=crop('side-rpc',956,395,420,408);
export const code=crop('side-code',956,172,420,416);
export const perf=crop('full-perf',0,0,1440,720);
export const diagnosis=crop('full-perf',714,297,714,165);
export const extras=[crop('record'),crop('card-apps',0,0,749,128),crop('card-i18n',14,4,1228,96),crop('card-menus',0,0,420,198)];

export const clamp=x=>Math.min(1,Math.max(0,x)), mix=(a,b,p)=>a+(b-a)*p;
export const at=(t,a,b)=>clamp((t-a)/(b-a));
export const E=(t,a,b)=>{const p=at(t,a,b);return p*p*(3-2*p)};
export const O=(t,a,b)=>1-(1-at(t,a,b))**4;
export const peak=(t,x,d=.25)=>Math.exp(-(((t-x)/d)**2));
export const violet=[.50,.21,.98], aqua=[.0,.75,.62], coral=[1,.26,.19];
export const light='#f6f5ff',dark='#1c132a',lemon='#ffe474';
export const pane={r:14,shadow:.48,depth:5,shine:.13};
export const zoom=(focus,a,rgb=violet)=>({focus,highlight:[...rgb,a]});
export const tool=i=>art('key'+i,200,200,g=>{
  icon(g,tabs[i].toLowerCase(),100,77,65,mint);
  text(g,tabs[i],100,145,i===4?23:29,light,650,sans,'center',-.012);
},2);
export function chip(i,x,y,p={},color=mint){
  const name=tabs[i],w=110+name.length*22;
  const c=art('chip'+name+color,w,72,(g,w,h)=>{
    box(g,1,1,w-2,h-2,36,color);
    icon(g,name.toLowerCase(),43,36,35,dark);
    text(g,name,76,36,36,dark,680,sans,'left',-.018);
  },2);
  put(c,x,y,p);
}
export function headline(str,x,y,maxW,size,fill=light,p={}){
  const img=title(str,size,fill,730,-.032);
  put(img,x,y,{...p,s:(p.s??1)*Math.min(1,maxW/img.w)});
}
export function arrow(x,y,b,click,a=1,s=1){
  ping(x,y,at(b,click,click+1.05),'#9458ff');
  pointer(x,y,{a,s:s*(1-peak(b,click,.115)*.26)});
}
export function titleBar(str,x,y,col=light,style={}){
  const img=title(str,30,col,590,.055,mono);
  put(img,x,y,style);
}
// Four-sided area clip for delayed results and progressive reveals inside a flat screen.
const matte=art('matte',8,8,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h)},1);
export function mask(cx,cy,s,img,x,y,w,h){
  if(w<=0||h<=0)return;
  put({...matte,w:w+.15,h:h+.15},cx+(x+w*.5-img.w*.5)*s,cy+(y+h*.5-img.h*.5)*s,{s});
}
