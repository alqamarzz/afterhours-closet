// CPU triangle renderer for browsers without a hardware WebGL context.
// The cloth solver, camera, meshes and per-vertex lighting are shared.
const {sin,cos,max,min,floor,ceil,abs,sqrt}=Math;
function pixels(img){
  let can=document.createElement('canvas');
  can.width=img.width;can.height=img.height;
  const c=can.getContext('2d',{willReadFrequently:true});
  c.drawImage(img,0,0);
  return c.getImageData(0,0,img.width,img.height).data;
}
function surface(w,h){
  const bitmap=new ImageData(w,h);
  const color=new Uint32Array(bitmap.data.buffer),depth=new Float32Array(w*h);
  return {w,h,bitmap,color,depth,rgba:bitmap.data};
}
function raster(buf,v,i,j,k,img,tw,th,back){
  const x0=v[i],y0=v[i+1],x1=v[j],y1=v[j+1],x2=v[k],y2=v[k+1];
  const {w,h,rgba,depth}=buf;
  const l=max(0,ceil(min(x0,x1,x2))),r=min(w-1,floor(max(x0,x1,x2)));
  const t=max(0,ceil(min(y0,y1,y2))),b=min(h-1,floor(max(y0,y1,y2)));
  if(l>r||t>b)return;
  const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
  if(abs(det)<.001)return;
  const ax=(y1-y2)/det,ay=(x2-x1)/det,bx=(y2-y0)/det,by=(x0-x2)/det;
  const d0=v[i+2],d1=v[j+2],d2=v[k+2],s0=v[i+3],s1=v[j+3],s2=v[k+3];
  const u0=v[i+4],u1=v[j+4],u2=v[k+4],v0=v[i+5],v1=v[j+5],v2=v[k+5];
  for(let y=t;y<=b;y++){
    let a=ax*(l-x2)+ay*(y-y2),q=bx*(l-x2)+by*(y-y2);
    for(let x=l,idx=y*w+x;x<=r;x++,idx++,a+=ax,q+=bx){
      const c=1-a-q;
      if(a<-.00005||q<-.00005||c<-.00005)continue;
      const z=d0*a+d1*q+d2*c;
      if(depth[idx]>z)continue;
      const p=idx*4,lum=s0*a+s1*q+s2*c;
      if(img){
        const u=u0*a+u1*q+u2*c,vv=v0*a+v1*q+v2*c;
        const U=u|0,V=vv|0,src=(V*tw+U)*4;
        if(img[src+3]<116)continue;
        if(back){rgba[p]=back[0]*lum+6;rgba[p+1]=back[1]*lum+6;rgba[p+2]=back[2]*lum+7;rgba[p+3]=255;depth[idx]=z;continue}
        const du=u-U,dv=vv-V,off=src+tw*4;
        const f0=lum*(1-du)*(1-dv),f1=lum*du*(1-dv),f2=lum*(1-du)*dv,f3=lum*du*dv;
        rgba[p]=img[src]*f0+img[src+4]*f1+img[off]*f2+img[off+4]*f3+5;
        rgba[p+1]=img[src+1]*f0+img[src+5]*f1+img[off+1]*f2+img[off+5]*f3+5;
        rgba[p+2]=img[src+2]*f0+img[src+6]*f1+img[off+2]*f2+img[off+6]*f3+6;
      }else{
        rgba[p]=lum*.94;rgba[p+1]=lum*.97;rgba[p+2]=lum;
      }
      rgba[p+3]=255;depth[idx]=z;
    }
  }
}
function renderObject(buf,entry,cam,mirror){
  const {m,a,z,y,scale,light}=entry;
  const p=m.pos,n=m.norm,uv=m.uv,tri=m.indices,f=cam.f*buf.w/cam.w;
  const vertices=m.vertices??=new Float32Array(p.length*2);
  const tex=m.img?(m.pixels??=pixels(m.img)):null;
  const tw=m.img?.width||0,th=m.img?.height||0;
  const s=sin(a),c=cos(a),top=cam.y*buf.h/cam.h;
  for(let i=0,k=0,u=0;i<p.length;i+=3,k+=6,u+=2){
    const X=p[i]*scale,Y=p[i+1]*scale+y,Z=p[i+2]*scale+z;
    const worldX=c*X+s*Z,worldZ=c*Z-s*X,d=4.15-worldZ;
    vertices[k]=buf.w*.5+f*worldX/d;
    vertices[k+1]=top+f*((mirror?(m.denim?2.098:1.94)-Y:Y)+.106)/d;
    vertices[k+2]=worldZ;
    let nx=n[i]*c+n[i+2]*s,ny=n[i+1],nz=n[i+2]*c-n[i]*s;
    let facing=(nz*d-nx*worldX-ny*(Y+.106))/sqrt(d*d+worldX*worldX+(Y+.106)**2);
    if(tex){
      let shade=1;
      if(facing<0){nx=-nx;ny=-ny;nz=-nz;shade=.82}
      const key=max(0,-nx*.464-ny*.545+nz*.693);
      const fill=max(0,nx*.76-ny*.297+nz*.576);
      const sheen=max(0,-nx*.187-ny*.3+nz*.936)**16;
      vertices[k+3]=light*shade*(.49+.53*key+.31*fill+.12*sheen+.08*(1-abs(facing))**3);
      vertices[k+4]=.01+uv[u]*(tw-1.02);
      vertices[k+5]=.01+uv[u+1]*(th-1.02);
    }else{
      let rx=2*facing*nx+worldX/d,ry=2*facing*ny+(Y+.106)/d;
      const t=ry*.86+.19*sin(rx*5);
      const metal=.19+.25*min(1,max(0,.45-3*t))+.63/(1+85*(t+.48)**2)+.82/(1+155*(t-.36)**2);
      vertices[k+3]=(metal*(1-uv[u])+.05)*light*255;
    }
  }
  for(let i=0;i<tri.length;i+=3)raster(buf,vertices,tri[i]*6,tri[i+1]*6,tri[i+2]*6,tex,tw,th,c<.12?m.back:null);
}
export function fallback(canvas){
  const ctx=canvas.getContext('2d',{alpha:false}),off=document.createElement('canvas'),oc=off.getContext('2d');
  const small=document.createElement('canvas'),sc=small.getContext('2d');
  let main,floor,fade,bg;
  return (list,view,moving)=>{
    const ratio=moving?min(1,540/min(view.h,view.w*1.18)):1;
    const cam=ratio===1?view:{w:Math.round(view.w*ratio),h:Math.round(view.h*ratio),unit:view.unit*ratio,y:view.y*ratio,f:view.f*ratio};
    const {w,h,unit}=cam;
    ctx.setTransform(view.w/w,0,0,view.h/h,0,0);
    if(!main||main.w!==w||main.h!==h){
      off.width=w;off.height=h;main=surface(w,h);
      small.width=roundDim(w);small.height=roundDim(h);floor=surface(small.width,small.height);
      fade=sc.createLinearGradient(0,small.height*.5,0,small.height*(.5+.512*unit/h));
      fade.addColorStop(0,'rgba(0,0,0,0)');fade.addColorStop(.56,'rgba(0,0,0,.58)');fade.addColorStop(1,'rgba(0,0,0,0)');
      bg=ctx.createRadialGradient(w*.5,h*.49,0,w*.5,h*.49,.63*unit);
      bg.addColorStop(0,'#17171a');bg.addColorStop(1,'#0c0c0d');
    }
    main.color.fill(0);main.depth.fill(-10);floor.color.fill(0);floor.depth.fill(-10);
    for(let obj of list){
      if(obj.m.img&&obj.light>.32)renderObject(floor,obj,cam,true);
      renderObject(main,obj,cam,false);
    }
    sc.putImageData(floor.bitmap,0,0);
    sc.globalCompositeOperation='destination-in';sc.fillStyle=fade;sc.fillRect(0,0,small.width,small.height);
    sc.globalCompositeOperation='source-over';
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    oc.clearRect(0,h>>1,w,h);
    for(let y=floor.h>>1;y<floor.h;y++){
      let dy=y*h/floor.h,k=2*(y/floor.h-.5);
      oc.drawImage(small,0,y,small.width,1,(sin(y*.54)+.56*sin(y*1.55))*k*unit*.004,dy,w,h/floor.h+1);
    }
    ctx.filter='blur('+max(2,unit*.005)+'px)';ctx.drawImage(off,0,h>>1,w,h,0,h>>1,w,h);ctx.filter='none';
    oc.putImageData(main.bitmap,0,0);ctx.drawImage(off,0,0);
  }
}
function roundDim(x){return max(1,Math.round(x*.24))}
