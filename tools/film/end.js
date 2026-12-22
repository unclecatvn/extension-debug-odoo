// Shared closing sting, beats 112–120.
import {art,put,begin,ribbon,mascot,finish} from './stage.js';
import {type,orb,box,text,mint,mono,sans} from './art.js';
const ice=['#fff','#eceeff','#fbd1ff'],sea=['#c9ffcf','#6bffe3','#72dcff'],dark='#1c132a';
const indigo=[.47,.23,1],rose=[1,.25,.59],sun=[1,.69,.26],aqua=[0,.75,.62];
const sec=b=>b*5/12,at=(x,a,b)=>Math.min(1,Math.max(0,(x-a)/(b-a)));
const O=(x,a,b)=>1-(1-at(x,a,b))**4,E=(x,a,b)=>{const u=at(x,a,b);return u*u*(3-2*u)};
export function end(b,steady=false){
  const u=b-112,a=O(u,0,1.23),r=steady?0:1-a,caption=O(u,.83,1.84),action=O(u,1.74,2.69);
  const out=E(u,7.44,8);
  begin(sec(b),{tone:indigo,hot:aqua,ridges:.72,tunnel:.32*r,warp:r});
  ribbon([-.37,-.17,.19,.37],2.5+u*.24,steady?-1:at(u,0,6),.55,1.45,.9);
  ribbon([.43,.15,-.14,.33],5+u*.2,steady?-1:at(u,2,8),.51,1.4,.91,{tone:rose,hot:sun});
  orb(864,437,1551,613,'#6b40ef',.3);
  mascot(443-365*r,355,222+465*r,{rx:r*41,ry:-r*69+4*Math.sin(u),rz:-33*r,sweep:-1.4+u*.43,pulse:.51,a});
  type('Odoo Debug',1082,358,164,ice,{a},730,-.032);
  type('Go beyond developer mode.',960,568+65*(1-caption),87,sea,{a:caption},640,-.029);
  const cta=art('cta',778,115,g=>{
    box(g,0,0,778,115,57,mint);
    text(g,'Free on the Chrome Web Store',388,57,46,dark,690,sans,'center',-.01);
  },2);
  put(cta,960,794+(1-action)*90,{a:action});
  type('ODOO  18   /   19   /   20',960,921,30,'#f6f5ff',{a:action},590,.055,mono);
  finish({blur:.17*r,flash:.21*r,bloom:.18,gain:1-out});
}
