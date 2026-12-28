'use strict';
(() => {
  const canvas=document.getElementById('particles'), ctx=canvas.getContext('2d');
  if(!ctx)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w=0,h=0,particles=[],dpr=1,t=0,frame;
  let seed=78173;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
  function resize(){
    const rect=canvas.getBoundingClientRect();
    w=rect.width;h=rect.height;dpr=Math.min(devicePixelRatio||1,1.5);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);seed=78173;
    particles=Array.from({length:w<600?78:155},()=>({x:rnd()*w,y:rnd()*h,r:.4+rnd()*1.55,a:.13+rnd()*.76,v:.05+rnd()*.25,p:rnd()*Math.PI*2,kind:rnd()}));
    draw(0);
  }
  function draw(dt){
    if(!w||!h)return;
    t+=dt;ctx.clearRect(0,0,w,h);
    // Gentle drifting stars, luminous dust and delicate original paper-wing shapes.
    for(const p of particles){
      const x=(p.x + Math.sin(t*.00010+p.p)*9 + w)%w;
      const y=((p.y-t*p.v*.019)%h+h)%h;
      const flick=.65+.35*Math.sin(t*.0011+p.p);
      ctx.globalAlpha=p.a*flick;
      ctx.fillStyle=p.kind<.22?'#7fd7ff':'#c3e4ff';
      ctx.beginPath();ctx.arc(x,y,p.r,0,Math.PI*2);ctx.fill();
      if(p.kind>.94){
        ctx.strokeStyle='#bceaff';ctx.lineWidth=.55;
        ctx.beginPath();ctx.moveTo(x-p.r*4,y);ctx.lineTo(x+p.r*4,y);ctx.moveTo(x,y-p.r*4);ctx.lineTo(x,y+p.r*4);ctx.stroke();
      }
    }
    // Four quiet shapes suggest folded paper/butterflies without copying the official artwork.
    const wings=[[.07,.42,10],[.91,.23,9],[.87,.68,13],[.25,.77,8]];
    for(const [nx,ny,s] of wings){
      const x=nx*w+Math.sin(t*.00018+nx*8)*8,y=ny*h+Math.cos(t*.00015+ny*8)*7;
      ctx.globalAlpha=.25;ctx.strokeStyle='#a6daff';ctx.fillStyle='#82beff';ctx.lineWidth=.7;
      ctx.save();ctx.translate(x,y);ctx.rotate(-.45+Math.sin(t*.001+nx)*.11);
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-s,-s*.8);ctx.lineTo(-s*.43,s*.25);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(s,-s*.8);ctx.lineTo(s*.36,s*.34);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
    }
    ctx.globalAlpha=1;
  }
  let prev=0;
  function tick(now){draw(prev?Math.min(now-prev,40):0);prev=now;frame=requestAnimationFrame(tick)}
  new ResizeObserver(resize).observe(canvas);resize();
  if(!reduce)frame=requestAnimationFrame(tick);
  document.addEventListener('visibilitychange',()=>{if(reduce)return;if(document.hidden){cancelAnimationFrame(frame);prev=0}else{frame=requestAnimationFrame(tick)}});
})();

(async () => {
const root=document.getElementById('viewer'), canvas=document.getElementById('disc'), status=document.getElementById('hint'), side=document.getElementById('side');
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,highp:true});
function fallback(message){status.textContent=message;canvas.hidden=true;root.classList.remove('ready');root.querySelectorAll('button').forEach(b=>b.disabled=true);}
if(!gl){fallback('3D unavailable on this browser. Showing the concept render.');return;}
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
try{
const res=await fetch('Nanatsukaze_AO_CD.glb');if(!res.ok)throw Error('Could not load the 3D file');
const raw=new Uint8Array(await res.arrayBuffer()),dv=new DataView(raw.buffer);
if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw Error('Invalid 3D file');
const jsonLen=dv.getUint32(12,true);
const doc=JSON.parse(new TextDecoder().decode(raw.subarray(20,20+jsonLen)));const binAt=28+jsonLen;
function bytes(i){const b=doc.bufferViews[i];return raw.subarray(binAt+(b.byteOffset||0),binAt+(b.byteOffset||0)+b.byteLength)}
function accessor(i){const a=doc.accessors[i],b=doc.bufferViews[a.bufferView];return {a,data:raw.subarray(binAt+(b.byteOffset||0)+(a.byteOffset||0),binAt+(b.byteOffset||0)+b.byteLength)}}
const vs=`
attribute vec3 aPosition;attribute vec3 aNormal;attribute vec2 aUV;
uniform vec2 uRot;uniform vec2 uSize;uniform float uZoom;uniform float uTilt;
varying vec3 vNormal;varying vec3 vLocal;varying vec3 vWorld;varying vec2 vUV;
vec3 rot(vec3 p){float cx=cos(uRot.x),sx=sin(uRot.x),cy=cos(uRot.y),sy=sin(uRot.y);p=vec3(p.x,cx*p.y-sx*p.z,sx*p.y+cx*p.z);return vec3(cy*p.x+sy*p.z,p.y,-sy*p.x+cy*p.z);}
void main(){vLocal=vec3(aPosition.x,-aPosition.z,aPosition.y)/.06;vec3 p=rot(vLocal);vNormal=rot(vec3(aNormal.x,-aNormal.z,aNormal.y));vWorld=p;vUV=aUV;float w=3.8-p.z;gl_Position=vec4(p.xy*uSize*3.8*uZoom+vec2(0.,uTilt*w),w*.01-p.z*.90,w);}
`;
const fs=`
precision mediump float;
varying vec3 vNormal;varying vec3 vLocal;varying vec3 vWorld;varying vec2 vUV;
uniform sampler2D uTex;uniform vec3 uColor;uniform float uHasTex;uniform float uMetal;uniform float uRough;uniform float uData;uniform float uHub;uniform float uEdge;uniform float uTime;
vec3 spectrum(float h){return .5+.5*cos(h+vec3(0.,-2.094395,2.094395));}
void main(){
 vec3 n=normalize(vNormal);vec3 v=normalize(vec3(0.,0.,3.8)-vWorld);if(dot(n,v)<0.)n=-n;
 vec3 l=normalize(vec3(-.43,.72,1.));vec3 r=reflect(-v,n);
 vec3 base=mix(uColor,texture2D(uTex,vUV).rgb,uHasTex);
 float radius=length(vLocal.xy),phi=atan(vLocal.y,vLocal.x);
 float diffuse=max(0.,dot(n,l));float fres=pow(1.-max(0.,dot(n,v)),3.);
 float soft=pow(max(0.,dot(n,normalize(v+l))),mix(70.,10.,uRough));
 float strip=exp(-pow((r.x+.34)/.22,2.))*max(.16,1.-abs(r.y-.16)*.67);
 float rim=exp(-pow((r.y-.40)/.10,2.))*max(.12,1.-abs(r.x+.2)*.65);
 vec3 col=base*(.88+.17*diffuse)+vec3(.22,.41,.69)*fres*.14;
 col+=vec3(.79,.90,1.)*soft*(.018+uMetal*.11);
 if(uData>.5){
   float phase=phi*3.+r.x*5.+r.y*3.+radius*5.;
   float a=pow(max(0.,cos(phi-r.x*2.8-r.y*1.9)),11.);
   float b=pow(max(0.,cos(phi+3.14159+r.x*2.0)),16.);
   float grooves=.015*sin(radius*560.);
   vec3 silver=base*(.71+.10*diffuse)+vec3(.11,.15,.20);
   col=silver+grooves+vec3(.22,.27,.34)*strip;
   col=mix(col,spectrum(phase)*.52+vec3(.42),.51*a+.35*b);
   col+=vec3(.12)*rim;
 }
 if(uHub>.5){
   float rings=pow(max(0.,cos(radius*188.)),8.)*.04;
   col=mix(vec3(.09,.14,.24),vec3(.28,.48,.68),strip*.7+fres*.3)+rings;
   col+=vec3(.3,.6,.86)*rim*.21;
 }
 if(uEdge>.5){
   col=mix(vec3(.15,.24,.38),vec3(.66,.87,1.),.23+.65*strip)+vec3(.17,.30,.47)*fres;
 }
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}
`;
function shader(t,s){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const loc={};for(const k of ['uRot','uSize','uZoom','uTilt','uTex','uColor','uHasTex','uMetal','uRough','uData','uHub','uEdge','uTime'])loc[k]=gl.getUniformLocation(program,k);
const at={};for(const k of ['aPosition','aNormal','aUV'])at[k]=gl.getAttribLocation(program,k);
const white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
const textures=await Promise.all(doc.images.map(async im=>{
 const blob=new Blob([bytes(im.bufferView)],{type:im.mimeType}), url=URL.createObjectURL(blob);
 try{
  const img=new Image();img.src=url;await img.decode();const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  const pow2=n=>n>0&&(n&(n-1))===0;
  if(pow2(img.width)&&pow2(img.height)){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D)}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return tx;
 }finally{URL.revokeObjectURL(url)}
}));
function buffer(i,target){const {a,data}=accessor(i),b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);return {b,a}}
const parts=doc.meshes[0].primitives.map(p=>({pos:buffer(p.attributes.POSITION,gl.ARRAY_BUFFER),norm:buffer(p.attributes.NORMAL,gl.ARRAY_BUFFER),uv:buffer(p.attributes.TEXCOORD_0,gl.ARRAY_BUFFER),idx:buffer(p.indices,gl.ELEMENT_ARRAY_BUFFER),mat:doc.materials[p.material]}));
if(parts.some(p=>p.idx.a.componentType===5125)&&!gl.getExtension('OES_element_index_uint'))throw Error('Model requires uncommon 32-bit indices');
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
let rx=.24,ry=-.24,zoom=.83,trx=rx,try_=ry,tzoom=zoom,spinning=false,frame=0,prev=0,tilt=0;
const front=document.getElementById('front'),back=document.getElementById('back'),spin=document.getElementById('spin'),reset=document.getElementById('reset');
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
function render(now=0){
 const dt=prev?Math.min(now-prev,40):16;prev=now;
 if(spinning)try_+=dt*.00047;
 const smoothing=reduce?1:1-Math.exp(-dt*.017);
 rx+=(trx-rx)*smoothing;ry+=(try_-ry)*smoothing;zoom+=(tzoom-zoom)*smoothing;
 let offset=reduce?0:Math.sin(now*.00075)*.007;
 const activeDrag=pointers.size>0;
 const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
 gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);
 gl.uniform2f(loc.uRot,rx,ry);gl.uniform2f(loc.uSize,Math.min(1,h/w),Math.min(1,w/h));gl.uniform1f(loc.uZoom,zoom);gl.uniform1f(loc.uTilt,offset);gl.uniform1i(loc.uTex,0);
 for(const p of parts){
  for(const [x,key,n] of [[p.pos,'aPosition',3],[p.norm,'aNormal',3],[p.uv,'aUV',2]]){
   gl.bindBuffer(gl.ARRAY_BUFFER,x.b);gl.enableVertexAttribArray(at[key]);gl.vertexAttribPointer(at[key],n,gl.FLOAT,false,0,0);
  }
  const m=p.mat.pbrMetallicRoughness||{},tc=m.baseColorTexture,c=m.baseColorFactor||[1,1,1,1],name=p.mat.name||'';
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tc?textures[doc.textures[tc.index].source]:white);
  gl.uniform3f(loc.uColor,c[0],c[1],c[2]);gl.uniform1f(loc.uHasTex,tc?1:0);gl.uniform1f(loc.uMetal,m.metallicFactor??1);gl.uniform1f(loc.uRough,m.roughnessFactor??1);
  gl.uniform1f(loc.uData,name.startsWith('04')?1:0);gl.uniform1f(loc.uHub,name.startsWith('02')?1:0);gl.uniform1f(loc.uEdge,(name.startsWith('03')||name.startsWith('05'))?1:0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,p.idx.b);gl.drawElements(gl.TRIANGLES,p.idx.a.count,p.idx.a.componentType,0);
 }
 const isBack=Math.cos(rx)*Math.cos(ry)<0;
 side.textContent=isBack?'Optical data side':'Label side';
 front.setAttribute('aria-pressed',String(!isBack));back.setAttribute('aria-pressed',String(isBack));
 canvas.dataset.rendered='yes';root.classList.add('ready');
 frame=0;
 if(!document.hidden&&(!reduce||spinning||activeDrag||Math.abs(trx-rx)+Math.abs(try_-ry)+Math.abs(tzoom-zoom)>.0001))frame=requestAnimationFrame(render);
}
function schedule(){if(!frame)frame=requestAnimationFrame(render)}
const pointers=new Map();
function span(){const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0}
function stopSpin(){spinning=false;spin.setAttribute('aria-pressed','false')}
canvas.addEventListener('pointerdown',e=>{stopSpin();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});schedule()});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),before=span();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const after=span();if(before>0&&after>0)tzoom=clamp(tzoom*after/before,.42,1.38);else if(pointers.size===1){try_+=(e.clientX-old.x)*.009;trx+=(e.clientY-old.y)*.009;}schedule()});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();tzoom=clamp(tzoom*Math.exp(-e.deltaY*.0013),.42,1.38);schedule()},{passive:false});
function align(backSide){stopSpin();trx=.07;const desired=backSide?Math.PI:0;try_=desired+2*Math.PI*Math.round((ry-desired)/(2*Math.PI));schedule();}
front.addEventListener('click',()=>align(false));back.addEventListener('click',()=>align(true));
spin.addEventListener('click',()=>{spinning=!spinning;spin.setAttribute('aria-pressed',String(spinning));schedule()});
reset.addEventListener('click',()=>{stopSpin();trx=.24;try_=-.24+2*Math.PI*Math.round((ry+.24)/(Math.PI*2));tzoom=.83;schedule()});
canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-'].includes(e.key))return;e.preventDefault();stopSpin();if(e.key==='ArrowLeft')try_-=.17;if(e.key==='ArrowRight')try_+=.17;if(e.key==='ArrowUp')trx-=.17;if(e.key==='ArrowDown')trx+=.17;if(e.key==='+')tzoom=clamp(tzoom*1.1,.42,1.38);if(e.key==='-')tzoom=clamp(tzoom/1.1,.42,1.38);schedule()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;prev=0}else schedule()});
new ResizeObserver(schedule).observe(canvas);
status.textContent='Drag to rotate · Pinch to zoom';
schedule();
}catch(err){fallback('3D preview unavailable. Showing the concept render.');console.error(err);}
})();
