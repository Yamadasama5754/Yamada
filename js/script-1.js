
(()=>{
const ART=window.ART_DATA;
const $=id=>document.getElementById(id);
let R;
try{R=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,alpha:true});}catch(e){$("msg").hidden=false;return;}
R.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene(),inner=new THREE.Scene(),cam=new THREE.PerspectiveCamera(36,1,.02,100);
const V=(x,y,z)=>new THREE.Vector3(x,y,z),C=h=>new THREE.Color(h),rnd=(a=1,b=0)=>b+Math.random()*(a-b);
const clamp=x=>Math.min(1,Math.max(0,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const noise=p=>Math.sin(p.x*7+Math.sin(p.y*5))*Math.sin(p.y*9+p.z*4)*Math.sin(p.z*8+p.x*3);

// spider lily sprite: curled petals with light edges, long stamens
function lilySprite(turn){
  const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
  x.translate(64,64);x.rotate(turn);x.lineCap="round";
  const petal=(w,col,len)=>{x.strokeStyle=col;x.lineWidth=w;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(len*.35,-len*.45,len*1.1,-len*.5,len*.9,len*.12);x.stroke();};
  for(let i=0;i<6;i++){x.rotate(Math.PI/3);petal(13,"#8d8d8d",44);petal(8,"#d9d9d9",43);petal(2.5,"#fff",41);}
  for(let i=0;i<7;i++){x.rotate(Math.PI*2/7);x.strokeStyle="#e8e8e8";x.lineWidth=2;x.beginPath();x.moveTo(0,0);x.quadraticCurveTo(-30,-26,-17,-57);x.stroke();
    x.fillStyle="#fff";x.beginPath();x.arc(-17,-56,4,0,7);x.fill();}
  const g=x.createRadialGradient(0,0,0,0,0,17);g.addColorStop(0,"#fff");g.addColorStop(1,"#777");x.fillStyle=g;x.beginPath();x.arc(0,0,15,0,7);x.fill();
  return new THREE.CanvasTexture(c);
}
const sprites=[0,.3,.62].map(lilySprite);
const gc=document.createElement("canvas");gc.width=gc.height=64;const gx=gc.getContext("2d");
const rg=gx.createRadialGradient(32,32,0,32,32,32);rg.addColorStop(0,"rgba(255,255,255,1)");rg.addColorStop(1,"rgba(255,255,255,0)");gx.fillStyle=rg;gx.fillRect(0,0,64,64);
const glowTex=new THREE.CanvasTexture(gc);

// animated flowers; size is in world units
const U={uTime:{value:0},uScale:{value:1000},uBeat:{value:0},uSplit:{value:0}};
const VS=`attribute float seed;uniform float uTime,uScale,uBeat,uSize,uGrow,uSplit;varying vec3 vC;varying float vR,vT;
void main(){
  float k=uGrow>.5?clamp((uTime-(position.y+1.4)*.75-seed*.9)/1.1,0.,1.):1.;
  float g=k<1.?k*k*(3.-2.*k)+sin(k*3.14159)*.22:1.;
  vec3 q=position;q.x+=(position.x<0.?-1.:1.)*uSplit*(1.+seed*.6);q.y+=(seed-.5)*uSplit*.5;
  vec4 mv=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=uSize*(.7+.6*seed)*g*uScale/-mv.z;
  vC=color;vR=seed*6.283+(1.-k)*2.5;
}`;
const FS=`uniform sampler2D map;uniform float uGlow;varying vec3 vC;varying float vR;
void main(){
  vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);
  vec4 t=texture2D(map,mat2(c,-s,s,c)*q+.5);
  if(uGlow<.5&&t.a<.45)discard;
  gl_FragColor=vec4(vC*t.rgb*1.08,uGlow>.5?t.a*.3:1.);
}`;
function points(pos,col,w,map,glow,grow,tw=1){
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));g.setAttribute("color",new THREE.Float32BufferAttribute(col,3));
  g.setAttribute("seed",new THREE.Float32BufferAttribute(Array.from({length:pos.length/3},Math.random),1));
  const m=new THREE.ShaderMaterial({uniforms:Object.assign({map:{value:map},uSize:{value:w},uGlow:{value:glow?1:0},uGrow:{value:grow?1:0},uTw:{value:tw}},U),
    vertexShader:VS,fragmentShader:FS,vertexColors:true,transparent:!!glow,depthWrite:!glow,blending:glow?THREE.AdditiveBlending:THREE.NormalBlending});
  const p=new THREE.Points(g,m);p.frustumCulled=false;return p;
}
// cover a surface with flowers
const LIGHT=V(.4,.55,.75).normalize();
const cores=[];
function bloomOn(geo,count,palette,parent,w=.16){
  geo.computeVertexNormals();
  const P=geo.attributes.position,N=geo.attributes.normal,I=geo.index,areas=[];let total=0;
  const A=V(),B=V(),D=V(),e=V(),f=V();
  for(let i=0;i<I.count;i+=3){A.fromBufferAttribute(P,I.getX(i));B.fromBufferAttribute(P,I.getX(i+1));D.fromBufferAttribute(P,I.getX(i+2));total+=e.subVectors(B,A).cross(f.subVectors(D,A)).length();areas.push(total);}
  const sets=[0,1,2].map(()=>({p:[],c:[]}));
  for(let n=0;n<count;n++){
    const r=Math.random()*total;let lo=0,hi=areas.length-1;while(lo<hi){const m=(lo+hi)>>1;if(areas[m]<r)lo=m+1;else hi=m;}
    const a=I.getX(lo*3),b=I.getX(lo*3+1),c=I.getX(lo*3+2);let u=Math.random(),v=Math.random();if(u+v>1){u=1-u;v=1-v;}
    const mix=(src,out)=>{A.fromBufferAttribute(src,a);B.fromBufferAttribute(src,b).sub(A);D.fromBufferAttribute(src,c).sub(A);return out.copy(A).addScaledVector(B,u).addScaledVector(D,v);};
    const p=mix(P,V()),nr=mix(N,V()).normalize();p.addScaledVector(nr,rnd(.09,-.01));
    const k=noise(p.clone().multiplyScalar(.9));
    let col=C(palette[k>.22?1:k<-.22?2:0]);
    if(Math.random()<.13)col.lerp(C([0xff7ab8,0xffc04d,0xb56bff,0xff5a5a][Math.random()*4|0]),.75);
    col.multiplyScalar(.5+.7*Math.max(0,nr.dot(LIGHT))+rnd(.22,-.1));
    const s=sets[n%3];s.p.push(p.x,p.y,p.z);s.c.push(col.r,col.g,col.b);
  }
  sets.forEach((s,i)=>parent.add(points(s.p,s.c,w*(.82+i*.2),sprites[i],false,true)));
  const core=new THREE.MeshBasicMaterial({color:C(palette[0]).multiplyScalar(.25),side:THREE.DoubleSide,transparent:true});cores.push(core);
  parent.add(new THREE.Mesh(geo,core));
}
function tubeGeo(pts,r0,r1,seg=48,rad=16){
  const cur=new THREE.CatmullRomCurve3(pts),geo=new THREE.TubeGeometry(cur,seg,1,rad,false),a=geo.attributes.position;
  for(let i=0;i<=seg;i++){const c=cur.getPointAt(i/seg),r=r0+(r1-r0)*i/seg;
    for(let j=0;j<=rad;j++){const k=i*(rad+1)+j,v=V(a.getX(k),a.getY(k),a.getZ(k)).sub(c).multiplyScalar(r).add(c);a.setXYZ(k,v.x,v.y,v.z);}}
  return geo;
}
function shape(d){
  const t=(d.y+1)/2,w=.4+.6*ease(t*1.25);
  const p=V(d.x*w*1.16,d.y*1.2,d.z*w*.85);
  p.x+=Math.pow(1-t,2)*.6;
  const groove=Math.exp(-Math.pow((d.x-(-.05-d.y*.38))/.09,2))*clamp(d.z*3);
  return p.multiplyScalar(1-.07*groove+.03*noise(d));
}
const heart=new THREE.Group();scene.add(heart);
const body=new THREE.SphereGeometry(1,90,70),P=body.attributes.position;
for(let i=0;i<P.count;i++){const p=shape(V(P.getX(i),P.getY(i),P.getZ(i)).normalize());P.setXYZ(i,p.x,p.y,p.z);}
bloomOn(body,9500,[0xff1438,0xc80a24,0xff3a2a],heart);
// golden fat along the upper groove
const ring=[];for(let a=-1.3;a<=1.3;a+=.26)ring.push(shape(V(Math.sin(a),.42+Math.sin(a*4)*.08,Math.cos(a)).normalize()).multiplyScalar(1.03));
bloomOn(tubeGeo(ring,.09,.07),700,[0xffa62b,0xff6a1f,0xffd066],heart,.12);
const vessel=(pts,r0,r1,n,pal)=>bloomOn(tubeGeo(pts,r0,r1),n,pal,heart);
const purple=[0x8a2be2,0xc04dff,0x5522aa],crimson=[0xb31235,0xe0244a,0x7a0a22];
vessel([V(-.05,.8,.05),V(-.06,1.35,.12),V(0,2.0,.1)],.33,.29,1700,crimson);      // aorta
vessel([V(.35,.7,.35),V(.55,1.35,.4),V(.62,1.85,.15),V(.95,2.0,-.1)],.36,.25,2100,purple);
vessel([V(-.65,.6,0),V(-.72,1.2,0),V(-.66,1.8,-.05)],.27,.22,1100,[0x6a1fb0,0x9b3fe0,0x3d177a]);
vessel([V(.75,.6,-.1),V(1.15,.9,-.15),V(1.45,1.05,-.2)],.2,.14,500,crimson);
vessel([V(-.8,.45,0),V(-1.15,.65,-.05),V(-1.4,.7,-.1)],.17,.13,400,purple);
const vines=[];
// pure geometry of a red spider lily: every part has a bud state (a) and an open state (b)
function makeLily(){
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>mul(a,1/(Math.hypot(a[0],a[1],a[2])||1));
  const mix=(a,b,k)=>add(mul(a,1-k),mul(b,k));
  const sum=(...v)=>v.reduce(add,[0,0,0]);
  const bez=(p,t)=>{const u=1-t;return sum(mul(p[0],u*u*u),mul(p[1],3*u*u*t),mul(p[2],3*u*t*t),mul(p[3],t*t*t));};
  const tan=(p,t)=>norm(sub(bez(p,Math.min(1,t+.01)),bez(p,Math.max(0,t-.01))));
  const rgb=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
  let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;

  function grid(rows,cols,fa,fb,fc,delay){
    const a=[],b=[],col=[],idx=[];
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const v=i/rows,u=j/cols;a.push(...fa(v,u));b.push(...fb(v,u));col.push(...fc(v,u));}
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const k=i*(cols+1)+j,n=k+cols+1;idx.push(k,n,k+1,k+1,n,n+1);}
    return {a,b,col,idx,delay};
  }
  const tubeFn=(p,r)=>(v,u)=>{const c=bez(p,v),t=tan(p,v),s=norm(cross(t,Math.abs(t[1])>.9?[1,0,0]:[0,1,0])),w=cross(t,s),an=u*Math.PI*2,R=r(v);
    return sum(c,mul(s,Math.cos(an)*R),mul(w,Math.sin(an)*R));};
  // petal: narrow, wavy edges, dark midrib, pale rim
  const petalFn=(p,side,width,wave,ph)=>(v,u)=>{const x=u*2-1,c=bez(p,v),t=tan(p,v),n=norm(cross(t,side)),
    w=width*Math.pow(Math.sin(Math.PI*(v*.9+.05)),.75);
    return sum(c,mul(side,x*w+Math.sin(v*26+ph)*wave*x*x*Math.abs(x)*.6),mul(n,x*x*w*.7+Math.sin(v*34+ph+x*2)*wave*x*x));};
  const petalColor=shade=>(v,u)=>{const x=Math.abs(u*2-1);let c=mix(rgb(0x7a0010),rgb(0xf5102e),Math.min(1,v*1.5));
    if(x<.2)c=mix(c,rgb(0x5c000c),.55*(1-v*.4));if(x>.7)c=mix(c,rgb(0xff8a80),(x-.7)*1.6*v);
    c=mix(c,rgb(0xff5a3c),Math.max(0,.3-x)*v*.5);return mul(c,shade);};

  const parts=[],up=[0,1,0];
  const florets=[];
  florets.push({d:norm([0,1,.6]),len:.6,delay:0});
  florets.forEach((f,fi)=>{
    const d=f.d,base=mul(d,f.len),budBase=mul(norm(add(d,[0,2,0])),f.len*.55);
    const e1=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:up)),e2=cross(d,e1);
    const budD=norm(add(d,[0,2.5,0]));
    // short red-brown pedicel straight out of the heart
    const ped=b=>[[0,-.05,0],mul(b,.3),mul(b,.7),b];
    parts.push(grid(12,8,tubeFn(ped(budBase),v=>.035+v*.015),tubeFn(ped(base),v=>.035+v*.02),v=>mix(rgb(0x3a0a10),rgb(0x9c1424),v),f.delay));
    for(let k=0;k<6;k++){
      const an=k/6*Math.PI*2+fi,R=add(mul(e1,Math.cos(an)),mul(e2,Math.sin(an))),side=norm(cross(d,R)),L=.9+rnd()*.2;
      const open=[base,sum(base,mul(d,.42*L),mul(R,.08*L)),sum(base,mul(d,.68*L),mul(R,.62*L)),sum(base,mul(d,.18*L),mul(R,.6*L),mul(up,.1))];
      const bR=mul(R,.09),shut=[budBase,sum(budBase,mul(budD,.15),bR),sum(budBase,mul(budD,.34),bR),sum(budBase,mul(budD,.5))];
      parts.push(grid(32,8,petalFn(shut,side,.05,.002,k),petalFn(open,side,.092,.034,k*2.1),petalColor(.82+rnd()*.25),f.delay+k*.04));
    }
    // six long stamens and one style, all curving upward
    for(let k=0;k<7;k++){
      const an=k/7*Math.PI*2+fi*.7,R=add(mul(e1,Math.cos(an)),mul(e2,Math.sin(an))),L=(k===6?1.2:1)*(.9+rnd()*.22);
      const end=sum(base,mul(d,.78*L),mul(R,.2),mul(up,.82*L));
      const open=[base,sum(base,mul(d,.55*L),mul(R,.1),mul(up,-.04)),sum(base,mul(d,.95*L),mul(R,.18),mul(up,.32*L)),end];
      const tip=add(budBase,mul(budD,.4)),shut=[budBase,add(budBase,mul(budD,.14)),add(budBase,mul(budD,.27)),tip];
      parts.push(grid(30,6,tubeFn(shut,v=>.004),tubeFn(open,v=>.0125-.007*v),v=>mix(rgb(0x8a0518),rgb(0xff4a55),v),f.delay+.25));
      // anther: small golden grain at the tip
      const grain=(c,dir,r)=>{const s=norm(cross(dir,d));return tubeFn([add(c,mul(s,-r*2.2)),add(c,mul(s,-r*.7)),add(c,mul(s,r*.7)),add(c,mul(s,r*2.2))],v=>r*Math.sin(Math.PI*(v*.9+.05)));};
      const c=k===6?0xff6070:0xffc45a;
      parts.push(grid(6,6,grain(tip,budD,.004),grain(end,norm(sub(end,open[2])),k===6?.014:.021),()=>rgb(c),f.delay+.25));
    }
  });
  return parts;
}
const top=V(0,2.02,.1),crown=new THREE.Group();crown.position.copy(top);scene.add(crown);
const lily=(()=>{const lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a),NU=34,NV=8;
function glowTex(c0,c1){
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,c0);g.addColorStop(1,c1);x.fillStyle=g;x.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
}
const add=THREE.AdditiveBlending;
const coreMat=new THREE.PointsMaterial({size:.045,vertexColors:true,transparent:true,opacity:.9,depthWrite:false,blending:add});
const haloMat=new THREE.PointsMaterial({size:.32,map:glowTex('rgba(255,255,255,1)','rgba(255,255,255,0)'),
  vertexColors:true,transparent:true,opacity:.04,depthWrite:false,blending:add});
function pair(geo){
  const g=new THREE.Group();
  [coreMat,haloMat].forEach(m=>{const p=new THREE.Points(geo,m);p.frustumCulled=false;g.add(p);});
  return g;
}
function pointGeo(P,C){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(C),3));
  return g;
}

// ---- floor of dim red pixels ----
function makePetal(){
  const n=(NU+1)*(NV+1),col=new Float32Array(n*3),g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
  for(let i=0;i<=NU;i++)for(let j=0;j<=NV;j++){
    const u=i/NU,v=Math.abs(j/NV*2-1),k=(.7+.3*Math.random())*(.55+.45*v+.25*u);
    col.set([Math.min(1,(.3+.7*u)*k*1.25),(.02+.1*u*Math.random())*k,(.03+.06*u)*k],(i*(NV+1)+j)*3);
  }
  g.setAttribute('color',new THREE.BufferAttribute(col,3));
  return g;
}
function shapePetal(g,o,p){
  const pos=g.attributes.position;
  const th0=lerp(.02,.3,o),k=lerp(-.3,2.7,o)*p.curl;
  let r=0,y=0;
  for(let i=0;i<=NU;i++){
    const u=i/NU,a=th0+k*Math.pow(u,1.6);
    if(i>0){r+=Math.sin(a)*p.len/NU;y+=Math.cos(a)*p.len/NU;}
    const w=p.wid*Math.sin(Math.PI*Math.pow(u,.7))*(1-.35*u)*(.35+.65*Math.min(o,1))+.01;
    const wave=(Math.sin(u*17+p.ph)*.06+Math.sin(u*31+p.ph*2)*.025)*o*u*p.len*.5;
    const nr=Math.cos(a),ny=-Math.sin(a),ca=Math.cos(p.az),sa=Math.sin(p.az);
    for(let j=0;j<=NV;j++){
      const v=j/NV*2-1,side=v*w,d=wave*Math.abs(v)-v*v*w*.6*(1-o*.5);
      const rr=r+nr*d,yy=y+ny*d;
      pos.setXYZ(i*(NV+1)+j,rr*ca-side*sa,yy,rr*sa+side*ca);
    }
  }
  pos.needsUpdate=true;
}
function stamenGeo(){
  const P=[],C=[];
  for(let s=0;s<7;s++){
    const az=s/7*Math.PI*2+.4,len=rnd(1.9,2.4),ca=Math.cos(az),sa=Math.sin(az);
    for(let i=0;i<=36;i++){
      const u=i/36,x=len*.95*u,y=len*(1.05*u-1.1*u*u+.75*u*u*u),k=.5+.5*u;
      P.push(x*ca,y,x*sa);C.push(k,.05*k,.04*k);
    }
    const x=len*.95,y=len*.7;
    for(let i=0;i<14;i++){
      P.push((x+rnd(-.05,.05))*ca+rnd(-.04,.04),y+rnd(-.02,.14),(x+rnd(-.05,.05))*sa+rnd(-.04,.04));
      C.push(1,.45,.2);
    }
  }
  return pointGeo(P,C);
}
function makeFlower(){
  const grp=new THREE.Group(),petals=[];
  for(let i=0;i<6;i++){
    const geo=makePetal();
    petals.push({geo,o:-1,ts:0,p:{az:i/6*Math.PI*2+rnd(-.08,.08),len:rnd(1.25,1.5),wid:rnd(.075,.095),ph:rnd(0,6.3),curl:rnd(.85,1.15)}});
    grp.add(pair(geo));
  }
  const st=pair(stamenGeo());grp.add(st);
  return {grp,petals,st,o:-1,delay:0};
}

// ---- umbel head: 7 flowers on pedicels ----
const head=new THREE.Group();crown.add(head);
const flowers=[],pP=[],pC=[];
for(let i=0;i<7;i++){
  const top=i===6;
  const tilt=top?.15:.95+rnd(-.12,.12),ph=i/6*Math.PI*2+rnd(-.2,.2);
  const dir=new THREE.Vector3(Math.sin(tilt)*Math.cos(ph),Math.cos(tilt),Math.sin(tilt)*Math.sin(ph));
  for(let t=0;t<=1;t+=.055){pP.push(dir.x*t,dir.y*t,dir.z*t);pC.push(.55,.04,.06);}
  const f=makeFlower();
  f.grp.position.copy(dir);
  f.grp.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
  f.grp.scale.setScalar(.85);
  f.delay=top?0:.08+i*.07+rnd(0,.06);
  head.add(f.grp);flowers.push(f);
}
head.add(pair(pointGeo(pP,pC)));
flowers.flatMap(f=>f.petals).sort(()=>Math.random()-.5).forEach((q,i)=>{q.ts=2+i*.2;});

head.scale.setScalar(.01);head.position.y=-.1;
return t=>{head.visible=t>9.5;head.scale.setScalar(.01+.62*ease((t-9.5)/2));
  flowers.forEach(f=>{const o=ease((t-10.8-f.delay*2)/2.4);if(o===f.o)return;f.o=o;f.petals.forEach(q=>shapePetal(q.geo,o,q.p));f.st.scale.setScalar(.25+.75*o);});};
})();
// "Beautiful Aya" on one elegant line, then it breaks apart into the bud
const TW=2.9,TH=TW/4,TY=4.05;
const tc2=document.createElement("canvas");tc2.width=1024;tc2.height=256;
const word=new THREE.Mesh(new THREE.PlaneGeometry(TW,TH),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(tc2),transparent:true,depthTest:false,depthWrite:false}));
word.position.set(0,TY,.6);word.renderOrder=5;scene.add(word);
const bud=Array.from({length:600},()=>V(rnd(.6,-.6),rnd(1,0),rnd(.6,-.6)).add(top));
let bits=[],cloud=null;
function buildWord(){
  const x=tc2.getContext("2d");x.clearRect(0,0,1024,256);
  x.font="170px 'Great Vibes', cursive";const fs=Math.min(190,170*960/x.measureText("Beautiful Aya").width);
  x.font=fs+"px 'Great Vibes', cursive";x.textAlign="center";x.textBaseline="middle";
  x.shadowColor="rgba(255,40,80,.9)";x.shadowBlur=16;x.fillStyle="#ffe3e8";x.fillText("Beautiful Aya",512,132);
  word.material.map.needsUpdate=true;
  const d=x.getImageData(0,0,1024,256).data;bits=[];
  for(let j=0;j<256;j+=5)for(let i=0;i<1024;i+=5)if(d[(j*1024+i)*4+3]>200)
    bits.push({t:V((i/1024-.5)*TW,TY+(.5-j/256)*TH,.6),to:bud[Math.floor(Math.random()*bud.length)],d:Math.random()*.4+i/1024*.6});
  if(cloud){scene.remove(cloud);cloud.geometry.dispose();}
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(new Array(bits.length*3).fill(0),3));
  cloud=new THREE.Points(g,new THREE.PointsMaterial({size:.14,map:glowTex,transparent:true,depthWrite:false,depthTest:false}));
  cloud.frustumCulled=false;cloud.renderOrder=6;scene.add(cloud);
}
buildWord();
if(document.fonts)document.fonts.load("170px 'Great Vibes'").then(buildWord,()=>{});
const UP=V(0,1,0),pink=C(0xffd6de),red=C(0xff2038);
function writeWord(t,sway){
  word.material.opacity=ease((t-4.2)/1.4)*(1-ease((t-8)/.7));word.visible=t>4.2&&t<8.8;
  cloud.visible=false;return;
  const a=cloud.geometry.attributes.position;
  bits.forEach((o,i)=>{const go=ease((t-8-o.d*.9)/1.5),v=o.t.clone().lerp(o.to.clone().applyAxisAngle(UP,sway),go);
    v.x+=Math.sin(go*Math.PI)*Math.sin(o.d*40)*.7;v.z+=Math.sin(go*Math.PI)*Math.cos(o.d*40)*.5;a.setXYZ(i,v.x,v.y,v.z);});
  a.needsUpdate=true;cloud.material.color.copy(pink).lerp(red,ease((t-8)/1.8));
  cloud.material.opacity=ease((t-7.8)/.4)*(1-ease((t-10.1)/.8));
}
function dust(n,fn,w,map,glow,parent){const p=[],c=[];for(let i=0;i<n;i++){const [v,col]=fn(i);p.push(v.x,v.y,v.z);c.push(col.r,col.g,col.b);}const o=points(p,c,w,map,glow,false,.8);parent.add(o);return o;}
// inside: a tunnel of lilies, roots, then the portrait
dust(3800,()=>{const a=rnd(6.283),z=rnd(7,-12),r=rnd(3.6,2.7)+Math.max(0,-z)*.05;return [V(Math.cos(a)*r,Math.sin(a)*r*1.35,z),C([0x8c0c22,0x5a0716,0xc4183a,0x4a1466][Math.random()*4|0])];},.34,sprites[0],false,inner);
for(let i=0;i<34;i++){const a=i*2.399,q=k=>V(Math.cos(a+k*.5)*(2.9-k*1.1),Math.sin(a+k*.5)*(3.9-k*1.5),2-k*4+rnd(.4,-.4));
  inner.add(new THREE.Mesh(tubeGeo([q(0),q(.45),q(.8),q(1.15)],.05,.006,40,6),new THREE.MeshBasicMaterial({color:i%3?0x9c1c34:0xd0627a})));}
const ac=$("art"),ax=ac.getContext("2d"),art=new Image();art.src=ART;
const COLS=60,ROWS=92,SS=900,cw=SS/COLS,ch=SS/ROWS;
let tiles=null,full=null;
const PAL=[[14,6,30],[62,22,110],[150,30,150],[235,70,160],[255,160,190],[255,244,248]];
function buildArt(){
  const pc=document.createElement("canvas");pc.width=COLS*2;pc.height=ROWS;const px=pc.getContext("2d");px.drawImage(art,0,0,COLS*2,ROWS);
  const d=px.getImageData(0,0,COLS*2,ROWS).data,cache=[];tiles=[];
  full=document.createElement("canvas");full.width=full.height=SS;const f=full.getContext("2d");f.fillStyle="#08030f";f.fillRect(0,0,SS,SS);
  const sprite=n=>{if(cache[n])return cache[n];const p=n/31*(PAL.length-1),i=Math.min(PAL.length-2,p|0),q=p-i,col=PAL[i].map((v,k)=>Math.round(v+(PAL[i+1][k]-v)*q));
    const c=document.createElement("canvas");c.width=36;c.height=22;const x=c.getContext("2d");x.font="900 19px Arial,sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillStyle="rgb("+col+")";x.fillText("Aya",18,12,34);return cache[n]=c;};
  for(let l=0;l<2;l++)for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
    const v=d[(j*COLS*2+i*2+l)*4]/255,o={img:sprite(Math.round(Math.pow(v,.9)*31)),x:(i+l*.5)*cw,y:(j+l*.5)*ch,a:rnd(6.283),d:rnd(1.4)+j/ROWS*1.6};
    tiles.push(o);f.drawImage(o.img,o.x-cw*.1,o.y,cw*1.2,ch*1.25);}
  f.strokeStyle="#a43dff";f.lineWidth=8;f.strokeRect(4,4,SS-8,SS-8);f.fillStyle="#08030f";f.fillRect(8,8,SS-16,46);f.fillStyle="#c77bff";f.font="700 28px monospace";f.textBaseline="middle";f.fillText("</ Aya >  ♡ 2027",24,32);
}
function assemble(t){
  const W=innerWidth,H=innerHeight,dpr=Math.min(R.getPixelRatio(),1.5);
  if(ac.width!==Math.round(W*dpr)||ac.height!==Math.round(H*dpr)){ac.width=Math.round(W*dpr);ac.height=Math.round(H*dpr);}
  ax.setTransform(dpr,0,0,dpr,0,0);ax.clearRect(0,0,W,H);ax.globalAlpha=1;
  if(t<0||t>12||!art.complete||!art.width)return;
  if(!tiles)buildArt();
  const S=Math.min(W-16,H-150,720),x0=(W-S)/2,y0=(H-60-S)/2,z=S/SS,far=Math.max(W,H)*.6,gone=t-10;
  if(t>5&&gone<=0){ax.drawImage(full,x0,y0,S,S);return;}
  for(const o of tiles){
    const k=gone>0?1-ease(gone-o.d*.25):ease((t-o.d)/1.8);if(k<=0)continue;
    ax.globalAlpha=clamp(k*1.6);const m=(1-k)*far;
    ax.drawImage(o.img,x0+(o.x-cw*.1)*z+Math.cos(o.a)*m,y0+o.y*z+Math.sin(o.a)*m,cw*1.2*z,ch*1.25*z);
  }
}
function finale(){
  const end=$("end"),next=$("next"),clip=$("clip");
  end.style.display="block";$("fx").style.display="none";
  for(let i=0;i<22;i++){const d=document.createElement("i");d.className="mote";d.style.cssText="left:"+rnd(100)+"%;animation-duration:"+rnd(14,8)+"s;animation-delay:-"+rnd(14)+"s";end.appendChild(d);}
  requestAnimationFrame(()=>requestAnimationFrame(()=>end.classList.add("lit")));clip.play().catch(()=>{});
  next.onclick=()=>{next.onclick=null;clip.pause();$("veil").style.opacity=1;end.style.display="none";start=performance.now();};
}
let aspect=1;
function resize(){aspect=innerWidth/innerHeight;R.setSize(innerWidth,innerHeight,false);cam.aspect=aspect;cam.updateProjectionMatrix();U.uScale.value=innerHeight*R.getPixelRatio()/(2*Math.tan(cam.fov*Math.PI/360));}
addEventListener("resize",resize);resize();
let start=Infinity;
function frame(now){
  if(now<start){requestAnimationFrame(frame);return;}
  const t=(now-start)/1000,ph=(t%1.35)/1.35;
  const bump=(c,w)=>{let d=Math.abs(ph-c);d=Math.min(d,1-d);return Math.exp(-d*d/(w*w));};
  const pulse=bump(.16,.09)+.5*bump(.42,.1);
  U.uBeat.value=pulse;U.uTime.value=t;
  const split=ease((t-10)/3.2);
  U.uSplit.value=split*Math.max(3.2,4.5*aspect);
  cores.forEach(m=>{m.opacity=ease((t-1)/2.5)*(1-ease((t-9.8)/.6));m.visible=m.opacity>.01;});
  crown.visible=false;
  heart.scale.set(1+pulse*.035,1+pulse*.018,1+pulse*.035);
  const sway=Math.sin(t*.55)*.45*(1-ease((t-8.5)/1.5));heart.rotation.y=sway;writeWord(t,sway);
  cam.position.set(0,1.3,Math.max(11,5.6/aspect));cam.lookAt(0,1.25,0);R.render(scene,cam);
  assemble(t>11?Math.min(t-11,9):-1);
  $("veil").style.opacity=1-ease(t/.8);
  if(t>20)return;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// prelude: fireworks for 2027, then words made of "Aya"
const pre=$("pre"),p=pre.getContext("2d");
const DPR=Math.min(devicePixelRatio||1,2);
function glow(c,r=16){const e=document.createElement("canvas");e.width=e.height=r*2;const x=e.getContext("2d"),g=x.createRadialGradient(r,r,0,r,r,r);
  g.addColorStop(0,"#fff");g.addColorStop(.18,c);g.addColorStop(1,"transparent");x.fillStyle=g;x.fillRect(0,0,r*2,r*2);return e;}
function textDots(lines,W,H){const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d",{willReadFrequently:true});x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";
  const F=v=>x.font="700 "+v+"px Georgia,serif";
  const size=lines.map(l=>{F(100);return Math.min(l==="Aya"?W*.46:W*.17,100*W*.88/x.measureText(l).width,190);});
  let y=H*.45-size.reduce((a,v)=>a+v*1.1,0)/2;lines.forEach((l,i)=>{F(size[i]);y+=size[i]*.55;x.fillText(l,W/2,y);y+=size[i]*.55;});
  const d=x.getImageData(0,0,W,H).data,o=[];for(let j=0;j<H;j+=4)for(let i=0;i<W;i+=4)if(d[(j*W+i)*4+3]>128)o.push([i,j]);return o;}
function dot(color,r){const e=document.createElement("canvas");e.width=e.height=r*4;const x=e.getContext("2d"),g=x.createRadialGradient(r*2,r*2,0,r*2,r*2,r*2);
  g.addColorStop(0,"#fff");g.addColorStop(.2,color);g.addColorStop(.45,color);g.addColorStop(.5,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,r*4,r*4);return e;}
function go(){
  const v=$("fire"),song=$("song"),box=$("count"),num=box.querySelector("b");
  v.pause();box.hidden=false;window.busy=true;song.muted=true;const q=song.play();if(q)q.then(()=>{if(window.busy)song.pause();song.muted=false;}).catch(()=>{song.muted=false;});
  let n=3;const tick=()=>{if(!n){box.hidden=true;playVideo();return;}num.textContent=n--;num.classList.remove("pop");void num.offsetWidth;num.classList.add("pop");setTimeout(tick,1000);};tick();
  function playVideo(){
    window.busy=true;song.pause();v.currentTime=0;v.style.display="block";let done=false;
    const after=()=>{if(done)return;done=true;v.pause();v.style.display="none";window.busy=false;window.resumeSong();askWish();};
    v.onended=after;
    const help=(text,act)=>{const h=document.createElement("button");h.type="button";h.textContent=text;
      h.style.cssText="position:fixed;left:50%;bottom:12%;transform:translateX(-50%);z-index:40;padding:14px 26px;border-radius:99px;border:0;background:#ffe9a8;color:#3a0a26;font:700 17px Georgia,serif";
      h.onclick=()=>{h.remove();act();};document.body.appendChild(h);};
    const broken=()=>help("Video not found: "+v.getAttribute("src")+" (tap to skip)",after);
    v.onerror=broken;
    if(v.error)broken();
    else v.play().catch(()=>{if(v.error)return;help("Tap to play the video",()=>v.play().catch(after));});
  }
}
function askWish(){
  const f=$("wish"),t=f.querySelector("textarea");f.hidden=false;
  const b=f.querySelector("button");const send=()=>{b.onclick=b.onpointerdown=t.onkeydown=null;const w=t.value.trim()||"Happiness";t.blur();f.hidden=true;setTimeout(()=>sky(w),350);};
  b.onclick=send;b.onpointerdown=e=>{e.preventDefault();send();};t.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();send();}};
}
// الأمنية تطير للسماء وتتفرقع، وبعدها المفرقعات
function sky(text){
  const W=innerWidth,H=innerHeight,D=Math.min(DPR,1.5);pre.width=W*D;pre.height=H*D;pre.style.display="block";p.setTransform(D,0,0,D,0,0);
  const stars=[345,42,285,195,320].map(h=>glow("hsl("+h+",100%,62%)",24)),gold=glow("#ffc14d",24),t0=performance.now();let prev=t0,next=3,n=0,sp=[],burst=false;
  const year=(()=>{const c=document.createElement("canvas");c.width=Math.round(W);c.height=Math.round(H);const x=c.getContext("2d",{willReadFrequently:true});
    const fs=Math.min(W*.33,220);x.font="900 "+fs+"px Georgia,serif";x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.fillText("2027",W/2,H*.3,W*.92);
    const d=x.getImageData(0,0,c.width,c.height).data,o=[],g=Math.max(4,Math.round(fs/26));
    for(let j=0;j<c.height;j+=g)for(let i=0;i<c.width;i+=g)if(d[(j*c.width+i)*4+3]>128)o.push([i,j,g]);return o;})();
  function boom(bx,by,R,count){const h=stars[n%5],heart=n++%2===0;
    for(let i=0;i<count;i++){const a=i/count*6.283,q=i%2?1:.6;let vx=Math.cos(a)*q,vy=Math.sin(a)*q;
      if(heart){vx=Math.pow(Math.sin(a),3);vy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16;}
      sp.push({x:bx,y:by,vx:vx*R,vy:vy*R,h,a:0});}}
  (function step(now){
    const t=(now-t0)/1000,dt=Math.min(.05,(now-prev)/1000);prev=now;
    p.globalCompositeOperation="source-over";p.fillStyle="rgba(5,1,12,"+(t<.1?1:Math.min(1,dt*(t<2.4?28:9)))+")";p.fillRect(0,0,W,H);
    if(t<2.4){const k=ease(t/2.4),x=W/2+Math.sin(k*7)*W*.12*(1-k),y=H*(.8-.55*k);
      p.globalCompositeOperation="lighter";for(let i=0;i<4;i++)sp.push({x:x+rnd(14,-14),y:y+18,vx:0,vy:rnd(50),h:gold,a:1});
      p.globalCompositeOperation="source-over";p.save();p.translate(x,y);const z=1-.5*k;p.scale(z,z);p.font="700 24px Georgia,serif";p.textAlign="center";p.textBaseline="middle";p.shadowColor="#ffb02e";p.shadowBlur=18;p.fillStyle="#fff3c4";p.fillText(text,0,0,W*.85);p.restore();}
    else if(!burst){burst=true;boom(W/2,H*.25,Math.min(W,H)*.48,90);boom(W/2,H*.25,Math.min(W,H)*.26,50);}
    if(t>next&&t<5.6){boom(W*rnd(.8,.2),H*rnd(.45,.15),Math.min(W,H)*rnd(.4,.3),64);next+=.65;}
    p.globalCompositeOperation="lighter";
    sp=sp.filter(q=>{q.a+=dt;const k=1-Math.exp(-q.a*4),z=Math.max(2,13*(1-q.a/1.6));
      p.globalAlpha=clamp((1.6-q.a)*1.6);p.drawImage(q.h,q.x+q.vx*k-z/2,q.y+q.vy*k+q.a*q.a*24-z/2,z,z);return q.a<1.6;});p.globalAlpha=1;
    if(t>6){const k=1-Math.exp(-(t-6)*4),fall=Math.max(0,t-9);p.globalAlpha=clamp(1-fall/1.2);
      for(const [x,y,g] of year){const z=g*(1.15+Math.random()*.7);p.drawImage(gold,W/2+(x-W/2)*k-z/2,H*.3+(y-H*.3)*k+fall*fall*60-z/2,z,z);}p.globalAlpha=1;}
    if(t<10.2){requestAnimationFrame(step);return;}
    pre.style.display="none";neon();
  })(t0);
}
function neon(){
  const sign=$("neon"),b=sign.firstChild;sign.style.display="flex";
  const show=m=>{b.firstChild.textContent=m;b.classList.remove("on");void b.offsetWidth;b.classList.add("on");};
  show("Happy New Year\nAya");setTimeout(()=>show("Keep shining,\nbeautiful"),6000);
  setTimeout(()=>{sign.style.display="none";finale();},12000);
}
const ready=()=>{$("start").disabled=false;$("start").textContent="Start";};
if(document.readyState==="complete")ready();else addEventListener("load",ready);
$("start").addEventListener("click",()=>{$("home").classList.add("out");clearInterval(bgTimer);setTimeout(()=>$("home").style.display="none",1000);go();},{once:true});
$("exit").onclick=()=>{$("bye").hidden=false;$("song").pause();};
$("bye").onclick=()=>{$("bye").hidden=true;};
$("imgb").onclick=()=>{$("gallery").hidden=false;$("gallery").scrollTop=0;};
$("gallery").onclick=()=>{$("gallery").hidden=true;};
const bgs=[...document.querySelectorAll(".bgi")];let bi=0;
const bgTimer=setInterval(()=>{bgs[bi].classList.remove("on");bi=(bi+1)%bgs.length;bgs[bi].classList.add("on");},5000);
})();
