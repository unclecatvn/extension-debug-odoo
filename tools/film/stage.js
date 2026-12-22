// A perspective compositor. One unit = a pixel on a 1920 × 1080 artboard. Paintings and recorded frames are planes, drawn on
// the GPU over one ground; a plane may be out of focus or catch a light.
export const canvas = document.querySelector('canvas');
canvas.width = +(new URLSearchParams(location.search).get('w') || 1920);
canvas.height = canvas.width * 9 / 16;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
if (!gl) throw Error('The film requires WebGL 2');
const W = canvas.width, H = canvas.height;
const header = `#version 300 es
precision highp float;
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
  return (uniforms)=>{
    gl.useProgram(p);
    for (const [k,x] of Object.entries(uniforms)) {
      if(typeof x === 'number') gl.uniform1f(loc[k],x);
      else gl['uniform'+x.length+'fv'](loc[k],x);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  };
}
function texture(mipmap=false) {
  const id=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,id);
  for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmap?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return id;
}
const frame=texture(), fbo=gl.createFramebuffer();
gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,frame,0);

// Static typesetting is rasterised once, at print scale. Dynamic layers reuse one surface each.
const plates = new Map();
// Upload only changed screencast frames. Always sample the original 3× recording on a zoom.
export function filmGate() {
  const id=texture(true);
  if(aniso)gl.texParameteri(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8);
  return {id,update(image){
    gl.bindTexture(gl.TEXTURE_2D,id);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
  }};
}
// A page seen at a grazing angle stays sharp along its length.
const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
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

/** A new picture, on one colour: '#rrggbb'. */
export function begin(flat) {
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.clearColor(...[1,3,5].map(i=>parseInt(flat.slice(i,i+2),16)/255),1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}

const plate=program(`
uniform vec4 geom,centre,tilt;
out vec2 xy;out float depth;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 xy=(vec2(gl_VertexID%2,gl_VertexID/2)-.5)*(geom.xy+geom.w*2.);
 vec3 p=vec3(xy,0.);
 p.yz=spin(tilt.x)*p.yz;
 p.xz=spin(tilt.y)*p.xz;
 p.xy=spin(tilt.z)*p.xy;
 p=p*tilt.w+centre.xyz;
 depth=p.z;
 gl_Position=vec4(p.xy/vec2(960.,-540.),0.,1.-p.z/1900.);
}`,`
uniform vec4 geom,region;
uniform vec2 face; // opacity; 1 for the shadow, 2 to dither a soft gradient
uniform vec4 fx; // blur in px; more blur by 100 units away from the focus depth; that depth; where a light crosses (0: none)
uniform sampler2D picture;
in vec2 xy;in float depth;out vec4 color;
void main(){
 vec2 q=abs(xy)-geom.xy*.5+geom.z;
 float d=length(max(q,0.))+min(max(q.x,q.y),0.)-geom.z;
 if(face.y>.5&&face.y<1.5){
   float s=max(0.,d)/74.;
   color=vec4(vec3(.016,.009,.035),1.)*exp(-s*s)*face.x;return;
 }
 float blur=fx.x+fx.y*abs(depth-fx.z)/100.;
 float aa=max(max(.42,fwidth(d)),blur);
 float a=geom.z>0.?1.-smoothstep(-.55*aa,.55*aa,d):1.;
 vec2 st=xy/geom.xy+.5,uv=region.xy+st*region.zw;
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 if(fx.x+fx.y==0.)color=texture(picture,uv);
 else{ // a disc of samples, each smoothed over its share of the disc; no branch on the amount, so no seam
   vec2 reach=blur*region.zw/geom.xy;
   dx.x+=reach.x/3.;dy.y+=reach.y/3.;
   color=vec4(0.);
   for(int i=0;i<20;i++){
     float k=float(i),r=sqrt((k+.5)/20.),t=2.39996*k;
     color+=textureGrad(picture,uv+reach*r*vec2(cos(t),sin(t)),dx,dy);
   }
   color/=20.;
 }
 if(fx.w!=0.)color.rgb+=.16*exp(-pow((st.x+.45*st.y-fx.w)*5.,2.))*color.a;
 if(face.y>1.5)color.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/160.*color.a;
 color*=face.x*a;
}`);
const rad=Math.PI/180;
/** A plane centred on x, y: scale, depth, tilt in degrees, opacity, corner radius, strength of its shadow. */
export function put(img,x,y,{s=1,z=0,rx=0,ry=0,rz=0,a=1,r=0,shadow=0,blur=0,dof=0,focus=0,sheen=0,dither=false}={}) {
  if(a<=.001||s<=.001)return;
  const {w,h}=img, tilt=[rad*rx,rad*ry,rad*rz,s], region=img.region||[0,0,1,1];
  gl.bindTexture(gl.TEXTURE_2D,img.id);
  const fx=[blur,dof,focus,sheen];
  if(shadow>0)plate({geom:[w,h,r,168],centre:[x-960+5*s,y-540+43*s,z,0],tilt,face:[a*shadow,1],region,fx});
  plate({geom:[w,h,r,0],centre:[x-960,y-540,z,0],tilt,face:[a,dither?2:0],region,fx});
}
export function finish() {
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
