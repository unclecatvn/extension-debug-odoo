// A perspective compositor. One unit = a pixel on a 1920 × 1080 artboard.
// Texture planes, extruded keys, the chrome badge, optic fibres and the negative are drawn on the GPU.
export const canvas = document.querySelector('canvas');
canvas.width = +(new URLSearchParams(location.search).get('w') || 1920);
canvas.height = canvas.width * 9 / 16;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
if (!gl) throw Error('The film requires WebGL 2');
const W = canvas.width, H = canvas.height;
const header = `#version 300 es
precision highp float;
uniform float time;
const float pi=3.14159265;
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx)*.1031);
  p3 += dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 corner(int n){return vec2(n%2,n/2);}
`;
const screen = `out vec2 uv;
void main(){
 vec2 xy=corner(gl_VertexID);
 uv=vec2(xy.x,1.-xy.y);
 gl_Position=vec4(xy*2.-1.,0.,1.);
}`;
const frag = `in vec2 uv;
out vec4 outColor;
`;
function program(v, f) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) {
    const sh = gl.createShader(t);
    gl.shaderSource(sh,header+s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p,sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const loc = {};
  for (let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++) {
    const {name}=gl.getActiveUniform(p,i); loc[name]=gl.getUniformLocation(p,name);
  }
  return (uniforms,n=4,instances=1,primitive=gl.TRIANGLE_STRIP)=>{
    gl.useProgram(p);
    if (loc.time) gl.uniform1f(loc.time,now);
    for (const [k,x] of Object.entries(uniforms)) {
      if(typeof x === 'number') gl.uniform1f(loc[k],x);
      else gl['uniform'+x.length+'fv'](loc[k],x);
    }
    gl.drawArraysInstanced(primitive,0,n,instances);
  };
}
let now=0;
function texture(mipmap=false) {
  const id=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,id);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmap?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return id;
}
const frame=texture(true), fbo=gl.createFramebuffer();
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,frame,0);

// Static typesetting is rasterised once, at print scale. Dynamic layers reuse one surface each.
const plates = new Map();
// Upload only changed screencast frames. Always sample the original 3× recording on a zoom.
export function filmGate() {
  const id=texture(true);
  return {id,update(image){
    gl.bindTexture(gl.TEXTURE_2D,id);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
  }};
}
export function art(key,w,h,paint,scale=1.6,dynamic=false) {
  let m=plates.get(key);
  if(m&&!dynamic)return m;
  if(!m){
    const c=document.createElement('canvas');
    c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);
    m={id:texture(!dynamic),w,h,ctx:c.getContext('2d')};
    plates.set(key,m);
  }
  const g=m.ctx;
  g.reset();g.scale(scale,scale);
  paint(g,w,h);
  gl.bindTexture(gl.TEXTURE_2D,m.id);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,g.canvas);
  if(!dynamic)gl.generateMipmap(gl.TEXTURE_2D);
  if(!dynamic)m.ctx=null;
  return m;
}

const backdrop=program(screen,frag+`
uniform vec3 tone, hot;
uniform vec4 bg;
uniform vec4 field;
void main() {
  vec2 p=(uv-.5)*vec2(1.77778,1.);
  float d=length(p);
  float t=time*.33;
  vec2 q=p-vec2(.39*sin(t),.23*cos(t));
  vec3 c=vec3(.013,.014,.033)+tone*(.09*exp(-2.*dot(q,q))+.18*exp(-5.*dot(p+vec2(.62,.42),p+vec2(.62,.42))));
  c+=hot*.16*exp(-5.*dot(p-vec2(.61,.46),p-vec2(.61,.46)));
  c+=tone*.095*exp(-15.*sq(p.y+.39*p.x+.27*sin(t)))*(.4+.6*cos(p.x*3.+t));
  // Diffuse light through moving optical ridges.
  float u=p.x+.24*sin(3.*p.y+t)+.1*t;
  float k=.5+.5*cos(67.*u);
  c+=bg.z*tone*(.016*k+.06*pow(k,10.))*smoothstep(.1,.8,d);
  c*=1.-.65*smoothstep(.43,1.1,d);
  vec3 light=vec3(.972,.968,.984)-vec3(.062,.102,.05)*smoothstep(.16,.96,d);
  light+=.04*vec3(.5,.9,1.)*sin(q.x*4.+q.y*6.);
  light+=.018*bg.z*k;
  light-=vec3(.055,.035,.01)*exp(-sq((p.y-.24-.45*p.x)*6.));
  c=mix(c,light,bg.x);
  // A moving, printed waveform: the mesh bunches up into a luminous edge.
  if(field.w>0.){
    float k=p.x+.27*p.y;
    float w=p.y+.18*sin(k*2.6-time*.74)+.08*cos(k*4.8+time*.45);
    float u=w*27.+4.*sin(4.*w+.37*time)+time*.6;
    float hatch=1.-smoothstep(.015,.013+max(.03,fwidth(u)),abs(fract(u)-.5));
    float arc=smoothstep(.29,.95,d);
    float h=exp(-sq((w-.18)*3.))+exp(-sq((w+.52)*4.1));
    vec3 studio=mix(field.xyz,field.xyz*.79+.14*tone,sat(.72*p.x+.66*p.y+.4));
    studio+=h*(.09*hot+.06*tone)*(arc+.2);
    studio+=hatch*(hot-.22*field.xyz)*h*arc*.22;
    c=mix(c,studio,field.w);
  }
  if(bg.y>0.){
    float a=atan(p.y,p.x),l=log(.003+d);
    float rings=sin(23.*l+bg.w*8.+2.*sin(a*3.-time));
    float b=cos(a*120.+l*2.+time);
    c+=bg.y*mix(hot,tone,.5+.5*sin(a*2.+l))*(.055+.13*sq(rings)*(.4+.6*b))*smoothstep(.05,.6,d);
  }
  outColor=vec4(c,1.);
}`);

// Each luminous thread is a projected ribbon. A travelling pulse lights successive strands.
const silk=program(`
uniform vec4 path, flow, style;
out vec4 v;
vec2 curve(float u,float r,float idx) {
 float t=time*.75;
 float phase=flow.x+idx*.021+u*1.15;
 float z=cos(phase)*r;
 float x=(u-.5)*2.45;
 float y=path.x+path.y*x + path.z*sin(u*4.7+flow.x*.44)+
   path.w*(r*sin(phase)*(.57+.43*sin(7.*u+t))+.15*cos(phase*3.+u*4.));
 return vec2(x,y)/(1.+.14*z);
}
void main(){
 float i=float(gl_InstanceID);
 float r=i/159.*2.-1.;
 float u=float(gl_VertexID/2)/320.,side=gl_VertexID%2==0?-1.:1.;
 float seed=hash(vec2(i,45.));
 vec2 p=curve(u,r,i),t=normalize(curve(u+.002,r,i)-p);
 float peak=exp(-sq((u-flow.y-.018*r)/.04));
 float width=style.x*(.6+seed*seed+peak*2.);
 p+=side*vec2(-t.y,t.x)*width/1080.;
 v=vec4(side,u,r,seed);
 gl_Position=vec4(p*vec2(1.125,-2.),0.,1.);
}`,`
uniform vec4 flow,style;
uniform vec3 tone,hot;
in vec4 v; out vec4 outColor;
void main(){
 float peak=exp(-sq((v.y-flow.y-.018*v.z)/.045));
 float intensity=pow(1.-abs(v.x),1.6)*flow.z*(.2+.8*v.w*v.w);
 float u=.48+.5*sin(6.*v.y+v.z*2.+flow.x*.33);
 vec3 c=mix(tone,hot,u);
 c+=vec3(.76,.65,.57)*pow(sin(12.*v.y+v.z+.38*flow.x)*.5+.5,9.);
 intensity*=.18+.76*pow(.5+.5*cos(13.*v.z+flow.x+7.*v.y),3.);
 intensity*=mix(1.,smoothstep(.02,.48,abs(v.y-.5)),style.y);
 outColor=vec4((c+peak*1.2)*intensity*(1.+peak*4.),1.);
}`);
const stars=program(`
uniform vec3 drift; out vec3 v;
void main(){
 float i=float(gl_VertexID),seed=hash(vec2(i,73.));
 float x=hash(vec2(i,18.)),y=hash(vec2(i,17.));
 vec2 p=fract(vec2(x,y)+time*vec2(.01,-.027)*(.5+seed))-.5;
 p*=1.+drift.y*(.5+seed);
 gl_Position=vec4(p*2.,0.,1.);
 float w=pow(seed,21.);
 gl_PointSize=(1.6+2.*seed+30.*w)*drift.z;
 v=vec3(seed,drift.x*(.4+.6*sq(sin(i+time))),w);
}`,`
in vec3 v; out vec4 outColor;
void main(){
 float r=length(gl_PointCoord-.5)*2.;
 outColor=vec4(mix(vec3(.77,.9,1.),vec3(1.,.6,.44),v.x)*v.y*(1.-smoothstep(.05,1.,r))*mix(.56,.015,sqrt(v.z)),1.);
}`);
let color;
export function begin(t,{tone=[.59,.28,.86],hot=[.19,.89,.89],light=0,tunnel=0,ridges=0,warp=0,dust=.55,field=[0,0,0,0],flat}={}) {
  now=t;color={tone,hot};
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.disable(gl.BLEND);
  if(flat){ // one colour, '#rrggbb'
    gl.clearColor(...[1,3,5].map(i=>parseInt(flat.slice(i,i+2),16)/255),1);
    gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);return;
  }
  backdrop({tone,hot,bg:[light,tunnel,ridges,warp],field});
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE);
  if(dust)stars({drift:[dust,warp,W/1920]},950,1,gl.POINTS);
}
export function ribbon(path,phase,pulse,power=1,width=1.5,fade=0,c=color){
  gl.blendFunc(gl.ONE,gl.ONE);
  silk({...c,path,flow:[phase,pulse,power,0],style:[width,fade,0,0]},642,160);
}


const plate=program(`
uniform vec4 geom,centre,tilt,face;
out vec2 xy;out float side;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 xy=(corner(gl_VertexID)-.5)*(geom.xy+geom.w*2.);
 side=face.w<.5?0.:1.-float(gl_InstanceID)/face.w;
 vec3 p=vec3(xy,-side*centre.w);
 p.xy*=1.-.014*side;
 p.yz=spin(tilt.x)*p.yz;
 p.xz=spin(tilt.y)*p.xz;
 p.xy=spin(tilt.z)*p.xy;
 p=p*tilt.w+centre.xyz;
 gl_Position=vec4(p.xy/vec2(960.,-540.),0.,1.-p.z/1900.);
}`,`
uniform vec4 geom,centre,tilt,face,surf;
uniform vec4 focus,highlight,region;
uniform sampler2D plateTex;
in vec2 xy;in float side;out vec4 outColor;
float box(vec2 p,vec2 b,float r){
 vec2 d=abs(p)-b+r;
 return length(max(d,0.))+min(max(d.x,d.y),0.)-r;
}
float lineSeg(vec2 p,vec2 a,vec2 b){
 vec2 d=b-a;
 return length(p-a-d*sat(dot(p-a,d)/dot(d,d)));
}
float wink() {
 return max(exp(-sq((time-4.28)*24.)),exp(-sq((time-48.68)*23.)));
}
float mark(vec2 p){
 p.x=abs(p.x);
 float d=length(p-vec2(0,70))-36.;
 d=min(d,lineSeg(p,vec2(12.,98.),vec2(12.,112.))-4.);
 d=min(d,lineSeg(p,vec2(30.,76.),vec2(46.,76.))-4.);
 d=min(d,lineSeg(p,vec2(11.,40.),vec2(18.,27.))-4.);
 d=min(d,lineSeg(p,vec2(18.,27.),vec2(25.,21.))-4.);
 vec2 eye=p-vec2(13.,65.);
 eye.y*=1.+wink()*5.;
 d=max(d,11.-length(eye));
 float smile=length(p-vec2(0.,75.8))-12.1;
 float sd=(p.x <= (p.y-75.8)*1.1)?abs(smile):length(p-vec2(9,84));
 return max(d,2.45-sd);
}
vec3 alloy(float a,float z){
 float w=2.*a+z*.13+surf.x;
 vec3 lilac=vec3(.86,.716,1.),white=vec3(1.,.966,.89);
 vec3 c=vec3(.12,.066,.17)+lilac*(.35+.27*sin(w*2.+.2));
 c+=white*(.64*pow(.5+.5*cos(w*5.),10.));
 c*=.37+.51*smoothstep(.21,.64,z)+.21*cos(z*16.);
 return c + lilac*.37*(exp(-sq((z-.73)*36.))+exp(-sq((z-.06)*26.)));
}
void main(){
 vec2 st=xy/geom.xy+.5;
 float d=box(xy,geom.xy*.5,geom.z);
 float aa=max(.42,fwidth(d));
 float a=1.-smoothstep(-.55*aa,.55*aa,d);
 float angle=atan(xy.y,xy.x);
 if(face.x<-.5) {
   float shadow=exp(-sq(max(0.,d)/surf.y));
   outColor=vec4(vec3(.016,.009,.035),1.)*shadow*face.y;return;
 }
 if(a<.001)discard;
 if(side>.001){
   // Hide the interior of each extrusion slice: it must never bleed through a fading face.
   vec2 offset=centre.w*side*vec2(sin(tilt.y),sin(tilt.x));
   if(box(xy+offset,geom.xy*.5,geom.z)<-2.)discard;
   outColor=vec4(alloy(angle,side),1.)*(face.y*a);return;
 }
 vec4 tex=texture(plateTex,region.xy+st*region.zw);
 if(highlight.a>0.){
   // Focus lives in the screenshot's CSS coordinates and stays locked through camera moves.
   float f=box(xy+geom.xy*.5-focus.xy-focus.zw*.5,focus.zw*.5,6.);
   float edge=fwidth(f)+.001;
   float rim=1.-smoothstep(1.2,1.2+edge,abs(f));
   vec3 bright=mix(tex.rgb,highlight.rgb,.10);
   vec3 dim=tex.rgb*.54+vec3(.03,.02,.065);
   vec3 col=mix(bright,dim,smoothstep(0.,9.,f));
   tex.rgb=mix(tex.rgb,mix(col,highlight.rgb,rim),highlight.a);
 }
 if(face.x<.5){outColor=tex*face.y;return;}
 vec2 p=st-.5;
 float diag=p.x*.64+p.y+tilt.x*.43;
 float shine=exp(-sq((diag-surf.x)*5.));
 float beam=exp(-sq((diag-surf.x-.20)*42.));
 vec3 metal=alloy(angle,.62);
 vec3 col=tex.rgb;
 if(face.x>1.5){
   // Multilayer anodised key with a polished lip and two moving softbox reflections.
   vec3 c=vec3(.067,.041,.105);
   if(face.x<2.5)c=vec3(.175,.085,.177);
   c+=vec3(.49,.227,.432)*sq(sat(.43-diag));
   c+=vec3(.046,.212,.237)*exp(-sq((p.x+p.y-.71)*4.));
   c+=vec3(.22,.105,.19)*exp(-sq((p.x-p.y-.59)*5.));
   c+=.036*vec3(.86,.79,1.)*sin(7.*diag+time*.6);
   c+=.14*pow(.5+.5*cos(angle*3.+surf.x*4.),3.)*exp(-abs(d)*49./geom.x);
   c+=vec3(.18,.164,.19)*shine+vec3(.064,.048,.066)*beam;
   col=c;
   if(face.x<2.5){
     // The brand's Bo Do mascot, built as a relief rather than a flat screen print.
     vec2 b=p*136.36+vec2(0.,65.);
     float m=mark(b);
     float s=clamp(aa*136./geom.x,.08,1.1);
     float k=1.-smoothstep(-s*.5,s*.5,m);
     float shadow=1.-smoothstep(-1.,3.,mark(b-vec2(0,2)));
     col*=1.-shadow*.64;
     vec3 ceramic=mix(vec3(.71,.64,.81),vec3(1.,.99,1.),sat(.81-p.y*1.14+shine));
     ceramic*=.79+.21*smoothstep(.0,1.,-m);
     ceramic+=exp(-sq((m+.8)*2.))*.29;
     col=mix(col,ceramic,k);
     float eye=length(vec2(abs(b.x+3.5)-13.,b.y-61.))-4.;
     col=mix(col,vec3(1.),(1.-smoothstep(-s,s,eye))*(1.-smoothstep(.0,.34,wink())));
     float tip=length(vec2(abs(b.x)-25.,b.y-21.))-7.5;
     col+=vec3(.01,.7,.61)*exp(-max(0.,tip)*.27)*(.33+surf.z);
     col=mix(col,vec3(.1,.83,.693)+.11*sin(b.y*.42)+surf.z*.23,1.-smoothstep(-s*.5,s*.5,tip));
   }else{
     col=col*(1.-tex.a)+tex.rgb;
   }
 }else col+=face.z*(shine*.095+beam*.013)*vec3(.89,.91,1.);
 float rimwidth=max(1.1,face.x>1.5?geom.x*.014:1.12);
 float w=smoothstep(-rimwidth-aa*.45,-rimwidth+aa*.45,d);
 vec3 rim=mix(metal,vec3(1.,.97,1.),.78*shine+.23);
 rim*=.63+.48*smoothstep(-rimwidth,0.,d);
 if(face.x>1.5){
   col+=exp(-sq((d/geom.x+.029)*420.))*(.17+.17*sin(angle*4.+surf.x));
   col+=.45*vec3(.575,.359,.72)*exp(d*150./geom.x);
 }
 col=mix(col,rim,w*(face.x>1.5?.95:.48));
 outColor=vec4(col,1.)*(face.y*a);
}`);
const blank=texture();
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
const rad=Math.PI/180;
export const badge={w:400,h:400};
export function put(img,x,y,{s=1,z=0,rx=0,ry=0,rz=0,a=1,r=0,depth=0,shadow=0,mat=r?1:0,shine=.5,sweep=.5*Math.sin(now*1.18),pulse=0,add=false,focus=[0,0,0,0],highlight=[0,0,0,0]}={}) {
  if(a<=.001||s<=.001)return;
  const {w,h}=img, tilt=[rad*rx,rad*ry,rad*rz,s];
  gl.bindTexture(gl.TEXTURE_2D,img.id||blank);
  gl.blendFunc(gl.ONE,add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
  if(shadow>0)plate({geom:[w,h,r,168],centre:[x-960+5*s,y-540+43*s,z,0],tilt,face:[-1,a*shadow,0,0],surf:[0,74,0,0]});
  const n=depth?Math.min(55,Math.ceil(depth*s*(Math.abs(Math.sin(ry*rad))+Math.abs(Math.sin(rx*rad)))*1.85)+2):0;
  plate({geom:[w,h,r,mat?3:0],centre:[x-960,y-540,z,depth],tilt,face:[mat,a,shine,n],surf:[sweep,0,pulse,0],focus,highlight,region:img.region||[0,0,1,1]},4,n+1);
}
export function mascot(x,y,size,p={}){
  put(badge,x,y,{mat:2,s:size/400,r:92,depth:51,shadow:.55,...p});
}

// A single exposure pass: diffuse halation from the mip pyramid, radial shutter on rapid dolly cuts, fine grain.
const grade=program(screen,frag+`
uniform sampler2D picture;
uniform vec4 lens;
uniform vec3 glint;
void main(){
 vec2 p=vec2(uv.x,1.-uv.y),o=p-.5;
 float r=length(o);
 vec3 c=textureLod(picture,p,0.).rgb;
 if(lens.x>.0002){
   vec2 v=o*lens.x;
   for(int i=1;i<=8;i++){
     float k=float(i)/8.;
     vec3 a=textureLod(picture,p-v*k,1.).rgb;
     c+=a*vec3(.6+k*.8,1.,1.4-k*.8);
   }
   c/=9.;
 }
 vec3 glow=textureLod(picture,p,3.4).rgb*.35+textureLod(picture,p,5.4).rgb*.39+textureLod(picture,p,7.).rgb*.26;
 c+=lens.y*glow*glow*(1.-c);
 c+=lens.y*.12*glow;
 c=mix(c,vec3(1.,.965,.94),lens.z);
 vec2 d=(uv-glint.xy)*vec2(1.78,1.);
 c+=glint.z*(vec3(1.,.85,.76)*exp(-dot(d,d)*110.)+.62*vec3(.7,.48,1.)*exp(-abs(d.y)*240.-abs(d.x)*3.)+vec3(.26,.14,.21)*exp(-length(d)*4.));
 c*=1.-.23*smoothstep(.33,.77,r);
 c+=.019*(hash(gl_FragCoord.xy+mod(time*60.,193.))-.5);
 outColor=vec4(c*lens.w,1.);
}`);
export function finish({blur=0,bloom=.31,flash=0,gain=1,glint=[0,0,0],clean=false}={}) {
  if(clean){
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    return;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D,frame); gl.generateMipmap(gl.TEXTURE_2D);
  grade({lens:[blur,bloom,flash,gain],glint});
}

