// Typesetting and product primitives. Only example data is used. Tab symbols come from the extension itself.
import {art,put} from './stage.js';

const css=await (await fetch('/src/ui/panel.css')).text();
const icons={};
const load=async src=>{const img=new Image();img.src=src;await img.decode();return img};
export const tabs=['Record','View','RPC','Security','Translations','Apps','Menus','Perf','Code'];
await Promise.all([...css.matchAll(/\[data-icon=([\w-]+)\][^{]*\{ --icon: url\("data:image\/svg\+xml,([^"]+)/g)].map(async([,k,src])=>{
  const svg=src.replace(/<style>.*<\/style>/,'').replace("viewBox=","width='160' height='160' viewBox=");
  icons[k]=await load('data:image/svg+xml,'+encodeURIComponent(svg));
}));
const colored=new Map();
export function icon(g,name,x,y,size,col='#fff'){
  const k=name+col;
  if(!colored.has(k)){
    const c=document.createElement('canvas');c.width=c.height=160;
    const d=c.getContext('2d');
    if(!icons[name])throw Error('Unknown tab icon: '+name);
    d.drawImage(icons[name],0,0,160,160);
    d.globalCompositeOperation='source-in';d.fillStyle=col;d.fillRect(0,0,160,160);
    colored.set(k,c);
  }
  g.drawImage(colored.get(k),x-size/2,y-size/2,size,size);
}
export const ink='#201b2d',pink='#efadf6',mint='#6efbdd';
export const sans='"Familjen Grotesk", -apple-system, system-ui, sans-serif',mono='ui-monospace, Menlo, monospace';
export function gradient(g,x,y,X,Y,...cols){
  const a=g.createLinearGradient(x,y,X,Y);cols.forEach((c,i)=>a.addColorStop(i/(cols.length-1),c));return a;
}
export function box(g,x,y,w,h,r,c,line=null,lw=1){
  g.beginPath();g.roundRect(x,y,w,h,r);if(c){g.fillStyle=c;g.fill()}
  if(line){g.lineWidth=lw;g.strokeStyle=line;g.stroke()}
}
export function dot(g,x,y,r,c){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=c;g.fill();
}
export function path(g,points,color,width=2){
  g.beginPath();for(const [i,[x,y]] of points.entries())if(!i)g.moveTo(x,y);else g.lineTo(x,y);
  g.strokeStyle=color;g.lineWidth=width;g.lineJoin=g.lineCap='round';g.stroke();
}
export function line(g,x,y,X,Y,c='#ffffff29',width=1){path(g,[[x,y],[X,Y]],c,width)}
export function text(g,str,x,y,size,col='#fff',weight=500,family=sans,align='left',spacing=family===mono?-.026:-.008){
  g.font=weight+' '+size+'px '+family;
  g.letterSpacing=(size*spacing)+'px';
  g.textAlign=align;g.textBaseline='middle';
  g.fillStyle=Array.isArray(col)?gradient(g,0,0,g.canvas.width/g.getTransform().a,size*.4,...col):col;
  g.fillText(str,x,y);
  return g.measureText(str).width;
}
const probe=document.createElement('canvas').getContext('2d');
export function title(str,size,fill='#fff',weight=670,spacing=-.026,family=sans){
  const width=Math.ceil(text(probe,str,0,0,size,'#fff',weight,family,'left',spacing)+size*.32);
  const h=Math.ceil(size*1.42);
  return art([str,size,fill,weight,spacing,family].join('|'),width,h,(g,w,h)=>{
    text(g,str,w/2,h/2-size*.035,size,fill,weight,family,'center',spacing);
  },Math.min(2,3900/width));
}
export function type(str,x,y,size,fill,style={},weight=670,spacing=-.026,family=sans){
  const p=title(str,size,fill,weight,spacing,family);
  put(p,x,y,style);
}
export function pointer(x,y,p){
  put(art('pointer',88,96,g=>{
    g.shadowColor='#1d0b3788';g.shadowBlur=13;g.shadowOffsetY=5;
    const shape=new Path2D('M12 10 L71 52 L44 54 L34 80 Z');
    g.strokeStyle='#fff';g.lineWidth=7;g.lineJoin='round';g.stroke(shape);
    g.shadowColor='transparent';g.fillStyle='#171320';g.fill(shape);
  },2),x+32*p.s,y+38*p.s,p);
}
export function orb(x,y,w,h,c,a=1){
  const sprite=art('glow'+c,480,480,g=>{
    const r=g.createRadialGradient(240,240,0,240,240,240);
    r.addColorStop(0,c);r.addColorStop(.15,c+'92');r.addColorStop(.55,c+'2b');r.addColorStop(1,c+'00');
    g.fillStyle=r;g.fillRect(0,0,480,480);
  },1);
  put({...sprite,w,h},x,y,{a,add:true});
}
export function ping(x,y,p,col=mint){
  if(p<=0||p>=1)return;
  put(art('ping'+col,210,210,g=>{g.strokeStyle=col;g.lineWidth=6;g.beginPath();g.arc(105,105,100,0,Math.PI*2);g.stroke()}),x,y,{a:1-p,s:.1+.97*Math.sqrt(p)});
}
