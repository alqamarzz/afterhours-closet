import {Fabric} from './fabric.js';
import {rail,hanger} from './hardware.js';
import {GLRenderer,normals} from './render.js';

const inventory=[
  ['Velocity','velocity'],['Stonewash','sky',true],['Daydream','daydream'],
  ['Black Cargo','cargo',true],['Solstice','solstice'],['Raw Indigo','raw',true],
  ['Brooklyn','brooklyn'],['Great Wave','wave']
];
const {sin,cos,PI,abs,exp,round,max,min}=Math;
const clamp=(v,a,b)=>max(a,min(v,b)),mod=x=>(x%8+8)%8;
const canvas=document.querySelector('canvas'),item=document.querySelector('#item');
const name=document.querySelector('#name'),number=document.querySelector('#number');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const cam={};
const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'high-performance'});
const render=gl?GLRenderer(gl):(await import('./software.js')).fallback(canvas);
const pieces=await Promise.all(inventory.map(async ([title,file,denim=false],id)=>{
  const m=new Fabric(denim,id),img=new Image();
  img.src='assets/'+file+'.webp';await img.decode();m.img=img;
  const map=document.createElement('canvas');map.width=128;map.height=128;
  const ctx=map.getContext('2d');ctx.drawImage(img,0,0,128,128);
  m.map=ctx.getImageData(0,0,128,128).data;
  m.back=[[58,57,55],[118,158,204],[192,160,210],[63,61,62],[27,85,68],[45,54,82],[186,35,44],[243,235,219]][id];
  return m;
}));
const ring=rail(),wood=hanger(false),clip=hanger(true),step=PI/4;
let rotation=0,velocity=0,goal=0,shown=0,focus=-1,opened=false,zoom=0,zoomV=0;
let drag=null,touch=null,clock=0,buffer=0,idle=0,frame=0,last=0,position=0;
let active=false,displayed=[],wheelTime=-1000,wheelAmount=0;
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const dpr=min(devicePixelRatio||1,gl?2:1,Math.sqrt((gl?3700000:1200000)/max(w*h,1)));
  canvas.width=cam.w=max(1,round(w*dpr));canvas.height=cam.h=max(1,round(h*dpr));
  cam.unit=min(cam.h,cam.w*1.18);cam.dpr=dpr;
  cam.y=cam.h*.5-.391*cam.unit;cam.f=cam.unit*1.93;
  wake();
}
function label(n){
  let i=mod(n);
  if(i!==shown){
    if(!reduced.matches)for(const e of [name,number])e.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:185});
    name.textContent=inventory[i][0];number.textContent=(i+1)+'/8';shown=i;
  }
  item.setAttribute('aria-label',(opened?'Return ':'Inspect ')+inventory[i][0]);
  item.setAttribute('aria-pressed',String(opened));
}
function inspect(value){
  if(value){
    goal=round(rotation);focus=mod(goal);
  }
  opened=value;label(round(rotation));wake();
}
function turn(n){
  if(opened)inspect(false);
  goal=round(goal)+n;
  wake();
}
document.querySelector('#prev').onclick=()=>turn(-1);
document.querySelector('#next').onclick=()=>turn(1);
item.onclick=()=>inspect(!opened);
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='ArrowRight')turn(1);
  else if(e.key==='ArrowLeft')turn(-1);
  else if(e.key==='Escape')inspect(false);
  else if((e.key==='Enter'||e.key===' ')&&e.target.tagName!=='BUTTON'){if(!e.repeat)inspect(!opened)}
  else return;
  e.preventDefault();
});
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey)return;
  e.preventDefault();
  const t=performance.now(),d=abs(e.deltaX)>abs(e.deltaY)?e.deltaX:e.deltaY;
  if(t-wheelTime>170||wheelAmount*d<0)wheelAmount=0;
  wheelTime=t;wheelAmount+=d*(e.deltaMode?28:1);
  if(abs(wheelAmount)>42&&abs(goal-rotation)<1.15){
    turn(Math.sign(d));wheelAmount=0;
  }
},{passive:false});

function hit(x,y){
  x=(x*cam.dpr-cam.w*.5)/cam.f;
  y=(y*cam.dpr-cam.y)/cam.f;
  let pick=null,closest=Infinity;
  for(const {a,z,y:top,scale,m,id} of displayed){
    let s=sin(a),c=cos(a),d=(4.15*c-z-.04)/(c-x*s);
    if(!(d>0&&d<closest)||c<.19)continue;
    let u=.5+(x*d*c-(4.15-d)*s)/(m.w*scale);
    let v=((y*d-.106-top)/scale-(m.denim?.116:.105))/m.h;
    if(u<0||u>=1||v<0||v>=1)continue;
    if(m.map[((v*128|0)*128+(u*128|0))*4+3]<80)continue;
    closest=d;pick={id,u,v};
  }
  return pick;
}
canvas.onpointerdown=e=>{
  if(drag||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,stamp:e.timeStamp,v:0,origin:rotation,pick:hit(e.clientX,e.clientY)};
  wake();
};
canvas.onpointermove=e=>{
  if(drag&&drag.pointer!==e.pointerId)return;
  const x=e.clientX,y=e.clientY,unit=cam.unit/cam.dpr;
  let pick=hit(x,y);
  if(!drag){
    canvas.style.cursor=pick?'pointer':'grab';
    if(pick&&(e.movementX||e.movementY)&&!reduced.matches){
      touch={...pick,x:clamp(e.movementX*.95,-13,13),y:clamp(e.movementY,-9,9),z:-min(24,Math.hypot(e.movementX,e.movementY)*1.5)};
      wake();
    }
    return;
  }
  const dx=x-drag.x,dy=y-drag.y;
  if(!drag.mode&&Math.hypot(dx,dy)>5){
    drag.mode=abs(dy)>abs(dx)*1.05&&drag.pick?'lift':'rotate';
    if(drag.mode==='rotate'&&opened)inspect(false);
  }
  if(drag.mode==='rotate'){
    const span=unit*.395,dt=max(8,e.timeStamp-drag.stamp);
    drag.v=drag.v*.52+.48*clamp((drag.lx-x)*1000/(span*dt),-10,10);
    goal=drag.origin-dx/span;
  }else if(drag.mode==='lift'){
    touch={...drag.pick,x:clamp(dx/unit*130,-33,33),y:clamp(dy/unit*280,-85,24),z:clamp(-dy/unit*245,-30,85),held:true};
  }
  drag.stamp=e.timeStamp;drag.lx=x;drag.ly=y;wake();
};
function release(e){
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag;drag=null;touch=null;
  if(d.mode==='rotate'){
    const flick=e.timeStamp-d.stamp<100?clamp(d.v*.175,-1.9,1.9):0;
    goal=round(goal+flick);
    if(goal===round(d.origin)&&abs(d.lx-d.x)>cam.unit/cam.dpr*.087)goal+=Math.sign(d.x-d.lx);
  }else if(!d.mode&&e.type==='pointerup'){
    if(opened)inspect(false);
    else if(d.pick){
      const n=round(rotation),offset=mod(d.pick.id-n+4)-4;
      if(offset)goal=n+offset;
      else inspect(true);
    }
  }
  wake();
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release;
function tick(dt){
  clock+=dt;
  const slow=reduced.matches;
  let before=velocity;
  const omega=drag?.mode==='rotate'?32:11.25;
  let pending=opened?1:0;
  zoomV+=((pending-zoom)*145-zoomV*20.8)*dt;
  zoom+=zoomV*dt;
  if(!opened&&zoom<.001)focus=-1;
  const hold=!opened&&zoom>.37;
  if(slow){rotation=goal;zoom=pending;zoomV=velocity=0}
  else if(!hold){
    velocity+=((goal-rotation)*omega*omega-2*.91*omega*velocity)*dt;
    velocity=clamp(velocity,-9.5,9.5);rotation+=velocity*dt;
    if(abs(goal-rotation)<.00005&&abs(velocity)<.001){velocity=0;rotation=goal}
  }else velocity=0;
  if(round(rotation)!==position){position=round(rotation);label(position)}
  const acceleration=clamp((velocity-before)/dt,-64,64)*step;
  if(slow){touch=null;return;}
  for(let i=0;i<8;i++){
    const m=pieces[i],force=i===focus?-zoomV*(m.denim?5.25:7.45)*(zoomV>0?1:.8):0;
    m.step(clock,acceleration,velocity*step,force,.93,touch?.id===i?touch:null);
  }
  if(touch&&!touch.held){
    touch.x*=.84;touch.y*=.84;touch.z*=.84;
    if(abs(touch.z)<.05)touch=null;
  }
}
function draw(){
  const shrink=1-zoom*.102;
  cam.unit=min(cam.h,cam.w*(1.18+.16*zoom));
  cam.y=cam.h*.5-.391*cam.unit;cam.f=cam.unit*1.93;
  const list=[{m:ring,a:-rotation*step,z:0,y:0,scale:shrink,light:.92-.58*zoom}];
  displayed=[];
  for(let id=0;id<8;id++){
    const m=pieces[id],near=id===focus?zoom:0;
    let a=(id-rotation)*step;
    if(near)a=Math.atan2(sin(a),cos(a))*(1-near);
    const scale=shrink+near*.112;
    const z=shrink+near*(m.denim?.586:.723);
    const y=-(m.denim?.177:.18)*near;
    const light=(.248+.752*clamp((cos(a)+.14)/1.06,0,1))*(1-.66*(zoom-near));
    const instance={m,id,a,z,y,scale,light};
    normals(m);
    displayed.push(instance);
    list.push({...instance,m:m.denim?clip:wood},instance);
  }
  const moving=abs(velocity)>.07||abs(zoomV)>.07||drag?.mode||idle<.9&&active;
  render(list,cam,!!moving);
}
function loop(t){
  frame=0;
  const dt=last?min((t-last)*.001,.06):1/60;
  last=t;buffer+=dt;
  while(buffer>=1/90){tick(1/90);buffer-=1/90}
  if(abs(velocity)>.07||abs(zoomV)>.07||drag?.mode)active=true;
  if(idle>.95)active=false;
  draw();
  if(!document.body.classList.contains('ready'))document.body.classList.add('ready');
  idle+=dt;
  if(drag||abs(rotation-goal)>.04||abs((opened?1:0)-zoom)>.04||touch)idle=0;
  if(idle<(reduced.matches?.04:3.3))frame=requestAnimationFrame(loop);
  else last=0;
}
function wake(){idle=0;if(!frame)frame=requestAnimationFrame(loop)}
window.addEventListener('resize',resize);
canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
canvas.addEventListener('webglcontextrestored',()=>location.reload());
resize();
