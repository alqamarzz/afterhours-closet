// SI-like rack coordinates: +Y down, +Z towards the camera. The solver runs
// in hanger space so that even fast spins leave the shoulder pins in place.
const {sin,cos,min,max,sqrt,abs}=Math;
export class Fabric {
  constructor(denim,id) {
    this.denim=denim;
    const w=this.w=denim?.443:.87,h=this.h=denim?.915:(id===4?.882:.838);
    const cols=this.cols=denim?16:24, rows=this.rows=denim?36:26;
    const n=(cols+1)*(rows+1);
    this.pos=new Float32Array(n*3);
    this.uv=new Float32Array(n*2);
    this.mass=new Float32Array(n);
    this.leg=new Float32Array(n);
    const tri=[],edges=[],P=this.pos;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      const k=j*(cols+1)+i,u=i/cols,v=j/rows,x=u-.5;
      this.uv.set([u,v],k*2);
      // Rounded shoulder and hip cross sections. The sides recede at the seams.
      const round=denim?cos(4*Math.PI*x+Math.PI):cos(x*4.65);
      const drape=(sin(18*x+v*2+id*2)+.4*sin(39*x-v*4+id))*v;
      P[3*k]=w*x*(1-(denim?.02:.065)*x*x*4);
      P[3*k+1]=h*v+(denim?.116:.105);
      P[3*k+2]=.018+round*(denim?.016:.045)+.009*drape;
      const free=denim?v-.03:v-.121-.36*Math.max(0,abs(x)-.21);
      this.mass[k]=min(1,max(0,free*6.5));
      this.leg[k]=denim?Math.tanh(x*40)*max(0,(v-.28)/.72):0;
      if(i&&j)tri.push(k-cols-2,k-1,k,k,k-cols-1,k-cols-2);
      const link=(other,r)=>{
        let a=k*3,b=other*3;
        const dx=P[a]-P[b],dy=P[a+1]-P[b+1],dz=P[a+2]-P[b+2];
        let wa=this.mass[k],wb=this.mass[other],s=r/(wa+wb);
        if(wa+wb)edges.push(a,b,sqrt(dx*dx+dy*dy+dz*dz),wa*s,wb*s);
      }
      const split=denim&&v>.31&&(i===cols/2||i===cols/2+1);
      if(j)link(k-cols-1,1);
      if(i&&!split)link(k-1,.92);
      if(i&&j&&!split)link(k-cols-2,.63);
      if(i<cols&&j&&!(denim&&v>.31&&(i===cols/2-1||i===cols/2)))link(k-cols,.63);
      if(j>=3)link(k-3*(cols+1),.48);
      if(i>=3&&!(denim&&v>.31&&i>=cols/2&&i<=cols/2+2))link(k-3,.32);
      if(j>=5)link(i,.22);
    }
    this.indices=new Uint16Array(tri);
    this.constraints=new Float32Array(edges);
    this.prev=P.slice();this.rest=P.slice();
    this.seed=id*3.7;
  }
  step(time,acc,speed,pluck,breeze,touch) {
    const {pos:p,prev:o,rest:r,mass,uv,leg,denim,seed}=this;
    const phase=time*1.98+seed, flap=sin(phase),gust=sin(phase*.74);
    const drag=denim?.96:.969,side=acc*(denim?.31:.43)+speed*.76;
    const lift=min(10,speed*speed)*.79;
    const inv=1/(90*90);
    for(let i=0,k=0;i<mass.length;i++,k+=3) {
      const m=mass[i]; if(!m)continue;
      let x=p[k],y=p[k+1],z=p[k+2],u=uv[2*i]-.5,v=uv[2*i+1],l=leg[i];
      let wave=sin(phase+u*7-v*4), fold=sin(phase*.88+u*21+v*3);
      let fx=side*(.65+.43*v)+breeze*flap*.14*v+l*(.18*gust+side*.19);
      let fz=lift*(.62+u*speed*.34)+side*(u*.55+wave*.21)+breeze*(.22*wave+.19*gust)+l*(flap*.52);
      let fy=8.2;
      // Backwards kick as a hanger is lifted, followed by a wave to the hem.
      fz+=pluck*(.28+.82*v+u*.42);
      fy-=abs(pluck)*v*.32;
      if(touch){
        let dx=u+.5-touch.u,dy=v-touch.v;
        const strength=max(0,1-7*(dx*dx+dy*dy));
        fx+=touch.x*strength;fy+=touch.y*strength;fz+=touch.z*strength;
      }
      let strength=(denim?28:21)*(1.28-v*.52);
      fx+=(r[k]-x)*strength;
      fy+=(r[k+1]-y)*18;
      fz+=(r[k+2]+fold*.007*breeze*v-z)*(strength+10);
      o[k]=x+(x-o[k])*drag+fx*inv*m;
      o[k+1]=y+(y-o[k+1])*drag+fy*inv*m;
      o[k+2]=z+(z-o[k+2])*drag+fz*inv*m;
    }
    this.pos=o;this.prev=p;
    const c=this.constraints;
    // Sequential distance projections for warp, weft, shear and bending.
    for(let iter=0;iter<3;iter++){
      for(let e=0;e<c.length;e+=5){
        const a=c[e],b=c[e+1],x=o[a]-o[b],y=o[a+1]-o[b+1],z=o[a+2]-o[b+2];
        const corr=1-c[e+2]/sqrt(x*x+y*y+z*z+1e-12);
        const wa=corr*c[e+3],wb=corr*c[e+4];
        o[a]-=wa*x;o[a+1]-=wa*y;o[a+2]-=wa*z;
        o[b]+=wb*x;o[b+1]+=wb*y;o[b+2]+=wb*z;
      }
    }
  }
}
