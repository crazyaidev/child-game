/* ================= the toys themselves ================= */
/* a soft thing: its shape runs along y, and it curls and lags behind the hand that swings it. It lives in the room, not on the hand */
function bendy(parts,len,k,c,max){
  const S=12,mk=()=>Array.from({length:S+1},()=>V()),C0=mk(),Y=mk(),X=mk(),Z=mk(),tip=V(0,1,0),vel=V(),d=V(),ax=V(); let fresh=true;
  const P=parts.map(m=>{m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.visible=false;scene.add(m);const g=m.geometry.attributes;return{p:g.position,n:g.normal,p0:g.position.array.slice(),n0:g.normal.array.slice()}});
  return{show(v){if(!v)fresh=true;for(const m of parts)m.visible=v},flip(){tip.x*=-1;vel.x*=-1},at:u=>C0[Math.round(u*S)],
    set(grip,dir,palm,dt,s=1,aim=dir){ if(fresh){tip.copy(aim);vel.set(0,0,0);fresh=false}
      const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;for(let i=0;i<n;i++){vel.addScaledVector(d.subVectors(aim,tip),k*h).multiplyScalar(Math.exp(-c*h));tip.addScaledVector(vel,h)} tip.normalize();
      ax.crossVectors(dir,tip);let a=Math.atan2(ax.length(),dir.dot(tip));if(ax.lengthSq()<1e-9)ax.copy(palm);ax.normalize();if(a>max){a=max;tip.copy(dir).applyAxisAngle(ax,a);vel.multiplyScalar(.8)}
      C0[0].copy(grip);for(let i=0;i<=S;i++){Y[i].copy(dir).applyAxisAngle(ax,a*i/S);if(i)C0[i].copy(C0[i-1]).addScaledVector(d.addVectors(Y[i-1],Y[i]),len/S*.5*s);X[i].crossVectors(Y[i],palm).normalize();Z[i].crossVectors(X[i],Y[i])}
      for(const {p,n,p0,n0}of P){const A=p.array,B=n.array;for(let j=0;j<A.length;j+=3){const x=p0[j]*s,z=p0[j+2]*s,u=p0[j+1]/len*S,i=clamp(Math.floor(u),0,S-1),w=u-i,v=1-w,a0=C0[i],a1=C0[i+1],x0=X[i],x1=X[i+1],z0=Z[i],z1=Z[i+1],y0=Y[i],e=n0[j],f=n0[j+1],g=n0[j+2];
        A[j]=a0.x*v+a1.x*w+(x0.x*v+x1.x*w)*x+(z0.x*v+z1.x*w)*z;A[j+1]=a0.y*v+a1.y*w+(x0.y*v+x1.y*w)*x+(z0.y*v+z1.y*w)*z;A[j+2]=a0.z*v+a1.z*w+(x0.z*v+x1.z*w)*x+(z0.z*v+z1.z*w)*z;
        B[j]=x0.x*e+y0.x*f+z0.x*g;B[j+1]=x0.y*e+y0.y*f+z0.y*g;B[j+2]=x0.z*e+y0.z*f+z0.z*g}p.needsUpdate=n.needsUpdate=true}}}}
const kit={hand:new THREE.Group()}; {
  /* where a toy sits in his fist: along the thumb, a little towards the fingers */
  const fx=V(-.752,-.658,.041),th=V(.031,.027,.999),pa=V(.659,-.752,0),y=th.clone().multiplyScalar(Math.cos(.436)).addScaledVector(fx,Math.sin(.436)).normalize(); kit.hand.position.copy(fx).multiplyScalar(.032).addScaledVector(pa,.013); kit.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y,pa).normalize(),y,pa));
  const starPath=(g,x,y,R,r=.45)=>{g.beginPath();for(let i=0;i<10;i++){const a=i*PI/5-PI/2,q=i%2?R*r:R;g[i?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath()};
  /* pillow, held near one corner so it does not hide his face */
  const HOLD=-.050;
  const edge=t=>{const R=Math.pow(Math.abs(Math.cos(t))**5+Math.abs(Math.sin(t))**5,-.2);return R*(1-.05*(1-Math.min(1,(R-1)/.16)))};
  {const g=new THREE.SphereGeometry(1,56,26),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getZ(i),c=p.getY(i),r=Math.min(1,Math.hypot(a,b)),t=Math.atan2(b,a),R=edge(t)*Math.pow(r,.86),X=Math.cos(t)*R,Y=Math.sin(t)*R;p.setXYZ(i,X*.099+HOLD,.112+Y*.130,Math.sign(c)*Math.pow(Math.max(0,1-r**2.4),.60)*.047);uv.setXY(i,X*.42+.5,Y*.42+.5)}
   const q=mergeVertices(g.deleteAttribute('normal')&&g,1e-5);q.computeVertexNormals();
   const map=paint(512,640,(c,w,h)=>{c.fillStyle='#fff4df';c.fillRect(0,0,w,h);const k=['#2f56b8','#f0a030','#7cc0f3'];for(let j=0;j<7;j++)for(let i=0;i<6;i++){c.fillStyle=k[(i+j*2)%3];starPath(c,i*100+(j%2)*50-10,j*104+8,(i+j)%2?25:17,.48);c.fill()}});
   const rim=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:60},(_,i)=>{const t=i/60*2*PI,R=edge(t);return V(Math.cos(t)*R*.099+HOLD,.112+Math.sin(t)*R*.130,0)}),true),110,.0042,7,true);
   kit.pillow=bendy([new THREE.Mesh(q,std('#fff',{map,roughness:.95})),new THREE.Mesh(rim,std('#2f56b8',{roughness:.8}))],.245,190,9,.75)}
  /* pool noodle */
  {const g=new THREE.CylinderGeometry(.0215,.0215,.50,20,28);g.translate(0,.20,0);const map=paint(128,128,c=>{c.fillStyle='#8fd14b';c.fillRect(0,0,128,128);c.strokeStyle='#fff4df';c.lineWidth=24;for(const o of[-128,0,128]){c.beginPath();c.moveTo(o-10,138);c.lineTo(o+138,-10);c.stroke()}},[1,5]),hole=paint(64,64,c=>{c.fillStyle='#a6e063';c.fillRect(0,0,64,64);c.fillStyle='#3f6f1d';c.beginPath();c.arc(32,32,11,0,7);c.fill()});
   kit.noodle=bendy([new THREE.Mesh(g,[std('#fff',{map,roughness:.9}),std('#fff',{map:hole,roughness:.9}),std('#fff',{map:hole,roughness:.9})])],.45,150,6.5,1.25)}
  /* squeaky hammer */
  {const h=kit.hammer=new THREE.Group(),yel=enamel('#ffc93c'),red=enamel('#ee4b3c');put(h,new THREE.CylinderGeometry(.0105,.0125,.235,18),yel,[0,.085,0]);put(h,ball,yel,[0,-.035,0],[.0165,.012,.0165]);const head=kit.head=new THREE.Group();head.position.y=.205;h.add(head);
   put(head,new THREE.CylinderGeometry(.040,.040,.092,30),red,null,1,[0,0,PI/2]);for(const x of[-.027,-.009,.009,.027])put(head,hoop(.0405,.0052),red,[x,0,0],1,[0,PI/2,0]);
   const cap=paint(128,128,c=>{c.fillStyle='#ffc93c';c.fillRect(0,0,128,128);c.fillStyle='#ee4b3c';starPath(c,64,67,36,.5);c.fill()});for(const s of[-1,1])put(head,new THREE.CylinderGeometry(.047,.047,.020,32),[yel,std('#fff',{map:cap,roughness:.5}),std('#fff',{map:cap,roughness:.5})],[s*.056,0,0],1,[0,0,-s*PI/2]);kit.hand.add(h)}
  /* yo-yo: two shells and a string */
  {const g=kit.yoyo=new THREE.Group(),sh=enamel('#23a08d'),f=paint(128,128,c=>{c.fillStyle='#ffc93c';c.fillRect(0,0,128,128);c.fillStyle='#fff4df';starPath(c,64,67,50,.5);c.fill()});kit.reel=new THREE.Group();g.add(kit.reel);
   for(const s of[-1,1]){const q=new THREE.LatheGeometry([[0,.0045],[.030,.0045],[.0375,.009],[.0385,.015],[.034,.0205],[.026,.022]].map(([a,b])=>new THREE.Vector2(a,b)),36);const m=put(kit.reel,q,sh,null,1,[s*PI/2,0,0]);m.material.side=THREE.DoubleSide;put(kit.reel,new THREE.CylinderGeometry(.027,.027,.004,30),[ART.honey,std('#fff',{map:f,roughness:.45}),std('#fff',{map:f,roughness:.45})],[0,0,s*.0215],1,[PI/2,0,0])}
   scene.add(g);kit.string=put(scene,stick,std('#e4523f',{roughness:.9}));kit.loop=put(kit.hand,hoop(.0125,.0026),std('#e4523f'),[.008,.012,.012],1,[.3,.9,0]);g.visible=kit.string.visible=false}
  /* water balloons: one in the hand and a few for the air */
  {const tint=['#3f9cf5','#ff6f9f','#ffb02e'],mk=par=>{const g=new THREE.Group(),m=enamel('#3f9cf5',{roughness:.12,clearcoat:1,transparent:true,opacity:.93});put(g,ball,m,[0,.004,0],[.044,.048,.044]);put(g,new THREE.ConeGeometry(.010,.016,14),m,[0,-.049,0]);par.add(g);g.m=m;g.visible=false;return g};
   kit.balloon=mk(kit.hand);kit.balloon.position.y=.052;kit.fly=Array.from({length:4},()=>mk(scene));kit.dyeing=i=>tint[i%3]}
  /* bubble wand */
  {const g=kit.bubble=new THREE.Group(),p=enamel('#8d6fe0');put(g,new THREE.CylinderGeometry(.0065,.0085,.135,16),p,[0,.038,0]);put(g,ball,ART.honey,[0,-.033,0],.012);put(g,hoop(.037,.0062),p,[0,.140,0]);for(let i=0;i<8;i++)put(g,ball,p,[Math.cos(i*PI/4)*.044,.140+Math.sin(i*PI/4)*.044,0],.0062);
   const film=paint(128,128,c=>{const r=c.createRadialGradient(50,46,4,64,64,62);r.addColorStop(0,'rgba(255,255,255,.55)');r.addColorStop(.35,'rgba(160,225,255,.45)');r.addColorStop(.6,'rgba(255,190,235,.55)');r.addColorStop(.82,'rgba(255,240,170,.55)');r.addColorStop(1,'rgba(150,230,255,.8)');c.fillStyle=r;c.fillRect(0,0,128,128)});kit.film=put(g,new THREE.CircleGeometry(.036,30),new THREE.MeshBasicMaterial({map:film,transparent:true,side:THREE.DoubleSide,depthWrite:false}),[0,.140,0]);kit.film.castShadow=false;kit.hand.add(g)}
  for(const k of['hammer','bubble'])kit[k].visible=false; kit.loop.visible=false;
}
/* soap bubbles are pictures that always face the camera, which is what a sphere does anyway */
const soapT=paint(256,256,g=>{const c=128;let r=g.createRadialGradient(c,c,60,c,c,122);r.addColorStop(0,'rgba(235,250,255,.12)');r.addColorStop(.55,'rgba(190,235,255,.24)');r.addColorStop(.78,'rgba(255,205,240,.45)');r.addColorStop(.90,'rgba(160,215,255,.72)');r.addColorStop(.965,'rgba(255,255,255,.98)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.beginPath();g.arc(c,c,122,0,7);g.fill();g.lineCap='round';g.strokeStyle='rgba(255,255,255,.92)';g.lineWidth=12;g.beginPath();g.arc(c,c,96,3.5,4.35);g.stroke();g.beginPath();g.arc(c,c,96,4.6,4.72);g.stroke();g.lineWidth=7;g.strokeStyle='rgba(255,255,255,.6)';g.beginPath();g.arc(c,c,98,.35,1.05);g.stroke()}),
  feather=paint(64,64,g=>{g.translate(32,32);g.rotate(.5);g.fillStyle='#fffdf6';g.strokeStyle='#cfd9ea';g.lineWidth=2;g.beginPath();g.moveTo(0,28);g.bezierCurveTo(-17,12,-13,-20,2,-28);g.bezierCurveTo(16,-16,14,12,0,28);g.fill();g.stroke();g.beginPath();g.moveTo(0,30);g.lineTo(1,-20);g.stroke()}),
  drop=paint(48,64,g=>{g.fillStyle='#4fb3ff';g.beginPath();g.moveTo(24,3);g.bezierCurveTo(30,20,44,30,44,42);g.arc(24,42,20,0,PI);g.bezierCurveTo(4,30,18,20,24,3);g.fill();g.fillStyle='rgb(255 255 255/.8)';g.beginPath();g.ellipse(16,42,5,8,.3,0,7);g.fill()}),
  coinT=paint(64,64,g=>{g.fillStyle='#c97f1c';g.beginPath();g.arc(32,32,30,0,7);g.fill();g.fillStyle='#ffc247';g.beginPath();g.arc(32,32,25,0,7);g.fill();g.fillStyle='#fff1c9';g.beginPath();for(let i=0;i<10;i++){const a=i*PI/5-PI/2,r=i%2?7:15;g[i?'lineTo':'moveTo'](32+Math.cos(a)*r,33+Math.sin(a)*r)}g.fill()});
const foam=Array.from({length:7},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:soapT,transparent:true,depthWrite:false}));s.visible=false;s.renderOrder=3;scene.add(s);return s});
const FX={feather(x,y,n){for(let i=0;i<n;i++)bit(feather,{x,y,vx:(rnd()-.5)*1.6,vy:.3+rnd()*1.1,g:1.1,spin:(rnd()-.5)*5,rot:rnd()*6,s0:.075,s1:.075,sway:1,life:44+rnd()*26|0})},
  drop(x,y,n){for(let i=0;i<n;i++)bit(drop,{x,y,vx:(rnd()-.5)*2.6,vy:.5+rnd()*2,g:7,rot:(rnd()-.5)*.6,s0:.055,s1:.035,life:26+rnd()*14|0,floor:1});bit(ringT,{x,y,s0:.08,s1:.46,life:13,tint:'#7cc8ff'})},
  soap(x,y,n){for(let i=0;i<n;i++)bit(soapT,{x:x+(rnd()-.5)*.1,y:y+(rnd()-.5)*.1,vx:(rnd()-.5)*1.1,vy:.1+rnd()*.7,g:-.2,s0:.03+rnd()*.05,s1:.05,life:20+rnd()*20|0});bit(ringT,{x,y,s0:.16,s1:.52,life:10,tint:'#ffd3f2'})}};
/* shows what he holds; dt is real time, so soft toys keep wobbling through a hit */
let faceWas=1,reel=0,putAway=false; const gripP=V(),gripY=V(),gripZ=V(),yoP=V();
const cordOut=(m,f)=>{const [a,b,c,d]=m.yo;return f<=a||f>=d?0:f<b?ease.o((f-a)/(b-a)):f<c?1:1-((f-c)/(d-c))**1.6};
function drawToy(dt){
  const id=boy.hand,m=boy.state==='attack'?boy.mv:null,H=kit.hand; if(!H.parent)return; const away=boy.stowed();if(away&&!putAway&&id)snd.play('swap');putAway=away;boy.pop=clamp(boy.pop+(away?-8:5)*dt,0,1); const u=boy.pop,s=id&&boy.holds()?(u<1?1+2.7*(u-1)**3+1.7*(u-1)**2:1):0, on=s>.02;
  H.updateWorldMatrix(false,false); const e=H.matrixWorld.elements; gripP.set(e[12],e[13],e[14]);gripY.set(e[4],e[5],e[6]).normalize();gripZ.set(e[8],e[9],e[10]).normalize(); if(faceWas!==boy.face){faceWas=boy.face;kit.pillow.flip();kit.noodle.flip()}
  for(const k of['pillow','noodle']){kit[k].show(on&&id===k);if(on&&id===k)kit[k].set(gripP,gripY,gripZ,dt,s)}
  for(const k of['hammer','bubble','balloon']){kit[k].visible=on&&id===k;kit[k].scale.setScalar(Math.max(.01,s))}
  if(id==='hammer')kit.head.rotation.y=lerp(kit.head.rotation.y,m&&/Swing/.test(m.clip)?PI/2:0,1-Math.exp(-dt*22));
  if(id==='balloon')kit.balloon.m.color.set(kit.dyeing(boy.ammo.balloon));
  const yo=on&&id==='yoyo';kit.yoyo.visible=kit.string.visible=kit.loop.visible=yo; if(yo){
    let o=0;if(m?.yo)o=cordOut(m,(boy.f+al)*m.rate); if(o>0){const k=m.slope||0,l=1/Math.hypot(1,k);yoP.set(gripP.x+boy.face*l*(m.cord*o+.03),gripP.y+k*l*m.cord*o,gripP.z);reel+=dt*34}else{const b=.5-.5*Math.cos(clock*4.4);yoP.set(gripP.x+boy.face*.015,gripP.y-.05-.12*b*(boy.state==='stance'||boy.state==='walk'||phase==='shop'?1:.35),gripP.z+.02);reel+=dt*(6+16*b)}
    kit.yoyo.position.lerp(yoP,o>0||kit.yoyo.position.distanceToSquared(yoP)>.09?1:1-Math.exp(-dt*26));kit.yoyo.scale.setScalar(Math.max(.01,s));kit.reel.rotation.z=-reel;span(kit.string,gripP,kit.yoyo.position,.0030)}
  kit.fly.forEach((g,i)=>{const q=shots.filter(o=>o.kind==='balloon')[i];g.visible=!!q;if(q){g.position.set(lerp(q.px,q.x,al),lerp(q.py,q.y,al),.06);g.rotation.z=-q.f*.16*q.d;const w=.07*Math.sin(q.f*.9);g.scale.set(1+w,1-w,1);g.m.color.set(kit.dyeing(q.hue))}});
  let n=0; for(const q of shots)if(q.kind!=='balloon'&&n<6){const b=foam[n++],w=.05*Math.sin(clock*9+q.hue);b.visible=true;b.position.set(lerp(q.px,q.x,al),lerp(q.py,q.y,al),.12);b.scale.set(q.r*2.1*(1+w),q.r*2.1*(1-w),1);b.material.opacity=1} for(;n<6;n++)foam[n].visible=false;
  const b=foam[6],t=bot?.state==='bubble';b.visible=t;if(t){const c=bot.c,q=Math.max(c.h*.62,c.w*1.7),k=Math.min(1,bot.f/9),w=.03*Math.sin(clock*7)+.10*(bot.wobble||0)/12*Math.sin(clock*60),z=bot.trap<34&&bot.trap%8<4?.82:1;b.position.set(bot.rig.g.position.x,bot.rig.g.position.y+c.h*.47,.42);b.scale.set(q*2*(.6+.4*ease.o(k))*(1+w),q*2*(.6+.4*ease.o(k))*(1-w),1);b.material.opacity=z}
}
