const vertex=`
attribute vec3 pos, norm;
attribute vec2 tex;
uniform vec4 camera, transform;
uniform float zoom, mirrored;
varying vec2 uv;
varying vec3 normal, world;
void main(){
  vec2 r=transform.xy;
  mat3 turn=mat3(r.y,0.,-r.x, 0.,1.,0., r.x,0.,r.y);
  world=turn*(pos*zoom+vec3(0.,transform.z,transform.w));
  normal=turn*norm;
  uv=tex;
  vec3 point=world;
  if(mirrored>.5) point.y=camera.w-point.y;
  float d=4.15-point.z;
  gl_Position=vec4(point.x*camera.x,camera.z*d-(point.y+.106)*camera.y,d-3.,d);
}`;
const fragment=`
precision highp float;
varying vec2 uv;
varying vec3 normal,world;
uniform sampler2D picture;
uniform float metal, light, mirrored;
uniform vec3 backing;
vec3 chrome(vec3 n, vec3 v){
  vec3 r=reflect(-v,n);
  float k=r.y*.86+.19*sin(5.*r.x);
  float bands=.18+.24*smoothstep(-.2,.34,-k)
           +.57*exp(-55.*pow(abs(k+.48),2.))
           +.76*exp(-96.*pow(abs(k-.36),2.))
           +.28*exp(-620.*k*k);
  float spot=.28+.72*pow(abs(sin(7.*r.x+2.*r.z)),8.);
  float spec=.7*pow(max(0.,dot(r,normalize(vec3(-.65,-.5,.45)))),15.);
  return vec3(.94,.96,1.)*(bands*(.84+.35*spot)*(1.-uv.x)+spec+.055);
}
void main(){
  vec3 n=normalize(normal);
  vec3 view=normalize(vec3(0.,-.106,4.15)-world);
  vec3 rgb;
  if(metal>.5)rgb=chrome(n,view);
  else{
    vec4 tex=texture2D(picture,uv);
    if(tex.a<.45)discard;
    float facing=dot(n,view);
    if(facing<0.)n=-n;
    float key=max(0.,dot(n,normalize(vec3(-.57,-.64,.83))));
    float fill=max(0.,dot(n,normalize(vec3(.82,-.32,.62))));
    float edge=pow(1.-abs(facing),3.);
    float sheen=pow(max(0.,dot(n,normalize(vec3(-.2,-.32,1.)))),16.);
    float lum=.49+.53*key+.31*fill+.12*sheen;
    vec3 cloth=mix(backing*(.94+.06*sin(42.*uv.x+3.*uv.y)),tex.rgb,smoothstep(-.3,.12,facing));
    rgb=cloth*lum+vec3(.09,.105,.13)*edge;
    // Falling light behind the rail and the inside face of the garment.
    rgb*=mix(.82,1.,smoothstep(-.15,.28,facing));
    rgb+=.012*key;
  }
  rgb=mix(vec3(.046,.046,.051),rgb,light);
  if(mirrored>.5)rgb*=.98-smoothstep(1.04,1.94,world.y);
  gl_FragColor=vec4(rgb,1.);
}`;
const backgroundVertex=`
attribute vec2 p;
varying vec2 uv;
void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const backgroundFragment=`
precision highp float;
varying vec2 uv;
uniform sampler2D floorMap;
uniform vec2 ratio;
float wave(vec2 p){return sin(p.y*128.+sin(74.*p.x+3.*sin(52.*p.y)))+.6*sin(p.y*211.+3.*p.x)+.4*sin(202.*p.x+431.*p.y);}
void main(){
  vec2 p=(uv-.5)*ratio;
  vec3 base=vec3(.044,.044,.048);
  base+=vec3(.036,.036,.041)*exp(-dot(p,p)*7.);
  float distance=-p.y;
  if(distance>.036){
    float depth=smoothstep(.078,.54,distance);
    vec2 sampleAt=uv+vec2(wave(p),wave(p.yx)*.55)*(.0008+.0047*depth)/ratio;
    vec2 s=(.002+depth*.007)/ratio;
    vec3 c=texture2D(floorMap,sampleAt).rgb*4.;
    c+=texture2D(floorMap,sampleAt+vec2(1.,0.)*s).rgb*2.;
    c+=texture2D(floorMap,sampleAt-vec2(1.,0.)*s).rgb*2.;
    c+=texture2D(floorMap,sampleAt+vec2(0.,1.)*s).rgb*2.;
    c+=texture2D(floorMap,sampleAt-vec2(0.,1.)*s).rgb*2.;
    c+=texture2D(floorMap,sampleAt+s).rgb+texture2D(floorMap,sampleAt-s).rgb;
    c+=texture2D(floorMap,sampleAt+vec2(1.,-1.)*s).rgb+texture2D(floorMap,sampleAt-vec2(1.,-1.)*s).rgb;
    base+=max(vec3(0.),c/16.-.052)*.54*(1.-smoothstep(.285,.512,distance))*smoothstep(.04,.21,distance);
  }
  gl_FragColor=vec4(base,1.);
}`;
export function normals(mesh){
  const {cols,rows,pos:p}=mesh,n=mesh.norm??=new Float32Array(p.length);
  const stride=3*(cols+1);
  for(let j=0,k=0;j<=rows;j++)for(let i=0;i<=cols;i++,k+=3){
    let a=i?k-3:k,b=i===cols?k:k+3,c=j?k-stride:k,d=j===rows?k:k+stride;
    const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
    const u=p[d]-p[c],v=p[d+1]-p[c+1],w=p[d+2]-p[c+2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,s=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-10);
    n[k]=nx*s;n[k+1]=ny*s;n[k+2]=nz*s;
  }
}
export function GLRenderer(gl){
  function program(vs,fs){
    const pr=gl.createProgram();
    for(let [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr,sh);
    }
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
    let loc={pr};
    for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(pr,i).name;loc[name]=gl.getUniformLocation(pr,name)
    }
    for(let i=0;i<gl.getProgramParameter(pr,gl.ACTIVE_ATTRIBUTES);i++){
      const name=gl.getActiveAttrib(pr,i).name;loc[name]=gl.getAttribLocation(pr,name)
    }
    return loc;
  }
  const fg=program(vertex,fragment),bg=program(backgroundVertex,backgroundFragment);
  const fbo=gl.createFramebuffer(),dep=gl.createRenderbuffer();
  const quad=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  function texture(img){
    let tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    if(img)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    return tex;
  }
  const floor=texture(),blank=texture();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  let width,height,sw,sh;
  function setSize(w,h){
    width=w;height=h;sw=Math.max(1,Math.round(w*.29));sh=Math.max(1,Math.round(h*.29));
    gl.bindTexture(gl.TEXTURE_2D,floor);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,sw,sh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,floor,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,dep);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,sw,sh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,dep);
  }
  function bind(loc,buf,count){
    gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,count,gl.FLOAT,false,0,0);
  }
  const buffers=new Map();
  function prepare(m){
    let b=buffers.get(m);
    if(!b){
      b={tex:m.img?texture(m.img):blank};buffers.set(m,b);
      for(let key of ['pos','norm','uv','indices']){
        const kind=key==='indices'?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
        b[key]=gl.createBuffer();gl.bindBuffer(kind,b[key]);
        gl.bufferData(kind,m[key],m.img?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      }
    }else if(m.img){
      for(let key of ['pos','norm']){
        gl.bindBuffer(gl.ARRAY_BUFFER,b[key]);gl.bufferSubData(gl.ARRAY_BUFFER,0,m[key])
      }
    }
  }
  function objects(list,cam,mirror){
    gl.enable(gl.DEPTH_TEST);gl.useProgram(fg.pr);
    
    gl.uniform1f(fg.mirrored,mirror);
    for(let {m,a,z,y,scale,light} of list){
      if(mirror&&(!m.img||light<.22))continue;
      const b=buffers.get(m);
      gl.uniform4f(fg.camera,cam.f*2/width,cam.f*2/height,1-2*cam.y/height,m.denim?2.098:1.94);
      gl.uniform4f(fg.transform,Math.sin(a),Math.cos(a),y,z);
      if(m.img)gl.uniform3f(fg.backing,m.back[0]/255,m.back[1]/255,m.back[2]/255);
      gl.uniform1f(fg.zoom,scale);gl.uniform1f(fg.light,light);gl.uniform1f(fg.metal,m.img?0:1);
      gl.bindTexture(gl.TEXTURE_2D,b.tex);
      bind(fg.pos,b.pos,3);bind(fg.norm,b.norm,3);bind(fg.tex,b.uv,2);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b.indices);
      gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_SHORT,0);
    }
  }
  return (list,cam)=>{
    if(width!==cam.w||height!==cam.h)setSize(cam.w,cam.h);
    for(let entry of list)prepare(entry.m);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,sw,sh);
    gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);objects(list,cam,1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.useProgram(bg.pr);
    gl.uniform2f(bg.ratio,width/cam.unit,height/cam.unit);gl.bindTexture(gl.TEXTURE_2D,floor);bind(bg.p,quad,2);
    gl.drawArrays(gl.TRIANGLES,0,3);
    objects(list,cam,0);
  }
}
