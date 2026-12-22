// A perspective compositor. One unit = a pixel on a 1920 × 1080 artboard. Paintings and recorded frames are planes, drawn on
// the GPU over one flat ground.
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

/** A new picture, on one colour: '#rrggbb'. */
export function begin(flat) {
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.clearColor(...[1,3,5].map(i=>parseInt(flat.slice(i,i+2),16)/255),1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}

const plate=program(`
uniform vec4 geom,centre,tilt;
out vec2 xy;
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 xy=(vec2(gl_VertexID%2,gl_VertexID/2)-.5)*(geom.xy+geom.w*2.);
 vec3 p=vec3(xy,0.);
 p.yz=spin(tilt.x)*p.yz;
 p.xz=spin(tilt.y)*p.xz;
 p.xy=spin(tilt.z)*p.xy;
 p=p*tilt.w+centre.xyz;
 gl_Position=vec4(p.xy/vec2(960.,-540.),0.,1.-p.z/1900.);
}`,`
uniform vec4 geom,region;
uniform vec2 face; // opacity; 1 for the shadow
uniform sampler2D picture;
in vec2 xy;out vec4 color;
void main(){
 vec2 q=abs(xy)-geom.xy*.5+geom.z;
 float d=length(max(q,0.))+min(max(q.x,q.y),0.)-geom.z;
 if(face.y>.5){
   float s=max(0.,d)/74.;
   color=vec4(vec3(.016,.009,.035),1.)*exp(-s*s)*face.x;return;
 }
 float aa=max(.42,fwidth(d));
 float a=geom.z>0.?1.-smoothstep(-.55*aa,.55*aa,d):1.;
 color=texture(picture,region.xy+(xy/geom.xy+.5)*region.zw)*(face.x*a);
}`);
const rad=Math.PI/180;
/** A plane centred on x, y: scale, depth, tilt in degrees, opacity, corner radius, strength of its shadow. */
export function put(img,x,y,{s=1,z=0,rx=0,ry=0,rz=0,a=1,r=0,shadow=0}={}) {
  if(a<=.001||s<=.001)return;
  const {w,h}=img, tilt=[rad*rx,rad*ry,rad*rz,s], region=img.region||[0,0,1,1];
  gl.bindTexture(gl.TEXTURE_2D,img.id);
  if(shadow>0)plate({geom:[w,h,r,168],centre:[x-960+5*s,y-540+43*s,z,0],tilt,face:[a*shadow,1],region});
  plate({geom:[w,h,r,0],centre:[x-960,y-540,z,0],tilt,face:[a,0],region});
}
export function finish() {
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
  gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
