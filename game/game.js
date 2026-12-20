"use strict";
const cv=document.getElementById('cv'),ctx=cv.getContext('2d');
let W=0,H=0,DPR=1;
function resize(){DPR=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);}
addEventListener('resize',resize);resize();

// ---------- world ----------
const RINGS=[];const ringSeed=[[0,300,900],[-260,380,1900],[240,300,2900],[-140,460,3900],[320,360,4900],[0,520,5900],[-320,340,6900],[120,300,7900]];
for(const [x,y,z] of ringSeed)RINGS.push({x,y,z,r:95,got:false});
const RUNWAY={x:0,z:9200,len:1500,w:90};
const trees=[];let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
for(let i=0;i<260;i++){const z=rnd()*10500-300;let x=(rnd()*2-1)*1500;if(Math.abs(x)<150&&z>RUNWAY.z-400)x+=x<0?-260:260;trees.push({x,z,s:.7+rnd()*1.1});}
const clouds=[];for(let i=0;i<46;i++)clouds.push({x:(rnd()*2-1)*2200,y:520+rnd()*420,z:rnd()*11000,s:60+rnd()*130});
const peaks=[];for(let i=0;i<26;i++)peaks.push({x:(i%2?1:-1)*(900+rnd()*1300),z:i*430+rnd()*200,h:260+rnd()*380,w:420+rnd()*420});
function groundH(x,z){ // rolling valley, flat near runway
  let h=34*Math.sin(z*0.0016)+26*Math.cos(x*0.0021+z*0.0007)+Math.max(0,(Math.abs(x)-520))*0.16;
  const d=Math.max(0,Math.abs(z-(RUNWAY.z+RUNWAY.len/2))-RUNWAY.len/2);
  const flat=Math.min(1,d/700+Math.max(0,Math.abs(x)-160)/500);
  return h*Math.min(1,flat);
}

// ---------- plane / game state ----------
const P={x:0,y:260,z:0,heading:0,pitch:0,roll:0,speed:0,throttle:.55,fuel:100,hull:100};
let state='ready',score=0,ringsGot=0,t0=0,elapsed=0,shake=0,msgT=0;
const keys={};let mouse=null;
addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if([' ','arrowup','arrowdown'].includes(e.key.toLowerCase()))e.preventDefault();});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
addEventListener('mousemove',e=>mouse={x:e.clientX/W*2-1,y:e.clientY/H*2-1});
addEventListener('touchmove',e=>{const t=e.touches[0];mouse={x:t.clientX/W*2-1,y:t.clientY/H*2-1};},{passive:true});
const $=id=>document.getElementById(id);
function showMsg(t,sec){const m=$('msg');m.textContent=t;m.style.display='block';msgT=sec;}
function reset(){
  Object.assign(P,{x:0,y:260,z:0,heading:0,pitch:0,roll:0,speed:62,throttle:.55,fuel:100,hull:100});
  RINGS.forEach(r=>r.got=false);score=0;ringsGot=0;elapsed=0;shake=0;
}
$('go').onclick=()=>{reset();state='fly';t0=performance.now();$('start').style.display='none';showMsg('Fly through the golden rings!',3);};

// ---------- projection (chase camera) ----------
function project(x,y,z){
  // rotate world point into plane heading frame, camera behind & above plane
  const dx=x-P.x,dz=z-P.z,sin=Math.sin(-P.heading),cos=Math.cos(-P.heading);
  const rx=dx*cos-dz*sin, rz=dx*sin+dz*cos;
  const camY=P.y+46, dy=y-camY, dist=rz+150;
  if(dist<8)return null;
  const f=H*1.05;
  return {sx:W/2+rx*f/dist, sy:H*0.56-dy*f/dist, s:f/dist, dist};
}
const lerp=(a,b,t)=>a+(b-a)*t;
function sky(){
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#2b7fd4');g.addColorStop(.52,'#8fd0f5');g.addColorStop(.72,'#dff3ff');g.addColorStop(1,'#fdf3d8');
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  const sun=project(P.x+Math.sin(P.heading+.7)*6000,1500,P.z+Math.cos(P.heading+.7)*6000);
  if(sun){const r=90;const sg=ctx.createRadialGradient(sun.sx,sun.sy,4,sun.sx,sun.sy,r);
    sg.addColorStop(0,'rgba(255,250,210,.95)');sg.addColorStop(.35,'rgba(255,236,160,.55)');sg.addColorStop(1,'rgba(255,236,160,0)');
    ctx.fillStyle=sg;ctx.beginPath();ctx.arc(sun.sx,sun.sy,r,0,7);ctx.fill();}
}
function drawGround(){
  // terrain strips from far to near
  const rows=42,step=260;
  for(let i=rows;i>=0;i--){
    const z0=P.z+i*step-200,z1=z0+step;
    const pts=[];
    for(let j=0;j<=14;j++){
      const x=P.x+(j-7)*300;
      pts.push([project(x,groundH(x,z1),z1),project(x,groundH(x,z0),z0),x]);
    }
    for(let j=0;j<14;j++){
      const [aFar,aNear]=pts[j],[bFar,bNear]=pts[j+1];
      if(!aFar||!aNear||!bFar||!bNear)continue;
      const hAvg=groundH(pts[j][2],z0);
      const t=Math.max(0,Math.min(1,(hAvg+40)/220));
      const shade=1-i/rows*.45;
      const rC=Math.round(lerp(74,168,t)*shade),gC=Math.round(lerp(158,176,t)*shade),bC=Math.round(lerp(74,120,t)*shade);
      ctx.fillStyle=((i+j)%2)?`rgb(${rC},${gC},${bC})`:`rgb(${rC*.92|0},${gC*.94|0},${bC*.92|0})`;
      ctx.beginPath();ctx.moveTo(aNear.sx,aNear.sy);ctx.lineTo(bNear.sx,bNear.sy);ctx.lineTo(bFar.sx,bFar.sy);ctx.lineTo(aFar.sx,aFar.sy);ctx.closePath();ctx.fill();
    }
  }
  // runway
  const c=[[RUNWAY.x-RUNWAY.w/2,RUNWAY.z],[RUNWAY.x+RUNWAY.w/2,RUNWAY.z],[RUNWAY.x+RUNWAY.w/2,RUNWAY.z+RUNWAY.len],[RUNWAY.x-RUNWAY.w/2,RUNWAY.z+RUNWAY.len]]
    .map(([x,z])=>project(x,groundH(x,z)+1.5,z));
  if(c.every(Boolean)){
    ctx.fillStyle='#3c4652';ctx.beginPath();c.forEach((p,i)=>i?ctx.lineTo(p.sx,p.sy):ctx.moveTo(p.sx,p.sy));ctx.closePath();ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=Math.max(1,2*c[0].s/8);
    for(let d=60;d<RUNWAY.len;d+=130){
      const a=project(RUNWAY.x,groundH(RUNWAY.x,RUNWAY.z+d)+2,RUNWAY.z+d);
      const b=project(RUNWAY.x,groundH(RUNWAY.x,RUNWAY.z+d+62)+2,RUNWAY.z+d+62);
      if(a&&b){ctx.beginPath();ctx.moveTo(a.sx,a.sy);ctx.lineTo(b.sx,b.sy);ctx.stroke();}
    }
    const th=project(RUNWAY.x,groundH(RUNWAY.x,RUNWAY.z)+2,RUNWAY.z);
    if(th){ctx.fillStyle='#ffd76a';ctx.font=`700 ${Math.max(10,26*th.s/8)}px system-ui`;ctx.textAlign='center';ctx.fillText('▼ LAND HERE ▼',th.sx,th.sy-14*th.s/8);}
  }
}
function drawScenery(){
  const items=[];
  for(const p of peaks)if(p.z>P.z-300&&p.z<P.z+11000)items.push({k:'peak',...p});
  for(const t of trees)if(t.z>P.z-150&&t.z<P.z+6500)items.push({k:'tree',...t});
  for(const c of clouds)if(c.z>P.z-200&&c.z<P.z+10000)items.push({k:'cloud',...c});
  items.sort((a,b)=>b.z-a.z);
  for(const it of items){
    if(it.k==='peak'){
      const base=groundH(it.x,it.z),l=project(it.x-it.w,base,it.z),r=project(it.x+it.w,base,it.z),top=project(it.x,base+it.h,it.z);
      if(!l||!r||!top)continue;
      ctx.fillStyle='#6d87a3';ctx.beginPath();ctx.moveTo(l.sx,l.sy);ctx.lineTo(top.sx,top.sy);ctx.lineTo(r.sx,r.sy);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(255,255,255,.92)';const s1=lerp(top.sx,l.sx,.22),s2=lerp(top.sx,r.sx,.22),sy=lerp(top.sy,l.sy,.22);
      ctx.beginPath();ctx.moveTo(top.sx,top.sy);ctx.lineTo(s1,sy);ctx.lineTo(lerp(top.sx,r.sx,.1),lerp(top.sy,r.sy,.16));ctx.lineTo(s2,sy);ctx.closePath();ctx.fill();
    }else if(it.k==='tree'){
      const g=groundH(it.x,it.z),b=project(it.x,g,it.z),t=project(it.x,g+34*it.s,it.z);
      if(!b||!t||b.s<.02)continue;
      ctx.strokeStyle='#5b4028';ctx.lineWidth=Math.max(1,3*b.s);ctx.beginPath();ctx.moveTo(b.sx,b.sy);ctx.lineTo(lerp(b.sx,t.sx,.4),lerp(b.sy,t.sy,.4));ctx.stroke();
      ctx.fillStyle='#2e7d46';ctx.beginPath();ctx.moveTo(t.sx,t.sy);
      ctx.lineTo(b.sx-13*it.s*b.s,b.sy);ctx.lineTo(b.sx+13*it.s*b.s,b.sy);ctx.closePath();ctx.fill();
    }else{
      const c=project(it.x,it.y,it.z);if(!c)continue;
      ctx.fillStyle='rgba(255,255,255,.82)';
      for(const [ox,oy,rr] of [[0,0,1],[-.7,.18,.7],[.7,.15,.75],[.2,-.3,.65]]){
        ctx.beginPath();ctx.ellipse(c.sx+ox*it.s*c.s*.55,c.sy+oy*it.s*c.s*.4,it.s*c.s*rr,it.s*c.s*rr*.42,0,0,7);ctx.fill();
      }
    }
  }
}
function drawRings(){
  const sorted=[...RINGS].filter(r=>r.z>P.z-250).sort((a,b)=>b.z-a.z);
  for(const r of sorted){
    const c=project(r.x,r.y,r.z);if(!c)continue;
    const rad=r.r*c.s*.92;
    ctx.save();
    ctx.strokeStyle=r.got?'rgba(120,255,170,.55)':'rgba(255,190,40,.95)';
    ctx.lineWidth=Math.max(2,9*c.s);ctx.shadowColor=r.got?'#4dff9d':'#ffb340';ctx.shadowBlur=r.got?6:18;
    ctx.beginPath();ctx.ellipse(c.sx,c.sy,rad,rad*.96,0,0,7);ctx.stroke();
    ctx.restore();
    if(!r.got&&c.dist<2600){ // guide arrow for next ring
      const next=RINGS.find(q=>!q.got);
      if(r===next){ctx.fillStyle='#ffb340';ctx.font='700 22px system-ui';ctx.textAlign='center';
        ctx.fillText('▼',c.sx,c.sy-rad-14);}
    }
  }
}
function drawPlane(){
  const cx=W/2,cy=H*0.66+Math.sin(performance.now()/280)*3+(shake? (Math.random()-.5)*shake*14:0);
  const s=Math.min(W,H)/560;
  ctx.save();ctx.translate(cx,cy);ctx.rotate(P.roll*.85);ctx.scale(s,s);
  // shadow of speed lines
  if(P.speed>95){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=2;
    for(let i=0;i<7;i++){const y=-60+i*22,x=(i%2?1:-1)*(150+((performance.now()/6+i*47)%90));
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(i%2?46:-46),y);ctx.stroke();}}
  // tail
  ctx.fillStyle='#d63a2f';ctx.beginPath();ctx.moveTo(-8,-6);ctx.lineTo(-58,34);ctx.lineTo(-30,40);ctx.lineTo(0,16);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(8,-6);ctx.lineTo(58,34);ctx.lineTo(30,40);ctx.lineTo(0,16);ctx.closePath();ctx.fill();
  ctx.fillStyle='#b92c22';ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(-7,8);ctx.lineTo(7,8);ctx.closePath();ctx.fill();
  // wings
  const wg=ctx.createLinearGradient(-190,0,190,0);wg.addColorStop(0,'#e8eef4');wg.addColorStop(.5,'#ffffff');wg.addColorStop(1,'#dbe5ee');
  ctx.fillStyle=wg;
  ctx.beginPath();ctx.moveTo(-14,2);ctx.lineTo(-196,44);ctx.lineTo(-196,58);ctx.lineTo(-16,30);ctx.closePath();ctx.fill();
  ctx.beginPath();ctx.moveTo(14,2);ctx.lineTo(196,44);ctx.lineTo(196,58);ctx.lineTo(16,30);ctx.closePath();ctx.fill();
  ctx.fillStyle='#d63a2f';ctx.fillRect(-196,44,26,14);ctx.fillRect(170,44,26,14);
  // fuselage (chase view)
  const fg=ctx.createLinearGradient(-26,0,26,0);fg.addColorStop(0,'#c9d6e2');fg.addColorStop(.5,'#ffffff');fg.addColorStop(1,'#b9c9d8');
  ctx.fillStyle=fg;ctx.beginPath();ctx.ellipse(0,2,27,58,0,0,7);ctx.fill();
  ctx.fillStyle='#d63a2f';ctx.fillRect(-27,-2,54,9);
  // canopy with lit instruments glow
  const cg=ctx.createRadialGradient(0,-34,2,0,-30,26);cg.addColorStop(0,'#bfeaff');cg.addColorStop(.6,'#2e7fb8');cg.addColorStop(1,'#123f63');
  ctx.fillStyle=cg;ctx.beginPath();ctx.ellipse(0,-30,16,24,0,0,7);ctx.fill();
  ctx.fillStyle='rgba(140,255,190,.95)';
  for(const [x,y] of [[-7,-22],[0,-18],[7,-22]]){ctx.beginPath();ctx.arc(x,y,2.2,0,7);ctx.fill();}
  // propeller blur + spinner
  ctx.fillStyle='rgba(30,40,55,.28)';ctx.beginPath();ctx.ellipse(0,-58,54,7,0,0,7);ctx.fill();
  ctx.fillStyle='#26313f';ctx.beginPath();ctx.ellipse(0,-58,8,10,0,0,7);ctx.fill();
  // nav lights
  const blink=(performance.now()/500)%1<.6;
  ctx.fillStyle=blink?'#ff4444':'#7a1d1d';ctx.beginPath();ctx.arc(-196,50,4.5,0,7);ctx.fill();
  ctx.fillStyle=blink?'#33ff77':'#146b34';ctx.beginPath();ctx.arc(196,50,4.5,0,7);ctx.fill();
  ctx.restore();
}
function drawCockpitFrame(){
  // subtle instrument strip so gauges read as lit in screenshots
  const w=Math.min(520,W*.72),x=(W-w)/2,y=H-74;
  ctx.fillStyle='rgba(8,20,36,.78)';ctx.strokeStyle='rgba(140,220,255,.4)';
  ctx.beginPath();ctx.roundRect(x,y,w,58,14);ctx.fill();ctx.stroke();
  const gauges=[['ALT',Math.round(P.y-groundH(P.x,P.z))+'m'],['SPD',Math.round(P.speed*3.6)+''],['HDG',String(Math.round(((P.heading*180/Math.PI)%360+360)%360)).padStart(3,'0')+'°'],['FUEL',Math.round(P.fuel)+'%']];
  gauges.forEach(([label,val],i)=>{
    const gx=x+w*(i+.5)/4;
    ctx.strokeStyle='rgba(140,220,255,.65)';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(gx,y+29,22,0,7);ctx.stroke();
    ctx.fillStyle='#8cdcff';ctx.font='700 9px system-ui';ctx.textAlign='center';ctx.fillText(label,gx,y+25);
    ctx.fillStyle='#eafff2';ctx.font='700 12px system-ui';ctx.fillText(val,gx,y+39);
  });
}

// ---------- update ----------
let last=performance.now();
function step(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(state==='fly'){
    elapsed=(now-t0)/1000;
    let steer=0,climb=0;
    if(keys['arrowleft']||keys['a'])steer-=1;
    if(keys['arrowright']||keys['d'])steer+=1;
    if(keys['arrowup']||keys['w'])climb+=1;
    if(keys['arrowdown']||keys['s'])climb-=1;
    if(mouse&&!steer&&!climb){steer=Math.max(-1,Math.min(1,mouse.x*1.4));climb=Math.max(-1,Math.min(1,-mouse.y*1.2));}
    if(keys['shift'])P.throttle=Math.min(1,P.throttle+dt*.55);
    if(keys['control'])P.throttle=Math.max(0,P.throttle-dt*.55);
    if(P.fuel<=0)P.throttle=0;
    P.fuel=Math.max(0,P.fuel-dt*(0.55+P.throttle*1.5));
    const targetSpeed=P.fuel>0?28+P.throttle*96:26;
    P.speed+=(targetSpeed-P.speed)*dt*.7-(keys[' ']?dt*38:0);
    P.speed=Math.max(18,P.speed);
    P.roll+=((steer*.75)-P.roll)*dt*5;
    P.heading+=steer*dt*.55*Math.min(1,P.speed/70);
    P.pitch+=((climb*.5)-P.pitch)*dt*4;
    const wind=Math.sin(elapsed*.35)*6;
    $('wind').textContent='Wind '+(Math.abs(wind)<2?'calm':(wind>0?'→ ':'← ')+Math.abs(wind).toFixed(0)+' m/s');
    P.x+=Math.sin(P.heading)*P.speed*dt+wind*dt;
    P.z+=Math.cos(P.heading)*P.speed*dt;
    P.y+=(climb*46-(P.speed<42?(42-P.speed)*1.1:0))*dt;
    P.y=Math.min(P.y,980);
    shake=Math.max(0,shake-dt*2.2);
    // rings
    for(const r of RINGS){
      if(!r.got&&Math.abs(P.z-r.z)<26&&Math.hypot(P.x-r.x,P.y-r.y)<r.r){
        r.got=true;ringsGot++;score+=250;showMsg(`Ring ${ringsGot} / ${RINGS.length}  +250`,1.6);
        if(ringsGot===RINGS.length)showMsg('All rings! Land on the runway ahead ▼',3.5);
      }
    }
    score+=dt*P.speed*.12;
    // ground contact
    const gh=groundH(P.x,P.z),agl=P.y-gh;
    const onRunway=Math.abs(P.x-RUNWAY.x)<RUNWAY.w/2+14&&P.z>RUNWAY.z-60&&P.z<RUNWAY.z+RUNWAY.len;
    if(agl<=4){
      if(onRunway&&Math.abs(P.pitch)<.34&&P.speed<86){
        state='done';
        const bonus=ringsGot===RINGS.length?1000:0;
        score=Math.round(score)+bonus+Math.round(P.fuel)*4;
        showMsg(`🛬 Landed! Rings ${ringsGot}/${RINGS.length} · Fuel ${Math.round(P.fuel)}% · Score ${score}`,99);
      }else{
        state='done';shake=1.6;
        showMsg(onRunway?'💥 Too fast / too steep — crash landing. Press R to retry.':'💥 Crashed into the terrain. Press R to retry.',99);
      }
    }
    if(P.fuel<=0&&agl>4)showMsg('⛽ Out of fuel — glide to the runway!',2);
  }
  if(state==='done'&&(keys['r']||keys['enter'])){reset();state='fly';t0=performance.now();showMsg('Fly through the golden rings!',2.5);}
  if(msgT>0&&msgT<90){msgT-=dt;if(msgT<=0)$('msg').style.display='none';}
  // HUD
  $('alt').textContent=Math.max(0,Math.round(P.y-groundH(P.x,P.z)));
  $('spd').textContent=Math.round(P.speed*3.6);
  $('hdg').textContent=String(Math.round(((P.heading*180/Math.PI)%360+360)%360)).padStart(3,'0');
  $('thr').textContent=Math.round(P.throttle*100);
  $('fuel').style.width=P.fuel+'%';
  $('rings').textContent=ringsGot+' / '+RINGS.length;
  $('score').textContent=Math.round(score);
  // draw
  ctx.save();
  if(shake)ctx.translate((Math.random()-.5)*shake*10,(Math.random()-.5)*shake*8);
  sky();drawGround();drawScenery();drawRings();drawPlane();drawCockpitFrame();
  ctx.restore();
requestAnimationFrame(step);
}
requestAnimationFrame(step);

// Screenshot scenes: ?shot=ring | valley | runway pose the plane mid-flight
// so the entry screenshots show real gameplay (terrain, ring/runway, HUD).
const shotScene=new URLSearchParams(location.search).get('shot');
if(shotScene){
  reset();state='fly';t0=performance.now();$('start').style.display='none';
  if(shotScene==='ring'){Object.assign(P,{x:-40,y:315,z:420,heading:.04,roll:-.18,speed:88,throttle:.72,fuel:86});ringsGot=0;score=420;}
  if(shotScene==='valley'){Object.assign(P,{x:120,y:430,z:3300,heading:-.06,roll:.22,speed:102,throttle:.85,fuel:64});
    RINGS[0].got=RINGS[1].got=RINGS[2].got=true;ringsGot=3;score=1380;}
  if(shotScene==='runway'){Object.assign(P,{x:6,y:118,z:8720,heading:0,roll:0,speed:58,throttle:.34,fuel:41});
    RINGS.forEach(r=>r.got=true);ringsGot=8;score=2940;showMsg('All rings! Land on the runway ahead ▼',99);}
}
requestAnimationFrame(step);
