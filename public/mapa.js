/* Mapa: terreno abajo, agua en el medio (WebGL), puntos arriba. Todo se mide en celdas del relieve (DEM). */
const Mapa=(()=>{
const $=i=>document.getElementById(i),D=DEM,LIM=[0,0,D.w,D.h],est={cx:200,cy:614,s:4,relieve:true};
let caja,cb,cg,ct,xb,xt,gl,U={},tF,tC,agua=null,cauce=null,ancho=1,alto=1,dpr=1,pad=[0,0,0,0],raf=0,al=()=>{},alMover=()=>{},marca=false;
const img=(f,ok)=>{const i=new Image();i.onload=()=>{i.ok=1;ok&&ok(i);pedir()};i.src=f;return i};let terreno,osm=null;
const ruta=new Path2D(RUTAG),rutaF=new Path2D(RUTAF);let rec=[],mur=[];
const aCelda=(la,lo)=>[(lo+180)/360*D.n-D.x,(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*D.n-D.y];
const aLL=(x,y)=>[+(Math.atan(Math.sinh(Math.PI*(1-2*(y+D.y)/D.n)))*180/Math.PI).toFixed(6),+((x+D.x)/D.n*360-180).toFixed(6)];
const VS=`#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`,FS=`#version 300 es
precision highp float;uniform sampler2D F,C;uniform vec2 c,t,r;uniform float s,H,H0,modo,dp;out vec4 o;
vec2 suave(vec2 u){vec2 q=u*t-.5,i=floor(q),f=q-i;vec2 a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f);
 /* B-spline: orilla lisa, sin escalones */a=(1.-f)*(1.-f)*(1.-f)/6.;b=(4.-6.*f*f+3.*f*f*f)/6.;d=(1.+3.*f+3.*f*f-3.*f*f*f)/6.;e=f*f*f/6.;vec2 g=a+b,h=d+e,x=(i-.5+b/g)/t,y=(i+1.5+e/h)/t;
 return g.y*(g.x*texture(F,x).rg+h.x*texture(F,vec2(y.x,x.y)).rg)+h.y*(g.x*texture(F,vec2(x.x,y.y)).rg+h.x*texture(F,y).rg);}
vec4 sobre(vec4 a,vec4 b){return a+b*(1.-a.a);}vec4 k(vec3 c,float a){return vec4(c*a,a);}
void main(){vec2 px=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/dp,w=(px-r/dp*.5)/s+c,u=w/t;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard;
 vec2 v=suave(u);float f=v.x,g=max(length(vec2(dFdx(f),dFdy(f))),.0015),ca=smoothstep(.35,.65,texture(C,u).r);
 float a=smoothstep(-g,g,H-f),a0=smoothstep(-g,g,H0-f),p=max(H-v.y,0.);
 vec3 az=mix(vec3(.43,.80,.83),vec3(.20,.58,.72),smoothstep(0.,1.3,p));az=mix(az,vec3(.11,.40,.60),smoothstep(1.3,5.,p));
 float ray=smoothstep(.42,.58,abs(fract((px.x+px.y)/9.)-.5)*2.);vec4 z=vec4(0.);
 float sube=step(H0+.004,H),baja=step(H,H0-.004);
 if(sube>.5){z=k(az,.84*a*a0);z=sobre(k(vec3(.96,.36,.30),.80*a*(1.-a0)),z);float d=smoothstep(-g,g,H+1.-f)*(1.-a);z=sobre(k(vec3(.98,.47,.38),.62*ray*d),z);}
 else{z=k(az,.84*a);if(baja>.5)z=sobre(k(vec3(.42,.32,.20),.55*ray*a0*(1.-a)),z);}
 float l=1.-smoothstep(.6*dp,1.7*dp,abs(H-f)/g),l0=(1.-smoothstep(.5*dp,1.5*dp,abs(H0-f)/g))*max(sube,baja);
 z=sobre(k(vec3(.93,1.,.99),.80*l*(1.-ca)),z);z=sobre(k(vec3(1.),.75*l0*(1.-ca)),z);z=sobre(k(vec3(.075,.25,.46),.94*ca),z);o=z*mix(1.,.72,modo);}`;
function iniGL(){gl=cg.getContext('webgl2',{premultipliedAlpha:true,antialias:false,alpha:true});if(!gl)return;const S=(t,s)=>{const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(h));return h},P=gl.createProgram();
gl.attachShader(P,S(gl.VERTEX_SHADER,VS));gl.attachShader(P,S(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(P,0,'p');gl.linkProgram(P);gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
for(const n of['F','C','c','t','r','s','H','H0','modo','dp'])U[n]=gl.getUniformLocation(P,n);const T=u=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);return t};tF=T(0);tC=T(1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(1));gl.uniform1i(U.F,0);gl.uniform1i(U.C,1);gl.uniform2f(U.t,D.w,D.h);if(cauce?.ok)subirCauce()}
function subirCauce(){if(!gl)return;gl.activeTexture(gl.TEXTURE1);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,gl.RED,gl.UNSIGNED_BYTE,cauce)}
const Z0=60; /* los metros se guardan restando 60 para no perder precisión */
function ponerAgua(o){agua={...agua,...o};if(o.F&&gl){const n=D.w*D.h,b=new Float32Array(n*2);for(let i=0;i<n;i++){b[i*2]=Math.min(30,o.F[i]-Z0);b[i*2+1]=o.S[i]-Z0}gl.activeTexture(gl.TEXTURE0);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG16F,D.w,D.h,0,gl.RG,gl.FLOAT,b)}agua.v=null;pedir()}
/* sin WebGL2: la misma agua, celda por celda */
let plano=null;function aguaPlana(){const c=agua.v||(agua.v=document.createElement('canvas'));if(c.width!==D.w||c.H!==agua.H){c.width=D.w;c.height=D.h;c.H=agua.H;const g=c.getContext('2d'),I=g.createImageData(D.w,D.h);for(let i=0;i<agua.F.length;i++){const f=agua.F[i],a=f<=agua.H,b=f<=agua.H0;let k=a?(b||agua.H<=agua.H0?[60,160,190,214]:[245,92,76,204]):b?[107,82,51,90]:agua.H>agua.H0&&f<=agua.H+1?[250,120,97,95]:null;if(k)I.data.set(k,i*4)}g.putImageData(I,0,0)}return c}
const min=()=>Math.max(ancho/D.w,alto/D.h),MAX=11;
function fijar(){est.s=Math.max(min(),Math.min(MAX,est.s));const mx=ancho/2/est.s,my=alto/2/est.s;est.cx=Math.max(LIM[0]+mx-pad[3]/est.s,Math.min(LIM[2]-mx+pad[1]/est.s,est.cx));est.cy=Math.max(LIM[1]+my-pad[0]/est.s,Math.min(LIM[3]-my+pad[2]/est.s,est.cy))}
function pedir(){if(!raf)raf=requestAnimationFrame(dibujar)}
function dibujar(){raf=0;if(!caja||!ancho)return;fijar();const{s,cx,cy}=est,T=x=>x.setTransform(dpr*s,0,0,dpr*s,(ancho/2-cx*s)*dpr,(alto/2-cy*s)*dpr);
xb.setTransform(1,0,0,1,0,0);xb.fillStyle='#f5f3ec';xb.fillRect(0,0,cb.width,cb.height);T(xb);xb.imageSmoothingQuality='high';
for(const o of osm)if(o.i.ok){const M=o.m,e=D.n/M.n;xb.drawImage(o.i,M.x*e-D.x,M.y*e-D.y,M.w*e,M.h*e)}
if(est.relieve&&terreno.ok){xb.globalCompositeOperation='multiply';xb.drawImage(terreno,0,0,D.w,D.h);xb.globalCompositeOperation='source-over'}
if(agua?.F){if(gl){gl.viewport(0,0,cg.width,cg.height);gl.uniform2f(U.c,cx,cy);gl.uniform2f(U.r,cg.width,cg.height);gl.uniform1f(U.s,s);gl.uniform1f(U.dp,dpr);gl.uniform1f(U.H,agua.H-Z0);gl.uniform1f(U.H0,agua.H0-Z0);gl.uniform1f(U.modo,1);gl.drawArrays(gl.TRIANGLES,0,3)}else{const x=plano||(plano=cg.getContext('2d'));x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cg.width,cg.height);T(x);x.drawImage(aguaPlana(),0,0)}}
 /* la Transchaco va en gris y por encima del agua: este mapa no informa su estado */
xt.setTransform(1,0,0,1,0,0);xt.clearRect(0,0,ct.width,ct.height);T(xt);xt.lineJoin='round';xt.lineCap='butt';if(agua){xt.globalAlpha=agua.H<agua.H0-.004?.4:1;xt.setLineDash([]);for(const r of rec){xt.fillStyle='#6eccd4d6';xt.fill(r);xt.strokeStyle='#edfffccc';xt.lineWidth=1.5/s;xt.stroke(r)}xt.globalAlpha=1}
const an=Math.max(1.6,8/s),af=Math.min(an,Math.max(1.35,4/s));for(const[c,w,g]of[['#fff',3/s,[]],['#6b6876',0,[]],['#ffffffb0',-1,[9/s,9/s]]])for(const[P,a]of[[ruta,an],[rutaF,af]]){xt.strokeStyle=c;xt.lineWidth=w<0?1.6/s:a+w;xt.setLineDash(g);xt.stroke(P)}
xt.lineCap='round';const am=Math.max(.35,5/s);for(const[c,w,g]of[['#fff',am+3/s,[]],['#7a4a1e',am,[]],['#f0c98a',am*.5,[.01,am*1.15]]])for(const P of mur){xt.strokeStyle=c;xt.lineWidth=w;xt.setLineDash(g);xt.stroke(P)}xt.setLineDash([]);xt.lineCap='butt';
for(const n of $('pins').children){const x=(n._x-cx)*s+ancho/2,y=(n._y-cy)*s+alto/2;n.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`}ordenar();alMover()}
/* los nombres que se pisan se esconden; queda el punto */
let tO=0;function ordenar(){clearTimeout(tO);tO=setTimeout(()=>{const v=[];for(const n of $('pins').children){const t=n.querySelector('.nom');if(!t)continue;n._w??=t.offsetWidth;n._h??=t.offsetHeight;const x=(n._x-est.cx)*est.s+(n.classList.contains('rio')?-n._w/2:12),y=(n._y-est.cy)*est.s,c=[x-4,y-n._h/2-2,x+n._w+4,y+n._h/2+2],p=v.some(o=>o[0]<c[2]&&o[2]>c[0]&&o[1]<c[3]&&o[3]>c[1]);t.style.visibility=p&&!n.classList.contains('sel')?'hidden':'';if(!p)v.push(c)}},60)}
function pins(L){const f=document.createDocumentFragment();for(const p of L){const n=document.createElement(p.tag||'button');n.className='pin '+p.c;n.innerHTML=p.h;if(p.t)n.setAttribute('aria-label',p.t);Object.assign(n.dataset,p.d||{});[n._x,n._y]=p.ll?aCelda(...p.ll):p.xy;f.append(n)}$('pins').replaceChildren(f);pedir()}
function ir(ll,s,anima=true){const[x,y]=Array.isArray(ll)?aCelda(...ll):[ll.x,ll.y];const z=Math.max(min(),Math.min(MAX,s||est.s)),tx=x-(pad[3]-pad[1])/2/z,ty=y-(pad[0]-pad[2])/2/z;cancelAnimationFrame(anim);if(!anima||matchMedia('(prefers-reduced-motion:reduce)').matches){Object.assign(est,{cx:tx,cy:ty,s:z});return pedir()}const a={...est},t0=performance.now(),paso=t=>{const k=Math.min(1,(t-t0)/450),e=1-(1-k)**3;est.cx=a.cx+(tx-a.cx)*e;est.cy=a.cy+(ty-a.cy)*e;est.s=a.s*(z/a.s)**e;pedir();if(k<1)anim=requestAnimationFrame(paso)};anim=requestAnimationFrame(paso)}let anim=0;
function zoom(k,px=ancho/2+(pad[3]-pad[1])/2,py=alto/2+(pad[0]-pad[2])/2){const a=est.s,b=Math.max(min(),Math.min(MAX,a*k));est.cx+=(px-ancho/2)*(1/a-1/b);est.cy+=(py-alto/2)*(1/a-1/b);est.s=b;pedir()}
function verRelieve(v){est.relieve=v;pedir()}
function gestos(){const P=new Map();let mov=0,ant=null,vel=[0,0],tt=0;caja.addEventListener('pointerdown',e=>{if(e.button||e.target.closest('.enc'))return;cancelAnimationFrame(anim);P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===1)mov=0;else mov=99;ant=null;vel=[0,0]});
addEventListener('pointermove',e=>{if(!P.has(e.pointerId))return;const o=P.get(e.pointerId),q=[e.clientX,e.clientY];P.set(e.pointerId,q);if(P.size===1){const x=q[0]-o[0],y=q[1]-o[1];mov+=Math.hypot(x,y);if(mov<6)return;caja.classList.add('drag');est.cx-=x/est.s;est.cy-=y/est.s;const t=performance.now(),d=Math.max(8,t-tt);tt=t;vel=[.6*vel[0]+.4*x/d,.6*vel[1]+.4*y/d];pedir()}else{const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),r=caja.getBoundingClientRect(),m=[(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top];if(ant){est.cx-=(m[0]-ant.m[0])/est.s;est.cy-=(m[1]-ant.m[1])/est.s;zoom(d/ant.d,m[0],m[1])}ant={d,m}}});
const fin=e=>{if(!P.delete(e.pointerId))return;ant=null;if(P.size)return;caja.classList.remove('drag');if(e.type==='pointerup'&&mov<6){const p=e.target.closest?.('.pin');const r=caja.getBoundingClientRect(),x=(e.clientX-r.left-ancho/2)/est.s+est.cx,y=(e.clientY-r.top-alto/2)/est.s+est.cy;return al(p&&!marca?p.dataset:null,aLL(x,y))}
if(performance.now()-tt<60&&Math.hypot(...vel)>.25&&!matchMedia('(prefers-reduced-motion:reduce)').matches){let t0=performance.now();const g=t=>{const d=Math.min(40,t-t0);t0=t;est.cx-=vel[0]*d/est.s;est.cy-=vel[1]*d/est.s;vel=vel.map(v=>v*Math.exp(-d/220));pedir();if(Math.hypot(...vel)>.02)anim=requestAnimationFrame(g)};anim=requestAnimationFrame(g)}};addEventListener('pointerup',fin);addEventListener('pointercancel',fin);
caja.addEventListener('wheel',e=>{e.preventDefault();const r=caja.getBoundingClientRect();zoom(Math.exp(-e.deltaY*(e.deltaMode?18:1)/(e.ctrlKey?160:420)),e.clientX-r.left,e.clientY-r.top)},{passive:false});
caja.addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(e.target.closest('.pin')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();al(e.target.closest('.pin').dataset,null)}else if(k){e.preventDefault();est.cx+=k[0]*70/est.s;est.cy+=k[1]*70/est.s;pedir()}else if(e.key==='+')zoom(1.35);else if(e.key==='-')zoom(1/1.35)});caja.addEventListener('dragstart',e=>e.preventDefault())}
return{est,ir,zoom,pins,verRelieve,agua:ponerAgua,recintos(L){rec=L.map(p=>new Path2D('M'+p.map(q=>q.join(' ')).join('L')+'Z'));pedir()},muros(L){mur=L.map(l=>new Path2D('M'+l.map(q=>aCelda(...q).join(' ')).join('L')));pedir()},aCelda,aLL,marcar:v=>marca=v,margen(p){pad=p;pedir()},
 iniciar(id,tocar){caja=$(id);al=tocar;[cb,cg,ct]=caja.querySelectorAll('canvas');xb=cb.getContext('2d');xt=ct.getContext('2d');terreno=img('sombra2.webp');osm=Object.values(MAPS).map(m=>({m,i:img(m.f)}));cauce=img('cauce2.webp',subirCauce);try{iniGL()}catch(e){console.warn(e);gl=null;const n=cg.cloneNode();cg.replaceWith(n);cg=n}
 cg.addEventListener('webglcontextlost',e=>e.preventDefault());cg.addEventListener('webglcontextrestored',()=>{iniGL();if(agua?.F)ponerAgua(agua)});gestos();
 new ResizeObserver(()=>{ancho=caja.clientWidth;alto=caja.clientHeight;dpr=Math.min(2,devicePixelRatio||1);for(const c of[cb,cg,ct]){c.width=ancho*dpr;c.height=alto*dpr}pedir()}).observe(caja)}}})();
