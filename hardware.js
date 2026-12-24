const {sin,cos,PI,hypot}=Math;
// Build tubes by sweeping a circular cross section along the rail and hooks.
class Mesh{
  constructor(){this.pos=[];this.norm=[];this.uv=[];this.indices=[]}
  tube(path,radius,axis,finish=0,n=12){
    const offset=this.pos.length/3;
    path.forEach(([x,y,z],i)=>{
      const a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)];
      let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=hypot(dx,dy,dz)||1;
      dx/=l;dy/=l;dz/=l;
      let [ax,ay,az]=axis;
      let bx=dy*az-dz*ay,by=dz*ax-dx*az,bz=dx*ay-dy*ax;
      l=hypot(bx,by,bz)||1;bx/=l;by/=l;bz/=l;
      ax=by*dz-bz*dy;ay=bz*dx-bx*dz;az=bx*dy-by*dx;
      for(let j=0;j<n;j++){
        const t=2*PI*j/n,c=cos(t),s=sin(t);
        const nx=ax*c+bx*s,ny=ay*c+by*s,nz=az*c+bz*s;
        const r=typeof radius==='number'?radius:radius[i];
        this.pos.push(x+nx*r,y+ny*r,z+nz*r);
        this.norm.push(nx,ny,nz);this.uv.push(finish,0);
        if(i){
          let k=offset+i*n+j,jj=offset+i*n+(j+1)%n;
          this.indices.push(k-n,k,jj,jj,jj-n,k-n);
        }
      }
    });
  }
  done(){
    for(let key of ['pos','uv','norm'])this[key]=new Float32Array(this[key]);
    this.indices=new Uint16Array(this.indices);return this;
  }
}
const range=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
export function rail(){
  const m=new Mesh();
  m.tube(range(160,t=>[sin(2*PI*t),0,cos(2*PI*t)]),.009,[0,1,0],0,14);
  for(let i=0;i<8;i++){
    m.tube(range(6,v=>{let t=PI*i/4+(v-.5)*.041;return [sin(t),0,cos(t)]}),[.009,.011,.011,.011,.011,.011,.009],[0,1,0],.32,16);
  }
  return m.done();
}
export function hanger(denim){
  const m=new Mesh(),plane=[0,0,1],up=[0,1,0];
  let path=range(32,v=>{
    const t=(.91-1.63*v)*PI;
    return [.031*cos(t),.014-.036*sin(t),.019*cos(t)];
  });
  path.push([-.008,.05,-.005],[0,.057,0],[0,.083,0]);
  m.tube(path,.0041,plane);
  m.tube([[0,.066,0],[0,.07,0],[0,.082,0],[0,.086,0]],[.005,.01,.01,.006],plane,.25);
  if(!denim){
    m.tube(range(26,t=>{
      let x=(t-.5)*.288;
      return [x,.084+.66*(Math.sqrt(x*x+.0004)-.02)+.016*(x/.144)**4,.016];
    }),.0105,plane,.29,10);
  }else{
    m.tube([[-.201,.093,0],[-.197,.093,0],[.197,.093,0],[.201,.093,0]],[.004,.009,.009,.004],up,.18);
    m.tube([[0,.08,0],[0,.093,0]],.006,plane);
    for(let s of [-1,1]){
      let x=.152*s;
      m.tube([[x-.02,.094,0],[x+.02,.094,0]],.013,up,.57);
      for(let j=-4;j<=4;j++){
        const a=x+.0037*j;
        m.tube([[a,.089,.002],[a,.101,.021],[a,.114,.029],[a,.141,.034],[a,.145,.033]],.0032,plane,.3);
      }
      m.tube([[x-.018,.141,.035],[x+.018,.141,.035]],.004,up,.57);
      m.tube([[x-.018,.104,.026],[x+.018,.104,.026]],.003,up,.04);
    }
  }
  return m.done();
}
